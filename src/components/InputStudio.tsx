import { ChamberInterior, ChamberInstruments, MobileBottomSheet } from './ChamberInterior';
import { StudioMintBar } from './StudioMintBar';
import type { MimiMintCompositionIngredient } from '../types/mimiMint';
import { recordMintAppearanceApi } from '../services/mimiMintClient';
import { describeStudioContinuity } from '../utils/interiorContinuity';
import { useRecordDraft } from '../hooks/useRecordDraft';
import { fetchCompleteDrafts, fetchCompleteIdiolect, fetchCompleteTreatmentRecipes, saveCompleteDraft, saveCompleteIdiolect, workspaceRecords } from '../services/workspaceRecords';
import {
  appendApprovedDirectiveToSignature,
  distillIdiolectDirectionFromSamples,
  generateDefaultLinguisticSignature,
} from '../services/idiolectService';
import { IdiolectGestureIcon } from './IdiolectGestureIcon';
import {
  compileIdiolectPromptPacket,
  type IdiolectPromptPacket,
} from '../utils/idiolectPromptCompiler';
import { fetchAuthoredCollection } from '../services/collectionPersistence';
import { buildDefaultWardrobeItems } from '../utils/wardrobeIntelligence';
import { runWardrobeCuratorialSeedMigration } from '../utils/wardrobeCuratorialSeed';
import { getLocalPocket } from '../services/localArchive';
import { compilePocketBaton } from '../utils/editorialBaton';
import { extractStudioCreatorLinks } from '../utils/zineFeaturedLinks';
import {
  CHAMBER_DISPLAY_LABELS,
  destinationRecordToReferenceBinding,
  destinationRecordToUniversalReference,
  toggleDestinationRecord,
} from '../utils/destinationRegistry';
import {
  buildContinuumBridgePromptBlock,
  buildPendingContinuumBridgeFromZine,
  compileContinuumBridgeLineage,
  consumePendingContinuumBridge,
  formatBridgedVersionLabel,
  type PendingContinuumBridgePayload,
} from '../utils/continuumBridge';
import React, { Suspense, lazy, useState, useRef, useEffect, useMemo, useCallback, useDeferredValue } from 'react';
import { FastStudioTextarea, FastStudioTextInput, type FastBufferedFieldHandle } from './FastBufferedInputs';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ARCHIVAL_EASE, TAILOR_SPRING } from './EditorialPlateMotion';
import { mimiIcons } from '../constants/mimiIcons';
import {
  Anchor,
  AnchorType,
  CompositionalGatewayPacket,
  CompositionalIntentInput,
  CompositionMode,
  CreativeDirectionBrief,
  GenerationFailureState,
  MediaRole,
  ReferenceBinding,
  ReferenceMediaItem,
  StudioMediaItem,
  TailorStudioGuideConfig,
  TaskIntelligenceItem,
  TasteProfileVersion,
  ToneTag,
  TreatmentExecutionMode,
  TreatmentRecipe,
  TreatmentStudioScope,
  WorktableDraft,
  LinguisticSignatureRecord,
  StudioEffortMode,
  StudioGroundingSource,
  StudioCulturalContextBrief,
  StudioResearchDepth,
  StudioPrivacyLevel,
  StudioWritebackPolicy,
  StudioOutputType,
  StudioLensId,
  StudioLensSelection,
  StudioContextPanelKey,
  StudioProtocolPreset,
  StudioSessionConfig,
  StudioSessionProvenance,
  MaterialReference,
  MaterialIndexEntry,
  MaterialReferenceIntent,
  EditReport,
  UniversalReference,
  ConcordanceManifestEntry,
  EditorialThesis,
  ValidatedInquiryRecord,
  ChromaticAdherenceMode,
  CustomChromaticTheme,
  TailorSessionOverrides,
} from '../types';
import {
  MIMI_CHROMATIC_THEMES_UPDATED_EVENT,
  createChromaticThemeRef,
  hydrateCustomChromaticThemes,
  listCustomChromaticThemes,
  resolveChromaticThemeRef,
} from '../services/chromaticThemeLibrary';
import {
  buildVerifiedReferenceItem,
  resolveReferenceUrl,
} from '../services/referenceResolver';
import { useRecorder } from '../hooks/useRecorder';
import {
  useInlineDictation,
  formatDictationTimer,
  type CapturedVoiceMemoArtifact,
} from '../hooks/useInlineDictation';
import type {
  MediaFile,
  CalibratedDecisionResult,
} from '../services/geminiService';
import { addToPocket, getCloudUserState } from '../services/firebase';
import { readSavedState, type TailorDraft } from '../services/userStatePersistence';
import { CalibratedDecisionCard } from './CalibratedDecisionCard';
import { ProAtelierBadge, useProAtelierAccess } from './ProAtelierCue';
import type { PulledLoomSpecPayload } from './StudioLoomSpecPicker';
import { FortuneSlipRitual } from './FortuneSlipRitual';
import { FortuneFishSeal } from './OracleReveal';
import {
  consumePendingFortuneSeed,
  type FortuneSlipReading,
} from '../utils/fortuneSlipEngine';
import {
  loadStudioWorkspaceDensity,
  saveStudioWorkspaceDensity,
  STUDIO_DENSITY_CHANGED_EVENT,
  type StudioWorkspaceDensity,
} from '../utils/studioModePreferences';
import {
  clearPendingStudioAttribution,
  consumeStudioZineAttribution,
  describePromptCustomization,
  hasEditedPrefilledPrompt,
  recordStudioRemixMilestone,
  stageStudioZineAttribution,
  type ZineSourceAttribution,
} from '../utils/zineFeedPrompt';
import {
  formatShortDailyDate,
  getTodayDateKey,
  readCachedDailySparks,
  selectDailyFallbackSparks,
  writeCachedDailySparks,
  type StudioSparkItem,
  type StudioSparkSource,
} from '../utils/dailySparks';
const DocumentAnalysisPanel = lazy(() =>
  import('./DocumentAnalysisPanel').then((m) => ({ default: m.DocumentAnalysisPanel }))
);
const DeepResearchPanel = lazy(() =>
  import('./DeepResearchPanel').then((m) => ({ default: m.DeepResearchPanel }))
);
const StudioLoomSpecPicker = lazy(() =>
  import('./StudioLoomSpecPicker').then((m) => ({ default: m.StudioLoomSpecPicker }))
);
const StudioFoundryPicker = lazy(() =>
  import('./StudioFoundryPicker').then((m) => ({ default: m.StudioFoundryPicker }))
);
import { resolveActiveFoundryPresetSync } from '../services/foundryStore';
import {
  getLocalAnchors,
  saveLocalAnchor,
  getLocalTasteVersions,
  readStoredActiveStudioPalette,
  saveActiveStudioPalette,
  sanitizeStudioToneList,
  getLocalZines,
  getLocalSpecimens,
  saveLocalSpecimen,
  getLocalTreatmentRecipes,
  getLocalDolls,
  DOLL_CABINET_UPDATED_EVENT,
  getLocalLinguisticSignature,
  getLocalProtocolPresets,
  saveLocalProtocolPreset,
  deleteLocalProtocolPreset,
  getAccountDefaultTreatment,
  getLocalWardrobeItems,
  getLocalSavedEdits,
  getLocalScryFindings,
  getLocalDossier,
  getLocalValidatedInquiries,
  upsertLocalValidatedInquiry,
  getLocalWorktableDrafts,
} from '../services/localArchive';
import { isConstrainedMobileBrowser, isSafeBootMode } from '../utils/mobileRuntime';
import {
  buildStarTagCatalog,
  detectTrailingStarQuery,
  resolveStarTagsForScene,
  formatStarTag,
  computeCryptographicLedger,
  StarTagCatalogItem,
} from '../utils/starTagLedger';
import {
  compileTextCompositionReferenceBlock,
  findProposedMarkersForComposition,
  normalizeApplicationTarget,
  rolesForApplicationTarget,
  toZineReferenceSnapshot,
} from '../utils/specimenCabinetSync';
import type { SpecimenReferenceInspectorData } from './SpecimenReferenceInspectorModal';
const SpecimenReferenceInspectorModal = lazy(() =>
  import('./SpecimenReferenceInspectorModal').then((m) => ({
    default: m.SpecimenReferenceInspectorModal,
  }))
);
import {
  formatProofCode,
  resolveActiveApprovedProof,
} from '../utils/proofState';
import {
  buildEditorialCheckpoint,
  EditorialCheckpointSpec,
  recordAuthorizedOperation,
  reconcileOperationResult,
} from '../utils/editorialCheckpoint';
const EditorialCheckpointModal = lazy(() =>
  import('./EditorialCheckpointModal').then((m) => ({ default: m.EditorialCheckpointModal }))
);
import {
  CompositionalIntentPanel,
  CompositionalIntentTrigger,
} from './CompositionalIntentInstrument';
import {
  createDefaultCompositionalIntent,
  deriveLegacyCreativeModeFromIntent,
  formatCompositionalIntentShortSummary,
  getDescriptorLabel,
  migrateLegacyCreativeModeToIntent,
  normalizeCompositionalIntent,
} from '../utils/compositionalIntentCompiler';
const InquiryWorkbenchModal = lazy(() =>
  import('./InquiryWorkbenchModal').then((m) => ({ default: m.InquiryWorkbenchModal }))
);
import {
  buildStudioSeedFromInquiry,
  INQUIRY_INTENT_CATALOG,
} from '../utils/inquiryLifecycle';
import { attachReceiptToInquiryRecord } from '../utils/intellectualLineage';
import {
  compileStudioSession,
  detectTrailingAtQuery,
  detectTrailingHashQuery,
  mapCompositionToEffortMode,
  mapEffortToCompositionMode,
  resolveAestheticCalibrationMode,
} from '../utils/studioSessionCompiler';
import {
  classifyAndNormalizeApertureFile,
  STUDIO_APERTURE_ACCEPT_TYPES,
} from '../utils/attachmentLogic';
const AscensionDrawerModal = lazy(() =>
  import('./AscensionDrawerModal').then((m) => ({ default: m.AscensionDrawerModal }))
);
import {
  AscensionReferenceSelection,
  getAscensionDrawerSelections,
} from '../utils/assetTranslation';
import {
  buildDefaultAccessions,
  buildDefaultSemioticTouchpoints,
  buildDefaultCommentaryBlocks,
  compileEditorialContextBundle,
  CANONICAL_TREATMENT_SETS,
} from '../utils/editorialIntelligence';
import { StudioInheritedEnclosurePanel } from './StudioInheritedEnclosurePanel';
import { StudioPlateBindingsStrip } from './StudioPlateBindingsStrip';
import { fetchCompleteDolls, saveCompleteDoll } from '../services/workspaceRecords';
import {
  attachUploadedImageToDollPassport,
  buildAutoDollRecordFromMention,
  type DetectedAutoDollMention,
  extractAutoDollMentionsFromText,
} from '../utils/dollPassport';
import {
  buildPlateBindingSubjectPatch,
  compileStudioInheritanceDirectives,
  createDefaultPlateBindings,
  createInitialInheritanceState,
  resolvePlateBindingSubjects,
  resolveVerifiedDollConditioning,
  STUDIO_PLATE_SLOTS,
} from '../utils/studioInheritance';
import type {
  DollRecord,
  MonographEnclosureHandoffPayload,
  MonographEnclosureWardrobeCue,
  StudioInheritanceLayerKey,
  StudioInheritedEnclosureState,
  StudioPlateBinding,
  StudioPlateSlotKey,
  VerifiedDollConditioningBinding,
} from '../types';
import { stripEditorialContextBundle, compileStyleDna } from '../utils/zineLogic';
import { formatChamberActionTooltip, getChamberContract } from '../utils/chamberContract';
const MioApprovalGatewayModal = lazy(() =>
  import('./MioApprovalGatewayModal').then((m) => ({ default: m.MioApprovalGatewayModal }))
);
const MioProvenanceTracerModal = lazy(() =>
  import('./MioProvenanceTracerModal').then((m) => ({ default: m.MioProvenanceTracerModal }))
);
import { mimiIntelligenceService } from '../services/mimiIntelligenceService';
import { useMimiSuggestions } from '../hooks/useMimiSuggestions';
import { MimiObservationCard } from './intelligence/MimiObservationCard';
const SuggestionEvidenceDrawer = lazy(() =>
  import('./intelligence/SuggestionEvidenceDrawer').then((m) => ({
    default: m.SuggestionEvidenceDrawer,
  }))
);
import { EditorialPresentationControl } from './EditorialPresentationControl';
import {
  EDITORIAL_LAYOUT_PRESETS,
  EditorialPresentation,
  loadTailorPresentationDefault,
  MIMI_TAILOR_PRESENTATION_UPDATED_EVENT,
} from '../utils/editorialPresentation';
import {
  Accession,
  BiosemioticAnalysis,
  BiosemioticMode,
  BrandLikenessOverlayConfig,
  CommentaryBlock,
  EditorialTitleStyle,
  SemioticTouchpoint,
  SpecimenRecord,
  WardrobeItem,
} from '../types';
import { EDITORIAL_TITLE_STYLE_OPTIONS } from './EditorialZineMasthead';
import { resolveBrandLikenessOverlay } from '../utils/brandLikeness';
import { runBiosemioticLens, BIOSEMIOTIC_MODES } from '../services/biosemiotics';
import { useUser } from '../contexts/UserContext';
import { isByokOrQuotaError, useByokStatus } from '../utils/byokVault';
import {
  BrainCircuit,
  ChevronRight,
  ChevronDown,
  X,
  Globe,
  MapPin,
  Bolt,
  Upload,
  Loader2,
  Eye,
  Headphones,
  Sparkles,
  CheckSquare,
  Wand2,
  RotateCcw,
  Plus,
  Image as ImageIcon,
  Radio,
  Crown,
  Layers,
  FileText,
  Filter,
  Check,
  RefreshCw,
  Unlink,
  ShieldCheck,
  Asterisk,
  FolderOpen,
  Save,
  Bookmark,
  Trash2,
  Anchor as AnchorIcon,
  Sliders,
  CornerDownLeft,
  Mic,
  Camera,
  AtSign,
  Hash,
  Lock,
  Music,
  LayoutTemplate,
  Stamp,
  Feather,
  Film,
  Search,
  Compass,
  HardDrive,
  GitBranch,
} from 'lucide-react';
import {
  fetchDriveFileAsImportedAsset,
  openGoogleDrivePicker,
} from '../services/googleDriveService';
import { DailyTransmission } from './DailyTransmission';
import { TONE_TAGS, SEED_ZINES } from '../utils/zineLogic';
import {
  CONSTITUTIONAL_INVARIANTS,
  createImmutableDirectiveProvenance,
  enforceReferenceAuthorizationInvariant,
  loadPersistedEdictPalimpsest,
  validateBlankAccountIssueInitiation,
} from '../utils/livingConstitutionAndPalimpsest';
import { PalimpsestDirectiveProvenance } from '../types';
const VoiceRecorderModal = lazy(() =>
  import('./VoiceRecorderModal').then((m) => ({ default: m.VoiceRecorderModal }))
);
import { VoiceMemoPlayer } from './VoiceMemoPlayer';
const MediaManagerDrawer = lazy(() =>
  import('./MediaManagerDrawer').then((m) => ({ default: m.MediaManagerDrawer }))
);
const UniversalAttachmentDrawer = lazy(() =>
  import('./UniversalAttachmentDrawer').then((m) => ({ default: m.UniversalAttachmentDrawer }))
);
const VisualTreatmentsDrawer = lazy(() =>
  import('./VisualTreatmentsDrawer').then((m) => ({ default: m.VisualTreatmentsDrawer }))
);
const ContinuumDrawer = lazy(() =>
  import('./ContinuumDrawer').then((m) => ({ default: m.ContinuumDrawer }))
);
const AnchorsDrawer = lazy(() =>
  import('./AnchorsDrawer').then((m) => ({ default: m.AnchorsDrawer }))
);
const ContextReceiptModal = lazy(() =>
  import('./ContextReceiptModal').then((m) => ({ default: m.ContextReceiptModal }))
);
import { StudioReferenceTray } from './StudioReferenceTray';
const StudioMaterialReferenceDrawer = lazy(() =>
  import('./StudioMaterialReferenceDrawer').then((m) => ({
    default: m.StudioMaterialReferenceDrawer,
  }))
);
import type { ReferencePickerInitialTab } from './PocketReferencePicker';
const PocketReferencePicker = lazy(() =>
  import('./PocketReferencePicker').then((m) => ({ default: m.PocketReferencePicker }))
);
import { DestinationControls, DestinationGlyph, useDestinationRegistry } from './DestinationControls';
import {
  buildEditAlias,
  buildWardrobeAlias,
  createEditMaterialReference,
  createWardrobeMaterialReference,
  getIntentMeta,
  MATERIAL_REFERENCE_INTENTS,
  resolveMaterialReferences,
} from '../utils/materialReferenceResolver';
const StudioInstrumentDrawer = lazy(() =>
  import('./StudioInstrumentDrawer').then((m) => ({ default: m.StudioInstrumentDrawer }))
);
const StudioContextPanel = lazy(() =>
  import('./StudioContextPanel').then((m) => ({ default: m.StudioContextPanel }))
);
import { SonicSignatureTailorControl } from './SonicSignatureTailorControl';
import {
  loadSonicSignature,
  resolveEditionSonicColophon,
} from '../services/sonicSignatureService';
import {
  extractPureBase64AndMime,
  mergeStudioAccessions,
  resolveStudioAnchorsAndTopicTags,
  resolveStudioSpecimensAndTokens,
} from '../utils/studioSubmissionCompiler';
import {
  compileUniversalReferences,
  ConcordanceLibrarySnapshot,
  createUniversalReference,
} from '../utils/universalReferenceCompiler';
import {
  compileEditorialThesis,
  formatEditorialThesisPromptBlock,
} from '../utils/editorialRelevanceEngine';
import {
  compileAestheticSignature,
  loadSignatureSignalOverrides,
} from '../utils/signatureCompiler';
import { getLocalConcordanceMotifs } from '../utils/continuumMotifLineage';
import {
  consumePendingStudioQueryRoute,
  MIMI_QUERY_ROUTE_TO_STUDIO_EVENT,
  type StudioQueryRoutePayload,
} from '../services/mimiQueryEngine';

const SPECTRAL_PROMPTS = [
  'What’s a question your too scared to ask?',
  'The audience is always in the room, even when the room is empty.',
  'The error is not a mistake; it is the truth breaking through the interface.',
  'Travertine stone, cold espresso, and the geometry of hesitation.',
];

interface InputStudioProps {
  openPocketPicker?: boolean;
  onConsumePocketPickerRequest?: () => void;
  onRefine: (
    text: string,
    mediaFiles: MediaFile[],
    tone: ToneTag,
    options: {
      editorialBaton?: import('../utils/editorialBaton').EditorialBatonPacket;
      useSearch?: boolean;
      useMaps?: boolean;
      deepThinking?: boolean;
      liteMode?: boolean;
      driftLevel?: number;
      compositionMode?: CompositionMode;
      creativeMode?: import('../types').CreativeDirectionMode;
      compositionalIntent?: CompositionalIntentInput;
      gatewayPacket?: CompositionalGatewayPacket;
      activeAnchors?: any[];
      linkedContinuumTitles?: string[];
      continuumBridge?: import('../types').ContinuumBridgeLineage;
      parentZineId?: string | null;
      activeReferenceBindings?: ReferenceBinding[];
      materialReferences?: MaterialReference[];
      materialIndex?: MaterialIndexEntry[];
      concordanceReferences?: UniversalReference[];
      concordanceManifest?: ConcordanceManifestEntry[];
      editorialThesis?: EditorialThesis;
      facadeUrl?: string | null;
      accessions?: Accession[];
      touchpoints?: SemioticTouchpoint[];
      commentary?: CommentaryBlock[];
      activeTreatmentId?: string | null;
      activeTreatment?: TreatmentRecipe | null;
      treatmentNegative?: import('../types').TreatmentNegativeStamp | null;
      sonicSignature?: import('../types/sonicSignature').SonicColophonSpec | null;
      treatmentIntensity?: number;
      treatmentExecutionMode?: TreatmentExecutionMode;
      treatmentScope?: TreatmentStudioScope;
      treatmentSelectedPlates?: number[];
      worktableTitle?: string;
      worktableSubtitle?: string;
      editorialTitleStyle?: EditorialTitleStyle;
      biosemiotics?: {
        enabled: boolean;
        mode: BiosemioticMode;
        analysis?: BiosemioticAnalysis;
      };
      obsidianMirror?: {
        enabled: boolean;
      };
      celestial?: {
        enabled: boolean;
      };
      marketResearch?: {
        enabled: boolean;
        focusTopic?: string;
      };
      tailorGuide?: TailorStudioGuideConfig | null;
      semioticCulturalCurrency?: 'contemporary' | 'balanced' | 'archival';
      semioticGuidanceCue?: string;
      brandLikeness?: boolean;
      brandLikenessOverlay?: BrandLikenessOverlayConfig | null;
      rawModeActive?: boolean;
      directiveProvenance?: PalimpsestDirectiveProvenance;
      studioConfig?: StudioSessionConfig;
      sessionProvenance?: StudioSessionProvenance;
      idiolectContext?: IdiolectPromptPacket;
      outputType?: StudioOutputType;
      editorialPresentation?: EditorialPresentation;
      validatedInquiryId?: string;
      inheritedEnclosureState?: StudioInheritedEnclosureState | null;
      standalonePlateBindings?: StudioPlateBinding[];
      standaloneDollBinding?: VerifiedDollConditioningBinding | null;
      availableDolls?: DollRecord[];
      availableTreatments?: TreatmentRecipe[];
      autoRevealImagesOnOpen?: boolean;
      liveCulturalContext?: StudioCulturalContextBrief;
      externalLinks?: import('../types').ZineMetadata['externalLinks'];
      rawUserPrompt?: string;
      sourceArtifacts?: import('../types').ZineContent['sourceArtifacts'];
      referenceManifest?: import('../types').ZineReferenceSnapshot[];
    }
  ) => void;
  isThinking: boolean;
  onOpenTailor?: () => void;
  onOpenAnchors?: () => void;
  onOpenScry?: (seedQuery?: string) => void;
  onOpenDossier?: () => void;
  onOpenFoundry?: () => void;
  onOpenByokPanel?: () => void;
  isFocusMode?: boolean;
  generationError?: GenerationFailureState | null;
  onRetryGeneration?: () => void;
  onCreateFallbackDraft?: () => void;
  onDismissGenerationError?: () => void;
  initialTreatment?: TreatmentRecipe | null;
  onConsumeInitialTreatment?: () => void;
}

export const InputStudio: React.FC<InputStudioProps> = ({
  onRefine,
  isThinking,
  onOpenTailor,
  onOpenAnchors,
  onOpenScry,
  onOpenDossier,
  onOpenFoundry,
  onOpenByokPanel,
  isFocusMode = false,
  generationError = null,
  onRetryGeneration,
  onCreateFallbackDraft,
  onDismissGenerationError,
  initialTreatment = null,
  onConsumeInitialTreatment,
  openPocketPicker = false,
  onConsumePocketPickerRequest,
}) => {
  const { user, profile, loading: userLoading, login, setIsOnboardingOpen } = useUser();
  const byokStatus = useByokStatus();
  const { hasAtelierAccess } = useProAtelierAccess();
  const uid = user?.uid || profile?.uid || 'ghost_user';
  const [isSigningInForGeneration, setIsSigningInForGeneration] = useState(false);
  const [authRecoveryMessage, setAuthRecoveryMessage] = useState<string | null>(null);

  const handleSignInAndRetryGeneration = async () => {
    setIsSigningInForGeneration(true);
    setAuthRecoveryMessage(null);
    try {
      await login();
      onDismissGenerationError?.();
      onRetryGeneration?.();
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code === 'auth/popup-blocked' || code === 'auth/unauthorized-domain') {
        setAuthRecoveryMessage(
          'Browser blocked the Google sign-in popup in this preview. Allow popups or open Account Sign-In.'
        );
      } else if (code !== 'auth/popup-closed-by-user') {
        setAuthRecoveryMessage(err?.message || 'Sign-in could not complete. Try again or use Account Sign-In.');
      }
    } finally {
      setIsSigningInForGeneration(false);
    }
  };

  // Idiolect & Linguistic Signature state (Account Dossier reading)
  const [idiolectSignature, setIdiolectSignature] = useState<LinguisticSignatureRecord>(() =>
    getLocalLinguisticSignature(uid)
  );
  const [accountDossierSnapshot, setAccountDossierSnapshot] = useState(() => getLocalDossier(uid));
  const [isIdiolectPopoverOpen, setIsIdiolectPopoverOpen] = useState(false);
  const [excludedIdiolectDirectives, setExcludedIdiolectDirectives] = useState<string[]>([]);
  const [isDirectionBarExpanded, setIsDirectionBarExpanded] = useState(false);
  const [isMoreToolsMenuOpen, setIsMoreToolsMenuOpen] = useState(false);
  const [isPromptHighlighted, setIsPromptHighlighted] = useState(false);
  const prefersReducedMotion = Boolean(useReducedMotion());
  const EASE_EDITORIAL: [number, number, number, number] = [0.16, 1, 0.3, 1];

  // Phase P2: Inquiry-to-Knowledge Lifecycle Workbench state
  const [isInquiryWorkbenchOpen, setIsInquiryWorkbenchOpen] = useState(false);
  const [activeValidatedInquiry, setActiveValidatedInquiry] =
    useState<ValidatedInquiryRecord | null>(null);
  const [validatedInquiriesCount, setValidatedInquiriesCount] = useState<number>(() =>
    getLocalValidatedInquiries(uid).length
  );

  useEffect(() => {
    setValidatedInquiriesCount(getLocalValidatedInquiries(uid).length);
    setIdiolectSignature(getLocalLinguisticSignature(uid));
    setAccountDossierSnapshot(getLocalDossier(uid));
    if (isSafeBootMode() || isConstrainedMobileBrowser()) return;
    let cancelled = false;
    let timer: number | null = null;
    if (uid && uid !== 'ghost_user') {
      timer = window.setTimeout(() => {
        fetchCompleteIdiolect(uid)
          .then((hydrated) => {
            if (!cancelled && hydrated) {
              setIdiolectSignature(hydrated);
            }
          })
          .catch(() => {
            // Non-fatal: local idiolect snapshot remains active
          });
      }, 2200);
    }
    return () => {
      cancelled = true;
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [uid]);

  useEffect(() => {
    let highlightTimer: number | null = null;
    const handleSigChanged = (e: Event) => {
      const custom = e as CustomEvent<{ signature: LinguisticSignatureRecord | null; uid: string }>;
      if (custom.detail?.signature) {
        setIdiolectSignature(custom.detail.signature);
      } else {
        setIdiolectSignature(getLocalLinguisticSignature(uid));
      }
      setAccountDossierSnapshot(getLocalDossier(uid));
    };
    const handleDossierSync = () => {
      setAccountDossierSnapshot(getLocalDossier(uid));
      setIdiolectSignature(getLocalLinguisticSignature(uid));
    };
    const handleFocusStudioInput = () => {
      setIsPromptHighlighted(true);
      if (highlightTimer) window.clearTimeout(highlightTimer);
      highlightTimer = window.setTimeout(() => {
        setIsPromptHighlighted(false);
      }, 1000);
      const el = document.getElementById('studio-thought-input') as HTMLTextAreaElement | null;
      if (el) {
        el.focus();
      }
    };
    window.addEventListener('mimi_idiolect_signature_changed', handleSigChanged);
    window.addEventListener('mimi_dossier_updated', handleDossierSync);
    window.addEventListener('mimi:focus-studio-input', handleFocusStudioInput);
    return () => {
      if (highlightTimer) window.clearTimeout(highlightTimer);
      window.removeEventListener('mimi_idiolect_signature_changed', handleSigChanged);
      window.removeEventListener('mimi_dossier_updated', handleDossierSync);
      window.removeEventListener('mimi:focus-studio-input', handleFocusStudioInput);
    };
  }, [uid]);

  const resolveStudioToneTagsSync = useCallback((): string[] => {
    // 1. Live Tailor Active Studio Palette (highest priority — updated immediately on every Tailor toggle)
    const explicitPalette = readStoredActiveStudioPalette(uid);
    if (explicitPalette && explicitPalette.length > 0) {
      return explicitPalette;
    }
    // 2. Latest saved Tailor version history on this device
    const localVersions = getLocalTasteVersions(uid);
    const fromVersions = sanitizeStudioToneList(
      localVersions[0]?.calibration?.narrativeRegister,
      9
    );
    if (fromVersions.length > 0) {
      return fromVersions;
    }
    // 3. Approved StyleDNA on user profile
    const fromProfile = sanitizeStudioToneList(
      profile?.activeStyleDna?.narrativeRegister,
      9
    );
    if (fromProfile.length > 0) {
      return fromProfile;
    }
    // 4. Full curated built-in tone catalog fallback so Studio never shows an empty selector
    return [...TONE_TAGS];
  }, [profile?.activeStyleDna?.narrativeRegister, uid]);

  // Dynamic available tone registers configured from Tailor Narrative Register (up to 9)
  const [availableToneTags, setAvailableToneTags] = useState<string[]>(() =>
    resolveStudioToneTagsSync()
  );

  useEffect(() => {
    let cancelled = false;
    const syncPalette = () => {
      if (cancelled) return;
      const next = resolveStudioToneTagsSync();
      setAvailableToneTags((prev) =>
        prev.length === next.length && prev.every((item, i) => item === next[i])
          ? prev
          : next
      );
    };

    const handlePaletteEvent = (e: Event) => {
      const customEvent = e as CustomEvent<{ uid?: string; registers?: string[] }>;
      if (customEvent.detail?.uid && customEvent.detail.uid !== uid) return;
      const clean = sanitizeStudioToneList(customEvent.detail?.registers, 9);
      if (clean.length > 0) {
        setAvailableToneTags(clean);
      } else {
        syncPalette();
      }
    };

    window.addEventListener('mimi_active_palette_changed', handlePaletteEvent);
    window.addEventListener('storage', syncPalette);
    syncPalette();

    // Also hydrate from durable IndexedDB / cloud Tailor draft when localStorage palette
    // isn't populated yet (or only holds the 3-tag default baseline from an earlier mount).
    const existingStored = readStoredActiveStudioPalette(uid);
    const isOnlyDefaultBaseline =
      !existingStored ||
      (existingStored.length === 3 &&
        existingStored[0] === 'Chic' &&
        existingStored[1] === 'Cryptic' &&
        existingStored[2] === 'Academic');

    let tailorHydrationTimer: number | null = null;
    if (isOnlyDefaultBaseline && !isSafeBootMode()) {
      const runTailorHydration = async () => {
        try {
          const localDraft = await readSavedState<TailorDraft>(uid, 'tailor');
          let draftTags = sanitizeStudioToneList(
            localDraft?.payload?.calibration?.narrativeRegister,
            9
          );
          if (draftTags.length === 0 && uid && !uid.startsWith('ghost_')) {
            const remote = await getCloudUserState(uid, 'tailor');
            if (remote?.payload) {
              const parsed = JSON.parse(remote.payload) as TailorDraft;
              draftTags = sanitizeStudioToneList(
                parsed?.calibration?.narrativeRegister,
                9
              );
            }
          }
          const hasCustomDraftTags =
            draftTags.length > 0 &&
            !(
              draftTags.length === 3 &&
              draftTags[0] === 'Chic' &&
              draftTags[1] === 'Cryptic' &&
              draftTags[2] === 'Academic'
            );
          if (!cancelled && (hasCustomDraftTags || (!existingStored && draftTags.length > 0))) {
            saveActiveStudioPalette(draftTags, uid);
            setAvailableToneTags(draftTags);
          }
        } catch {
          // Graceful fallback to sync resolution already populated
        }
      };

      if (isConstrainedMobileBrowser()) {
        tailorHydrationTimer = window.setTimeout(() => {
          if (!cancelled) void runTailorHydration();
        }, 2200);
      } else {
        void runTailorHydration();
      }
    }

    return () => {
      cancelled = true;
      if (tailorHydrationTimer !== null) {
        window.clearTimeout(tailorHydrationTimer);
      }
      window.removeEventListener('mimi_active_palette_changed', handlePaletteEvent);
      window.removeEventListener('storage', syncPalette);
    };
  }, [resolveStudioToneTagsSync, uid]);

  const [input, setInput] = useState('');
  const deferredInput = useDeferredValue(input);
  const latestInputRef = useRef(input);
  latestInputRef.current = input;
  const promptFieldRef = useRef<FastBufferedFieldHandle | null>(null);
  const coverTitleFieldRef = useRef<FastBufferedFieldHandle | null>(null);
  const coverSubtitleFieldRef = useRef<FastBufferedFieldHandle | null>(null);
  const customTagFieldRef = useRef<FastBufferedFieldHandle | null>(null);
  const draftTitleFieldRef = useRef<FastBufferedFieldHandle | null>(null);
  const linkInputFieldRef = useRef<FastBufferedFieldHandle | null>(null);
  const studioPreviewBackupRef = useRef<string | null>(null);
  const studioSuggestions = useMimiSuggestions({
    surface: 'studio',
    currentInquiryText: deferredInput,
    isUserActivelyEditing: false,
    onExploreInScry: (query) => onOpenScry?.(query),
  });
  const [customCoverTitle, setCustomCoverTitle] = useState('');
  const [customCoverSubtitle, setCustomCoverSubtitle] = useState('');
  const [customTitleStyle, setCustomTitleStyle] = useState<EditorialTitleStyle | ''>('');
  const [showCoverTitleExtras, setShowCoverTitleExtras] = useState(false);
  const [workspaceDensity, setWorkspaceDensity] = useState<StudioWorkspaceDensity>(() =>
    loadStudioWorkspaceDensity()
  );
  const [isFortuneRitualOpen, setIsFortuneRitualOpen] = useState(false);
  const isQuietView = isFocusMode || workspaceDensity === 'quiet';
  const [isMobileDeskOpen, setIsMobileDeskOpen] = useState(false);
  const [isMobilePreviewOpen, setIsMobilePreviewOpen] = useState(false);
  const [mediaFiles, setMediaFiles] = useState<MediaFile[]>([]);
  const [facadeFile, setFacadeFile] = useState<MediaFile | null>(null);
  const [studioMediaItems, setStudioMediaItems] = useState<StudioMediaItem[]>([]);
  const [referenceMediaItems, setReferenceMediaItems] = useState<ReferenceMediaItem[]>([]);
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
  const [linkInputVal, setLinkInputVal] = useState('');
  const [isResolvingLink, setIsResolvingLink] = useState(false);
  const [linkModalError, setLinkModalError] = useState<string | null>(null);

  const handleOpenLinkModal = () => {
    setIsLinkModalOpen(true);
    setLinkInputVal('');
    setLinkModalError(null);
  };

  const handleSubmitReferenceUrl = async (
    rawUrl: string,
    options?: { allowUnfetchedFallback?: boolean }
  ) => {
    if (!rawUrl.trim()) {
      setLinkModalError('Please enter a valid URL.');
      return;
    }
    setIsResolvingLink(true);
    setLinkModalError(null);
    try {
      // Validate HTTP(S) scheme & compute honest fallback metadata first
      const fallbackResolved = await resolveReferenceUrl(rawUrl);

      let resolved = fallbackResolved;
      let base64Data = '';
      let resolvedMimeType =
        fallbackResolved.type === 'external_image' ? 'image/png' : 'text/uri-list';
      let annotationText = fallbackResolved.description || '';

      if (!options?.allowUnfetchedFallback) {
        try {
          const { scrapeOpenGraphLink } = await import('../services/geminiService');
          const scraped = await scrapeOpenGraphLink(fallbackResolved.url);
          const hasImage = Boolean(scraped.imageUrl);
          resolved = buildVerifiedReferenceItem({
            url: scraped.resolvedUrl || fallbackResolved.url,
            title: scraped.title || fallbackResolved.title,
            description: scraped.description || fallbackResolved.description,
            thumbnailUrl: scraped.imageUrl,
            type: hasImage ? 'external_image' : 'url_reference',
            provenanceNote: hasImage
              ? `Verified OpenGraph preview extracted from ${scraped.domain || fallbackResolved.domain}.`
              : `Verified page metadata extracted from ${scraped.domain || fallbackResolved.domain} (no preview image on page).`,
          });
          base64Data = scraped.base64Data || '';
          resolvedMimeType = hasImage ? scraped.mimeType || 'image/jpeg' : 'text/uri-list';
          annotationText = scraped.description || '';
        } catch (scrapeErr: any) {
          console.warn('OpenGraph link extraction failed:', scrapeErr);
          setLinkModalError(
            scrapeErr?.message ||
              'Could not extract OpenGraph metadata from this URL. Check that the link is public or pin the URL without a preview.'
          );
          return;
        }
      }

      setReferenceMediaItems((prev) => [...prev, resolved]);

      const resolvedUrl = resolved.thumbnailUrl || resolved.url;
      const newItem: StudioMediaItem = {
        id: resolved.id,
        name: resolved.title,
        type: 'image',
        role: 'reference',
        data: base64Data,
        mimeType: resolvedMimeType,
        subjectContext: annotationText || undefined,
        permissions: { analyze: true, publish: resolved.type === 'external_image', transform: false },
        url: resolvedUrl,
        timestamp: Date.now(),
      };
      setStudioMediaItems((prev) => [...prev, newItem]);
      setMediaFiles((prev) => [
        ...prev,
        {
          type: 'image',
          url: resolvedUrl,
          data: base64Data,
          mimeType: newItem.mimeType,
          name: resolved.title,
          isFacade: false,
          accessionId: resolved.id,
          permissions: newItem.permissions,
        },
      ]);

      setIsLinkModalOpen(false);
      setLinkInputVal('');
      setLinkModalError(null);
    } catch (err: any) {
      console.warn('Failed to resolve reference URL:', err);
      setLinkModalError(err?.message || 'Could not resolve reference URL. Check the link and try again.');
    } finally {
      setIsResolvingLink(false);
    }
  };

  const removeReferenceItem = (id: string) => {
    setReferenceMediaItems((prev) => prev.filter((r) => r.id !== id));
    setStudioMediaItems((prev) => prev.filter((m) => m.id !== id));
    setMediaFiles((prev) => prev.filter((m) => m.accessionId !== id));
  };
  const [isDraftsModalOpen, setIsDraftsModalOpen] = useState(false);
  const [draftTitleInput, setDraftTitleInput] = useState('');
  const [scribeSearchQuery, setScribeSearchQuery] = useState('');
  const [savedDrafts, setSavedDrafts] = useState<WorktableDraft[]>([]);
  const [saveDraftFeedback, setSaveDraftFeedback] = useState<string | null>(null);
  const [treatmentIntensity, setTreatmentIntensity] = useState<number>(75);
  const [effortMode, setEffortMode] = useState<StudioEffortMode>('normal');
  const compositionMode: CompositionMode = mapEffortToCompositionMode(effortMode);
  const setCompositionMode = (mode: CompositionMode) => {
    setEffortMode(mapCompositionToEffortMode(mode));
  };
  const deepThinking = effortMode === 'deep';
  const liteMode = effortMode === 'lite';
  const [compositionalIntent, setCompositionalIntent] = useState<CompositionalIntentInput>(() =>
    createDefaultCompositionalIntent()
  );
  const [isIntentPanelOpen, setIsIntentPanelOpen] = useState(false);
  const creativeMode = useMemo(
    () => deriveLegacyCreativeModeFromIntent(compositionalIntent),
    [compositionalIntent]
  );
  const [useSearch, setUseSearch] = useState(true);
  const [groundingSources, setGroundingSources] = useState<StudioGroundingSource[]>([
    'cultural_news',
    'web',
    'library',
  ]);
  const [researchDepth, setResearchDepth] = useState<StudioResearchDepth>('quick');
  const [requireCitations, setRequireCitations] = useState(false);
  const [useMaps, setUseMaps] = useState(false);
  const [culturalContextBrief, setCulturalContextBrief] =
    useState<StudioCulturalContextBrief | null>(null);
  const [culturalContextLoading, setCulturalContextLoading] = useState(false);
  const [culturalContextError, setCulturalContextError] = useState<string | null>(null);

  const handleSetSearchGrounding = useCallback((nextEnabled: boolean) => {
    setUseSearch(nextEnabled);
    if (nextEnabled) {
      setUseMaps(false);
      setGroundingSources((prev) => {
        if (prev.includes('combined')) return prev;
        const next = [...prev];
        if (!next.includes('cultural_news')) next.unshift('cultural_news');
        if (!next.includes('web')) next.push('web');
        return next;
      });
    } else {
      setCulturalContextError(null);
    }
  }, []);

  const handleFetchCulturalContext = async () => {
    if (culturalContextLoading) return;
    setCulturalContextLoading(true);
    setCulturalContextError(null);
    if (!useSearch) {
      handleSetSearchGrounding(true);
    }
    try {
      const seedQuery =
        input.trim() ||
        customCoverTitle.trim() ||
        'current contemporary art, architecture, fashion, design, and cultural news';
      const { fetchStudioCulturalNewsContext } = await import('../services/geminiService');
      const brief = await fetchStudioCulturalNewsContext(seedQuery, {
        tone: selectedTone,
      });
      setCulturalContextBrief(brief);
    } catch (err: any) {
      setCulturalContextError(
        err?.message || 'Unable to load current cultural events and news context.'
      );
    } finally {
      setCulturalContextLoading(false);
    }
  };

  const handleWeaveCulturalContextIntoPrompt = () => {
    if (!culturalContextBrief) return;
    const highlightLine =
      culturalContextBrief.highlights.length > 0
        ? `\nKey angles: ${culturalContextBrief.highlights.join(' · ')}`
        : '';
    const snippet = `Current cultural & news context: ${culturalContextBrief.summary}${highlightLine}`;
    setInput((prev) => (prev.trim() ? `${prev.trim()}\n\n${snippet}` : snippet));
  };
  const [selectedTone, setSelectedTone] = useState<ToneTag>(() => (availableToneTags[0] as ToneTag) || 'Cryptic');
  const availableToneTagsRef = useRef<string[]>(availableToneTags);
  availableToneTagsRef.current = availableToneTags;

  useEffect(() => {
    if (availableToneTags.length > 0 && !availableToneTags.includes(selectedTone)) {
      setSelectedTone(availableToneTags[0] as ToneTag);
    }
  }, [availableToneTags, selectedTone]);
  const [driftLevel, setDriftLevel] = useState<number>(72);
  const [promptIndex, setPromptIndex] = useState(0);
  const [rawModeActive, setRawModeActive] = useState(false);

  // Three-Surface Studio Instrument Drawer & Contextual Panel States
  const [isInstrumentDrawerOpen, setIsInstrumentDrawerOpen] = useState(false);
  const [activeContextPanel, setActiveContextPanel] = useState<StudioContextPanelKey | null>(null);
  const [selectedSpecimenIds, setSelectedSpecimenIds] = useState<string[]>([]);
  const [allSpecimens, setAllSpecimens] = useState<SpecimenRecord[]>(() => getLocalSpecimens(uid));
  const [allContinuumZines, setAllContinuumZines] = useState(() => getLocalZines(uid));
  const [activeLenses, setActiveLenses] = useState<StudioLensSelection[]>([
    { id: 'editorial', weight: 0.75 },
  ]);
  const [linguisticSigEnabled, setLinguisticSigEnabled] = useState(true);
  const [tasteGraphEnabled, setTasteGraphEnabled] = useState(false);
  const [aestheticDossierEnabled, setAestheticDossierEnabled] = useState(false);
  const [paletteMaterialityEnabled, setPaletteMaterialityEnabled] = useState(true);
  const [visualGrammarEnabled, setVisualGrammarEnabled] = useState(true);
  const [outputType, setOutputType] = useState<StudioOutputType>('zine');
  const [studioDecisionResult, setStudioDecisionResult] = useState<CalibratedDecisionResult | null>(null);
  const [studioDecisionLoading, setStudioDecisionLoading] = useState(false);
  const [studioDecisionError, setStudioDecisionError] = useState<string | null>(null);
  const [activeStudioWorkbench, setActiveStudioWorkbench] = useState<
    'none' | 'document' | 'deep_research' | 'loom_spec' | 'foundry'
  >('none');
  const [pulledLoomSpecLabel, setPulledLoomSpecLabel] = useState<string | null>(null);
  const [activeFoundryPresetName, setActiveFoundryPresetName] = useState<string>(
    () => resolveActiveFoundryPresetSync(uid).preset.name
  );
  useEffect(() => {
    setActiveFoundryPresetName(resolveActiveFoundryPresetSync(uid).preset.name);
    const onFoundryUpdated = () => {
      setActiveFoundryPresetName(resolveActiveFoundryPresetSync(uid).preset.name);
    };
    window.addEventListener('mimi:foundry-updated', onFoundryUpdated);
    return () => window.removeEventListener('mimi:foundry-updated', onFoundryUpdated);
  }, [uid]);
  const [protocolPresetId, setProtocolPresetId] = useState<string | null>(null);
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [protocolPresets, setProtocolPresets] = useState<StudioProtocolPreset[]>(() =>
    getLocalProtocolPresets(uid)
  );
  const [privacyLevel, setPrivacyLevel] = useState<StudioPrivacyLevel>('private');
  const [memoryWriteback, setMemoryWriteback] = useState<StudioWritebackPolicy>('approval_required');
  const [publishApprovalRequired, setPublishApprovalRequired] = useState(true);
  const [isAddressMenuOpen, setIsAddressMenuOpen] = useState(false);
  const [isTagMenuOpen, setIsTagMenuOpen] = useState(false);
  const [customTopicTags, setCustomTopicTags] = useState<string[]>([]);
  const [customTagInput, setCustomTagInput] = useState('');

  // Progressive Console Drawer & Modal States
  const [isAttachmentMenuOpen, setIsAttachmentMenuOpen] = useState(false);
  const [isUniversalAttachmentOpen, setIsUniversalAttachmentOpen] = useState(false);
  const [isAscensionDrawerOpen, setIsAscensionDrawerOpen] = useState(false);
  const [ascensionSelections, setAscensionSelections] = useState<AscensionReferenceSelection[]>(
    () => getAscensionDrawerSelections(uid)
  );
  const [isMioGatewayOpen, setIsMioGatewayOpen] = useState(false);
  const [isMioTracerOpen, setIsMioTracerOpen] = useState(false);
  const [selectedTraceArtifactId, setSelectedTraceArtifactId] = useState<string>('mio_art_demo');
  const [isVoiceRecorderOpen, setIsVoiceRecorderOpen] = useState(false);
  const [savedVoiceMemoPocketIds, setSavedVoiceMemoPocketIds] = useState<Record<string, string>>({});
  const [savingVoiceMemoToPocketId, setSavingVoiceMemoToPocketId] = useState<string | null>(null);

  const upsertVoiceMemoArtifactInMedia = (memo: CapturedVoiceMemoArtifact) => {
    const memoItem: StudioMediaItem = {
      id: memo.id,
      name: memo.name,
      type: 'audio',
      apertureCategory: 'audio',
      apertureSource: 'voice_recorder',
      role: 'audio_memo',
      data: memo.data,
      mimeType: memo.mimeType,
      url: memo.url,
      transcript: memo.transcript,
      scribeProvenance: memo.provenance,
      permissions: {
        analyze: true,
        publish: true,
        transform: false,
      },
      timestamp: Date.now(),
    };
    setStudioMediaItems((prev) => {
      const idx = prev.findIndex((item) => item.id === memo.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], ...memoItem };
        return next;
      }
      return [...prev, memoItem];
    });
  };

  const inlineDictation = useInlineDictation({
    onTextChange: (nextText) => {
      latestInputRef.current = nextText;
      setInput(nextText);
    },
    onMemoCaptured: (memo) => {
      upsertVoiceMemoArtifactInMedia(memo);
    },
  });

  const handleMicTap = () => {
    setIsAttachmentMenuOpen(false);
    setIsAddressMenuOpen(false);
    setIsTagMenuOpen(false);
    if (inlineDictation.isListening) {
      inlineDictation.stopDictation();
      return;
    }
    const currentComposition =
      promptFieldRef.current?.flush() ?? latestInputRef.current ?? input;
    void inlineDictation.startDictation(currentComposition);
  };

  const handleToggleVoiceMemoAttached = (memo: CapturedVoiceMemoArtifact) => {
    const isAttached = studioMediaItems.some((item) => item.id === memo.id);
    if (isAttached) {
      setStudioMediaItems((prev) => prev.filter((item) => item.id !== memo.id));
    } else {
      upsertVoiceMemoArtifactInMedia(memo);
    }
  };

  const handleSaveVoiceMemoToPocket = async (memo: CapturedVoiceMemoArtifact) => {
    if (!uid || savingVoiceMemoToPocketId === memo.id || savedVoiceMemoPocketIds[memo.id]) return;
    setSavingVoiceMemoToPocketId(memo.id);
    try {
      const pocketId = await addToPocket(
        uid,
        'audio',
        {
          audioUrl: memo.url,
          fileName: memo.name,
          mimeType: memo.mimeType,
          duration: memo.durationSeconds,
          textExcerpt: memo.transcript || 'Recorded Studio voice memo artifact.',
          prompt: memo.transcript || memo.name,
          sourceChamber: 'studio',
          tags: [
            'Voice Memo',
            'Studio Dictation',
            memo.transcriptionStatus === 'verified_model' ? 'Gemini 3.5 Transcribe' : 'Live Dictation',
          ],
        },
        { folderId: 'folder_notes', source: 'user_stated', approvalState: 'approved' }
      );
      setSavedVoiceMemoPocketIds((prev) => ({ ...prev, [memo.id]: pocketId }));
    } catch (err) {
      console.warn('Failed to save voice memo artifact to Pocket:', err);
    } finally {
      setSavingVoiceMemoToPocketId(null);
    }
  };

  const handleDiscardVoiceMemoArtifact = () => {
    const memoId = inlineDictation.capturedMemo?.id;
    if (memoId) {
      setStudioMediaItems((prev) => prev.filter((item) => item.id !== memoId));
    }
    inlineDictation.clearCapturedMemo();
  };

  const ingestFilesThroughAperture = (
    files: FileList | File[],
    source: 'native_picker' | 'camera' | 'aperture_modal' = 'native_picker',
    isFacade: boolean = false
  ) => {
    const fileArray = Array.from(files);
    fileArray.forEach((file) => {
      const normalized = classifyAndNormalizeApertureFile(file);
      if (!normalized.isValid) {
        setValidationError(normalized.validationError || `Unsupported attachment: ${file.name}`);
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        const extracted = extractPureBase64AndMime(result, normalized.resolvedMimeType);
        const itemId = `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const resolvedMime = normalized.resolvedMimeType || extracted.normalizedMimeType || 'application/octet-stream';
        const role: MediaRole = isFacade ? 'facade' : 'plate';

        const newItem: StudioMediaItem = {
          id: itemId,
          name: file.name,
          type: normalized.mediaType,
          apertureCategory: normalized.apertureCategory,
          apertureSource: source,
          role,
          data: extracted.pureBase64 || (result.includes(',') ? result.split(',')[1] : result),
          mimeType: resolvedMime,
          url: result,
          timestamp: Date.now(),
        };

        setStudioMediaItems((prev) => [...prev, newItem]);
        const media: MediaFile = {
          type: normalized.mediaType,
          url: result,
          data: newItem.data,
          mimeType: resolvedMime,
          name: file.name,
          isFacade,
          accessionId: itemId,
        };
        if (isFacade) {
          setFacadeFile(media);
        } else {
          setMediaFiles((prev) => [...prev, media]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleUniversalFileUpload = (files: FileList | File[]) => {
    ingestFilesThroughAperture(files, 'aperture_modal', false);
  };

  const [isPickingFromDrive, setIsPickingFromDrive] = useState(false);
  const [drivePickerStatus, setDrivePickerStatus] = useState<string | null>(null);

  const handlePickFromGoogleDrive = async () => {
    if (isPickingFromDrive) return;
    setIsPickingFromDrive(true);
    setDrivePickerStatus(null);
    try {
      const picked = await openGoogleDrivePicker({
        mode: 'files',
        multiselect: true,
        title: 'Pick Studio references from Google Drive',
      });
      if (picked.length === 0) return;

      const importedFiles: File[] = [];
      const docSnippets: string[] = [];

      for (const item of picked) {
        const asset = await fetchDriveFileAsImportedAsset(item);
        if (asset.file) {
          importedFiles.push(asset.file);
        }
        if (
          asset.textContent &&
          (item.mimeType.startsWith('application/vnd.google-apps.') ||
            asset.mimeType.startsWith('text/'))
        ) {
          const excerpt = asset.textContent.trim().slice(0, 1200);
          if (excerpt) {
            docSnippets.push(`[Drive: ${item.name}]\n${excerpt}`);
          }
        }
      }

      if (importedFiles.length > 0) {
        handleUniversalFileUpload(importedFiles);
      }
      if (docSnippets.length > 0) {
        setInput((prev) => {
          const base = prev.trim();
          const joined = docSnippets.join('\n\n');
          return base ? `${base}\n\n${joined}` : joined;
        });
      }
      setDrivePickerStatus(
        `Attached ${picked.length} ${picked.length === 1 ? 'file' : 'files'} from Google Drive.`
      );
    } catch (err: any) {
      setDrivePickerStatus(err?.message || 'Could not import from Google Drive.');
    } finally {
      setIsPickingFromDrive(false);
    }
  };

  const [isMediaDrawerOpen, setIsMediaDrawerOpen] = useState(false);
  const [isTreatmentsDrawerOpen, setIsTreatmentsDrawerOpen] = useState(false);
  const [isContinuumDrawerOpen, setIsContinuumDrawerOpen] = useState(false);
  const [isAnchorsDrawerOpen, setIsAnchorsDrawerOpen] = useState(false);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [isPreFlightBriefCollapsed, setIsPreFlightBriefCollapsed] = useState(false);
  const [isPocketPickerOpen, setIsPocketPickerOpen] = useState(false);
  const [referencePickerInitialTab, setReferencePickerInitialTab] =
    useState<ReferencePickerInitialTab>('open_desk');
  const { pocketRecords: canonicalPocketRecords, openDeskRecords: canonicalOpenDeskRecords } =
    useDestinationRegistry(uid);
  const [isReferenceTrayOpen, setIsReferenceTrayOpen] = useState(false);
  const [isPreFlightBriefOpen, setIsPreFlightBriefOpen] = useState(false);
  const [isAnchorsTrayOpen, setIsAnchorsTrayOpen] = useState(false);

  // Biosemiotic, Celestial, and Live Market Research Add-on Reading Toggles
  const [enableBiosemiotics, setEnableBiosemiotics] = useState(false);
  const [biosemioticMode, setBiosemioticMode] = useState<BiosemioticMode>('morphological');
  const [isBiosemioticModalOpen, setIsBiosemioticModalOpen] = useState(false);
  const [enableCelestialCalibration, setEnableCelestialCalibration] = useState(true);
  const [enableMarketResearch, setEnableMarketResearch] = useState(false);
  const [marketResearchFocus, setMarketResearchFocus] = useState('');

  // Daily Rotating Starter Sparks (instant curated pool upgraded silently via /api/daily-sparks)
  const [dailyDateKey, setDailyDateKey] = useState<string>(() => getTodayDateKey());
  const [liveDailySparks, setLiveDailySparks] = useState<StudioSparkItem[] | null>(() => {
    const cached = readCachedDailySparks(getTodayDateKey());
    return cached?.sparks ?? null;
  });
  const [dailySparkSources, setDailySparkSources] = useState<StudioSparkSource[]>(() => {
    const cached = readCachedDailySparks(getTodayDateKey());
    return cached?.sources ?? [];
  });
  const [sparkShuffleOffset, setSparkShuffleOffset] = useState(0);

  useEffect(() => {
    const syncDateKey = () => {
      const nextKey = getTodayDateKey();
      setDailyDateKey((prev) => {
        if (prev === nextKey) return prev;
        const cached = readCachedDailySparks(nextKey);
        setLiveDailySparks(cached?.sparks ?? null);
        setDailySparkSources(cached?.sources ?? []);
        setSparkShuffleOffset(0);
        return nextKey;
      });
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') syncDateKey();
    };
    window.addEventListener('focus', syncDateKey);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', syncDateKey);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  useEffect(() => {
    const cached = readCachedDailySparks(dailyDateKey);
    if (cached?.sparks?.length) {
      setLiveDailySparks(cached.sparks);
      setDailySparkSources(cached.sources);
      return;
    }

    const controller = new AbortController();
    fetch(`/api/daily-sparks?date=${encodeURIComponent(dailyDateKey)}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as {
          dateKey?: string;
          source?: string;
          sparks?: StudioSparkItem[];
          sources?: StudioSparkSource[];
        };
      })
      .then((data) => {
        if (!data || data.source !== 'live' || !Array.isArray(data.sparks) || data.sparks.length === 0) {
          return;
        }
        const safeSources = Array.isArray(data.sources)
          ? data.sources.filter(
              (s): s is StudioSparkSource => Boolean(s) && typeof s.url === 'string' && s.url.startsWith('http')
            )
          : [];
        writeCachedDailySparks({
          dateKey: dailyDateKey,
          sparks: data.sparks.slice(0, 4),
          sources: safeSources,
          generatedAt: Date.now(),
        });
        setLiveDailySparks(data.sparks.slice(0, 4));
        setDailySparkSources(safeSources);
      })
      .catch(() => {
        // Silently retain curated daily rotation when offline or live endpoint is unavailable
      });

    return () => controller.abort();
  }, [dailyDateKey]);

  const isShowingLiveDailySparks =
    sparkShuffleOffset === 0 && Boolean(liveDailySparks && liveDailySparks.length > 0);
  const visibleStarterSparks = useMemo(() => {
    if (sparkShuffleOffset === 0 && liveDailySparks && liveDailySparks.length > 0) {
      return liveDailySparks;
    }
    return selectDailyFallbackSparks(dailyDateKey, sparkShuffleOffset);
  }, [dailyDateKey, liveDailySparks, sparkShuffleOffset]);
  const formattedDailySparkDate = useMemo(
    () => formatShortDailyDate(dailyDateKey),
    [dailyDateKey]
  );

  // *Name-Tag Specimen / Marker / Asset Theme / Wardrobe Picker State
  const [isStarTagTrayOpen, setIsStarTagTrayOpen] = useState(false);
  const [starTagFilterKind, setStarTagFilterKind] = useState<
    'all' | 'specimen' | 'wardrobe_garment' | 'semantic_marker' | 'asset_theme'
  >('all');
  const [starTagSearchQuery, setStarTagSearchQuery] = useState('');
  const [starTagCatalog, setStarTagCatalog] = useState<StarTagCatalogItem[]>([]);

  // Active creative direction contexts
  const [activeTreatment, setActiveTreatment] = useState<TreatmentRecipe | null>(initialTreatment);
  const [treatmentExecutionMode, setTreatmentExecutionMode] =
    useState<TreatmentExecutionMode>('generate_then_treat');
  const [treatmentScope, setTreatmentScope] =
    useState<TreatmentStudioScope>('all_visuals');
  const [treatmentSelectedPlates, setTreatmentSelectedPlates] = useState<number[]>([
    1, 2, 3, 4, 5,
  ]);
  const [accountDefaultTreatment, setAccountDefaultTreatment] =
    useState<TreatmentRecipe | null>(() =>
      getAccountDefaultTreatment(uid, CANONICAL_TREATMENT_SETS)
    );
  const [selectedContinuumIds, setSelectedContinuumIds] = useState<string[]>([]);
  const [stagedContinuumBridge, setStagedContinuumBridge] =
    useState<PendingContinuumBridgePayload | null>(null);
  const [sourceZineAttribution, setSourceZineAttribution] =
    useState<ZineSourceAttribution | null>(null);
  const [isLivePromptCustomized, setIsLivePromptCustomized] = useState(false);
  const [isSavingCustomVersion, setIsSavingCustomVersion] = useState(false);
  const [savedCustomVersionNotice, setSavedCustomVersionNotice] = useState<string | null>(null);
  const [savedAttributedPrompt, setSavedAttributedPrompt] = useState<string | null>(null);
  const [savedLocallyAsGuest, setSavedLocallyAsGuest] = useState(false);
  const autoSyncedAttributionKeyRef = useRef<string | null>(null);
  const [continuumBridgeNote, setContinuumBridgeNote] = useState('');
  const [isBridgeNoteOpen, setIsBridgeNoteOpen] = useState(false);
  const [activeAnchorIds, setActiveAnchorIds] = useState<string[]>([]);
  const [activeReferenceBindings, setActiveReferenceBindings] = useState<ReferenceBinding[]>([]);
  const [inspectingReferenceId, setInspectingReferenceId] = useState<string | null>(null);
  const [activeMaterialReferences, setActiveMaterialReferences] = useState<MaterialReference[]>([]);
  const [activeConcordanceReferences, setActiveConcordanceReferences] = useState<UniversalReference[]>([]);
  const [attachedMints, setAttachedMints] = useState<MimiMintCompositionIngredient[]>([]);
  const [isMaterialRefDrawerOpen, setIsMaterialRefDrawerOpen] = useState(false);
  const [wardrobeLibrary, setWardrobeLibrary] = useState<WardrobeItem[]>(() =>
    getLocalWardrobeItems(uid)
  );
  const [savedEditLibrary, setSavedEditLibrary] = useState<EditReport[]>(() =>
    getLocalSavedEdits(uid)
  );
  const [concordanceRefreshTick, setConcordanceRefreshTick] = useState(0);
  const [editionSonicSpec, setEditionSonicSpec] = useState<
    import('../types/sonicSignature').SonicColophonSpec | null
  >(null);
  const [editionPresentation, setEditionPresentation] = useState<EditorialPresentation>(() =>
    loadTailorPresentationDefault(uid)
  );
  const [activeStudioInstrumentPanel, setActiveStudioInstrumentPanel] = useState<
    'sonic' | 'layout' | 'brand' | null
  >(null);

  const wardrobeRefreshInFlightRef = useRef<Set<string>>(new Set());

  const refreshWardrobeAndEditsFromStore = async (
    targetUid: string,
    options?: { localOnly?: boolean }
  ) => {
    if (wardrobeRefreshInFlightRef.current.has(targetUid)) return;
    wardrobeRefreshInFlightRef.current.add(targetUid);
    try {
      const localOnly = Boolean(options?.localOnly);
      const [rawRecords, rawEditRecords, authoredWardrobe, authoredEdits] = await Promise.all([
        workspaceRecords.records(targetUid, 'wardrobe', false),
        workspaceRecords.records(targetUid, 'editReports', false),
        localOnly
          ? Promise.resolve([] as WardrobeItem[])
          : fetchAuthoredCollection<WardrobeItem>(targetUid, 'wardrobe', { emitEvent: false }),
        localOnly
          ? Promise.resolve([] as EditReport[])
          : fetchAuthoredCollection<EditReport>(targetUid, 'editReports', { emitEvent: false }),
      ]);
      const baseWardrobe = rawRecords.length
        ? rawRecords.filter((r) => !r.deleted).map((r) => r.data as WardrobeItem)
        : authoredWardrobe.length
        ? authoredWardrobe
        : localOnly
        ? getLocalWardrobeItems(targetUid)
        : buildDefaultWardrobeItems();
      const observed = new Map<string, string | null>();
      rawRecords.forEach((r) => observed.set(r.id, r.changeId));
      const finalWardrobe = localOnly
        ? baseWardrobe
        : (
            await runWardrobeCuratorialSeedMigration(
              targetUid,
              baseWardrobe,
              buildDefaultWardrobeItems(),
              observed
            )
          ).items;
      setWardrobeLibrary(finalWardrobe);
      const nextEdits = rawEditRecords.length
        ? rawEditRecords.filter((r) => !r.deleted).map((r) => r.data as EditReport)
        : authoredEdits;
      if (nextEdits.length > 0) {
        setSavedEditLibrary(nextEdits);
      } else {
        setSavedEditLibrary(getLocalSavedEdits(targetUid));
      }
      refreshStarTagCatalog(finalWardrobe);
      setConcordanceRefreshTick((t) => t + 1);
    } catch {
      const fallback = getLocalWardrobeItems(targetUid);
      setWardrobeLibrary(fallback);
      setSavedEditLibrary(getLocalSavedEdits(targetUid));
      refreshStarTagCatalog(fallback);
    } finally {
      wardrobeRefreshInFlightRef.current.delete(targetUid);
    }
  };

  useEffect(() => {
    setEditionPresentation(loadTailorPresentationDefault(uid));
    setWardrobeLibrary(getLocalWardrobeItems(uid));
    setSavedEditLibrary(getLocalSavedEdits(uid));
    setConcordanceRefreshTick((t) => t + 1);
    if (isSafeBootMode() || isConstrainedMobileBrowser()) return;
    const timer = window.setTimeout(() => {
      void refreshWardrobeAndEditsFromStore(uid, { localOnly: true });
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [uid]);

  useEffect(() => {
    const handleTailorPresentationUpdate = (event: Event) => {
      const custom = event as CustomEvent<{
        ownerId?: string;
        presentation?: EditorialPresentation;
      }>;
      if (custom.detail?.ownerId && custom.detail.ownerId !== uid) return;
      const nextDefault = custom.detail?.presentation || loadTailorPresentationDefault(uid);
      setEditionPresentation((prev) =>
        prev.source === 'studio-override' ? prev : nextDefault
      );
    };
    window.addEventListener(
      MIMI_TAILOR_PRESENTATION_UPDATED_EVENT,
      handleTailorPresentationUpdate
    );
    return () =>
      window.removeEventListener(
        MIMI_TAILOR_PRESENTATION_UPDATED_EVENT,
        handleTailorPresentationUpdate
      );
  }, [uid]);

  useEffect(() => {
    const applyRoutePayload = (payload: StudioQueryRoutePayload | null) => {
      if (!payload || payload.uid !== uid) return;
      if (payload.bindings.length > 0) {
        setActiveReferenceBindings((prev) => {
          const next = [...prev];
          for (const b of payload.bindings) {
            if (!next.some((existing) => existing.sourceObjectId === b.sourceObjectId)) {
              next.push(b);
            }
          }
          return next;
        });
      }
      if (payload.universalRefs.length > 0) {
        setActiveConcordanceReferences((prev) => {
          const next = [...prev];
          for (const ref of payload.universalRefs) {
            if (!next.some((existing) => existing.sourceId === ref.sourceId && existing.sourceType === ref.sourceType)) {
              next.push(ref);
            }
          }
          return next;
        });
      }
      setConcordanceRefreshTick((t) => t + 1);
    };

    applyRoutePayload(consumePendingStudioQueryRoute(uid));

    const handleStudioRouteEvent = (event: Event) => {
      const custom = event as CustomEvent<StudioQueryRoutePayload>;
      applyRoutePayload(custom.detail || null);
      // Clear pending sessionStorage copy so it isn't double-consumed on remount
      consumePendingStudioQueryRoute(uid);
    };
    window.addEventListener(MIMI_QUERY_ROUTE_TO_STUDIO_EVENT, handleStudioRouteEvent);
    return () => window.removeEventListener(MIMI_QUERY_ROUTE_TO_STUDIO_EVENT, handleStudioRouteEvent);
  }, [uid]);

  useEffect(() => {
    const onDensityChanged = (event: Event) => {
      const next = (event as CustomEvent<StudioWorkspaceDensity>).detail;
      if (next === 'quiet' || next === 'atelier') {
        setWorkspaceDensity(next);
      }
    };
    window.addEventListener(STUDIO_DENSITY_CHANGED_EVENT, onDensityChanged);
    return () => window.removeEventListener(STUDIO_DENSITY_CHANGED_EVENT, onDensityChanged);
  }, []);

  const handleSetWorkspaceDensity = (next: StudioWorkspaceDensity) => {
    setWorkspaceDensity(next);
    saveStudioWorkspaceDensity(next);
  };

  const applyFortuneSeedToComposer = (seed: {
    prompt: string;
    suggestedTone?: string;
    coverSubtitleHint?: string;
  }) => {
    setInput(seed.prompt);
    latestInputRef.current = seed.prompt;
    if (seed.coverSubtitleHint) {
      setCustomCoverSubtitle(seed.coverSubtitleHint);
    }
    if (seed.suggestedTone && availableToneTags.includes(seed.suggestedTone)) {
      setSelectedTone(seed.suggestedTone as ToneTag);
    }
    setIsPromptHighlighted(true);
    window.setTimeout(() => setIsPromptHighlighted(false), 1800);
  };

  const handleSeedFromFortuneSlip = (reading: FortuneSlipReading) => {
    applyFortuneSeedToComposer({
      prompt: reading.editorialSeed,
      suggestedTone: reading.suggestedTone,
      coverSubtitleHint: reading.coverSubtitleHint,
    });
    setIsFortuneRitualOpen(false);
  };

  useEffect(() => {
    const pendingSeed = consumePendingFortuneSeed();
    if (!pendingSeed) return;
    applyFortuneSeedToComposer(pendingSeed);
  }, [uid]);

  useEffect(() => {
    if (isMaterialRefDrawerOpen || isReceiptOpen) {
      setWardrobeLibrary(getLocalWardrobeItems(uid));
      setSavedEditLibrary(getLocalSavedEdits(uid));
      setConcordanceRefreshTick((t) => t + 1);
      void refreshWardrobeAndEditsFromStore(uid);
    }
  }, [isMaterialRefDrawerOpen, isReceiptOpen, uid]);

  useEffect(() => {
    const targetUserId = user?.uid || 'guest';
    const sig = loadSonicSignature(targetUserId);
    const storedMode = sig.perZineModes?.studio_draft || 'query_curated';
    const resolved = resolveEditionSonicColophon({
      userId: targetUserId,
      zineId: 'studio_draft',
      modeOverride: storedMode,
      preCompositionNotes: sig.perZineNotes?.studio_draft || '',
    });
    setEditionSonicSpec(resolved);
    setAscensionSelections(getAscensionDrawerSelections(uid));
  }, [user?.uid, uid]);

  useEffect(() => {
    if (initialTreatment) {
      setActiveTreatment(initialTreatment);
      if (initialTreatment.generationBehavior) {
        setTreatmentExecutionMode(initialTreatment.generationBehavior);
      }
      if (initialTreatment.studioScope) {
        setTreatmentScope(initialTreatment.studioScope);
      }
      onConsumeInitialTreatment?.();
    }
  }, [initialTreatment, onConsumeInitialTreatment]);

  useEffect(() => {
    setAccountDefaultTreatment(
      getAccountDefaultTreatment(uid, CANONICAL_TREATMENT_SETS)
    );
    if (isTreatmentsDrawerOpen && !isSafeBootMode()) {
      void fetchCompleteTreatmentRecipes(uid)
        .then(() => {
          setAccountDefaultTreatment(
            getAccountDefaultTreatment(uid, CANONICAL_TREATMENT_SETS)
          );
          refreshStarTagCatalog();
        })
        .catch(() => {});
    }
  }, [uid, isTreatmentsDrawerOpen]);

  // Studio POV Inline Anchor Replacement & Creation State
  const [inlineNewAnchorLabel, setInlineNewAnchorLabel] = useState('');
  const [inlineNewAnchorType, setInlineNewAnchorType] = useState<AnchorType>('mood');
  const [inlineReplacingId, setInlineReplacingId] = useState<string | null>(null);
  const [inlineReplaceLabel, setInlineReplaceLabel] = useState('');
  const [inlineReplaceType, setInlineReplaceType] = useState<AnchorType>('mood');
  const hasInitializedAnchorsRef = useRef(false);

  // Active Taste Version & Approved Anchors
  const [activeTasteVersion, setActiveTasteVersion] = useState<TasteProfileVersion | null>(
    null
  );
  const [approvedAnchors, setApprovedAnchors] = useState<Anchor[]>([]);
  const [palimpsestEdictState, setPalimpsestEdictState] = useState(() =>
    loadPersistedEdictPalimpsest()
  );

  useEffect(() => {
    const handleEdictVersionChanged = () => {
      setPalimpsestEdictState(loadPersistedEdictPalimpsest());
    };
    window.addEventListener('mimi:edict-version-changed', handleEdictVersionChanged);
    return () => {
      window.removeEventListener('mimi:edict-version-changed', handleEdictVersionChanged);
    };
  }, []);

  // Studio Tailor Profile Guide (Personal Taste + Lens Weight + Semiotic Currency + Electable Brand Likeness)
  const [tailorGuideState, setTailorGuideState] = useState<{
    enabled: boolean;
    applyToText: boolean;
    applyToSuggestions: boolean;
    applyToImages: boolean;
    applyBrandLikeness: boolean;
    weight: number;
    semioticCulturalCurrency: 'contemporary' | 'balanced' | 'archival';
    semioticGuidanceCue: string;
  }>(() => {
    try {
      const raw = localStorage.getItem('mimi_studio_tailor_guide_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          enabled: parsed.enabled ?? true,
          applyToText: parsed.applyToText ?? true,
          applyToSuggestions: parsed.applyToSuggestions ?? true,
          applyToImages: parsed.applyToImages ?? true,
          applyBrandLikeness: parsed.applyBrandLikeness ?? false,
          weight: typeof parsed.weight === 'number' ? Math.max(0.1, Math.min(1, parsed.weight)) : 0.5,
          semioticCulturalCurrency:
            parsed.semioticCulturalCurrency === 'archival' || parsed.semioticCulturalCurrency === 'balanced'
              ? parsed.semioticCulturalCurrency
              : 'contemporary',
          semioticGuidanceCue: typeof parsed.semioticGuidanceCue === 'string' ? parsed.semioticGuidanceCue : '',
        };
      }
    } catch {}
    return {
      enabled: true,
      applyToText: true,
      applyToSuggestions: true,
      applyToImages: true,
      applyBrandLikeness: false,
      weight: 0.5,
      semioticCulturalCurrency: 'contemporary',
      semioticGuidanceCue: '',
    };
  });
  const [isTailorGuideExpanded, setIsTailorGuideExpanded] = useState(false);

  const updateTailorGuideState = (
    updater: (prev: typeof tailorGuideState) => typeof tailorGuideState
  ) => {
    setTailorGuideState((prev) => {
      const next = updater(prev);
      try {
        localStorage.setItem('mimi_studio_tailor_guide_v1', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  // Resolve configured Brand Identity (Tailor Axis 10) for electable Studio Brand Likeness toggle
  const resolvedBrandIdentity = useMemo(() => {
    const fromVersion = activeTasteVersion?.calibration?.brandIdentity;
    if (fromVersion?.brandName) return fromVersion;
    try {
      const brandName = localStorage.getItem('mimi_brand_name') || 'STUDIO NOUS';
      return {
        brandName,
        brandThesis: localStorage.getItem('mimi_brand_tagline') || '',
        primarySwatch: localStorage.getItem('mimi_brand_primary') || '#1C1917',
        accentSwatch: localStorage.getItem('mimi_brand_accent') || '#109E6C',
        typographySystem:
          localStorage.getItem('mimi_brand_typography') ||
          'Editorial Serif & Indexical Mono',
        houseRules: localStorage.getItem('mimi_brand_rules') || '',
      };
    } catch {
      return { brandName: 'STUDIO NOUS' };
    }
  }, [activeTasteVersion]);

  // Session-only Aura & Chromatic Theme overrides (ephemeral — never mutates persistent Tailor or Brand profiles)
  const [availableChromaticThemes, setAvailableChromaticThemes] = useState<CustomChromaticTheme[]>(
    () => listCustomChromaticThemes(uid)
  );
  const [sessionAuraOverride, setSessionAuraOverride] = useState<string>('');
  const [sessionChromaticThemeId, setSessionChromaticThemeId] = useState<string>('');
  const [sessionChromaticAdherence, setSessionChromaticAdherence] =
    useState<ChromaticAdherenceMode>('interpretive');
  const [sessionApplyBrandKitAssets, setSessionApplyBrandKitAssets] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    let themeHydrationTimer: number | null = null;
    setAvailableChromaticThemes(listCustomChromaticThemes(uid));
    if (!isSafeBootMode()) {
      const runThemeHydration = () => {
        hydrateCustomChromaticThemes(uid)
          .then((loaded) => {
            if (active) setAvailableChromaticThemes(loaded);
          })
          .catch(() => {});
      };
      if (isConstrainedMobileBrowser()) {
        themeHydrationTimer = window.setTimeout(() => {
          if (active) runThemeHydration();
        }, 2800);
      } else {
        runThemeHydration();
      }
    }
    const onThemesUpdated = () => {
      setAvailableChromaticThemes(listCustomChromaticThemes(uid));
    };
    window.addEventListener(MIMI_CHROMATIC_THEMES_UPDATED_EVENT, onThemesUpdated);
    return () => {
      active = false;
      if (themeHydrationTimer !== null) {
        window.clearTimeout(themeHydrationTimer);
      }
      window.removeEventListener(MIMI_CHROMATIC_THEMES_UPDATED_EVENT, onThemesUpdated);
    };
  }, [uid]);

  const resolvedSessionTheme = useMemo(
    () =>
      sessionChromaticThemeId
        ? availableChromaticThemes.find((t) => t.id === sessionChromaticThemeId) || null
        : null,
    [availableChromaticThemes, sessionChromaticThemeId]
  );

  const activeSessionOverrides: TailorSessionOverrides | null = useMemo(() => {
    if (rawModeActive) return null;
    const auraNote = sessionAuraOverride.trim();
    if (!auraNote && !resolvedSessionTheme) return null;
    return {
      ...(auraNote ? { sessionAura: auraNote } : {}),
      ...(resolvedSessionTheme
        ? {
            sessionChromaticThemeRef: createChromaticThemeRef(
              resolvedSessionTheme,
              sessionChromaticAdherence
            ),
            resolvedSessionTheme,
          }
        : {}),
    };
  }, [rawModeActive, sessionAuraOverride, resolvedSessionTheme, sessionChromaticAdherence]);

  const resolvedPersonalChromaticTheme = useMemo(
    () =>
      resolveChromaticThemeRef(uid, activeTasteVersion?.calibration?.chromatics?.activeThemeRef),
    [uid, activeTasteVersion, availableChromaticThemes]
  );

  const resolvedBrandChromaticTheme = useMemo(
    () =>
      resolveChromaticThemeRef(
        uid,
        activeTasteVersion?.calibration?.brandIdentity?.chromaticThemeRef ||
          resolvedBrandIdentity.chromaticThemeRef
      ),
    [uid, activeTasteVersion, resolvedBrandIdentity, availableChromaticThemes]
  );

  const resolvedTailorGuide: TailorStudioGuideConfig | null = activeTasteVersion
    ? {
        enabled: rawModeActive ? false : tailorGuideState.enabled,
        applyToText: rawModeActive ? false : tailorGuideState.applyToText,
        applyToSuggestions: rawModeActive ? false : tailorGuideState.applyToSuggestions,
        applyToImages: rawModeActive ? false : tailorGuideState.applyToImages,
        applyBrandLikeness: rawModeActive ? false : tailorGuideState.applyBrandLikeness,
        applyBrandKitAssets: rawModeActive ? false : sessionApplyBrandKitAssets,
        weight: tailorGuideState.weight,
        semioticCulturalCurrency: tailorGuideState.semioticCulturalCurrency,
        semioticGuidanceCue: tailorGuideState.semioticGuidanceCue,
        activeVersionNumber: activeTasteVersion.versionNumber,
        styleDna:
          activeTasteVersion.styleDna || compileStyleDna(activeTasteVersion.calibration),
        calibration: {
          ...activeTasteVersion.calibration,
          brandIdentity:
            activeTasteVersion.calibration.brandIdentity || resolvedBrandIdentity,
        },
        resolvedPersonalChromaticTheme,
        resolvedBrandChromaticTheme,
        sessionOverrides: activeSessionOverrides,
      }
    : (tailorGuideState.applyBrandLikeness ||
        Boolean(activeSessionOverrides) ||
        Boolean(tailorGuideState.semioticGuidanceCue.trim()) ||
        tailorGuideState.semioticCulturalCurrency !== 'balanced') &&
      !rawModeActive
    ? {
        enabled: false,
        applyToText: false,
        applyToSuggestions: false,
        applyToImages: false,
        applyBrandLikeness: tailorGuideState.applyBrandLikeness,
        applyBrandKitAssets: sessionApplyBrandKitAssets,
        weight: tailorGuideState.weight,
        semioticCulturalCurrency: tailorGuideState.semioticCulturalCurrency,
        semioticGuidanceCue: tailorGuideState.semioticGuidanceCue,
        calibration: {
          visualVocabulary: [],
          materiality: [],
          narrativeRegister: [],
          culturalLineage: [],
          creativeBoundaries: [],
          chromatics: {
            favoriteColors: [],
            rejectedColors: [],
          },
          composition: {
            typography: 'Editorial Serif & Indexical Mono',
            spacing: 'generous',
            symmetry: 'asymmetric',
            density: 'airy',
            imageToTextRatio: '40/60',
          },
          brandIdentity: resolvedBrandIdentity,
        },
        resolvedBrandChromaticTheme,
        sessionOverrides: activeSessionOverrides,
      }
    : null;

  const brandLikenessState = useMemo(
    () =>
      resolveBrandLikenessOverlay({
        rawModeActive,
        brandLikeness: tailorGuideState.applyBrandLikeness,
        tailorGuide: resolvedTailorGuide,
        fallbackIdentity: resolvedBrandIdentity,
      }),
    [rawModeActive, tailorGuideState.applyBrandLikeness, resolvedTailorGuide, resolvedBrandIdentity]
  );

  const [isSparkLoading, setIsSparkLoading] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isTasksLoading, setIsTasksLoading] = useState(false);
  const [tasks, setTasks] = useState<TaskIntelligenceItem[]>([]);
  const [showToolbarGuide, setShowToolbarGuide] = useState(false);
  const [isStudioToolsExpanded, setIsStudioToolsExpanded] = useState(false);
  const [analyzingIndex, setAnalyzingIndex] = useState<number | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [pendingLiftCheckpoint, setPendingLiftCheckpoint] =
    useState<EditorialCheckpointSpec | null>(null);

  // Phase 2: Studio Selective Inheritance, Verified Doll Passport Conditioning & Pre-Gen Plate Bindings
  const [studioDolls, setStudioDolls] = useState<DollRecord[]>(() => getLocalDolls(uid));
  const [inheritedEnclosureState, setInheritedEnclosureState] =
    useState<StudioInheritedEnclosureState | null>(null);
  const [standaloneDollBinding, setStandaloneDollBinding] =
    useState<VerifiedDollConditioningBinding | null>(null);
  const [standalonePlateBindings, setStandalonePlateBindings] = useState<StudioPlateBinding[]>(() =>
    createDefaultPlateBindings()
  );
  const [autoRevealImagesOnOpen, setAutoRevealImagesOnOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.localStorage) return true;
    const saved = window.localStorage.getItem('mimi_oracle_auto_reveal_v1');
    return saved === null ? true : saved !== 'false';
  });
  const handleToggleAutoRevealImagesOnOpen = (enabled: boolean) => {
    setAutoRevealImagesOnOpen(enabled);
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem('mimi_oracle_auto_reveal_v1', enabled ? 'true' : 'false');
      } catch {
        // Ignore storage errors
      }
    }
  };
  const [autoAddUploadsToPassport, setAutoAddUploadsToPassport] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.localStorage) return true;
    const saved = window.localStorage.getItem('mimi_studio_auto_add_passport_v1');
    return saved === null ? true : saved !== 'false';
  });
  const handleToggleAutoAddUploadsToPassport = (enabled: boolean) => {
    setAutoAddUploadsToPassport(enabled);
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(
          'mimi_studio_auto_add_passport_v1',
          enabled ? 'true' : 'false'
        );
      } catch {
        // Ignore storage errors
      }
    }
  };
  const [autoCreateDollsFromMentions, setAutoCreateDollsFromMentions] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.localStorage) return true;
    const saved = window.localStorage.getItem('mimi_studio_auto_doll_mentions_v1');
    return saved === null ? true : saved !== 'false';
  });
  const handleToggleAutoCreateDollsFromMentions = (enabled: boolean) => {
    setAutoCreateDollsFromMentions(enabled);
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(
          'mimi_studio_auto_doll_mentions_v1',
          enabled ? 'true' : 'false'
        );
      } catch {
        // Ignore storage errors
      }
    }
  };

  const availableStudioTreatments = useMemo(() => {
    const saved = getLocalTreatmentRecipes(uid).filter((r) => r.status !== 'archived');
    const custom = saved.filter((r) => !CANONICAL_TREATMENT_SETS.some((c) => c.id === r.id));
    return [...custom, ...CANONICAL_TREATMENT_SETS];
  }, [uid, activeTreatment]);

  const effectivePlateWardrobeCues = useMemo<MonographEnclosureWardrobeCue[]>(() => {
    const seen = new Set<string>();
    const cues: MonographEnclosureWardrobeCue[] = [];
    const pushCue = (cue: MonographEnclosureWardrobeCue) => {
      const id = String(cue.id || '').trim();
      if (!id || seen.has(id)) return;
      seen.add(id);
      cues.push(cue);
    };

    if (inheritedEnclosureState && inheritedEnclosureState.layers.wardrobe) {
      for (const cue of inheritedEnclosureState.handoff.wardrobeCues || []) {
        pushCue(cue);
      }
    }

    for (const ref of activeMaterialReferences) {
      if (ref.sourceType !== 'wardrobe_item') continue;
      const matched = wardrobeLibrary.find((w) => w.id === ref.sourceId);
      if (matched) {
        pushCue({
          id: matched.id,
          label: matched.brandOrMaker ? `${matched.title} · ${matched.brandOrMaker}` : matched.title,
          materialNote:
            [matched.materials, matched.silhouette, matched.color].filter(Boolean).join(' · ') ||
            undefined,
        });
      } else if (ref.aliasToken) {
        pushCue({
          id: ref.sourceId,
          label: ref.aliasToken,
        });
      }
    }

    for (const item of wardrobeLibrary) {
      pushCue({
        id: item.id,
        label: item.brandOrMaker ? `${item.title} · ${item.brandOrMaker}` : item.title,
        materialNote:
          [item.materials, item.silhouette, item.color].filter(Boolean).join(' · ') || undefined,
      });
    }

    return cues;
  }, [inheritedEnclosureState, activeMaterialReferences, wardrobeLibrary]);

  useEffect(() => {
    let cancelled = false;
    let dollsHydrationTimer: number | null = null;
    if (isSafeBootMode()) return;

    const runDollsHydration = () => {
      void fetchCompleteDolls(uid)
        .then((records) => {
          if (cancelled) return;
          setStudioDolls(records);
          if (records.length > 0) {
            const defaultResolved = resolveVerifiedDollConditioning(
              records[0],
              records[0].activeManifestationId || null
            );
            setStandaloneDollBinding((prev) => prev || defaultResolved);
            if (defaultResolved) {
              setStandalonePlateBindings((prev) => {
                const alreadyHasSubjectMeta = prev.some(
                  (pb) =>
                    Boolean(pb.subjectDollId) ||
                    (Array.isArray(pb.subjectRefs) && pb.subjectRefs.length > 0)
                );
                if (alreadyHasSubjectMeta) return prev;
                return prev.map((pb) => ({
                  ...pb,
                  ...buildPlateBindingSubjectPatch([defaultResolved], pb.includeSubject),
                }));
              });
            }
            setInheritedEnclosureState((prev) => {
              if (!prev || prev.dollBinding?.isVerifiedImageBound) return prev;
              const preferred =
                (prev.handoff.preferredDollId
                  ? records.find((d) => d.id === prev.handoff.preferredDollId)
                  : undefined) || records[0];
              const resolved = resolveVerifiedDollConditioning(
                preferred,
                prev.handoff.preferredManifestationId || preferred?.activeManifestationId || null
              );
              if (!resolved) return prev;
              return {
                ...prev,
                dollBinding: resolved,
                layers: {
                  ...prev.layers,
                  subject: prev.layers.subject || resolved.isVerifiedImageBound,
                },
                plateBindings: prev.plateBindings.map((pb) => {
                  if (Array.isArray(pb.subjectRefs) && pb.subjectRefs.length > 0) {
                    return pb;
                  }
                  const nextInclude =
                    pb.slot !== 'conclusion'
                      ? pb.includeSubject || resolved.isVerifiedImageBound
                      : pb.includeSubject;
                  return {
                    ...pb,
                    ...buildPlateBindingSubjectPatch([resolved], nextInclude),
                  };
                }),
              };
            });
          }
        })
        .catch(() => {});
    };

    if (isConstrainedMobileBrowser()) {
      dollsHydrationTimer = window.setTimeout(() => {
        if (!cancelled) runDollsHydration();
      }, 3200);
    } else {
      runDollsHydration();
    }

    const handleCabinetUpdated = () => {
      if (!cancelled) {
        setStudioDolls(getLocalDolls(uid));
      }
    };
    window.addEventListener(DOLL_CABINET_UPDATED_EVENT, handleCabinetUpdated);

    return () => {
      cancelled = true;
      window.removeEventListener(DOLL_CABINET_UPDATED_EVENT, handleCabinetUpdated);
      if (dollsHydrationTimer !== null) {
        window.clearTimeout(dollsHydrationTimer);
      }
    };
  }, [uid]);

  const compiledInheritance = useMemo(
    () =>
      compileStudioInheritanceDirectives({
        inheritanceState: inheritedEnclosureState,
        standalonePlateBindings,
        standaloneDollBinding,
        availableDolls: studioDolls,
        activeTreatment: activeTreatment || accountDefaultTreatment,
      }),
    [
      inheritedEnclosureState,
      standalonePlateBindings,
      standaloneDollBinding,
      studioDolls,
      activeTreatment,
      accountDefaultTreatment,
    ]
  );

  const hydrateEnclosureHandoff = (handoff: MonographEnclosureHandoffPayload) => {
    const dollsNow = studioDolls.length > 0 ? studioDolls : getLocalDolls(uid);
    const nextState = createInitialInheritanceState({
      handoff,
      dolls: dollsNow,
      availableTreatments: availableStudioTreatments,
    });
    setInheritedEnclosureState(nextState);
    if (nextState.handoff.promptSeed) {
      setInput(nextState.handoff.promptSeed);
    }
    if (handoff.mode === 'fork_edition' && handoff.forkedDraftTitle) {
      setCustomCoverTitle((prev) => prev || handoff.forkedDraftTitle || '');
    }
    if (nextState.layers.treatment && handoff.treatmentRecipeIds.length > 0) {
      const matchedRecipe = availableStudioTreatments.find(
        (t) => t.id === handoff.treatmentRecipeIds[0]
      );
      if (matchedRecipe) {
        setActiveTreatment(matchedRecipe);
      }
    }
  };

  const handleToggleInheritedLayer = (layer: StudioInheritanceLayerKey) => {
    setInheritedEnclosureState((prev) => {
      if (!prev) return prev;
      const nextEnabled = !prev.layers[layer];
      if (layer === 'treatment') {
        if (nextEnabled && prev.handoff.treatmentRecipeIds.length > 0) {
          const matched = availableStudioTreatments.find(
            (t) => t.id === prev.handoff.treatmentRecipeIds[0]
          );
          if (matched) setActiveTreatment(matched);
        } else if (!nextEnabled && activeTreatment && prev.handoff.treatmentRecipeIds.includes(activeTreatment.id)) {
          setActiveTreatment(null);
        }
      }
      return {
        ...prev,
        layers: {
          ...prev.layers,
          [layer]: nextEnabled,
        },
        plateBindings: prev.plateBindings.map((pb) => {
          if (layer === 'subject') {
            return {
              ...pb,
              includeSubject: nextEnabled ? pb.slot !== 'conclusion' : false,
            };
          }
          if (layer === 'treatment') {
            return {
              ...pb,
              treatmentMode: nextEnabled ? 'inherit' : 'none',
            };
          }
          if (layer === 'wardrobe' && !nextEnabled) {
            return {
              ...pb,
              wardrobeCueId: undefined,
              wardrobeLabel: undefined,
            };
          }
          return pb;
        }),
      };
    });
  };

  const handleSelectInheritedDoll = (dollId: string, manifestationId?: string | null) => {
    if (!dollId) {
      if (inheritedEnclosureState) {
        setInheritedEnclosureState((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            dollBinding: null,
            layers: {
              ...prev.layers,
              subject: false,
            },
            plateBindings: prev.plateBindings.map((pb) => ({
              ...pb,
              ...buildPlateBindingSubjectPatch([], false),
            })),
          };
        });
      } else {
        setStandaloneDollBinding(null);
        setStandalonePlateBindings((prev) =>
          prev.map((pb) => ({
            ...pb,
            ...buildPlateBindingSubjectPatch([], false),
          }))
        );
      }
      return;
    }

    const matched = studioDolls.find((d) => d.id === dollId) || null;
    const resolved = resolveVerifiedDollConditioning(matched, manifestationId || null);

    if (inheritedEnclosureState) {
      setInheritedEnclosureState((prev) => {
        if (!prev) return prev;
        const prevDefaultDollId = prev.dollBinding?.dollId;
        return {
          ...prev,
          dollBinding: resolved,
          layers: {
            ...prev.layers,
            subject: true,
          },
          plateBindings: prev.plateBindings.map((pb) => {
            const existingRefs = Array.isArray(pb.subjectRefs) ? pb.subjectRefs : [];
            const isCustomMultiOrDifferent =
              existingRefs.length > 1 ||
              (existingRefs.length === 1 &&
                prevDefaultDollId &&
                existingRefs[0].dollId !== prevDefaultDollId);
            if (isCustomMultiOrDifferent) return pb;
            return {
              ...pb,
              ...buildPlateBindingSubjectPatch(resolved ? [resolved] : [], pb.includeSubject),
            };
          }),
        };
      });
    } else {
      const prevDefaultDollId = standaloneDollBinding?.dollId;
      setStandaloneDollBinding(resolved);
      setStandalonePlateBindings((prev) => {
        const hasAnyEnabled = prev.some((pb) => pb.includeSubject);
        return prev.map((pb) => {
          const existingRefs = Array.isArray(pb.subjectRefs) ? pb.subjectRefs : [];
          const isCustomMultiOrDifferent =
            existingRefs.length > 1 ||
            (existingRefs.length === 1 &&
              prevDefaultDollId &&
              existingRefs[0].dollId !== prevDefaultDollId);
          if (isCustomMultiOrDifferent) return pb;
          const nextInclude = hasAnyEnabled
            ? pb.includeSubject
            : Boolean(resolved) && pb.slot !== 'conclusion';
          return {
            ...pb,
            ...buildPlateBindingSubjectPatch(resolved ? [resolved] : [], nextInclude),
          };
        });
      });
    }
  };

  const handleUploadConditioningPortrait = (dataUrl: string, fileName: string) => {
    const baseDoll = inheritedEnclosureState?.dollBinding
      ? studioDolls.find((d) => d.id === inheritedEnclosureState.dollBinding?.dollId) || null
      : standaloneDollBinding
      ? studioDolls.find((d) => d.id === standaloneDollBinding.dollId) || null
      : studioDolls[0] || null;

    const applyBindingToStudio = (finalBinding: VerifiedDollConditioningBinding | null) => {
      if (inheritedEnclosureState) {
        setInheritedEnclosureState((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            dollBinding: finalBinding,
            layers: {
              ...prev.layers,
              subject: true,
            },
            plateBindings: prev.plateBindings.map((pb) => {
              const existingRefs = Array.isArray(pb.subjectRefs) ? pb.subjectRefs : [];
              if (existingRefs.length > 1) return pb;
              const nextInclude = pb.slot !== 'conclusion' ? true : pb.includeSubject;
              return {
                ...pb,
                ...buildPlateBindingSubjectPatch(finalBinding ? [finalBinding] : [], nextInclude),
              };
            }),
          };
        });
      } else {
        setStandaloneDollBinding(finalBinding);
        setStandalonePlateBindings((prev) => {
          const hasAnyEnabled = prev.some((pb) => pb.includeSubject);
          return prev.map((pb) => {
            const existingRefs = Array.isArray(pb.subjectRefs) ? pb.subjectRefs : [];
            if (existingRefs.length > 1) return pb;
            const nextInclude = hasAnyEnabled
              ? pb.includeSubject
              : Boolean(finalBinding) && pb.slot !== 'conclusion';
            return {
              ...pb,
              ...buildPlateBindingSubjectPatch(finalBinding ? [finalBinding] : [], nextInclude),
            };
          });
        });
      }
    };

    const resolvedImmediate = resolveVerifiedDollConditioning(
      baseDoll,
      inheritedEnclosureState?.dollBinding?.manifestationId ||
        standaloneDollBinding?.manifestationId ||
        null,
      dataUrl
    );
    const immediateBinding: VerifiedDollConditioningBinding | null = resolvedImmediate
      ? {
          ...resolvedImmediate,
          reason: `Verified raster portrait "${fileName}" bound for private Studio visual conditioning (allowPublication=false).`,
        }
      : null;
    applyBindingToStudio(immediateBinding);

    if (autoAddUploadsToPassport) {
      try {
        const attached = attachUploadedImageToDollPassport({
          dataUrl,
          fileName,
          uid,
          targetDoll: baseDoll,
          editionSlug: inheritedEnclosureState?.handoff.sourceEditionSlug,
          editionTitle:
            inheritedEnclosureState?.handoff.sourceEditionTitle || customCoverTitle.trim() || undefined,
        });
        void saveCompleteDoll(uid, attached.doll)
          .then((updatedList) => {
            setStudioDolls(updatedList);
            const persistedBinding = resolveVerifiedDollConditioning(
              attached.doll,
              attached.manifestation.id,
              dataUrl
            );
            if (persistedBinding) {
              applyBindingToStudio({
                ...persistedBinding,
                reason: attached.createdNewDoll
                  ? `Auto-created Doll Passport "${attached.doll.name}" from uploaded portrait "${fileName}" (private-by-default).`
                  : `Saved "${attached.manifestation.label}" onto ${attached.doll.name} Doll Passport (private-by-default).`,
              });
            }
          })
          .catch(() => {
            // Keep immediate in-memory conditioning binding active if storage fails
          });
      } catch {
        // Keep immediate in-memory conditioning binding active
      }
    }
  };

  const excludedNonDollMentionTokens = useMemo(() => {
    const tokens: string[] = [];
    for (const w of wardrobeLibrary) {
      tokens.push(buildWardrobeAlias(w), w.title);
    }
    for (const ed of savedEditLibrary) {
      tokens.push(buildEditAlias(ed), ed.title);
    }
    for (const sp of allSpecimens) {
      if (sp.starTag) tokens.push(sp.starTag);
      tokens.push(sp.title);
    }
    for (const anc of approvedAnchors) {
      tokens.push(anc.label);
    }
    for (const z of allContinuumZines) {
      if (z.slug) tokens.push(z.slug);
      tokens.push(z.title);
    }
    for (const p of getLocalPocket(uid).slice(0, 24)) {
      const t =
        p.content?.plateHeadline ||
        p.content?.zineTitle ||
        p.content?.scriptHeadline ||
        p.content?.metaphor;
      if (t) tokens.push(t);
    }
    return tokens;
  }, [uid, wardrobeLibrary, savedEditLibrary, allSpecimens, approvedAnchors, allContinuumZines]);

  const activePlateBindingsList = inheritedEnclosureState
    ? inheritedEnclosureState.plateBindings
    : standalonePlateBindings;

  const detectedMentionDolls = useMemo<DetectedAutoDollMention[]>(() => {
    const combinedText = [
      input,
      ...activePlateBindingsList.map((b) => [b.imagePrompt || '', b.sceneNote || ''].join(' ')),
    ]
      .filter(Boolean)
      .join('\n');
    return extractAutoDollMentionsFromText(
      combinedText,
      studioDolls,
      excludedNonDollMentionTokens
    );
  }, [input, activePlateBindingsList, studioDolls, excludedNonDollMentionTokens]);

  const appendSubjectBindingToSlot = (
    slot: StudioPlateSlotKey,
    bindingToAdd: VerifiedDollConditioningBinding,
    dollsSnapshot: DollRecord[]
  ) => {
    const updateBindings = (prev: StudioPlateBinding[]) =>
      prev.map((pb) => {
        if (pb.slot !== slot) return pb;
        const currentRefs = pb.includeSubject
          ? resolvePlateBindingSubjects(
              pb,
              inheritedEnclosureState?.dollBinding || standaloneDollBinding,
              dollsSnapshot
            )
          : [];
        return {
          ...pb,
          ...buildPlateBindingSubjectPatch([...currentRefs, bindingToAdd], true),
        };
      });

    if (inheritedEnclosureState) {
      setInheritedEnclosureState((prev) =>
        prev
          ? {
              ...prev,
              layers: { ...prev.layers, subject: true },
              plateBindings: updateBindings(prev.plateBindings),
            }
          : prev
      );
    } else {
      setStandalonePlateBindings(updateBindings);
    }
  };

  const handleAutoAddPlateRefToPassport = async (
    slot: StudioPlateSlotKey,
    dataUrl: string,
    fileName: string
  ): Promise<{
    dollName: string;
    manifestationLabel?: string;
    createdNewDoll?: boolean;
  } | null> => {
    const slotMeta = STUDIO_PLATE_SLOTS.find((s) => s.slot === slot);
    const slotBinding = activePlateBindingsList.find((b) => b.slot === slot);
    const slotMentions = autoCreateDollsFromMentions
      ? extractAutoDollMentionsFromText(
          `${slotBinding?.imagePrompt || ''} ${slotBinding?.sceneNote || ''}`,
          studioDolls,
          excludedNonDollMentionTokens
        )
      : [];

    const activeDefaultDoll = inheritedEnclosureState?.dollBinding
      ? studioDolls.find((d) => d.id === inheritedEnclosureState.dollBinding?.dollId) || null
      : standaloneDollBinding
      ? studioDolls.find((d) => d.id === standaloneDollBinding.dollId) || null
      : studioDolls[0] || null;

    const attached = attachUploadedImageToDollPassport({
      dataUrl,
      fileName,
      uid,
      targetDoll: activeDefaultDoll,
      slotLabel: slotMeta?.label || slot,
      editionSlug: inheritedEnclosureState?.handoff.sourceEditionSlug,
      editionTitle:
        inheritedEnclosureState?.handoff.sourceEditionTitle || customCoverTitle.trim() || undefined,
      autoMention: slotMentions[0],
    });

    const updatedDolls = await saveCompleteDoll(uid, attached.doll);
    setStudioDolls(updatedDolls);

    const resolvedBinding = resolveVerifiedDollConditioning(
      attached.doll,
      attached.manifestation.id,
      dataUrl
    );
    if (resolvedBinding) {
      appendSubjectBindingToSlot(slot, resolvedBinding, updatedDolls);
      if (attached.createdNewDoll && !standaloneDollBinding && !inheritedEnclosureState?.dollBinding) {
        setStandaloneDollBinding(resolvedBinding);
      }
    }

    return {
      dollName: attached.doll.name,
      manifestationLabel: attached.manifestation.label,
      createdNewDoll: attached.createdNewDoll,
    };
  };

  const handleCreateAutoDollFromMention = async (
    mention: DetectedAutoDollMention,
    targetSlot?: StudioPlateSlotKey
  ): Promise<{ doll: DollRecord } | null> => {
    const slotWithMention =
      (targetSlot ? activePlateBindingsList.find((b) => b.slot === targetSlot) : undefined) ||
      activePlateBindingsList.find((b) =>
        `${b.imagePrompt || ''} ${b.sceneNote || ''}`
          .toLowerCase()
          .includes(mention.rawToken.toLowerCase())
      );
    const fallbackRefSlot =
      slotWithMention?.referenceImageUrl
        ? slotWithMention
        : activePlateBindingsList.find((b) => b.slot === 'cover' && Boolean(b.referenceImageUrl));

    const newDoll = buildAutoDollRecordFromMention({
      mention,
      uid,
      portraitDataUrl: fallbackRefSlot?.referenceImageUrl,
      portraitFileName: fallbackRefSlot?.referenceImageName,
      editionSlug: inheritedEnclosureState?.handoff.sourceEditionSlug,
      editionTitle:
        inheritedEnclosureState?.handoff.sourceEditionTitle || customCoverTitle.trim() || undefined,
    });

    const updatedDolls = await saveCompleteDoll(uid, newDoll);
    setStudioDolls(updatedDolls);

    const resolvedBinding = resolveVerifiedDollConditioning(
      newDoll,
      newDoll.activeManifestationId || null,
      fallbackRefSlot?.referenceImageUrl || null
    );
    if (resolvedBinding) {
      if (targetSlot || slotWithMention) {
        appendSubjectBindingToSlot(
          targetSlot || slotWithMention!.slot,
          resolvedBinding,
          updatedDolls
        );
      } else {
        for (const s of STUDIO_PLATE_SLOTS) {
          if (s.slot !== 'conclusion') {
            appendSubjectBindingToSlot(s.slot, resolvedBinding, updatedDolls);
          }
        }
      }
    }

    return { doll: newDoll };
  };

  const handleUpdatePlateBindingSlot = (
    slot: StudioPlateSlotKey,
    patch: Partial<StudioPlateBinding>
  ) => {
    if (inheritedEnclosureState) {
      setInheritedEnclosureState((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          plateBindings: prev.plateBindings.map((pb) =>
            pb.slot === slot ? { ...pb, ...patch } : pb
          ),
        };
      });
    } else {
      setStandalonePlateBindings((prev) =>
        prev.map((pb) => (pb.slot === slot ? { ...pb, ...patch } : pb))
      );
    }
  };

  const handleResetPlateBindings = () => {
    const currentTreatment = activeTreatment || accountDefaultTreatment;
    if (inheritedEnclosureState) {
      setInheritedEnclosureState((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          plateBindings: createDefaultPlateBindings({
            dollBinding: prev.layers.subject ? prev.dollBinding : null,
            includeSubject: false,
            primaryTreatmentId: currentTreatment?.id,
            primaryTreatmentLabel: currentTreatment?.name,
            includeTreatment: true,
          }),
        };
      });
    } else {
      setStandalonePlateBindings(
        createDefaultPlateBindings({
          dollBinding: standaloneDollBinding,
          includeSubject: false,
          primaryTreatmentId: currentTreatment?.id,
          primaryTreatmentLabel: currentTreatment?.name,
          includeTreatment: true,
        })
      );
    }
  };

  const handleDetachInheritedEnclosure = () => {
    setInheritedEnclosureState(null);
  };

  const activeApprovedProofCode = useMemo(() => {
    if (!activeTasteVersion || rawModeActive || !tailorGuideState.enabled) return null;
    return activeTasteVersion.proofCode || formatProofCode(activeTasteVersion.versionNumber);
  }, [activeTasteVersion, rawModeActive, tailorGuideState.enabled]);

  const {
    isRecording,
    startRecording,
    stopRecording,
    audioBlob,
    resetRecording,
    recorderError,
    clearError,
  } = useRecorder();
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const facadeInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  const refreshStarTagCatalog = (overrideWardrobeItems?: WardrobeItem[]) => {
    const allAnchors = getLocalAnchors(uid);
    const localSpecimens = getLocalSpecimens(uid);
    const allRecipes = getLocalTreatmentRecipes(uid);
    const allDolls = getLocalDolls(uid);
    const wardrobeItems = overrideWardrobeItems || wardrobeLibrary || getLocalWardrobeItems(uid);
    setAllSpecimens(localSpecimens);
    setStarTagCatalog(
      buildStarTagCatalog({
        specimens: localSpecimens,
        anchors: allAnchors,
        recipes: allRecipes,
        dolls: allDolls,
        wardrobeItems,
      })
    );
  };

  useEffect(() => {
    const versions = getLocalTasteVersions(uid);
    // Proof State contract: Studio strictly consumes only an explicitly Approved proof—never an unapproved anchored proof or draft.
    setActiveTasteVersion(resolveActiveApprovedProof(versions));

    const allLocalAnchors = getLocalAnchors(uid);
    const anchors = allLocalAnchors.filter(
      (a) => a.approvalState === 'approved' || a.approvalState === 'applied'
    );
    const localSpecimens = getLocalSpecimens(uid);
    setApprovedAnchors(anchors);
    setAllSpecimens(localSpecimens);
    setAllContinuumZines(getLocalZines(uid));
    setProtocolPresets(getLocalProtocolPresets(uid));
    setSavedDrafts(
      getLocalWorktableDrafts(uid).filter((draft) => draft.id !== 'worktable_active')
    );

    let starCatalogTimer: number | null = null;
    const hydrateStarCatalogFromCurrent = () => {
      const allRecipes = getLocalTreatmentRecipes(uid);
      const allDolls = getLocalDolls(uid);
      const wardrobeItems = wardrobeLibrary || getLocalWardrobeItems(uid);
      setStarTagCatalog(
        buildStarTagCatalog({
          specimens: localSpecimens,
          anchors: allLocalAnchors,
          recipes: allRecipes,
          dolls: allDolls,
          wardrobeItems,
        })
      );
    };

    if (isConstrainedMobileBrowser()) {
      starCatalogTimer = window.setTimeout(hydrateStarCatalogFromCurrent, 650);
    } else {
      hydrateStarCatalogFromCurrent();
    }

    let deferredBootTimer: number | null = null;
    if (!isSafeBootMode() && !isConstrainedMobileBrowser()) {
      deferredBootTimer = window.setTimeout(() => {
        fetchCompleteDrafts(uid)
          .then((drafts) =>
            setSavedDrafts(drafts.filter((draft) => draft.id !== 'worktable_active'))
          )
          .catch((error) => setSaveDraftFeedback(error.message));
        void fetchCompleteTreatmentRecipes(uid)
          .then(() => refreshStarTagCatalog())
          .catch(() => {});
      }, 1800);
    }

    const handleOverflowHydrated = () => setAllContinuumZines(getLocalZines(uid));
    window.addEventListener('mimi:vault-overflow-hydrated', handleOverflowHydrated);
    const handleTreatmentsChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ uid?: string }>).detail;
      if (!detail?.uid || detail.uid === uid) refreshStarTagCatalog();
    };
    window.addEventListener('mimi:treatments-changed', handleTreatmentsChanged);
    const handleSpecimensUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ uid?: string }>).detail;
      if (!detail?.uid || detail.uid === uid) {
        refreshStarTagCatalog();
      }
    };
    window.addEventListener('mimi:specimens-updated', handleSpecimensUpdated);
    let syncRefreshTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleWardrobeRefresh = () => {
      if (syncRefreshTimer) clearTimeout(syncRefreshTimer);
      syncRefreshTimer = setTimeout(() => {
        void refreshWardrobeAndEditsFromStore(uid, { localOnly: true });
      }, 300);
    };
    const handleCollectionHydrated = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (detail?.uid === uid && ['all', 'wardrobe', 'capsules', 'editReports'].includes(detail.family)) {
        scheduleWardrobeRefresh();
      }
    };
    window.addEventListener('mimi:collections-hydrated', handleCollectionHydrated);
    const handleRecordSaveStatus = (event: Event) => {
      const status = (event as CustomEvent).detail;
      if (
        status?.uid === uid &&
        status.id &&
        status.id !== 'collection' &&
        ['wardrobe', 'capsules', 'editReports'].includes(status.family) &&
        ['local', 'synced'].includes(status.state)
      ) {
        scheduleWardrobeRefresh();
      }
    };
    window.addEventListener('mimi:record-save-status', handleRecordSaveStatus);

    return () => {
      if (starCatalogTimer !== null) window.clearTimeout(starCatalogTimer);
      if (deferredBootTimer !== null) window.clearTimeout(deferredBootTimer);
      if (syncRefreshTimer) clearTimeout(syncRefreshTimer);
      window.removeEventListener('mimi:vault-overflow-hydrated', handleOverflowHydrated);
      window.removeEventListener('mimi:treatments-changed', handleTreatmentsChanged);
      window.removeEventListener('mimi:specimens-updated', handleSpecimensUpdated);
      window.removeEventListener('mimi:collections-hydrated', handleCollectionHydrated);
      window.removeEventListener('mimi:record-save-status', handleRecordSaveStatus);
    };
  }, [uid]);

  // Keep biosemiotic state synchronized with activeLenses
  useEffect(() => {
    const bio = activeLenses.find((l) => l.id === 'biosemiotic');
    setEnableBiosemiotics(Boolean(bio));
    if (bio?.mode) {
      setBiosemioticMode(bio.mode);
    }
  }, [activeLenses]);

  const upsertBindingFromCatalogItem = (
    item: StarTagCatalogItem,
    openInspectorImmediately: boolean = true
  ): ReferenceBinding => {
    const formattedTag = formatStarTag(item.starTag || item.title, item.id);
    const existing = activeReferenceBindings.find(
      (b) =>
        b.sourceObjectId === item.id ||
        (b.starTag && b.starTag.toLowerCase() === formattedTag.toLowerCase())
    );
    if (existing) {
      if (openInspectorImmediately) {
        setInspectingReferenceId(existing.id);
      }
      return existing;
    }

    const defaultVisibility = item.defaultVisibility || {
      showInlineInZine: true,
      showOutboundProductLink: Boolean(item.productUrl),
    };
    const binding: ReferenceBinding = {
      id: `ref_${item.id}_${Date.now()}`,
      sourceObjectId: item.specimenId || item.id,
      sourceType: item.kind === 'character_doll' ? 'doll' : item.kind === 'asset_theme' ? 'treatment' : 'specimen',
      objectName: item.title,
      previewUrl: item.imageUrl || item.assetDataUrl,
      roles: rolesForApplicationTarget('both'),
      scope: 'zine',
      influenceStrength: 0.85,
      userInstruction: '',
      starTag: formattedTag,
      originSourceType:
        item.sourceType ||
        (item.kind === 'wardrobe_garment' ? 'wardrobe' : 'cabinet'),
      applicationTarget: 'both',
      directive: '',
      category: item.category,
      paletteHex: item.paletteHex,
      materialNotes: item.materialNotes || item.description,
      conceptualBrief: item.conceptualBrief || item.description,
      productUrl: item.productUrl,
      affiliateMeta: item.affiliateMeta,
      ledger: item.ledger,
      visibility: defaultVisibility,
    };

    setActiveReferenceBindings((prev) => [...prev, binding]);
    if (binding.sourceType === 'specimen') {
      setSelectedSpecimenIds((prev) =>
        prev.includes(binding.sourceObjectId) ? prev : [...prev, binding.sourceObjectId]
      );
    }
    if (openInspectorImmediately) {
      setInspectingReferenceId(binding.id);
    }
    return binding;
  };

  const handleInsertStarTag = (
    starTag: string,
    catalogItem?: StarTagCatalogItem,
    openInspector: boolean = true
  ) => {
    const formatted = formatStarTag(starTag);
    const trailingQuery = detectTrailingStarQuery(input);
    if (trailingQuery !== null) {
      setInput((prev) => prev.replace(/\*([a-zA-Z0-9_-]*)$/, `${formatted} `));
    } else {
      setInput((prev) =>
        prev.includes(formatted)
          ? prev
          : prev.trim()
          ? `${prev.trim()} ${formatted} `
          : `${formatted} `
      );
    }
    setStarTagSearchQuery('');
    setIsStarTagTrayOpen(false);
    setValidationError(null);

    const matchedItem =
      catalogItem ||
      starTagCatalog.find((c) => c.starTag.toLowerCase() === formatted.toLowerCase());
    if (matchedItem) {
      upsertBindingFromCatalogItem(matchedItem, openInspector);
    }
  };

  const handleSaveInspectedReference = (updated: {
    id: string;
    applicationTarget: 'image' | 'text' | 'both';
    directive: string;
    visibility: { showInlineInZine: boolean; showOutboundProductLink: boolean };
  }) => {
    setActiveReferenceBindings((prev) =>
      prev.map((b) =>
        b.id === updated.id
          ? {
              ...b,
              applicationTarget: updated.applicationTarget,
              directive: updated.directive,
              userInstruction: updated.directive,
              roles: rolesForApplicationTarget(updated.applicationTarget),
              visibility: updated.visibility,
            }
          : b
      )
    );
  };

  const handleRemoveInspectedReference = (bindingId: string) => {
    const target = activeReferenceBindings.find((b) => b.id === bindingId);
    setActiveReferenceBindings((prev) => prev.filter((b) => b.id !== bindingId));
    if (target) {
      setSelectedSpecimenIds((prev) => prev.filter((id) => id !== target.sourceObjectId));
    }
    setInspectingReferenceId((curr) => (curr === bindingId ? null : curr));
  };

  const handleInlineCreateAnchor = (replaceAllActive: boolean = false) => {
    if (!inlineNewAnchorLabel.trim()) return;
    const now = Date.now();
    const starTag = formatStarTag(inlineNewAnchorLabel.trim());
    const desc = `Studio-defined ${inlineNewAnchorType.replace('_', ' ')} anchor.`;
    const newAnchor: Anchor = {
      id: `anchor_${now}`,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      anchorType: inlineNewAnchorType,
      label: inlineNewAnchorLabel.trim(),
      starTag,
      description: desc,
      ledger: computeCryptographicLedger({
        id: `anchor_${now}`,
        starTag,
        title: inlineNewAnchorLabel.trim(),
        category: inlineNewAnchorType,
        description: desc,
        timestampMs: now,
      }),
      linkedZineIds: [],
      linkedAssetIds: [],
      usageCount: 1,
    };
    const updated = saveLocalAnchor(uid, newAnchor);
    setApprovedAnchors(updated);
    refreshStarTagCatalog();
    if (replaceAllActive) {
      setActiveAnchorIds([newAnchor.id]);
    } else {
      setActiveAnchorIds((prev) => [...prev, newAnchor.id]);
    }
    setInlineNewAnchorLabel('');
  };

  const handleInlineCommitReplace = (anchor: Anchor) => {
    if (!inlineReplaceLabel.trim()) return;
    const now = Date.now();
    const starTag = formatStarTag(inlineReplaceLabel.trim());
    const desc = `Replaced ${inlineReplaceType.replace('_', ' ')} anchor from Studio.`;
    const replaced: Anchor = {
      ...anchor,
      label: inlineReplaceLabel.trim(),
      starTag,
      anchorType: inlineReplaceType,
      description: desc,
      ledger: computeCryptographicLedger({
        id: anchor.id,
        starTag,
        title: inlineReplaceLabel.trim(),
        category: inlineReplaceType,
        description: desc,
        assetPayload: anchor.assetDataUrl,
        timestampMs: now,
      }),
      updatedAt: now,
    };
    const updated = saveLocalAnchor(uid, replaced);
    setApprovedAnchors(updated);
    refreshStarTagCatalog();
    if (!activeAnchorIds.includes(anchor.id)) {
      setActiveAnchorIds((prev) => [...prev, anchor.id]);
    }
    setInlineReplacingId(null);
  };

  useEffect(() => {
    const interval = setInterval(() => {
      if (!input) setPromptIndex((prev) => (prev + 1) % SPECTRAL_PROMPTS.length);
    }, 6000);
    return () => clearInterval(interval);
  }, [input]);

  const handleAudioFileTranscribe = (file: File) => {
    clearError();
    const reader = new FileReader();
    reader.onload = async (e) => {
      setIsTranscribing(true);
      try {
        const { transcribeAudio } = await import('../services/geminiService');
        const text = await transcribeAudio(
          e.target?.result as string,
          file.type || 'audio/mp3'
        );
        if (text) {
          setInput((prev) => (prev ? `${prev} ${text}` : text));
        }
      } catch (err: any) {
        console.warn('Audio file transcription error:', err);
        handleAddMediaFiles([file], 'audio_memo');
        setValidationError(
          err?.code === 'AUTH_REQUIRED'
            ? 'Audio attached locally. Sign in with Google (or add a Gemini API key in Settings) to transcribe speech automatically.'
            : 'Audio attached locally. Speech transcription is currently unavailable.'
        );
      } finally {
        setIsTranscribing(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFileUpload = (
    file: File,
    isFacade: boolean = false,
    source: 'native_picker' | 'camera' | 'aperture_modal' = 'native_picker'
  ) => {
    ingestFilesThroughAperture([file], source, isFacade);
  };

  const handleAddMediaFiles = (files: File[], defaultRole: MediaRole = 'plate') => {
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = e.target?.result as string;
        const extracted = extractPureBase64AndMime(dataUrl, file.type);
        const base64 = extracted.pureBase64 || (dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl);
        const mediaType: 'image' | 'video' | 'audio' = file.type.startsWith('image')
          ? 'image'
          : file.type.startsWith('video')
          ? 'video'
          : 'audio';
        const itemId = `media_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const resolvedMime =
          extracted.normalizedMimeType ||
          file.type ||
          (mediaType === 'image' ? 'image/png' : mediaType === 'video' ? 'video/mp4' : 'audio/mp3');
        const newItem: StudioMediaItem = {
          id: itemId,
          name: file.name,
          type: mediaType,
          role: defaultRole,
          data: base64,
          mimeType: resolvedMime,
          url: dataUrl,
          timestamp: Date.now(),
        };
        setStudioMediaItems((prev) => [...prev, newItem]);
        const media: MediaFile = {
          type: mediaType,
          url: dataUrl,
          data: base64,
          mimeType: resolvedMime,
          name: file.name,
          isFacade: defaultRole === 'facade',
          accessionId: itemId,
        };
        if (defaultRole === 'facade') {
          setFacadeFile(media);
        } else {
          setMediaFiles((prev) => [...prev, media]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleVoiceTranscriptionComplete = (
    text: string,
    audioBlob?: Blob,
    durationSec?: number
  ) => {
    if (text) {
      setInput((prev) => (prev ? `${prev} ${text}` : text));
    }
    if (audioBlob) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = e.target?.result as string;
        const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
        const memoItem: StudioMediaItem = {
          id: `memo_${Date.now()}`,
          name: `Voice Memo (${Math.round(durationSec || 0)}s)`,
          type: 'audio',
          role: 'audio_memo',
          data: base64,
          mimeType: audioBlob.type || 'audio/webm',
          url: URL.createObjectURL(audioBlob),
          duration: durationSec,
          timestamp: Date.now(),
        };
        setStudioMediaItems((prev) => [...prev, memoItem]);
      };
      reader.readAsDataURL(audioBlob);
    }
  };

  const handleAnalyzeMedia = async (idx: number) => {
    const target = mediaFiles[idx];
    if (!target) return;
    setAnalyzingIndex(idx);
    try {
      const { analyzeUploadedMedia } = await import('../services/geminiService');
      const analysis = await analyzeUploadedMedia(target);
      setMediaFiles((prev) =>
        prev.map((m, i) => (i === idx ? { ...m, analysis } : m))
      );
      setInput((prev) =>
        prev ? `${prev}\n\n[Curatorial Artifact Note: ${analysis}]` : analysis
      );
    } catch (err) {
      console.warn('Media analysis error:', err);
    } finally {
      setAnalyzingIndex(null);
    }
  };

  const handlePromptEngine = async () => {
    setIsSparkLoading(true);
    setValidationError(null);
    try {
      const { generateFastSpark } = await import('../services/geminiService');
      const spark = await generateFastSpark(
        input || SPECTRAL_PROMPTS[promptIndex],
        selectedTone,
        resolvedTailorGuide,
        brandLikenessState.overlay
      );
      if (spark) {
        setInput(spark);
      }
    } catch (err) {
      console.warn('Prompt engine fallback:', err);
    } finally {
      setIsSparkLoading(false);
    }
  };

  const handleTaskIntelligence = async () => {
    setIsTasksLoading(true);
    try {
      const { extractTaskIntelligence } = await import('../services/geminiService');
      const items = await extractTaskIntelligence(
        input || SPECTRAL_PROMPTS[promptIndex],
        selectedTone
      );
      setTasks(items);
    } finally {
      setIsTasksLoading(false);
    }
  };

  const handleMicToggle = async () => {
    if (isRecording) {
      stopRecording();
    } else {
      await startRecording();
    }
  };

  useEffect(() => {
    if (audioBlob) {
      const capturedBlob = audioBlob;
      const reader = new FileReader();
      reader.onload = async (e) => {
        setIsTranscribing(true);
        try {
          const { transcribeAudio } = await import('../services/geminiService');
          const text = await transcribeAudio(e.target?.result as string, capturedBlob.type);
          if (text) {
            setInput((prev) => (prev ? `${prev} ${text}` : text));
          }
        } catch (err: any) {
          console.warn('Audio transcription error:', err);
          handleVoiceTranscriptionComplete('', capturedBlob);
          setValidationError(
            err?.code === 'AUTH_REQUIRED'
              ? 'Voice memo saved to your media tray. Sign in with Google (or add a Gemini API key in Settings) to enable AI transcription.'
              : 'Voice memo saved to your media tray. AI transcription is currently unavailable.'
          );
        } finally {
          setIsTranscribing(false);
          resetRecording();
        }
      };
      reader.readAsDataURL(capturedBlob);
    }
  }, [audioBlob, resetRecording]);

  const handleClearInput = () => {
    setInput('');
    setMediaFiles([]);
    setFacadeFile(null);
    setStudioMediaItems([]);
    setSelectedContinuumIds([]);
    setActiveAnchorIds([]);
    setSelectedSpecimenIds([]);
    setActiveReferenceBindings([]);
    setActiveTreatment(null);
    setCustomTopicTags([]);
    setTasks([]);
    setCompositionalIntent(createDefaultCompositionalIntent());
    setInheritedEnclosureState(null);
    setStandalonePlateBindings(
      createDefaultPlateBindings({
        dollBinding: standaloneDollBinding,
        includeSubject: false,
      })
    );
    setValidationError(null);
    clearError();
    if (inlineDictation.isListening) {
      inlineDictation.stopDictation();
    }
    inlineDictation.clearCapturedMemo();
  };

  const inspectScribeDraftMedia = (draft: Pick<WorktableDraft, 'facadeFile' | 'studioMediaItems' | 'mediaFiles' | 'referenceMediaItems'>) => {
    const seenKeys = new Set<string>();
    const items: Array<{ key: string; kind: 'image' | 'video' | 'audio' | 'document'; name: string; url?: string }> = [];

    const pushItem = (kind: 'image' | 'video' | 'audio' | 'document', name: string, url?: string, id?: string) => {
      const dedupeKey = id || url || `${kind}:${name}`;
      if (seenKeys.has(dedupeKey)) return;
      seenKeys.add(dedupeKey);
      items.push({ key: dedupeKey, kind, name: name || 'Attachment', url });
    };

    const normalizeKind = (rawType?: string, mime?: string): 'image' | 'video' | 'audio' | 'document' => {
      const t = (rawType || '').toLowerCase();
      const m = (mime || '').toLowerCase();
      if (t === 'video' || m.startsWith('video/')) return 'video';
      if (t === 'audio' || m.startsWith('audio/')) return 'audio';
      if (t === 'image' || m.startsWith('image/')) return 'image';
      return 'document';
    };

    if (draft.facadeFile) {
      pushItem('image', draft.facadeFile.name || 'Edition Cover', draft.facadeFile.url, draft.facadeFile.accessionId || 'facade');
    }
    for (const m of draft.studioMediaItems || []) {
      pushItem(normalizeKind(m.type, m.mimeType), m.name || 'Media plate', m.url, m.id);
    }
    for (const m of draft.mediaFiles || []) {
      pushItem(normalizeKind(m.type, m.mimeType), m.name || 'Media file', m.url, m.accessionId);
    }
    for (const m of draft.referenceMediaItems || []) {
      const refKind = m.type === 'external_image' || Boolean(m.thumbnailUrl) ? 'image' : 'document';
      const refPreviewUrl = m.thumbnailUrl || (m.type === 'external_image' ? m.url : undefined);
      pushItem(refKind, m.title || m.domain || 'Reference', refPreviewUrl, m.id);
    }

    const counts = { images: 0, videos: 0, audio: 0, documents: 0, total: items.length };
    for (const item of items) {
      if (item.kind === 'image') counts.images += 1;
      else if (item.kind === 'video') counts.videos += 1;
      else if (item.kind === 'audio') counts.audio += 1;
      else counts.documents += 1;
    }
    return { items, counts };
  };

  const formatScribeCountsLabel = (counts: { images: number; videos: number; audio: number; documents: number }, refCount: number) => {
    const parts: string[] = [];
    if (counts.images > 0) parts.push(`${counts.images} image${counts.images === 1 ? '' : 's'}`);
    if (counts.videos > 0) parts.push(`${counts.videos} video${counts.videos === 1 ? '' : 's'}`);
    if (counts.audio > 0) parts.push(`${counts.audio} audio`);
    if (counts.documents > 0) parts.push(`${counts.documents} doc${counts.documents === 1 ? '' : 's'}`);
    if (refCount > 0) parts.push(`${refCount} ref${refCount === 1 ? '' : 's'}`);
    return parts.length > 0 ? parts.join(' · ') : 'Text note';
  };

  const handleSaveCurrentDraft = async (customTitle?: string, overrideInput?: string) => {
    const liveInput =
      overrideInput !== undefined
        ? overrideInput
        : promptFieldRef.current?.flush() ?? latestInputRef.current;
    const liveDraftTitle = draftTitleFieldRef.current?.flush() ?? draftTitleInput;
    const hasContent =
      Boolean(liveInput.trim()) ||
      studioMediaItems.length > 0 ||
      mediaFiles.length > 0 ||
      referenceMediaItems.length > 0 ||
      Boolean(facadeFile) ||
      activeReferenceBindings.length > 0;

    if (!hasContent) {
      setSaveDraftFeedback('Add a note, image, video, or audio file before scribing a draft.');
      setTimeout(() => setSaveDraftFeedback(null), 3200);
      return;
    }

    try {
      const title =
        customTitle?.trim() ||
        liveDraftTitle.trim() ||
        (liveInput.trim() ? liveInput.trim().slice(0, 44) : facadeFile?.name || studioMediaItems[0]?.name || 'Untitled Scribe Draft');
      const now = Date.now();
      const newDraft: WorktableDraft = {
        ...activeDraft,
        input: liveInput,
        id: `draft_${crypto.randomUUID()}`,
        title,
        createdAt: now,
        updatedAt: now,
      };
      const updated = await saveCompleteDraft(uid, newDraft);
      setSavedDrafts(updated.filter(draft => draft.id !== 'worktable_active'));
      setDraftTitleInput('');
      setSaveDraftFeedback(`Scribed "${title}" to Drafts`);
      setTimeout(() => setSaveDraftFeedback(null), 3800);
    } catch (error) { setSaveDraftFeedback(error instanceof Error ? error.message : 'Scribe draft could not be saved.'); }
  };

  const handleSaveCurrentDraftRef = useRef(handleSaveCurrentDraft);
  handleSaveCurrentDraftRef.current = handleSaveCurrentDraft;

  const handleSaveAttributedVersion = async (promptAccountSignIn: boolean) => {
    if (!sourceZineAttribution || isSavingCustomVersion) return;
    setIsSavingCustomVersion(true);
    setSavedCustomVersionNotice(null);
    const isGuestVisitor = !user || user.isAnonymous || uid.startsWith('ghost_');
    try {
      const livePrompt = (promptFieldRef.current?.flush() ?? latestInputRef.current).trim();
      const versionTitle = `${sourceZineAttribution.title} · My Version`;
      await handleSaveCurrentDraft(versionTitle, livePrompt);
      setSavedAttributedPrompt(livePrompt);
      recordStudioRemixMilestone(sourceZineAttribution, 'saved_version');

      if (promptAccountSignIn && isGuestVisitor) {
        try {
          if (livePrompt) {
            window.localStorage.setItem('mimi_pending_studio_prompt', livePrompt);
          }
          stageStudioZineAttribution({
            ...sourceZineAttribution,
            pendingSyncAfterAuth: true,
          });
        } catch {
          // Ignore storage errors
        }
        try {
          await login();
          setSavedCustomVersionNotice('Signing in and syncing your version to Drafts…');
        } catch (err: any) {
          clearPendingStudioAttribution();
          setSavedLocallyAsGuest(true);
          const code = String(err?.code || '');
          if (code === 'auth/popup-blocked' || code === 'auth/unauthorized-domain') {
            setSavedCustomVersionNotice('Saved locally — open Account Sign-In to sync across devices.');
            setIsOnboardingOpen(true);
          } else if (code === 'auth/popup-closed-by-user') {
            setSavedCustomVersionNotice('Your customized version is saved in local Drafts.');
          } else {
            setSavedCustomVersionNotice('Your customized version is saved locally. Sign in anytime to sync.');
          }
        }
      } else if (isGuestVisitor) {
        setSavedLocallyAsGuest(true);
        setSavedCustomVersionNotice('Saved locally — sign in anytime to sync across devices.');
      } else {
        setSavedLocallyAsGuest(false);
        setSavedCustomVersionNotice('Saved your version to Drafts.');
      }
    } finally {
      setIsSavingCustomVersion(false);
    }
  };

  const [deferredDraftMedia, setDeferredDraftMedia] = useState<{
    facadeFile: MediaFile | null;
    mediaFiles: MediaFile[];
    studioMediaItems: StudioMediaItem[];
    referenceMediaItems: ReferenceMediaItem[];
    totalCount: number;
  } | null>(null);

  const estimateDraftInlineMediaChars = (draft: WorktableDraft): number => {
    let total = 0;
    const countStr = (val?: string | null) => {
      if (typeof val === 'string' && (val.startsWith('data:') || val.length > 8000)) {
        total += val.length;
      }
    };
    if (draft.facadeFile) countStr((draft.facadeFile as any).data || (draft.facadeFile as any).previewUrl);
    for (const m of draft.mediaFiles || []) {
      countStr((m as any)?.data || (m as any)?.previewUrl);
    }
    for (const m of draft.studioMediaItems || []) {
      countStr((m as any)?.dataUrl || (m as any)?.previewUrl || (m as any)?.file?.data);
    }
    for (const m of draft.referenceMediaItems || []) {
      countStr((m as any)?.dataUrl || (m as any)?.previewUrl || (m as any)?.assetDataUrl);
    }
    return total;
  };

  const handleRestoreDraft = (
    draft: WorktableDraft,
    options?: { isAutoBootRestore?: boolean }
  ) => {
    setInput(draft.input || '');
    setCustomTopicTags(draft.customTopicTags || []);
    setTasks(draft.tasks || []);
    if (draft.tailorGuideConfig) {
      setTailorGuideState({
        enabled: draft.tailorGuideConfig.enabled ?? true,
        applyToText: draft.tailorGuideConfig.applyToText ?? true,
        applyToSuggestions: draft.tailorGuideConfig.applyToSuggestions ?? true,
        applyToImages: draft.tailorGuideConfig.applyToImages ?? true,
        applyBrandLikeness: draft.tailorGuideConfig.applyBrandLikeness ?? false,
        weight:
          typeof draft.tailorGuideConfig.weight === 'number'
            ? draft.tailorGuideConfig.weight
            : 0.5,
        semioticCulturalCurrency:
          draft.tailorGuideConfig.semioticCulturalCurrency || 'contemporary',
        semioticGuidanceCue: draft.tailorGuideConfig.semioticGuidanceCue || '',
      });
    }
    if (draft.templateId !== undefined) setTemplateId(draft.templateId);
    if (draft.protocolPresetId !== undefined) setProtocolPresetId(draft.protocolPresetId);
    if (draft.tone) setSelectedTone(draft.tone);
    if (typeof draft.driftLevel === 'number') setDriftLevel(draft.driftLevel);
    if (draft.compositionMode) setCompositionMode(draft.compositionMode);
    if (typeof draft.treatmentIntensity === 'number') setTreatmentIntensity(draft.treatmentIntensity);
    setSelectedContinuumIds(draft.selectedContinuumIds || []);
    setActiveAnchorIds(draft.activeAnchorIds || []);
    setActiveReferenceBindings(draft.activeReferenceBindings || []);

    const draftMediaCount =
      (draft.facadeFile ? 1 : 0) +
      (draft.mediaFiles?.length || 0) +
      (draft.studioMediaItems?.length || 0) +
      (draft.referenceMediaItems?.length || 0);
    const shouldDeferHeavyMedia =
      Boolean(options?.isAutoBootRestore) &&
      draftMediaCount > 0 &&
      (isSafeBootMode() ||
        (isConstrainedMobileBrowser() && estimateDraftInlineMediaChars(draft) > 2_000_000));

    if (shouldDeferHeavyMedia) {
      setDeferredDraftMedia({
        facadeFile: draft.facadeFile || null,
        mediaFiles: draft.mediaFiles || [],
        studioMediaItems: draft.studioMediaItems || [],
        referenceMediaItems: draft.referenceMediaItems || [],
        totalCount: draftMediaCount,
      });
      setFacadeFile(null);
      setMediaFiles([]);
      setStudioMediaItems([]);
      setReferenceMediaItems([]);
    } else {
      setDeferredDraftMedia(null);
      setReferenceMediaItems(draft.referenceMediaItems || []);
      setFacadeFile(draft.facadeFile || null);
      setMediaFiles(draft.mediaFiles || []);
      setStudioMediaItems(draft.studioMediaItems || []);
    }
    const restoredIntent =
      draft.compositionalIntent || draft.studioConfig?.studio?.generation?.compositionalIntent;
    const restoredLegacyMode =
      draft.creativeMode || draft.studioConfig?.studio?.generation?.creativeMode;
    if (restoredIntent) {
      setCompositionalIntent(normalizeCompositionalIntent(restoredIntent));
    } else if (restoredLegacyMode) {
      setCompositionalIntent(migrateLegacyCreativeModeToIntent(restoredLegacyMode));
    } else {
      setCompositionalIntent(createDefaultCompositionalIntent());
    }
    if (draft.studioConfig?.studio) {
      const st = draft.studioConfig.studio;
      setEffortMode(st.mode || 'normal');
      setUseSearch(Boolean(st.grounding?.enabled));
      if (st.grounding?.sources?.length) setGroundingSources(st.grounding.sources);
      if (st.grounding?.researchDepth) setResearchDepth(st.grounding.researchDepth);
      setRequireCitations(Boolean(st.grounding?.requireCitations));
      if (Array.isArray(st.references?.specimens)) setSelectedSpecimenIds(st.references.specimens);
      if (Array.isArray(st.intelligence?.lenses)) setActiveLenses(st.intelligence.lenses);
      if (st.generation?.outputType) setOutputType(st.generation.outputType);
      if (st.governance?.privacy) setPrivacyLevel(st.governance.privacy);
      setRawModeActive(Boolean(st.governance?.rawMode));
      setMemoryWriteback(st.governance?.memoryWriteback || 'approval_required');
      setPublishApprovalRequired(Boolean(st.governance?.publishApprovalRequired));
      setUseMaps(Boolean(st.grounding?.useMaps));
    }
    if (draft.activeTreatmentId) {
      const recipes = getLocalTreatmentRecipes(uid);
      const matched = recipes.find((r) => r.id === draft.activeTreatmentId);
      setActiveTreatment(matched || null);
    } else {
      setActiveTreatment(null);
    }
    if (Array.isArray(draft.studioPlateBindings) && draft.studioPlateBindings.length > 0) {
      setStandalonePlateBindings(draft.studioPlateBindings);
    }
    if (draft.studioSubjectDollId !== undefined) {
      if (!draft.studioSubjectDollId) {
        setStandaloneDollBinding(null);
      } else {
        const dollsNow = studioDolls.length > 0 ? studioDolls : getLocalDolls(uid);
        const matchedDoll = dollsNow.find((d) => d.id === draft.studioSubjectDollId) || null;
        if (matchedDoll) {
          setStandaloneDollBinding(
            resolveVerifiedDollConditioning(matchedDoll, draft.studioSubjectManifestationId || null)
          );
        }
      }
    }
    setIsDraftsModalOpen(false);
  };

  const handleDeleteDraft = async (draftId: string) => {
    try {
      await workspaceRecords.remove(uid, 'worktable', draftId);
      setSavedDrafts((await fetchCompleteDrafts(uid)).filter(draft => draft.id !== 'worktable_active'));
    } catch (error) { setSaveDraftFeedback(error instanceof Error ? error.message : 'Draft could not be deleted.'); }
  };

  const handleLoadBaselineTemplate = (templateZine: (typeof SEED_ZINES)[number]) => {
    setTemplateId(templateZine.id);
    setInput(templateZine.content?.culturalContext || templateZine.title);
    setSelectedTone(templateZine.tone || 'Cryptic');
    if (templateZine.coverImageUrl) {
      const facade: MediaFile = {
        type: 'image',
        url: templateZine.coverImageUrl,
        data: '',
        mimeType: 'image/jpeg',
        name: `${templateZine.title} Facade`,
        isFacade: true,
      };
      setFacadeFile(facade);
    }
    const pages = templateZine.content?.pages;
    if (pages && pages.length > 0) {
      const templateMedia: StudioMediaItem[] = pages
        .filter((p) => Boolean(p.originalMediaUrl))
        .slice(0, 2)
        .map((p, idx) => ({
          id: `template_item_${idx + 1}`,
          accessionCode: `ACC.${String(idx + 1).padStart(3, '0')}`,
          name: `${templateZine.title} - Plate 0${idx + 1}`,
          type: 'image',
          role: 'plate',
          editorialRoles: ['plate', 'reference'],
          commentaryType: 'evidence',
          subjectContext: p.headline || templateZine.title,
          userCommentary: p.bodyCopy?.slice(0, 100) || '',
          permissions: { analyze: true, publish: true, transform: false },
          data: '',
          mimeType: 'image/jpeg',
          url: p.originalMediaUrl!,
          timestamp: Date.now(),
        }));
      setStudioMediaItems(templateMedia);
      setMediaFiles(
        templateMedia.map((m) => ({
          type: m.type,
          url: m.url,
          data: m.data,
          mimeType: m.mimeType,
          name: m.name,
          accessionId: m.id,
          accessionCode: m.accessionCode,
          permissions: m.permissions,
        }))
      );
    }
    setIsDraftsModalOpen(false);
  };

  // Live Resolved @/Cabinet/* Specimens & # Anchors
  const resolvedStudioRefs = useMemo(
    () =>
      resolveStudioSpecimensAndTokens({
        promptText: input,
        selectedSpecimenIds,
        allSpecimens,
        starTagCatalog,
        explicitBindings: activeReferenceBindings,
      }),
    [input, selectedSpecimenIds, allSpecimens, starTagCatalog, activeReferenceBindings]
  );

  const resolvedStudioAnchors = useMemo(
    () =>
      resolveStudioAnchorsAndTopicTags({
        promptText: input,
        activeAnchorIds,
        approvedAnchors,
        customTopicTags,
        uid,
      }),
    [input, activeAnchorIds, approvedAnchors, customTopicTags, uid]
  );

  // Live Cross-Chamber Material Reference Resolution (Wardrobe + The Edit + @mentions)
  const compiledMaterialContext = useMemo(
    () =>
      resolveMaterialReferences({
        references: activeMaterialReferences,
        promptText: input,
        wardrobeItems: wardrobeLibrary,
        edits: savedEditLibrary,
      }),
    [activeMaterialReferences, input, wardrobeLibrary, savedEditLibrary]
  );

  // Full Concordance Library Snapshot across all chambers (read on-demand, never dumped indiscriminately)
  const concordanceLibrary: ConcordanceLibrarySnapshot = useMemo(() => {
    const treatments = getLocalTreatmentRecipes(uid);
    const scryFindings = getLocalScryFindings(uid);
    const linguisticSignature = getLocalLinguisticSignature(uid);
    const dossier = getLocalDossier(uid);
    const motifs = getLocalConcordanceMotifs(uid);
    const previousZines = getLocalZines(uid);
    const aestheticSignature = compileAestheticSignature({
      wardrobeItems: wardrobeLibrary,
      edits: savedEditLibrary,
      treatments,
      linguisticSignature,
      scryFindings,
      zines: previousZines,
      dossier,
      overrides: loadSignatureSignalOverrides(uid),
    });
    return {
      wardrobeItems: wardrobeLibrary,
      edits: savedEditLibrary,
      pocketItems: getLocalPocket(uid),
      specimens: allSpecimens,
      treatments,
      scryFindings,
      linguisticSignature,
      aestheticSignature,
      previousZines,
      motifs,
      destinationRecords: [...canonicalOpenDeskRecords, ...canonicalPocketRecords],
    };
  }, [
    uid,
    wardrobeLibrary,
    savedEditLibrary,
    allSpecimens,
    concordanceRefreshTick,
    canonicalOpenDeskRecords,
    canonicalPocketRecords,
  ]);

  // Unified Concordance Reference Compilation (Wardrobe + Edit + Darkroom + Scry + Scribe + Signature + Zines + Motifs)
  const compiledConcordance = useMemo(() => {
    const bridgedMaterials: UniversalReference[] = activeMaterialReferences.map((m) =>
      createUniversalReference({
        referenceId: m.referenceId,
        sourceType: m.sourceType,
        sourceId: m.sourceId,
        sourceVersion: m.sourceVersion,
        displayLabel: m.displayLabel,
        aliasToken: m.aliasToken,
        intent: m.intent,
        fidelity: m.fidelity,
        authorizedFields: [
          ...(m.includeMetadata ? (['metadata'] as const) : []),
          ...(m.includeImages ? (['images'] as const) : []),
          ...(m.includeCommentary ? (['commentary'] as const) : []),
          'directives',
        ],
        selectedItemIds: m.selectedItemIds,
        targetInstruments: m.targetInstruments,
        publicationPermission: m.publicationPermission,
      })
    );
    const combinedRefs: UniversalReference[] = [...bridgedMaterials];
    for (const cref of activeConcordanceReferences) {
      if (!combinedRefs.some((r) => r.sourceType === cref.sourceType && r.sourceId === cref.sourceId)) {
        combinedRefs.push(cref);
      }
    }
    return compileUniversalReferences({
      references: combinedRefs,
      promptText: input,
      library: concordanceLibrary,
    });
  }, [activeMaterialReferences, activeConcordanceReferences, input, concordanceLibrary]);

  // Pre-generation Editorial Thesis (Domain Detection + Anti-Leakage Guardrails)
  const compiledEditorialThesis = useMemo(
    () =>
      compileEditorialThesis({
        inquiryText: input || SPECTRAL_PROMPTS[promptIndex],
        tone: selectedTone,
        desiredOutput: outputType,
        concordanceManifest: compiledConcordance.manifest,
      }),
    [input, promptIndex, selectedTone, outputType, compiledConcordance.manifest]
  );

  const aestheticCalibrationSummary = useMemo(
    () =>
      resolveAestheticCalibrationMode({
        personalTailorEnabled: tailorGuideState.enabled,
        brandLikenessEnabled: brandLikenessState.enabled,
        rawMode: rawModeActive,
        brandHouseName: brandLikenessState.overlay?.brandName || resolvedBrandIdentity.brandName,
      }),
    [
      tailorGuideState.enabled,
      brandLikenessState.enabled,
      brandLikenessState.overlay?.brandName,
      rawModeActive,
      resolvedBrandIdentity.brandName,
    ]
  );

  const sonicDirectionSummary = useMemo(() => {
    if (!editionSonicSpec) return 'Omitted for this edition';
    const notesTag = editionSonicSpec.preCompositionNotes
      ? ` · Notes: "${editionSonicSpec.preCompositionNotes.slice(0, 72)}${
          editionSonicSpec.preCompositionNotes.length > 72 ? '…' : ''
        }"`
      : '';
    return `${editionSonicSpec.title} (${editionSonicSpec.registrationCode})${notesTag}`;
  }, [editionSonicSpec]);

  const editorialLayoutSummary = useMemo(() => {
    const presetName =
      EDITORIAL_LAYOUT_PRESETS[editionPresentation.preset]?.name || 'Asymmetric Monograph';
    const readingLabel =
      editionPresentation.readingMode === 'spread' ? 'Spread / Lightbox' : 'Scroll';
    return `${presetName} · ${readingLabel} · ${editionPresentation.typography}`;
  }, [editionPresentation]);

  // Separate machine-inferred semantic associations from explicit user-authored # tags
  const inferredSemanticSuggestions = useMemo(() => {
    const inferred: string[] = [];
    const lowerPrompt = input.toLowerCase();
    const heuristicMap: Array<[RegExp, string]> = [
      [/architect|stone|concrete|brutalis|travertine/i, '#architectural-materiality'],
      [/light|shadow|nocturn|twilight|chiaroscuro/i, '#nocturnal-chiaroscuro'],
      [/garment|silhouette|coat|fabric|wool|silk|tailor/i, '#archival-silhouettes'],
      [/sound|sonic|music|cello|piano|ambient/i, '#acoustic-atmosphere'],
      [/memory|archive|nostalg|relic|museum/i, '#material-memory'],
      [/bio|organic|botan|flora|morpholog/i, '#biosemiotics'],
    ];
    for (const [rx, tag] of heuristicMap) {
      if (rx.test(lowerPrompt) && !inferred.includes(tag)) {
        inferred.push(tag);
      }
    }
    if (selectedTone) {
      const toneTag = `#${selectedTone.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      if (!inferred.includes(toneTag)) inferred.push(toneTag);
    }
    return inferred.filter((t) => !customTopicTags.includes(t)).slice(0, 5);
  }, [input, selectedTone, customTopicTags]);

  // Account-level tags drawn from existing user editions & anchors
  const accountSemanticTags = useMemo(() => {
    const pool = new Set<string>();
    for (const anc of approvedAnchors) {
      const slug = `#${anc.label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
      if (slug.length > 2) pool.add(slug);
    }
    for (const z of allContinuumZines.slice(0, 10)) {
      if (z.tone) {
        pool.add(`#${z.tone.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`);
      }
      if (Array.isArray(z.tags)) {
        for (const tg of z.tags) {
          const norm = tg.startsWith('#') ? tg.toLowerCase() : `#${tg.toLowerCase().replace(/[^a-z0-9_-]+/g, '-')}`;
          if (norm.length > 2) pool.add(norm);
        }
      }
    }
    return Array.from(pool).slice(0, 10);
  }, [approvedAnchors, allContinuumZines]);

  // Account Dossier Idiolect prompt packet — applies approved phrasing, pacing, and rhetorical habits before generation
  const idiolectPromptPacket = useMemo(
    () =>
      compileIdiolectPromptPacket({
        enabled: linguisticSigEnabled,
        rawMode: rawModeActive,
        linguisticSignature: idiolectSignature,
        dossier: accountDossierSnapshot,
        excludedDirectives: excludedIdiolectDirectives,
      }),
    [
      linguisticSigEnabled,
      rawModeActive,
      idiolectSignature,
      accountDossierSnapshot,
      excludedIdiolectDirectives,
    ]
  );
  const isIdiolectChipActive = Boolean(linguisticSigEnabled && !rawModeActive);
  const handleToggleIdiolectChip = useCallback(() => {
    setAccountDossierSnapshot(getLocalDossier(uid));
    setIdiolectSignature(getLocalLinguisticSignature(uid));
    if (rawModeActive) {
      setRawModeActive(false);
      setLinguisticSigEnabled(true);
      return;
    }
    setLinguisticSigEnabled((prev) => !prev);
  }, [rawModeActive, uid]);
  const handleToggleSingleIdiolectDirective = useCallback((directive: string) => {
    setExcludedIdiolectDirectives((prev) =>
      prev.includes(directive) ? prev.filter((item) => item !== directive) : [...prev, directive]
    );
  }, []);

  const [isDistillingIdiolectDirection, setIsDistillingIdiolectDirection] = useState(false);
  const [distilledDirectionNotice, setDistilledDirectionNotice] = useState<{
    direction: string;
    rationale: string;
  } | null>(null);

  const handleSynthesizeIdiolectDirectionFromLines = useCallback(async () => {
    if (isDistillingIdiolectDirection) return;
    setIsDistillingIdiolectDirection(true);
    setDistilledDirectionNotice(null);
    try {
      const currentSig =
        getLocalLinguisticSignature(uid) ||
        idiolectSignature ||
        generateDefaultLinguisticSignature(uid);
      const samples = currentSig.corpus?.samples || [];
      const existingDirectives = currentSig.approvedDirectives || [];
      const result = await distillIdiolectDirectionFromSamples(samples, existingDirectives);
      const { signature: updatedSig, added } = appendApprovedDirectiveToSignature(
        currentSig,
        result.direction
      );
      if (added) {
        await saveCompleteIdiolect(uid, updatedSig);
        setIdiolectSignature(updatedSig);
        if (!linguisticSigEnabled || rawModeActive) {
          setRawModeActive(false);
          setLinguisticSigEnabled(true);
        }
        window.dispatchEvent(new CustomEvent('mimi_idiolect_signature_changed'));
      }
      setDistilledDirectionNotice({
        direction: result.direction,
        rationale: result.rationale,
      });
    } catch (err) {
      console.warn('[Studio Idiolect] Failed to synthesize direction from saved lines:', err);
    } finally {
      setIsDistillingIdiolectDirection(false);
    }
  }, [idiolectSignature, isDistillingIdiolectDirection, linguisticSigEnabled, rawModeActive, uid]);

  // Compiled Studio Session State (Pure Compiler — deferred so typing never blocks the main thread)
  const activePresetObj = protocolPresets.find((p) => p.id === protocolPresetId) || null;
  const compiledSession = useMemo(
    () =>
      compileStudioSession({
        promptText: deferredInput,
        effortMode,
        groundingEnabled: useSearch,
        groundingSources,
        researchDepth,
        requireCitations,
        useMaps,
        anchors: resolvedStudioAnchors,
        activeAnchorIds: resolvedStudioAnchors.map((a) => a.id),
        continuumZines: allContinuumZines,
        selectedContinuumIds,
        specimens: allSpecimens,
        selectedSpecimenIds: resolvedStudioRefs.matchedSpecimens.map((s) => s.id),
        activeReferenceBindings: resolvedStudioRefs.resolvedReferenceBindings,
        mediaItems: studioMediaItems,
        linkUrls: referenceMediaItems.map((r) => r.url),
        tailorDnaEnabled: tailorGuideState.enabled,
        tailorScope: {
          prose: tailorGuideState.applyToText,
          spark: tailorGuideState.applyToSuggestions,
          plates: tailorGuideState.applyToImages,
        },
        brandLikenessEnabled: brandLikenessState.enabled,
        brandHouseName: brandLikenessState.overlay?.brandName,
        linguisticSignatureEnabled: linguisticSigEnabled,
        tasteGraphEnabled,
        aestheticDossierEnabled,
        paletteMaterialityEnabled,
        visualGrammarEnabled,
        activeLenses,
        activeTreatment,
        outputType,
        protocolPresetId,
        protocolPresetName: activePresetObj?.name || null,
        templateId,
        tone: selectedTone,
        driftLevel,
        privacy: privacyLevel,
        memoryWriteback,
        rawMode: rawModeActive,
        publishApprovalRequired,
        explicitTopicTags: customTopicTags,
        inferredSemanticTags: inferredSemanticSuggestions,
        sonicDirectionSummary,
        editorialLayoutSummary,
        compositionalIntent,
      }),
    [
      deferredInput,
      effortMode,
      useSearch,
      groundingSources,
      researchDepth,
      requireCitations,
      useMaps,
      resolvedStudioAnchors,
      allContinuumZines,
      selectedContinuumIds,
      allSpecimens,
      resolvedStudioRefs,
      studioMediaItems,
      referenceMediaItems,
      tailorGuideState,
      brandLikenessState,
      linguisticSigEnabled,
      tasteGraphEnabled,
      aestheticDossierEnabled,
      paletteMaterialityEnabled,
      visualGrammarEnabled,
      activeLenses,
      activeTreatment,
      outputType,
      protocolPresetId,
      activePresetObj?.name,
      templateId,
      selectedTone,
      driftLevel,
      privacyLevel,
      memoryWriteback,
      rawModeActive,
      publishApprovalRequired,
      customTopicTags,
      inferredSemanticSuggestions,
      sonicDirectionSummary,
      editorialLayoutSummary,
      compositionalIntent,
    ]
  );

  const sessionCreatedAt = useRef(Date.now());
  const activeDraft: WorktableDraft = useMemo(
    () => ({
      id: 'worktable_active',
      ownerId: uid,
      title: 'Current Studio session',
      input: deferredInput,
      tone: selectedTone,
      driftLevel,
      compositionMode,
      compositionalIntent,
      creativeMode,
      activeTreatmentId: activeTreatment?.id,
      treatmentIntensity,
      selectedContinuumIds,
      activeAnchorIds,
      activeReferenceBindings,
      facadeFile: facadeFile ?? deferredDraftMedia?.facadeFile ?? null,
      mediaFiles: mediaFiles.length > 0 ? mediaFiles : deferredDraftMedia?.mediaFiles || [],
      studioMediaItems:
        studioMediaItems.length > 0 ? studioMediaItems : deferredDraftMedia?.studioMediaItems || [],
      referenceMediaItems:
        referenceMediaItems.length > 0
          ? referenceMediaItems
          : deferredDraftMedia?.referenceMediaItems || [],
      customTopicTags,
      tasks,
      tailorGuideConfig: tailorGuideState,
      templateId,
      protocolPresetId,
      studioConfig: compiledSession.config,
      studioPlateBindings: inheritedEnclosureState ? inheritedEnclosureState.plateBindings : standalonePlateBindings,
      studioSubjectDollId: (inheritedEnclosureState?.dollBinding || standaloneDollBinding)?.dollId || null,
      studioSubjectManifestationId:
        (inheritedEnclosureState?.dollBinding || standaloneDollBinding)?.manifestationId || null,
      createdAt: sessionCreatedAt.current,
      updatedAt: sessionCreatedAt.current,
    }),
    [
      uid,
      deferredInput,
      selectedTone,
      driftLevel,
      compositionMode,
      compositionalIntent,
      creativeMode,
      activeTreatment?.id,
      treatmentIntensity,
      selectedContinuumIds,
      activeAnchorIds,
      activeReferenceBindings,
      facadeFile,
      mediaFiles,
      studioMediaItems,
      referenceMediaItems,
      deferredDraftMedia,
      customTopicTags,
      tasks,
      tailorGuideState,
      templateId,
      protocolPresetId,
      compiledSession.config,
      inheritedEnclosureState,
      standalonePlateBindings,
      standaloneDollBinding,
    ]
  );
  const sessionPersistence = useRecordDraft(
    uid,
    'worktable',
    activeDraft,
    (restored) => {
      sessionCreatedAt.current = restored.createdAt || sessionCreatedAt.current;
      handleRestoreDraft(restored, { isAutoBootRestore: true });
    },
    !userLoading,
    undefined,
    900
  );

  const isSessionHydrated = !userLoading && sessionPersistence.ready;

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('mimi:workspace-restore-status', {
        detail: {
          restoring: !isSessionHydrated && !sessionPersistence.error,
          error: sessionPersistence.error || null,
        },
      })
    );
  }, [isSessionHydrated, sessionPersistence.error]);

  useEffect(() => {
    return () => {
      window.dispatchEvent(
        new CustomEvent('mimi:workspace-restore-status', {
          detail: { restoring: false, error: null },
        })
      );
    };
  }, []);

  useEffect(() => {
    if (!openPocketPicker || !isSessionHydrated) return;
    setIsPocketPickerOpen(true);
    onConsumePocketPickerRequest?.();
  }, [openPocketPicker, isSessionHydrated, onConsumePocketPickerRequest]);

  // Incoming work takes precedence over the restored session and is consumed only after hydration.
  useEffect(() => {
    if (!isSessionHydrated) return;
    // Check if user returned from AnalysisDisplay via Refine
    const pendingRefineRaw = localStorage.getItem('mimi_pending_studio_refine');
    if (pendingRefineRaw) {
      localStorage.removeItem('mimi_pending_studio_refine');
      try {
        const parsed = JSON.parse(pendingRefineRaw);
        if (parsed.text) setInput(parsed.text);
        if (parsed.tone) setSelectedTone(parsed.tone);
        if (parsed.studioConfig?.studio) {
          const st = parsed.studioConfig.studio;
          setEffortMode(st.mode || 'normal');
          setUseSearch(Boolean(st.grounding?.enabled));
          if (st.grounding?.sources?.length) setGroundingSources(st.grounding.sources);
          if (st.grounding?.researchDepth) setResearchDepth(st.grounding.researchDepth);
          setRequireCitations(Boolean(st.grounding?.requireCitations));
          setUseMaps(Boolean(st.grounding?.useMaps));
          if (Array.isArray(st.references?.anchors)) setActiveAnchorIds(st.references.anchors);
          if (Array.isArray(st.references?.continuum)) setSelectedContinuumIds(st.references.continuum);
          if (Array.isArray(st.references?.specimens)) setSelectedSpecimenIds(st.references.specimens);
          if (Array.isArray(st.intelligence?.lenses)) setActiveLenses(st.intelligence.lenses);
          if (typeof st.intelligence?.brandLikeness === 'boolean') {
            updateTailorGuideState((prev) => ({
              ...prev,
              applyBrandLikeness: Boolean(st.intelligence.brandLikeness),
            }));
          }
          if (st.generation?.outputType) setOutputType(st.generation.outputType);
          if (st.governance?.privacy) setPrivacyLevel(st.governance.privacy);
          setRawModeActive(Boolean(st.governance?.rawMode));
          setMemoryWriteback(st.governance?.memoryWriteback || 'approval_required');
          setPublishApprovalRequired(Boolean(st.governance?.publishApprovalRequired));
          setUseMaps(Boolean(st.grounding?.useMaps));
        }
        if (Array.isArray(parsed.materialReferences) && parsed.materialReferences.length > 0) {
          setActiveMaterialReferences(parsed.materialReferences);
        }
        if (Array.isArray(parsed.concordanceReferences) && parsed.concordanceReferences.length > 0) {
          setActiveConcordanceReferences(parsed.concordanceReferences);
        }
        if (Array.isArray(parsed.studioPlateBindings) && parsed.studioPlateBindings.length > 0) {
          setStandalonePlateBindings(parsed.studioPlateBindings);
          const firstSubjectSlot = parsed.studioPlateBindings.find(
            (pb: StudioPlateBinding) => Boolean(pb?.subjectDollId)
          );
          if (firstSubjectSlot?.subjectDollId) {
            const dollsNow = studioDolls.length > 0 ? studioDolls : getLocalDolls(uid);
            const matchedDoll =
              dollsNow.find((d) => d.id === firstSubjectSlot.subjectDollId) || null;
            if (matchedDoll) {
              setStandaloneDollBinding(
                resolveVerifiedDollConditioning(
                  matchedDoll,
                  firstSubjectSlot.subjectManifestationId || null
                )
              );
            }
          }
        }
      } catch {}
    }

    // Consume pending Monograph Enclosure handoff (Reinterpret, Fork Edition, or Doll Passport Casting)
    try {
      const pendingEnclosureRaw = sessionStorage.getItem('mimi_pending_enclosure_handoff');
      if (pendingEnclosureRaw) {
        sessionStorage.removeItem('mimi_pending_enclosure_handoff');
        const parsedHandoff = JSON.parse(pendingEnclosureRaw) as MonographEnclosureHandoffPayload;
        if (parsedHandoff && parsedHandoff.enclosureUrn) {
          hydrateEnclosureHandoff(parsedHandoff);
        }
      }
    } catch {}

    // Consume pending Concordance references staged from Continuum Motifs or other chambers
    try {
      const pendingConcordanceRaw = sessionStorage.getItem('mimi_pending_studio_concordance_refs');
      if (pendingConcordanceRaw) {
        sessionStorage.removeItem('mimi_pending_studio_concordance_refs');
        const incoming: UniversalReference[] = JSON.parse(pendingConcordanceRaw);
        if (Array.isArray(incoming) && incoming.length > 0) {
          setActiveConcordanceReferences((prev) => {
            const next = [...prev];
            for (const ref of incoming) {
              if (!next.some((r) => r.sourceType === ref.sourceType && r.sourceId === ref.sourceId)) {
                next.push(ref);
              }
            }
            return next;
          });
        }
      }
    } catch {}

    // Consume structured Wardrobe / Edit material references sent from Wardrobe or The Edit chambers
    const pendingMaterialRefsRaw = localStorage.getItem('mimi_pending_studio_material_refs');
    if (pendingMaterialRefsRaw) {
      localStorage.removeItem('mimi_pending_studio_material_refs');
      try {
        const incoming: MaterialReference[] = JSON.parse(pendingMaterialRefsRaw);
        if (Array.isArray(incoming) && incoming.length > 0) {
          setWardrobeLibrary(getLocalWardrobeItems(uid));
          setSavedEditLibrary(getLocalSavedEdits(uid));
          setActiveMaterialReferences((prev) => {
            const next = [...prev];
            for (const ref of incoming) {
              if (!next.some((r) => r.sourceType === ref.sourceType && r.sourceId === ref.sourceId)) {
                next.push(ref);
              }
            }
            return next;
          });
        }
      } catch {}
    }

    const applyMatchedAttributionTone = (tone?: string | null) => {
      if (!tone) return;
      const matched = availableToneTagsRef.current.find(
        (t) => t.toLowerCase() === tone.toLowerCase()
      );
      if (matched) {
        setSelectedTone(matched as ToneTag);
      }
    };

    // Check if user bridged a *name-tag, feed zine Try in Studio prompt, or full Scry Studio seed prompt
    const isCurrentlySignedIn = Boolean(user && !user.isAnonymous && !uid.startsWith('ghost_'));
    const pendingPrompt = localStorage.getItem('mimi_pending_studio_prompt');
    const pendingAttribution = consumeStudioZineAttribution();
    const resolvedInitialPrompt = pendingPrompt || pendingAttribution?.prefilledPrompt || '';

    if (pendingAttribution) {
      if (pendingAttribution.pendingSyncAfterAuth && (!isSessionHydrated || !isCurrentlySignedIn)) {
        // Keep staged until Firebase auth finishes hydrating under the signed-in uid.
        stageStudioZineAttribution(pendingAttribution);
        if (pendingPrompt) {
          try {
            localStorage.setItem('mimi_pending_studio_prompt', pendingPrompt);
          } catch {}
        }
      }
      const cleanAttribution: ZineSourceAttribution = pendingAttribution.pendingSyncAfterAuth
        ? { ...pendingAttribution, pendingSyncAfterAuth: false }
        : pendingAttribution;
      setSourceZineAttribution(cleanAttribution);
      setIsLivePromptCustomized(hasEditedPrefilledPrompt(resolvedInitialPrompt, cleanAttribution));
      applyMatchedAttributionTone(cleanAttribution.tone);

      if (pendingAttribution.pendingSyncAfterAuth && isSessionHydrated && isCurrentlySignedIn) {
        const trimmedPrompt = resolvedInitialPrompt.trim();
        const syncKey = `${uid}:${cleanAttribution.zineId}:${trimmedPrompt}`;
        if (autoSyncedAttributionKeyRef.current !== syncKey && trimmedPrompt) {
          autoSyncedAttributionKeyRef.current = syncKey;
          const versionTitle = `${cleanAttribution.title} · My Version`;
          void handleSaveCurrentDraftRef.current(versionTitle, trimmedPrompt).then(() => {
            recordStudioRemixMilestone(cleanAttribution, 'saved_version');
            setSavedAttributedPrompt(trimmedPrompt);
            setSavedLocallyAsGuest(false);
            setSavedCustomVersionNotice('Signed in — your version is saved to your Drafts.');
          });
        }
      } else if (!pendingAttribution.pendingSyncAfterAuth) {
        setSavedAttributedPrompt(null);
        setSavedLocallyAsGuest(false);
        setSavedCustomVersionNotice(null);
      }
    }

    if (pendingPrompt) {
      if (!(pendingAttribution?.pendingSyncAfterAuth && (!isSessionHydrated || !isCurrentlySignedIn))) {
        localStorage.removeItem('mimi_pending_studio_prompt');
      }
      latestInputRef.current = pendingPrompt;
      setInput(pendingPrompt);
    } else if (pendingAttribution?.prefilledPrompt) {
      latestInputRef.current = pendingAttribution.prefilledPrompt;
      setInput(pendingAttribution.prefilledPrompt);
    }

    const pendingTag = localStorage.getItem('mimi_pending_star_tag');
    if (pendingTag) {
      localStorage.removeItem('mimi_pending_star_tag');
      setInput((prev) =>
        prev.includes(pendingTag) ? prev : prev.trim() ? `${prev.trim()} ${pendingTag} ` : `${pendingTag} `
      );
    }

    const applyPendingScryBinding = (rawPayload?: any) => {
      try {
        const parsed =
          rawPayload ||
          JSON.parse(
            localStorage.getItem('mimi_pending_studio_scry_binding') || 'null'
          );
        if (!parsed || !parsed.scryTag) return;
        localStorage.removeItem('mimi_pending_studio_scry_binding');
        setInput((prev) =>
          prev.includes(parsed.scryTag)
            ? prev
            : prev.trim()
            ? `${prev.trim()} ${parsed.scryTag} `
            : `${parsed.scryTag} `
        );
        const now = Date.now();
        setActiveReferenceBindings((prev) => {
          if (
            prev.some(
              (b) =>
                b.sourceObjectId === parsed.findingId ||
                b.objectName.includes(parsed.scryTag)
            )
          ) {
            return prev;
          }
          return [
            {
              id: `bind_scry_${now}`,
              sourceObjectId: parsed.findingId || `scry_${now}`,
              sourceType: 'specimen',
              objectName: `${parsed.label} (${parsed.scryTag})`,
              previewUrl: parsed.visualPreviewUrl,
              roles: ['citation', 'narrative'],
              scope: 'zine',
              influenceStrength: 85,
              userInstruction:
                parsed.retrievedEvidence ||
                `Ground composition in Scry lineage reference ${parsed.scryTag}.`,
            },
            ...prev,
          ];
        });
      } catch {}
    };

    applyPendingScryBinding();

    const handleBridgeEvent = (ev: Event) => {
      const custom = ev as CustomEvent<{
        starTag?: string;
        promptText?: string;
        prompt?: string;
        sourceAttribution?: ZineSourceAttribution;
        scryBinding?: any;
        materialReferences?: MaterialReference[];
        concordanceReferences?: UniversalReference[];
      }>;
      const incomingAttribution =
        custom.detail?.sourceAttribution || consumeStudioZineAttribution();
      const promptText =
        custom.detail?.promptText ||
        custom.detail?.prompt ||
        localStorage.getItem('mimi_pending_studio_prompt') ||
        incomingAttribution?.prefilledPrompt;
      if (incomingAttribution) {
        const cleanIncoming: ZineSourceAttribution = incomingAttribution.pendingSyncAfterAuth
          ? { ...incomingAttribution, pendingSyncAfterAuth: false }
          : incomingAttribution;
        setSourceZineAttribution(cleanIncoming);
        setIsLivePromptCustomized(hasEditedPrefilledPrompt(promptText || '', cleanIncoming));
        setSavedAttributedPrompt(null);
        setSavedLocallyAsGuest(false);
        setSavedCustomVersionNotice(null);
        applyMatchedAttributionTone(cleanIncoming.tone);
      }
      if (promptText) {
        localStorage.removeItem('mimi_pending_studio_prompt');
        latestInputRef.current = promptText;
        setInput(promptText);
      }
      const starTag = custom.detail?.starTag || localStorage.getItem('mimi_pending_star_tag');
      if (starTag) {
        localStorage.removeItem('mimi_pending_star_tag');
        refreshStarTagCatalog();
        const formatted = formatStarTag(starTag);
        setInput((prev) =>
          prev.includes(formatted) ? prev : prev.trim() ? `${prev.trim()} ${formatted} ` : `${formatted} `
        );
        const freshCatalog = buildStarTagCatalog({
          specimens: getLocalSpecimens(uid),
          anchors: getLocalAnchors(uid),
          recipes: getLocalTreatmentRecipes(uid),
          dolls: getLocalDolls(uid),
          wardrobeItems: getLocalWardrobeItems(uid),
        });
        const found = freshCatalog.find((c) => c.starTag.toLowerCase() === formatted.toLowerCase());
        if (found) {
          upsertBindingFromCatalogItem(found, true);
        }
      }
      if (custom.detail?.scryBinding || localStorage.getItem('mimi_pending_studio_scry_binding')) {
        applyPendingScryBinding(custom.detail?.scryBinding);
      }
      if (Array.isArray(custom.detail?.materialReferences) && custom.detail.materialReferences.length > 0) {
        setWardrobeLibrary(getLocalWardrobeItems(uid));
        setSavedEditLibrary(getLocalSavedEdits(uid));
        setActiveMaterialReferences((prev) => {
          const next = [...prev];
          for (const ref of custom.detail.materialReferences as MaterialReference[]) {
            if (!next.some((r) => r.sourceType === ref.sourceType && r.sourceId === ref.sourceId)) {
              next.push(ref);
            }
          }
          return next;
        });
      }
      if (Array.isArray(custom.detail?.concordanceReferences) && custom.detail.concordanceReferences.length > 0) {
        setActiveConcordanceReferences((prev) => {
          const next = [...prev];
          for (const ref of custom.detail.concordanceReferences as UniversalReference[]) {
            if (!next.some((r) => r.sourceType === ref.sourceType && r.sourceId === ref.sourceId)) {
              next.push(ref);
            }
          }
          return next;
        });
      }
      try {
        const pendingEnclosureRaw = sessionStorage.getItem('mimi_pending_enclosure_handoff');
        if (pendingEnclosureRaw) {
          sessionStorage.removeItem('mimi_pending_enclosure_handoff');
          const parsedHandoff = JSON.parse(pendingEnclosureRaw) as MonographEnclosureHandoffPayload;
          if (parsedHandoff && parsedHandoff.enclosureUrn) {
            hydrateEnclosureHandoff(parsedHandoff);
          }
        }
      } catch {}

      const pendingBridge = consumePendingContinuumBridge();
      if (pendingBridge) {
        setStagedContinuumBridge(pendingBridge);
        setContinuumBridgeNote(pendingBridge.bridgeNote || '');
        setIsBridgeNoteOpen(Boolean(pendingBridge.bridgeNote));
        setSelectedContinuumIds((prev) =>
          prev.includes(pendingBridge.parent.zineId)
            ? prev
            : [pendingBridge.parent.zineId, ...prev]
        );
        if (pendingBridge.suggestedPrompt && !promptText) {
          setInput(pendingBridge.suggestedPrompt);
        }
        if (pendingBridge.parent.tone) {
          setSelectedTone(pendingBridge.parent.tone);
        }
      }
    };

    const initialBridge = consumePendingContinuumBridge();
    if (initialBridge) {
      setStagedContinuumBridge(initialBridge);
      setContinuumBridgeNote(initialBridge.bridgeNote || '');
      setIsBridgeNoteOpen(Boolean(initialBridge.bridgeNote));
      setSelectedContinuumIds((prev) =>
        prev.includes(initialBridge.parent.zineId)
          ? prev
          : [initialBridge.parent.zineId, ...prev]
      );
      if (initialBridge.suggestedPrompt) {
        setInput((prev) => (prev.trim() ? prev : initialBridge.suggestedPrompt));
      }
      if (initialBridge.parent.tone) {
        setSelectedTone(initialBridge.parent.tone);
      }
    }

    window.addEventListener('mimi:bridge-to-studio', handleBridgeEvent);
    return () => {
      window.removeEventListener('mimi:bridge-to-studio', handleBridgeEvent);
    };
  }, [uid, isSessionHydrated]);

  const [dismissedAutocompleteInput, setDismissedAutocompleteInput] = useState<string | null>(null);
  const trailingAtQuery = detectTrailingAtQuery(input);
  const trailingHashQuery = detectTrailingHashQuery(input);

  const addressCandidates = useMemo(() => {
    const pocketItems = getLocalPocket(uid);
    const resolvePocketTitle = (p: (typeof pocketItems)[number]) =>
      (
        p.content?.plateHeadline ||
        p.content?.zineTitle ||
        p.content?.scriptHeadline ||
        p.content?.metaphor ||
        p.content?.prompt ||
        p.content?.omenText ||
        `Pocket ${p.type}`
      )
        .trim()
        .slice(0, 64);

    const list: Array<{
      id: string;
      token: string;
      title: string;
      kind: string;
      hasVisual?: boolean;
    }> = [
      ...pocketItems.slice(0, 8).map((p) => {
        const title = resolvePocketTitle(p);
        return {
          id: p.id,
          token:
            '@' +
            (title || p.id)
              .toLowerCase()
              .replace(/[^a-z0-9_-]+/g, '-')
              .replace(/^-|-$/g, ''),
          title,
          kind: `Pocket · ${p.type}`,
          hasVisual: Boolean(p.content?.imageUrl || p.content?.coverImageUrl),
        };
      }),
      ...allSpecimens.map((sp) => ({
        id: sp.id,
        token:
          '@' +
          (sp.starTag || sp.title)
            .replace(/^[\*@]+/, '')
            .toLowerCase()
            .replace(/[^a-z0-9_-]+/g, '-'),
        title: sp.title,
        kind: `Specimen · ${sp.category}`,
        hasVisual: Boolean(sp.imageUrl),
      })),
      ...wardrobeLibrary.map((w) => ({
        id: w.id,
        token: buildWardrobeAlias(w),
        title: w.title,
        kind: `Wardrobe · ${w.category}`,
        hasVisual: Boolean(w.imageUrl),
      })),
      ...savedEditLibrary.map((ed) => ({
        id: ed.id,
        token: buildEditAlias(ed),
        title: ed.title,
        kind: 'The Edit · Curatorial Set',
        hasVisual: Boolean(ed.members && ed.members.length > 0),
      })),
      ...approvedAnchors.map((anc) => ({
        id: anc.id,
        token: '@' + anc.label.toLowerCase().replace(/[^a-z0-9_-]+/g, '-'),
        title: anc.label,
        kind: `Anchor · ${anc.anchorType}`,
      })),
      ...studioDolls.map((doll) => ({
        id: doll.id,
        token:
          '@' +
          (doll.aliases?.[0] || doll.starTag || doll.name)
            .replace(/^[*@]+/, '')
            .replace(/[^a-zA-Z0-9_-]+/g, '_'),
        title: doll.name,
        kind: 'Doll Passport · Cast',
        hasVisual: Boolean(doll.canonicalPortraitUrl || doll.baseDollUrl),
      })),
      ...allContinuumZines.slice(0, 6).map((z) => ({
        id: z.id,
        token: '@' + (z.slug || z.title).toLowerCase().replace(/[^a-z0-9_-]+/g, '-'),
        title: z.title,
        kind: 'Edition · Project',
        hasVisual: Boolean(z.coverImageUrl),
      })),
    ];
    const q = trailingAtQuery || '';
    if (!q) return list.slice(0, 16);
    return list
      .filter(
        (item) =>
          item.token.toLowerCase().includes(q) ||
          item.title.toLowerCase().includes(q) ||
          item.kind.toLowerCase().includes(q)
      )
      .slice(0, 16);
  }, [uid, studioDolls, wardrobeLibrary, savedEditLibrary, allSpecimens, approvedAnchors, allContinuumZines, trailingAtQuery]);

  const defaultTopicMotifs = [
    '#material-memory',
    '#brutalism',
    '#chiaroscuro',
    '#biosemiotics',
    '#archival-silhouettes',
    '#travertine',
    '#composure',
    '#post-digital',
  ];

  const handleInsertAtToken = (token: string, id?: string, kind?: string) => {
    if (trailingAtQuery !== null) {
      setInput((prev) => prev.replace(/@([a-zA-Z0-9._-]*)$/, `${token} `));
    } else {
      setInput((prev) =>
        prev.includes(token) ? prev : prev.trim() ? `${prev.trim()} ${token} ` : `${token} `
      );
    }
    if (id && kind?.startsWith('Pocket')) {
      const pItem = getLocalPocket(uid).find((p) => p.id === id);
      if (pItem && !activeReferenceBindings.some((b) => b.sourceObjectId === pItem.id)) {
        const objectName = (
          pItem.content?.plateHeadline ||
          pItem.content?.zineTitle ||
          pItem.content?.scriptHeadline ||
          pItem.content?.metaphor ||
          pItem.content?.prompt ||
          `Pocket ${pItem.type}`
        )
          .trim()
          .slice(0, 80);
        setActiveReferenceBindings((prev) => [
          ...prev,
          {
            id: `ref_pocket_${pItem.id}`,
            sourceObjectId: pItem.id,
            sourceType: 'specimen',
            objectName,
            previewUrl: pItem.content?.imageUrl || pItem.content?.coverImageUrl,
            roles: ['aesthetic'],
            scope: 'zine',
            influenceStrength: 0.65,
            userInstruction:
              pItem.content?.prompt ||
              pItem.content?.metaphor ||
              `Canonical Pocket reference (${pItem.type}) linked by @ mention without duplicating source.`,
          },
        ]);
      }
    } else if (id && kind?.startsWith('Wardrobe')) {
      const wItem = wardrobeLibrary.find((w) => w.id === id);
      if (wItem && !activeMaterialReferences.some((r) => r.sourceType === 'wardrobe_item' && r.sourceId === id)) {
        setActiveMaterialReferences((prev) => [...prev, createWardrobeMaterialReference(wItem)]);
      }
    } else if (id && kind?.startsWith('The Edit')) {
      const edItem = savedEditLibrary.find((e) => e.id === id);
      if (edItem && !activeMaterialReferences.some((r) => r.sourceType === 'edit' && r.sourceId === id)) {
        setActiveMaterialReferences((prev) => [...prev, createEditMaterialReference(edItem)]);
      }
    } else if (id && kind?.startsWith('Specimen') && !selectedSpecimenIds.includes(id)) {
      setSelectedSpecimenIds((prev) => [...prev, id]);
    } else if (id && kind?.startsWith('Anchor') && !activeAnchorIds.includes(id)) {
      setActiveAnchorIds((prev) => [...prev, id]);
    } else if (id && kind?.startsWith('Doll Passport')) {
      const matchedDoll = studioDolls.find((d) => d.id === id);
      const resolved = matchedDoll
        ? resolveVerifiedDollConditioning(matchedDoll, matchedDoll.activeManifestationId || null)
        : null;
      if (resolved) {
        appendSubjectBindingToSlot('cover', resolved, studioDolls);
      }
    } else if (id && kind?.startsWith('Edition') && !selectedContinuumIds.includes(id)) {
      setSelectedContinuumIds((prev) => [...prev, id]);
    }
    setIsAddressMenuOpen(false);
  };

  const handleInsertHashTag = (tag: string) => {
    const normalized = tag.startsWith('#') ? tag.toLowerCase() : `#${tag.toLowerCase()}`;
    if (trailingHashQuery !== null) {
      setInput((prev) => prev.replace(/#([a-zA-Z0-9_-]*)$/, `${normalized} `));
    } else {
      setInput((prev) =>
        prev.includes(normalized)
          ? prev
          : prev.trim()
          ? `${prev.trim()} ${normalized} `
          : `${normalized} `
      );
    }
    if (!customTopicTags.includes(normalized)) {
      setCustomTopicTags((prev) => [...prev, normalized]);
    }
    setCustomTagInput('');
    setIsTagMenuOpen(false);
  };

  const handleOpenContextPanel = (panelKey: StudioContextPanelKey) => {
    if (panelKey === 'anchors') setIsAnchorsDrawerOpen(true);
    else if (panelKey === 'continuum') setIsContinuumDrawerOpen(true);
    else if (panelKey === 'treatments') setIsTreatmentsDrawerOpen(true);
    else if (panelKey === 'media') setIsMediaDrawerOpen(true);
    else if (panelKey === 'pocket') setIsPocketPickerOpen(true);
    else if (panelKey === 'receipt') setIsReceiptOpen(true);
    else if (panelKey === 'approval') setIsMioGatewayOpen(true);
    else if (panelKey === 'intent') setIsIntentPanelOpen(true);
    else setActiveContextPanel(panelKey);
  };

  const handleToggleInstrumentFromDrawer = (instrumentId: string) => {
    switch (instrumentId) {
      case 'intel_tailor_dna':
        updateTailorGuideState((prev) => ({ ...prev, enabled: !prev.enabled }));
        break;
      case 'intel_linguistic_sig':
        setLinguisticSigEnabled((prev) => !prev);
        break;
      case 'intel_aesthetic_dossier':
        setAestheticDossierEnabled((prev) => !prev);
        break;
      case 'intel_palette_materiality':
        setPaletteMaterialityEnabled((prev) => !prev);
        break;
      case 'intel_visual_grammar':
        setVisualGrammarEnabled((prev) => !prev);
        break;
      case 'res_search_grounding':
        handleSetSearchGrounding(!useSearch);
        break;
      case 'res_citations_evidence':
        setRequireCitations((prev) => !prev);
        break;
      case 'res_claim_verification':
        setUseMaps((prev) => !prev);
        break;
      case 'gov_approval_gateways':
        setPublishApprovalRequired((prev) => !prev);
        break;
      case 'gov_raw_clear_mode':
        setRawModeActive((prev) => !prev);
        break;
      default:
        if (instrumentId.startsWith('lens_')) {
          const lensId = instrumentId.replace('lens_', '') as StudioLensId;
          setActiveLenses((prev) =>
            prev.some((l) => l.id === lensId)
              ? prev.filter((l) => l.id !== lensId)
              : [
                  ...prev,
                  {
                    id: lensId,
                    weight: 0.75,
                    ...(lensId === 'biosemiotic' ? { mode: biosemioticMode } : {}),
                  },
                ]
          );
        }
        break;
    }
  };

  const handleApplyProtocolPreset = (preset: StudioProtocolPreset) => {
    const cfg = preset.config;
    setProtocolPresetId(preset.id);
    setEffortMode(cfg.mode);
    setUseSearch(cfg.grounding.enabled);
    setGroundingSources(cfg.grounding.sources);
    setResearchDepth(cfg.grounding.researchDepth);
    setRequireCitations(cfg.grounding.requireCitations);
    setUseMaps(Boolean(cfg.grounding.useMaps));
    updateTailorGuideState((prev) => ({
      ...prev,
      enabled: cfg.intelligence.tailorDna,
      applyToText: cfg.intelligence.tailorScope?.prose ?? cfg.intelligence.tailorDna,
      applyToSuggestions: cfg.intelligence.tailorScope?.spark ?? cfg.intelligence.tailorDna,
      applyToImages: cfg.intelligence.tailorScope?.plates ?? cfg.intelligence.tailorDna,
    }));
    setLinguisticSigEnabled(cfg.intelligence.linguisticSignature);
    setTasteGraphEnabled(false);
    setAestheticDossierEnabled(cfg.intelligence.aestheticDossier);
    setPaletteMaterialityEnabled(cfg.intelligence.paletteMateriality);
    setVisualGrammarEnabled(cfg.intelligence.visualGrammar);
    setActiveLenses(cfg.intelligence.lenses);
    setOutputType(cfg.generation.outputType);
    if (availableToneTags.includes(cfg.generation.tone)) {
      setSelectedTone(cfg.generation.tone);
    }
    setDriftLevel(cfg.generation.driftLevel);
    if (cfg.generation.compositionalIntent) {
      setCompositionalIntent(normalizeCompositionalIntent(cfg.generation.compositionalIntent));
    } else if (cfg.generation.creativeMode) {
      setCompositionalIntent(migrateLegacyCreativeModeToIntent(cfg.generation.creativeMode));
    }
    setPrivacyLevel(cfg.governance.privacy);
    setMemoryWriteback(cfg.governance.memoryWriteback);
    setRawModeActive(cfg.governance.rawMode);
    setPublishApprovalRequired(cfg.governance.publishApprovalRequired);
  };

  const handleRemoveChip = (chipId: string) => {
    if (chipId === 'chip_intent') setCompositionalIntent(createDefaultCompositionalIntent());
    else if (chipId === 'chip_grounding') setUseSearch(false);
    else if (chipId === 'chip_anchors') {
      setActiveAnchorIds([]);
      setCustomTopicTags([]);
      setInput((prev) => prev.replace(/(?:^|\s)#[a-zA-Z0-9_-]{2,48}/g, ' ').replace(/\s+/g, ' ').trim());
    } else if (chipId === 'chip_continuum') setSelectedContinuumIds([]);
    else if (chipId === 'chip_specimens') {
      setSelectedSpecimenIds([]);
      setInput((prev) => prev.replace(/(?:^|\s)@[a-zA-Z0-9._-]{2,64}/g, ' ').replace(/\s+/g, ' ').trim());
    } else if (chipId === 'chip_treatment') setActiveTreatment(null);
    else if (chipId === 'chip_dna')
      updateTailorGuideState((prev) => ({ ...prev, enabled: false }));
    else if (chipId === 'chip_brand_likeness')
      updateTailorGuideState((prev) => ({ ...prev, applyBrandLikeness: false }));
    else if (chipId === 'chip_idiolect') setLinguisticSigEnabled(false);
    else if (chipId === 'chip_output_type') setOutputType('zine');
    else if (chipId === 'chip_raw_mode') setRawModeActive(false);
    else if (chipId.startsWith('chip_lens_')) {
      const lid = chipId.replace('chip_lens_', '') as StudioLensId;
      setActiveLenses((prev) => prev.filter((l) => l.id !== lid));
    }
  };

  const resolvedStarScene = resolveStarTagsForScene(input, starTagCatalog);
  const trailingStarQuery = detectTrailingStarQuery(input);
  const effectiveStarQuery =
    trailingStarQuery !== null ? trailingStarQuery : starTagSearchQuery.replace(/^\*+/, '').toLowerCase();
  const filteredStarCatalog = starTagCatalog.filter((item) => {
    const matchesKind = starTagFilterKind === 'all' || item.kind === starTagFilterKind;
    const matchesQuery =
      !effectiveStarQuery ||
      (item.starTag || '').toLowerCase().includes(effectiveStarQuery) ||
      (item.title || '').toLowerCase().includes(effectiveStarQuery) ||
      (item.materialNotes || '').toLowerCase().includes(effectiveStarQuery) ||
      (item.category || '').toLowerCase().includes(effectiveStarQuery);
    return matchesKind && matchesQuery;
  });

  const proposedCompositionMarkers = useMemo(
    () =>
      findProposedMarkersForComposition(
        input,
        starTagCatalog,
        [
          ...selectedSpecimenIds,
          ...activeReferenceBindings.map((b) => b.sourceObjectId),
        ],
        [
          ...activeReferenceBindings.map((b) => b.starTag || '').filter(Boolean),
          ...resolvedStarScene.extractedTags,
        ]
      ),
    [input, starTagCatalog, selectedSpecimenIds, activeReferenceBindings, resolvedStarScene.extractedTags]
  );

  const activeInspectedReferenceData: SpecimenReferenceInspectorData | null = useMemo(() => {
    if (!inspectingReferenceId) return null;
    const binding = activeReferenceBindings.find((b) => b.id === inspectingReferenceId);
    if (!binding) return null;
    return {
      id: binding.id,
      specimenId: binding.sourceObjectId,
      title: binding.objectName,
      starTag: binding.starTag,
      category: binding.category,
      sourceType: binding.originSourceType || 'cabinet',
      imageUrl: binding.previewUrl,
      paletteHex: binding.paletteHex,
      materialNotes: binding.materialNotes,
      conceptualBrief: binding.conceptualBrief,
      applicationTarget: normalizeApplicationTarget(binding),
      directive: binding.directive ?? binding.userInstruction ?? '',
      ledger: binding.ledger,
      productUrl: binding.productUrl,
      affiliateMeta: binding.affiliateMeta,
      visibility: binding.visibility || {
        showInlineInZine: true,
        showOutboundProductLink: Boolean(binding.productUrl),
      },
    };
  }, [inspectingReferenceId, activeReferenceBindings]);

  const handleRequestLift = () => {
    const liveInput = promptFieldRef.current?.flush() ?? latestInputRef.current ?? input;
    const initiationCheck = validateBlankAccountIssueInitiation({
      promptText: liveInput,
      userProfile: null,
      attachedSpecimensCount:
        studioMediaItems.length + resolvedStudioRefs.matchedSpecimens.length,
      activeAnchorsCount: resolvedStudioAnchors.length,
      rawModeActive,
    });
    if (!initiationCheck.canInitiate) {
      setValidationError(
        initiationCheck.validationError ||
          'Enter a raw thought, secret, or attach a specimen/anchor to seed the session.'
      );
      return;
    }
    setValidationError(null);

    const isGhostSession = !user || user.isAnonymous || uid.startsWith('ghost_');
    const fundingModeLabel = byokStatus.active
      ? `BYOK · Self-Funded Gemini Key (${byokStatus.maskedKey})`
      : isGhostSession
      ? 'Ghost Mode (Local / Zero Platform Spend)'
      : 'Account Managed / Studio Allowance';
    const estimatedAllowanceLabel = byokStatus.active
      ? 'Billed directly to your Google AI key (zero platform allowance used)'
      : isGhostSession
      ? 'No metered cloud charge'
      : effortMode === 'deep'
      ? 'Deep Monograph tier (reconciled on actual usage)'
      : 'Standard / Lite tier (reconciled on actual usage)';

    const totalCanonicalRefs =
      resolvedStudioAnchors.length +
      selectedContinuumIds.length +
      resolvedStudioRefs.matchedSpecimens.length +
      resolvedStudioRefs.resolvedReferenceBindings.length +
      compiledMaterialContext.resolved.length +
      ascensionSelections.length;

    const attachedAssetsSummary =
      studioMediaItems.length > 0 || referenceMediaItems.length > 0
        ? `${studioMediaItems.length} file${studioMediaItems.length === 1 ? '' : 's'}${
            referenceMediaItems.length > 0 ? ` · ${referenceMediaItems.length} link${referenceMediaItems.length === 1 ? '' : 's'}` : ''
          }`
        : 'None attached';

    const canonicalReferencesSummary =
      totalCanonicalRefs > 0
        ? `${totalCanonicalRefs} canonical reference${totalCanonicalRefs === 1 ? '' : 's'}${
            ascensionSelections.length > 0
              ? ` (${ascensionSelections.length} Ascension visual ref${
                  ascensionSelections.length === 1 ? '' : 's'
                })`
              : ''
          } · Private composition only`
        : 'None bound';

    const userTagsSummary =
      (compiledSession.provenance.explicitUserTags || []).length > 0
        ? (compiledSession.provenance.explicitUserTags || []).join(' ')
        : 'None assigned';

    const inferredAssociationsSummary =
      (compiledSession.provenance.inferredSemanticTags || []).length > 0
        ? `${(compiledSession.provenance.inferredSemanticTags || []).join(' ')} (secondary context)`
        : undefined;

    const activePacket = compiledSession.gatewayPacket;
    const activeApproachText = (
      activePacket.explicitDescriptors.length > 0
        ? activePacket.explicitDescriptors
        : activePacket.inferredDescriptors
    )
      .map(getDescriptorLabel)
      .join(' + ');
    const compositionalIntentSummary = activePacket.isAdaptive
      ? `Adaptive · ${activeApproachText} (Inferred from inquiry)`
      : `${formatCompositionalIntentShortSummary(compositionalIntent)}${
          activePacket.verbatimDirective.trim()
            ? ` · "${activePacket.verbatimDirective.trim().slice(0, 72)}${
                activePacket.verbatimDirective.trim().length > 72 ? '…' : ''
              }"`
            : ''
        }`;

    const gatewayPostureSummary = `${activePacket.epistemicPosture.value.label} (${
      activePacket.epistemicPosture.source === 'explicit_user' ? 'Explicit' : 'Inferred'
    }) · ${activePacket.structure.value.label} (${
      activePacket.structure.source === 'explicit_user' ? 'Explicit' : 'Inferred'
    })`;

    const activeDollForCheckpoint =
      inheritedEnclosureState?.layers.subject
        ? inheritedEnclosureState.dollBinding
        : !inheritedEnclosureState && standaloneDollBinding?.isVerifiedImageBound
        ? standaloneDollBinding
        : null;

    const checkpointGatheredRefs =
      activeDollForCheckpoint?.isVerifiedImageBound &&
      activeDollForCheckpoint.conditioningImageUrl
        ? [
            {
              id: `doll_cond_${activeDollForCheckpoint.dollId}`,
              assetId: activeDollForCheckpoint.dollId,
              assetTitle: activeDollForCheckpoint.manifestationLabel
                ? `Verified Doll Conditioning · ${activeDollForCheckpoint.manifestationLabel}`
                : 'Verified Doll Passport Conditioning (Private)',
              fileName: `${activeDollForCheckpoint.dollName} (${activeDollForCheckpoint.starTag})`,
              mimeType: 'image/png',
              sizeBytes: 0,
              kind: 'image' as const,
              previewDataUrl: activeDollForCheckpoint.conditioningImageUrl,
            },
          ]
        : undefined;

    const mergedWarnings = Array.from(
      new Set([
        ...(compiledSession.preflight?.warnings || []),
        ...compiledInheritance.checkpointSummary.warnings,
      ])
    );

    const spec = buildEditorialCheckpoint({
      actionType: 'generate',
      premise: liveInput.trim(),
      effortMode: effortMode.toUpperCase(),
      outputType: outputType.toUpperCase(),
      activeProofCode: activeApprovedProofCode,
      activeProofLabel: activeTasteVersion?.label || null,
      aestheticCalibrationSummary: aestheticCalibrationSummary.label,
      idiolectSummary: idiolectPromptPacket.enabled
        ? idiolectPromptPacket.directives.length > 0
          ? `${idiolectPromptPacket.sourceLabel} — ${idiolectPromptPacket.directives[0]}`
          : idiolectPromptPacket.sourceLabel
        : undefined,
      compositionalIntentSummary,
      gatewayPostureSummary,
      directiveConflicts: activePacket.conflicts.map((c) => ({
        title: c.title,
        summary: c.summary,
      })),
      manifestationTreatmentConflicts:
        compiledInheritance.checkpointSummary.doubleTreatmentCautions,
      sonicDirectionSummary,
      editorialLayoutSummary,
      attachedAssetsSummary,
      canonicalReferencesSummary,
      inheritedEnclosureSummary:
        compiledInheritance.checkpointSummary.inheritedEnclosureSummary,
      dollConditioningSummary:
        compiledInheritance.checkpointSummary.dollConditioningSummary,
      plateBindingsSummary:
        compiledInheritance.checkpointSummary.plateBindingsSummary,
      brandGovernanceSummary:
        compiledInheritance.checkpointSummary.brandGovernanceSummary,
      gatheredReferences: checkpointGatheredRefs,
      userTagsSummary,
      inferredAssociationsSummary,
      useSearchGrounding: useSearch,
      boundReferencesCount:
        totalCanonicalRefs +
        studioMediaItems.length +
        (activeDollForCheckpoint?.isVerifiedImageBound ? 1 : 0),
      fundingModeLabel,
      estimatedAllowanceLabel,
      blockers: compiledSession.preflight?.blockers || [],
      warnings: mergedWarnings,
    });

    setPendingLiftCheckpoint(spec);
  };

  const submissionLock = useRef(false);
  const handleSubmit = async () => {
    if (submissionLock.current) return;
    const liveInput = promptFieldRef.current?.flush() ?? latestInputRef.current;
    const liveCoverTitle = coverTitleFieldRef.current?.flush() ?? customCoverTitle;
    const liveCoverSubtitle = coverSubtitleFieldRef.current?.flush() ?? customCoverSubtitle;
    const initiationCheck = validateBlankAccountIssueInitiation({
      promptText: liveInput,
      userProfile: null,
      attachedSpecimensCount:
        studioMediaItems.length + resolvedStudioRefs.matchedSpecimens.length,
      activeAnchorsCount: resolvedStudioAnchors.length,
      rawModeActive,
    });
    if (!initiationCheck.canInitiate) {
      setValidationError(
        initiationCheck.validationError ||
          'Enter a raw thought, secret, or attach a specimen/anchor to seed the session.'
      );
      return;
    }
    setValidationError(null);

    const starResolved = resolvedStudioRefs.starResolved;
    const derivedAccessions = mergeStudioAccessions(
      studioMediaItems,
      resolvedStudioRefs.specimenAccessions
    );

    const derivedTouchpoints: SemioticTouchpoint[] = [
      ...studioMediaItems
        .filter((m) => Boolean(m.touchpoint?.label))
        .map((m, idx) => ({
          id: m.touchpoint?.id || `tp_${m.id}_${idx}`,
          ownerId: uid,
          subjectObjectId: m.linkedObjectId || m.id,
          kind: m.touchpoint!.kind,
          categoryLabel: `OBJECT / ${m.touchpoint!.kind.toUpperCase()}`,
          label: m.touchpoint!.label,
          subtitle: m.subjectContext || m.name,
          annotation: m.touchpoint!.annotation || m.userCommentary || '',
          pillarTags: m.touchpoint!.pillarTags || ['Materiality'],
          assetIds: [m.id],
          assetUrl: m.url,
          starTag: m.starTag || formatStarTag(m.touchpoint!.label),
          links: m.touchpoint!.sourceUrl
            ? [{ url: m.touchpoint!.sourceUrl, relation: 'source' as const }]
            : [],
          tags: [m.touchpoint!.kind],
          commercialRelationship: m.touchpoint!.commercialRelationship || 'independent',
          anchoredAccessionIds: [m.id],
          anchoredPlateNumbers: [idx + 1],
          createdAt: new Date().toISOString(),
        })),
    ];

    const derivedCommentary: CommentaryBlock[] = [
      {
        id: 'comm_collective_thesis',
        editorialId: 'worktable_001',
        text: stripEditorialContextBundle(liveInput.trim()),
        origin: 'user',
        status: 'approved',
        sourceAccessionIds: derivedAccessions.map((a) => a.id),
        sourceTouchpointIds: derivedTouchpoints.map((t) => t.id),
        createdAt: new Date().toISOString(),
      },
      ...studioMediaItems
        .filter((m) => Boolean(m.userCommentary?.trim()))
        .map((m) => ({
          id: `comm_${m.id}`,
          editorialId: 'worktable_001',
          text: m.userCommentary!.trim(),
          origin: 'user' as const,
          status: 'approved' as const,
          sourceAccessionIds: [m.id],
          sourceTouchpointIds: m.touchpoint?.label ? [`tp_${m.id}`] : [],
          createdAt: new Date().toISOString(),
        })),
    ];

    const facadeFromModal = studioMediaItems.find(
      (m) =>
        m.mimeType !== 'text/uri-list' &&
        (m.targetSection === 'cover' ||
          m.role === 'facade' ||
          m.editorialRoles?.includes('facade'))
    );
    const resolvedFacadeUrl =
      (facadeFromModal?.url) ||
      (facadeFile?.mimeType !== 'text/uri-list' && facadeFile?.url) ||
      null;

    const nonFacadeMedia: MediaFile[] = studioMediaItems
      .filter((m) => m.mimeType !== 'text/uri-list')
      .filter((m) => m.url !== resolvedFacadeUrl || Boolean(m.targetSection && m.targetSection !== 'cover'))
      .map((m) => {
        const extracted = extractPureBase64AndMime(m.data || m.url, m.mimeType, m.url);
        const explicitlyMappedToPlate = Boolean(
          m.targetSection || typeof m.targetPlateNumber === 'number'
        );
        return {
          type: m.type,
          url: m.url,
          data: extracted.pureBase64 || m.data,
          mimeType: extracted.normalizedMimeType || m.mimeType,
          name: m.name,
          accessionId: m.id,
          accessionCode: m.accessionCode,
          ...(m.targetSection ? { targetSection: m.targetSection } : {}),
          ...(typeof m.targetPlateNumber === 'number'
            ? { targetPlateNumber: m.targetPlateNumber }
            : {}),
          permissions: m.permissions
            ? {
                ...m.permissions,
                publish: explicitlyMappedToPlate ? true : m.permissions.publish,
              }
            : {
                analyze: true,
                publish: m.type !== 'audio',
                transform: Boolean(activeTreatment),
              },
        };
      });

    const combinedFiles = [...nonFacadeMedia, ...resolvedStudioRefs.specimenMediaFiles];

    const linkedContinuumTitles = allContinuumZines
      .filter((z) => selectedContinuumIds.includes(z.id))
      .map((z) => z.title);

    const activeAnchors = resolvedStudioAnchors;

    const cleanSubjectSeed =
      derivedAccessions[0]?.title ||
      stripEditorialContextBundle(liveInput).slice(0, 68).trim() ||
      'Editorial Study';

    const effectiveRawPromptForCompile =
      liveInput !== input && starResolved.enrichedPrompt === input
        ? liveInput
        : starResolved.enrichedPrompt || liveInput;

    const compiledPrompt = compileEditorialContextBundle({
      rawPrompt: effectiveRawPromptForCompile,
      worktableTitle: liveCoverTitle.trim(),
      worktableSubtitle: liveCoverSubtitle.trim(),
      position: {
        subject: cleanSubjectSeed,
        thesis: stripEditorialContextBundle(liveInput.trim()),
        perspective: 'critical',
        intent: 'critique',
        editorialDepth:
          compositionMode === 'deep'
            ? 'deep_think'
            : compositionMode === 'lite'
            ? 'caption'
            : 'commentary',
      },
      accessions: derivedAccessions,
      touchpoints: derivedTouchpoints,
      commentary: derivedCommentary,
      activeTreatment,
      treatmentIntensity,
    });

    const bioLens = activeLenses.find((l) => l.id === 'biosemiotic');
    const resolvedBioMode = bioLens?.mode || biosemioticMode;
    let biosemioticAnalysis: BiosemioticAnalysis | undefined = undefined;
    if (Boolean(bioLens) || enableBiosemiotics) {
      biosemioticAnalysis = runBiosemioticLens({
        premise: liveInput.trim(),
        mode: resolvedBioMode,
        tone: selectedTone,
      });
    }

    const baseWithBio = biosemioticAnalysis
      ? `${compiledPrompt}\n\n[BIOSEMIOTIC LENS // MODE: ${biosemioticAnalysis.mode.toUpperCase()}]\nConcept: ${biosemioticAnalysis.concept}\nBiological Principle: ${biosemioticAnalysis.biologicalDefinition}\nCreative Application: ${biosemioticAnalysis.creativeApplication}\nRelationship Type: ${biosemioticAnalysis.relationshipType}\nScope Guardrail: ${biosemioticAnalysis.guardrailsNotice}`
      : compiledPrompt;

    const finalPrompt = `${baseWithBio}\n\n${compiledSession.promptAppendix}`;

    const availableLibraryMap = new Map<string, { id: string; title: string; type: string }>();
    for (const item of starTagCatalog) {
      availableLibraryMap.set(item.id, {
        id: item.id,
        title: item.title,
        type: item.kind,
      });
    }
    for (const sp of allSpecimens) {
      if (!availableLibraryMap.has(sp.id)) {
        availableLibraryMap.set(sp.id, {
          id: sp.id,
          title: sp.title,
          type: 'specimen',
        });
      }
    }

    const referenceAuthResult = enforceReferenceAuthorizationInvariant({
      availableLibraryItems: Array.from(availableLibraryMap.values()),
      explicitlyBoundReferences: resolvedStudioRefs.resolvedReferenceBindings,
      rawModeActive,
    });

    const latestPalimpsest = loadPersistedEdictPalimpsest();
    const directiveProvenance = createImmutableDirectiveProvenance(
      latestPalimpsest.currentDirective,
      latestPalimpsest.originalDirective
    );

    const textOnlyExcludedIds = new Set(
      activeReferenceBindings
        .filter((b) => normalizeApplicationTarget(b) === 'text')
        .map((b) => b.sourceObjectId)
    );
    const mergedAuthorizedBindings: ReferenceBinding[] = [
      ...activeReferenceBindings,
      ...referenceAuthResult.authorizedBindings.filter(
        (b) =>
          !activeReferenceBindings.some(
            (explicit) => explicit.sourceObjectId === b.sourceObjectId
          )
      ),
    ];
    const routedTextReferenceBlock = compileTextCompositionReferenceBlock(mergedAuthorizedBindings);
    const referenceManifest = mergedAuthorizedBindings.map(toZineReferenceSnapshot);
    const filteredCombinedFiles = combinedFiles.filter((file: any) => {
      if (!file?.specimenId) return true;
      return !textOnlyExcludedIds.has(file.specimenId);
    });

    const thesisPromptHeader = formatEditorialThesisPromptBlock(compiledEditorialThesis);
    const concordancePromptSuffix = compiledConcordance.promptBlock
      ? `\n\n${compiledConcordance.promptBlock}`
      : compiledMaterialContext.promptBlock
      ? `\n\n${compiledMaterialContext.promptBlock}`
      : '';
    const inheritancePromptSuffix = compiledInheritance.promptAppendix
      ? `\n\n${compiledInheritance.promptAppendix}`
      : '';
    const activeContinuumBridge = compileContinuumBridgeLineage({
      stagedBridge: stagedContinuumBridge,
      linkedZines: allContinuumZines.filter((z) => selectedContinuumIds.includes(z.id)),
      bridgeNote: continuumBridgeNote,
    });
    const continuumBridgePromptSuffix = activeContinuumBridge
      ? `\n\n${buildContinuumBridgePromptBlock(activeContinuumBridge)}`
      : '';
    const routedRefSuffix = routedTextReferenceBlock ? `\n\n${routedTextReferenceBlock}` : '';
    const finalPromptWithDirective = `${thesisPromptHeader}\n\n${finalPrompt}${routedRefSuffix}${concordancePromptSuffix}${inheritancePromptSuffix}${continuumBridgePromptSuffix}\n\n[PALIMPSEST DIRECTIVE // §2.1 EDITION ${directiveProvenance.editionRoman} · ${directiveProvenance.revisionStatus.toUpperCase()} v${directiveProvenance.directiveVersion}]\nDirective: ${directiveProvenance.directive}\nDecree: "${directiveProvenance.decree}"`;

    const effectiveStudioTreatment = activeTreatment || accountDefaultTreatment;
    const treatmentSnapshot: TreatmentRecipe | null = effectiveStudioTreatment
      ? {
          ...effectiveStudioTreatment,
          generationBehavior: treatmentExecutionMode,
          studioScope: treatmentScope,
          selectedPlateNumbers: treatmentSelectedPlates,
        }
      : null;

    const treatmentNegativeStamp: import('../types').TreatmentNegativeStamp | null =
      treatmentSnapshot
        ? {
            negativeId: treatmentSnapshot.negativeId || treatmentSnapshot.id,
            catalogueCode: treatmentSnapshot.catalogueCode || 'TN-001',
            title: treatmentSnapshot.name,
            treatmentVersion: treatmentSnapshot.version || 1,
            sourceImageId: treatmentSnapshot.sourceImageId || 'specimen_default_oculi',
            intensity: treatmentIntensity,
            appliedAt: Date.now(),
          }
        : null;

    submissionLock.current = true;
    let pocketContext;
    try {
      pocketContext = await compilePocketBaton({
        ownerId: uid,
        compositionId: crypto.randomUUID(),
        bindings: referenceAuthResult.authorizedBindings,
        items: getLocalPocket(uid),
      });
    } catch (error) {
      setValidationError(error instanceof Error ? error.message : 'Pocket context unavailable.');
      submissionLock.current = false;
      return;
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('mimi:meaningful-creation'));
    }

    if (attachedMints.length > 0) {
      const appearanceTitle = (
        liveCoverTitle?.trim() ||
        liveInput.trim().slice(0, 80) ||
        'Studio Composition'
      );
      const interpreterHandle = (profile?.handle || 'orchid_studio').trim();
      const interpreterDisplayName = (profile?.displayName || interpreterHandle).trim();
      for (const mint of attachedMints) {
        void recordMintAppearanceApi(
          mint.editionId,
          {
            title: appearanceTitle,
            interpreterHandle,
            interpreterDisplayName,
            roleSummary: `Used ${mint.editionLabel} (${mint.role}) in Studio composition`,
            ingredients: attachedMints,
          },
          uid
        ).catch(() => {
          // Non-blocking lineage attribution
        });
      }
    }

    const creatorExternalLinks = extractStudioCreatorLinks({
      promptText: liveInput,
      referenceMediaItems,
      studioMediaItems,
    });

    const sourceArtifacts: Array<{
      url: string;
      type: 'image' | 'video' | 'audio';
      name?: string;
      mimeType?: string;
      role?: string;
      targetSection?: string;
      targetPlateNumber?: number;
    }> = [];
    const seenArtifactUrls = new Set<string>();
    const pushSourceArtifact = (item?: {
      url?: string;
      type?: string;
      name?: string;
      mimeType?: string;
      role?: string;
      targetSection?: string;
      targetPlateNumber?: number;
    } | null) => {
      if (!item || !item.url || item.mimeType === 'text/uri-list') return;
      const normalizedUrl = item.url.trim();
      if (!normalizedUrl || normalizedUrl.startsWith('data:image/svg+xml')) return;
      if (seenArtifactUrls.has(normalizedUrl)) return;
      seenArtifactUrls.add(normalizedUrl);
      sourceArtifacts.push({
        url: normalizedUrl,
        type: item.type === 'video' || item.type === 'audio' ? item.type : 'image',
        ...(item.name ? { name: item.name } : {}),
        ...(item.mimeType ? { mimeType: item.mimeType } : {}),
        ...(item.role ? { role: item.role } : {}),
        ...(item.targetSection ? { targetSection: item.targetSection } : {}),
        ...(typeof item.targetPlateNumber === 'number'
          ? { targetPlateNumber: item.targetPlateNumber }
          : {}),
      });
    };

    if (facadeFile && facadeFile.mimeType !== 'text/uri-list') {
      pushSourceArtifact({
        url: facadeFile.url,
        type: facadeFile.type,
        name: facadeFile.name,
        mimeType: facadeFile.mimeType,
        role: 'facade',
        targetSection: 'cover',
      });
    }
    for (const item of studioMediaItems) {
      pushSourceArtifact(item);
    }

    try {
      // Auto-mint any uncatalogued @Name / *Name zine mentions into persisted Doll Passports
      let finalAvailableDolls = studioDolls;
      let finalInheritedState = inheritedEnclosureState;
      let finalStandaloneBindings = standalonePlateBindings;

      if (autoCreateDollsFromMentions) {
        const submitPlateBindings =
          finalInheritedState?.plateBindings || finalStandaloneBindings;
        const submitText = [
          liveInput,
          ...submitPlateBindings.map((b) => [b.imagePrompt || '', b.sceneNote || ''].join(' ')),
        ]
          .filter(Boolean)
          .join('\n');
        const pendingMentions = extractAutoDollMentionsFromText(
          submitText,
          finalAvailableDolls,
          excludedNonDollMentionTokens
        ).slice(0, 3);

        for (const mention of pendingMentions) {
          try {
            const matchingSlot = submitPlateBindings.find((b) =>
              `${b.imagePrompt || ''} ${b.sceneNote || ''}`
                .toLowerCase()
                .includes(mention.rawToken.toLowerCase())
            );
            const refSlot =
              matchingSlot?.referenceImageUrl
                ? matchingSlot
                : submitPlateBindings.find(
                    (b) => b.slot === 'cover' && Boolean(b.referenceImageUrl)
                  );
            const autoDoll = buildAutoDollRecordFromMention({
              mention,
              uid,
              portraitDataUrl: refSlot?.referenceImageUrl,
              portraitFileName: refSlot?.referenceImageName,
              editionSlug: finalInheritedState?.handoff.sourceEditionSlug,
              editionTitle:
                finalInheritedState?.handoff.sourceEditionTitle ||
                liveCoverTitle.trim() ||
                undefined,
            });
            finalAvailableDolls = await saveCompleteDoll(uid, autoDoll);
            const resolvedAutoBinding = resolveVerifiedDollConditioning(
              autoDoll,
              autoDoll.activeManifestationId || null,
              refSlot?.referenceImageUrl || null
            );
            if (resolvedAutoBinding) {
              const attachTo = (prev: StudioPlateBinding[]) =>
                prev.map((pb) => {
                  const shouldAttach = matchingSlot
                    ? pb.slot === matchingSlot.slot
                    : pb.slot !== 'conclusion';
                  if (!shouldAttach) return pb;
                  const currentRefs = pb.includeSubject
                    ? resolvePlateBindingSubjects(
                        pb,
                        finalInheritedState?.dollBinding || standaloneDollBinding,
                        finalAvailableDolls
                      )
                    : [];
                  return {
                    ...pb,
                    ...buildPlateBindingSubjectPatch(
                      [...currentRefs, resolvedAutoBinding],
                      true
                    ),
                  };
                });

              if (finalInheritedState) {
                finalInheritedState = {
                  ...finalInheritedState,
                  layers: { ...finalInheritedState.layers, subject: true },
                  plateBindings: attachTo(finalInheritedState.plateBindings),
                };
              } else {
                finalStandaloneBindings = attachTo(finalStandaloneBindings);
              }
            }
          } catch {
            // Non-blocking: continue composing even if auto-doll persistence fails
          }
        }

        if (pendingMentions.length > 0) {
          setStudioDolls(finalAvailableDolls);
          if (finalInheritedState) {
            setInheritedEnclosureState(finalInheritedState);
          } else {
            setStandalonePlateBindings(finalStandaloneBindings);
          }
        }
      }

      await onRefine(finalPromptWithDirective, [...filteredCombinedFiles, ...pocketContext.mediaFiles], selectedTone, {
        editorialBaton: pocketContext.packet,
        rawUserPrompt: liveInput.trim(),
        ...(sourceArtifacts.length > 0 ? { sourceArtifacts } : {}),
        ...(creatorExternalLinks.length > 0 ? { externalLinks: creatorExternalLinks } : {}),
        useSearch,
        useMaps,
        deepThinking,
        liteMode,
        driftLevel,
        compositionMode,
        creativeMode,
        compositionalIntent,
        gatewayPacket: compiledSession.gatewayPacket,
        activeAnchors,
        linkedContinuumTitles,
        ...(activeContinuumBridge
          ? {
              continuumBridge: activeContinuumBridge,
              parentZineId: activeContinuumBridge.parentZineId,
            }
          : {}),
        activeReferenceBindings: mergedAuthorizedBindings,
        referenceManifest,
        materialReferences: compiledMaterialContext.resolved.map((r) => r.reference),
        materialIndex: compiledMaterialContext.materialIndex,
        concordanceReferences: compiledConcordance.resolved.map((r) => r.reference),
        concordanceManifest: compiledConcordance.manifest,
        editorialThesis: compiledEditorialThesis,
        facadeUrl: resolvedFacadeUrl,
        accessions: derivedAccessions,
        touchpoints: derivedTouchpoints,
        commentary: derivedCommentary,
        activeTreatmentId: treatmentSnapshot?.id || null,
        activeTreatment: treatmentSnapshot,
        treatmentNegative: treatmentNegativeStamp,
        sonicSignature: editionSonicSpec,
        treatmentIntensity,
        treatmentExecutionMode,
        treatmentScope,
        treatmentSelectedPlates,
        worktableTitle: customCoverTitle.trim(),
        worktableSubtitle: customCoverSubtitle.trim(),
        editorialTitleStyle: customTitleStyle || undefined,
        biosemiotics: {
          enabled: Boolean(bioLens) || enableBiosemiotics,
          mode: resolvedBioMode,
          analysis: biosemioticAnalysis,
        },
        obsidianMirror: {
          enabled: activeLenses.some((l) => l.id === 'obsidian_mirror'),
        },
        celestial: {
          enabled: enableCelestialCalibration,
        },
        marketResearch: {
          enabled: enableMarketResearch,
          focusTopic: marketResearchFocus.trim() || undefined,
        },
        tailorGuide: resolvedTailorGuide,
        semioticCulturalCurrency: tailorGuideState.semioticCulturalCurrency,
        semioticGuidanceCue: tailorGuideState.semioticGuidanceCue.trim() || undefined,
        brandLikeness: brandLikenessState.enabled,
        brandLikenessOverlay: brandLikenessState.overlay,
        rawModeActive,
        directiveProvenance,
        studioConfig: compiledSession.config,
        sessionProvenance: compiledSession.provenance,
        idiolectContext: idiolectPromptPacket,
        outputType,
        editorialPresentation: editionPresentation,
        validatedInquiryId: activeValidatedInquiry?.id,
        inheritedEnclosureState: finalInheritedState,
        standalonePlateBindings: finalStandaloneBindings,
        standaloneDollBinding,
        availableDolls: finalAvailableDolls,
        availableTreatments: availableStudioTreatments,
        autoRevealImagesOnOpen,
        liveCulturalContext:
          useSearch && culturalContextBrief ? culturalContextBrief : undefined,
      });
    } finally {
      submissionLock.current = false;
    }
  };

  const brief: CreativeDirectionBrief = {
    seedPrompt: input || SPECTRAL_PROMPTS[promptIndex],
    compositionMode,
    tone: selectedTone,
    mediaItems: studioMediaItems,
    activeAnchorIds,
    linkedContinuumZineIds: selectedContinuumIds,
    useSearchGrounding: useSearch,
    driftLevel,
    userProfile: null,
    activeTreatmentId: activeTreatment?.id || null,
    timestamp: Date.now(),
  };

  const studioContinuityEntries = useMemo(
    () =>
      describeStudioContinuity({
        referenceBindings: resolvedStudioRefs.resolvedReferenceBindings,
        materialReferences: compiledMaterialContext.resolved.map((r) => r.reference),
        missingMaterialReasons: compiledMaterialContext.missingReferences.map((m) => ({
          sourceId: m.sourceId || m.referenceId || 'missing',
          reason: m.reason,
        })),
        rawModeActive,
      }),
    [
      resolvedStudioRefs.resolvedReferenceBindings,
      compiledMaterialContext.resolved,
      compiledMaterialContext.missingReferences,
      rawModeActive,
    ]
  );

  return (
    <ChamberInterior chamber="studio"
      className={`${
        isFocusMode
          ? 'w-full py-4 sm:py-6 px-3.5 sm:px-6'
          : 'min-h-[calc(100dvh-54px)] w-full studio-grid-bg pb-24 sm:pb-24 pt-4 sm:pt-8 lg:pt-10 px-3.5 sm:px-6 md:px-10 xl:px-14'
      }`}
    >
      {sessionPersistence.error && (
        <div
          role="alert"
          className={`${isFocusMode ? 'max-w-3xl' : 'max-w-7xl'} mx-auto mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-nous-surface/95 px-3.5 py-2 text-xs text-nous-text`}
        >
          <span className="font-sans text-nous-text">
            {sessionPersistence.errorKind === 'conflict'
              ? 'This Studio draft was updated elsewhere. Your current edits are still here.'
              : sessionPersistence.errorKind === 'save'
                ? `Could not save your Studio draft (${sessionPersistence.error}).`
                : `Could not restore your last Studio draft (${sessionPersistence.error}).`}
          </span>
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em]">
            {sessionPersistence.errorKind === 'conflict' ? (
              <>
                <button
                  type="button"
                  onClick={() => void sessionPersistence.saveCurrentOverConflict()}
                  className="rounded-full border border-nous-border px-2.5 py-1 text-nous-text hover:border-nous-text cursor-pointer"
                >
                  Keep My Edits &amp; Save
                </button>
                <button
                  type="button"
                  onClick={() => sessionPersistence.retry()}
                  className="rounded-full border border-nous-border px-2.5 py-1 text-nous-subtle hover:border-nous-text hover:text-nous-text cursor-pointer"
                >
                  Load Latest
                </button>
              </>
            ) : sessionPersistence.errorKind === 'save' ? (
              <button
                type="button"
                onClick={() => void sessionPersistence.saveCurrentOverConflict()}
                className="rounded-full border border-nous-border px-2.5 py-1 text-nous-text hover:border-nous-text cursor-pointer"
              >
                Retry Save
              </button>
            ) : (
              <button
                type="button"
                onClick={() => sessionPersistence.retry()}
                className="rounded-full border border-nous-border px-2.5 py-1 text-nous-text hover:border-nous-text cursor-pointer"
              >
                Retry
              </button>
            )}
            <button
              type="button"
              onClick={() => sessionPersistence.dismissError()}
              className="px-2 py-1 text-nous-subtle hover:text-nous-text cursor-pointer"
            >
              Continue
            </button>
          </div>
        </div>
      )}
      <div className={`${isQuietView ? 'max-w-3xl' : 'max-w-7xl'} mx-auto space-y-4 sm:space-y-6 lg:space-y-7`}>
        {/* Calm Progressive-Disclosure Top Ribbon: Fortune Slip Ritual + Quiet / Full Atelier Switch */}
        {!isFocusMode && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5 px-1">
              <button
                type="button"
                data-testid="studio-fortune-ritual-toggle"
                aria-expanded={isFortuneRitualOpen}
                onClick={() => setIsFortuneRitualOpen((prev) => !prev)}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl border font-mono text-[10px] uppercase tracking-[0.16em] inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                  isFortuneRitualOpen
                    ? 'border-[#9E2A2B]/45 bg-[#9E2A2B]/[0.08] text-[#8B1E24] dark:text-[#E89494]'
                    : 'border-nous-border/80 bg-white dark:bg-[#121110] text-nous-text hover:border-[#9E2A2B]/45'
                }`}
              >
                <FortuneFishSeal size={13} className="text-[#9E2A2B] dark:text-[#E89494]" />
                <span>{isFortuneRitualOpen ? 'Hide Fortune Slip' : 'Warm a Fortune Slip'}</span>
                <ChevronDown
                  size={12}
                  className={`transition-transform duration-150 ${isFortuneRitualOpen ? 'rotate-180' : ''}`}
                />
              </button>

              <div
                role="group"
                aria-label="Studio workspace density"
                data-testid="studio-density-toggle"
                className="inline-flex items-center rounded-xl border border-nous-border/80 bg-white dark:bg-[#121110] p-1 shrink-0"
              >
                {(
                  [
                    { id: 'quiet', label: 'Quiet Studio' },
                    { id: 'atelier', label: 'Full Atelier' },
                  ] as const
                ).map((opt) => {
                  const active = workspaceDensity === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`studio-density-${opt.id}`}
                      aria-pressed={active}
                      onClick={() => handleSetWorkspaceDensity(opt.id)}
                      className={`min-h-[34px] px-3 py-1 rounded-lg font-mono text-[10px] uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#141413] text-white dark:bg-[#FAF8F5] dark:text-[#141413] font-semibold'
                          : 'text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {isFortuneRitualOpen && (
              <FortuneSlipRitual
                variant="studio"
                onSeedPrompt={handleSeedFromFortuneSlip}
              />
            )}
          </div>
        )}

        {/* Optional Daily Transmission (Visible in Full Atelier mode) */}
        {!isQuietView && (
          <ChamberInstruments
            compact
            label="⟡ Daily Transmission"
            subtitle="A daily dispatch of signals, discoveries & inspiration."
            meta="OPTIONAL"
            className="!bg-white dark:!bg-[#121110] rounded-2xl border border-nous-border/75 shadow-2xs"
          >
            <DailyTransmission />
          </ChamberInstruments>
        )}

        {/* 2. STUDIO EDITORIAL SPREAD: CENTERED SINGLE COLUMN IN QUIET/FOCUS MODE, OR 7/5 ATELIER SPREAD */}
        <div
          className={
            isQuietView
              ? 'max-w-3xl mx-auto'
              : 'grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 xl:gap-10 items-start'
          }
        >
          {/* LEFT COLUMN: CALM COMPOSER */}
          <div className={`${isQuietView ? 'w-full' : 'lg:col-span-7'} min-w-0 space-y-6`}>
            {generationError && generationError.source === 'studio' && (() => {
              const isAuthRequiredError =
                generationError.code === 'AUTH_REQUIRED' ||
                /firebase id token|sign in with google|unauthenticated/i.test(generationError.message);
              return (
              <div
                role="alert"
                data-testid="studio-generation-error"
                className="rounded-2xl border border-amber-500/40 bg-amber-50/90 dark:bg-amber-950/30 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-amber-800 dark:text-amber-300 font-semibold">
                      {isAuthRequiredError
                        ? 'Sign In Required · Studio AI'
                        : `AI Generation Interrupted · ${generationError.code} (${generationError.mode})`}
                    </p>
                    <p className="text-sm font-sans text-nous-text leading-snug">
                      {isAuthRequiredError
                        ? 'Sign in with Google to generate with Mimi AI. Your prompt, media attachments, and Studio settings are intact below.'
                        : generationError.message}
                    </p>
                    {!isAuthRequiredError && (
                      <p className="text-xs font-sans text-nous-subtle">
                        Your prompt, media attachments, and Studio settings are intact below.
                        {typeof generationError.elapsedMs === 'number'
                          ? ` Elapsed: ${(generationError.elapsedMs / 1000).toFixed(1)}s`
                          : ''}
                        {typeof generationError.timeoutMs === 'number'
                          ? ` / Limit: ${(generationError.timeoutMs / 1000).toFixed(0)}s.`
                          : ''}
                      </p>
                    )}
                    {authRecoveryMessage && (
                      <p className="text-xs font-sans text-amber-800 dark:text-amber-200 pt-1">
                        {authRecoveryMessage}
                      </p>
                    )}
                  </div>
                  {onDismissGenerationError && (
                    <button
                      type="button"
                      onClick={onDismissGenerationError}
                      aria-label="Dismiss generation error"
                      className="p-1 rounded-full text-nous-subtle hover:text-nous-text"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {isAuthRequiredError && (
                    <>
                      <button
                        type="button"
                        onClick={handleSignInAndRetryGeneration}
                        disabled={isSigningInForGeneration}
                        className="px-3.5 py-1.5 rounded-full bg-nous-text text-nous-base font-mono text-[10px] uppercase tracking-[0.18em] hover:opacity-90 disabled:opacity-50 flex items-center gap-1.5"
                      >
                        <Sparkles size={11} />
                        <span>{isSigningInForGeneration ? 'Signing In…' : 'Sign in with Google'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsOnboardingOpen(true)}
                        className="px-3.5 py-1.5 rounded-full border border-nous-border bg-white/80 dark:bg-white/5 text-nous-text font-mono text-[10px] uppercase tracking-[0.18em] hover:border-nous-text"
                      >
                        Email / Account Sign-In
                      </button>
                    </>
                  )}
                  {!isAuthRequiredError && onRetryGeneration && (
                    <button
                      type="button"
                      onClick={onRetryGeneration}
                      disabled={isThinking}
                      className="px-3.5 py-1.5 rounded-full bg-nous-text text-nous-base font-mono text-[10px] uppercase tracking-[0.18em] hover:opacity-90 disabled:opacity-50 flex items-center gap-1.5"
                    >
                      <RefreshCw size={11} />
                      <span>Retry Generation</span>
                    </button>
                  )}
                  {!isAuthRequiredError &&
                    onOpenByokPanel &&
                    isByokOrQuotaError(generationError.code, generationError.message) && (
                      <button
                        type="button"
                        data-testid="studio-error-open-byok-btn"
                        onClick={onOpenByokPanel}
                        className="px-3.5 py-1.5 rounded-full border border-[#109E6C]/60 bg-white/80 dark:bg-white/5 text-[#0D7A53] dark:text-emerald-300 font-mono text-[10px] uppercase tracking-[0.18em] hover:border-[#109E6C] cursor-pointer whitespace-nowrap"
                      >
                        {byokStatus.hasKey ? 'Manage BYOK Key' : 'Connect BYOK Key'}
                      </button>
                    )}
                  {onCreateFallbackDraft && (
                    <button
                      type="button"
                      onClick={onCreateFallbackDraft}
                      className="px-3.5 py-1.5 rounded-full border border-nous-border bg-white/80 dark:bg-white/5 text-nous-text font-mono text-[10px] uppercase tracking-[0.18em] hover:border-nous-text"
                    >
                      Open Local Template Draft
                    </button>
                  )}
                </div>
              </div>
              );
            })()}
            <motion.section
              data-testid="studio-journal-container"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.24, ease: EASE_EDITORIAL }}
              className={`bg-white dark:bg-[#111010] paper-container paper-card p-5 sm:p-8 lg:p-10 rounded-md border shadow-[0_1px_2px_rgba(20,20,19,0.04),0_20px_48px_-32px_rgba(20,20,19,0.16)] relative transition-[border-color,box-shadow] duration-200 focus-within:border-[#141413]/45 dark:focus-within:border-white/35 focus-within:shadow-[0_14px_40px_-24px_rgba(20,20,19,0.2)] ${
                isPromptHighlighted
                  ? 'border-[#141413] dark:border-white ring-1 ring-[#141413]/25 dark:ring-white/25'
                  : 'border-[#141413]/14 dark:border-white/14'
              }`}
            >
          {/* Top Row: Calm Single-Line Editorial Header */}
          <div className="flex items-center justify-between gap-2 border-b border-nous-border/50 pb-3 sm:pb-3.5 mb-3 sm:mb-4 min-w-0">
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 overflow-x-auto no-scrollbar">
              <span className="font-serif italic text-lg text-nous-text shrink-0">
                Studio
              </span>
              <span aria-hidden="true" className="text-nous-border text-xs shrink-0">·</span>
              <button
                type="button"
                onClick={() => setActiveContextPanel('generation')}
                title="Change output format or apply a preset"
                className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-[#0D7A53] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span className="hidden sm:inline">Format: </span>
                <span className="text-nous-text font-semibold">{outputType}</span>
              </button>
              {onOpenByokPanel && (
                <>
                  <span aria-hidden="true" className="text-nous-border text-xs shrink-0">·</span>
                  <button
                    type="button"
                    data-testid="studio-byok-funding-btn"
                    onClick={onOpenByokPanel}
                    title={
                      byokStatus.active
                        ? `AI routed through your verified BYOK Gemini key (${byokStatus.maskedKey})`
                        : byokStatus.hasKey
                        ? 'BYOK key paused — click to resume or manage'
                        : 'Configure Bring Your Own Key (Gemini API) funding mode'
                    }
                    className={`font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      byokStatus.active
                        ? 'text-[#0D7A53] dark:text-emerald-400 font-semibold hover:opacity-80'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    {byokStatus.active
                      ? 'BYOK On'
                      : byokStatus.hasKey
                      ? 'BYOK Paused'
                      : 'Managed'}
                  </button>
                </>
              )}
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
              <button
                type="button"
                data-testid="studio-scribe-drawer-btn"
                onClick={() => {
                  fetchCompleteDrafts(uid).then(drafts => setSavedDrafts(drafts.filter(draft => draft.id !== 'worktable_active'))).catch(error => setSaveDraftFeedback(error.message));
                  setIsDraftsModalOpen(true);
                }}
                title="Open Scribe drafts & templates"
                className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-[#0D7A53] transition-colors cursor-pointer whitespace-nowrap"
              >
                Drafts{savedDrafts.length > 0 ? ` (${savedDrafts.length})` : ''}
              </button>
              <button
                type="button"
                onClick={() => setActiveContextPanel('governance')}
                title="Privacy & sharing controls"
                className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-[#0D7A53] flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Lock size={11} />
                <span className="hidden sm:inline capitalize">{privacyLevel}</span>
              </button>
              <button
                type="button"
                data-testid="studio-clear-state-bubble-btn"
                onClick={() => setRawModeActive((prev) => !prev)}
                title={
                  rawModeActive
                    ? 'Raw Mode active: personal style layers bypassed'
                    : 'Bypass personal style & taste layers for this session'
                }
                className={`font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                  rawModeActive
                    ? 'text-[#0D7A53] font-bold underline underline-offset-4'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                {rawModeActive ? 'Raw On' : 'Raw'}
              </button>
            </div>
          </div>

          {/* ACTIVE CUSTOMIZATION CHIPS (Shown only for user-customized tools beyond defaults) */}
          {(() => {
            const visibleChips = compiledSession.activeChips.filter((chip) => {
              if (chip.id === 'chip_dna') return false;
              if (chip.id === 'chip_lens_editorial' && activeLenses.length === 1) return false;
              return true;
            });
            if (visibleChips.length === 0) return null;
            return (
              <div
                data-testid="studio-active-chips"
                aria-label="Active Studio Instruments"
                className="flex flex-wrap items-center gap-1.5 pb-3 mb-2 border-b border-nous-border/40"
              >
                <AnimatePresence initial={false}>
                  {visibleChips.map((chip) => (
                    <motion.div
                      key={chip.id}
                      layout={!prefersReducedMotion}
                      initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.94, y: -3 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: -3 }}
                      transition={{ duration: prefersReducedMotion ? 0 : 0.16, ease: EASE_EDITORIAL }}
                      data-testid={`studio-chip-${chip.id}`}
                      className="inline-flex items-center rounded-md border border-[#109E6C]/35 bg-[#E6F7F0]/45 dark:bg-emerald-950/30 text-nous-text overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenContextPanel(chip.panelKey)}
                        className="px-2 py-0.5 font-mono text-[10px] flex items-center gap-1 hover:bg-[#109E6C]/15 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span className="font-semibold text-[#0D7A53] dark:text-emerald-300">
                          {chip.label}:
                        </span>
                        <span>{chip.valueLabel}</span>
                      </button>
                      {chip.removable && (
                        <button
                          type="button"
                          onClick={() => handleRemoveChip(chip.id)}
                          aria-label={`Remove ${chip.label} instrument`}
                          className="px-1.5 py-0.5 text-nous-subtle hover:text-red-600 hover:bg-black/5 transition-colors cursor-pointer"
                        >
                          <X size={10} />
                        </button>
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            );
          })()}

          {/* Quiet Portfolio Direction Strip — Collapses heavy instrument icons until opened */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.2, delay: prefersReducedMotion ? 0 : 0.03, ease: EASE_EDITORIAL }}
            className="pb-2 pt-0.5 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#141413]/8 dark:border-white/10 pb-2">
              <button
                type="button"
                data-testid="studio-direction-strip-toggle"
                aria-expanded={isDirectionBarExpanded || activeStudioInstrumentPanel !== null}
                onClick={() => {
                  if (activeStudioInstrumentPanel !== null) {
                    setActiveStudioInstrumentPanel(null);
                    setIsDirectionBarExpanded(false);
                  } else {
                    setIsDirectionBarExpanded((prev) => !prev);
                  }
                }}
                className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle hover:text-nous-text transition-colors cursor-pointer min-w-0"
              >
                <span className="font-semibold text-nous-text shrink-0">Direction</span>
                <span aria-hidden="true" className="opacity-40">·</span>
                <span className="truncate normal-case tracking-normal font-sans text-[11px] text-nous-subtle">
                  {EDITORIAL_LAYOUT_PRESETS[editionPresentation.preset]?.name || 'Asymmetric Monograph'} · {aestheticCalibrationSummary.shortLabel}
                  {editionSonicSpec
                    ? ` · ${editionSonicSpec.sourceMode === 'query_curated' ? 'Lyria Auto' : editionSonicSpec.registrationCode}`
                    : ''}
                </span>
                <ChevronDown
                  size={12}
                  className={`shrink-0 transition-transform duration-150 ${
                    isDirectionBarExpanded || activeStudioInstrumentPanel !== null ? 'rotate-180' : ''
                  }`}
                />
              </button>
              <span className="hidden sm:inline font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle/75 shrink-0">
                ⌘↵ Compose
              </span>
            </div>

            {(isDirectionBarExpanded || activeStudioInstrumentPanel !== null) && (
            <div
              data-testid="studio-instrument-icon-bar"
              role="toolbar"
              aria-label="Studio generative direction controls"
              className="flex items-center justify-between gap-3 pt-0.5"
            >
              <div className="flex items-center gap-2 shrink-0">
                {/* 1. Lyria / Sonic Direction Icon Trigger */}
                <motion.button
                  type="button"
                  data-testid="tailor-sound-toggle"
                  aria-label="Lyria · Sonic Direction"
                  aria-expanded={activeStudioInstrumentPanel === 'sonic'}
                  aria-pressed={activeStudioInstrumentPanel === 'sonic'}
                  whileHover={prefersReducedMotion ? undefined : { y: -1 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
                  transition={{ duration: 0.14, ease: EASE_EDITORIAL }}
                  title={
                    editionSonicSpec
                      ? `Lyria / Sonic Direction · ${editionSonicSpec.title}${
                          editionSonicSpec.preCompositionNotes ? ' · Notes attached' : ''
                        }`
                      : 'Lyria / Sonic Direction · Omitted'
                  }
                  onClick={() =>
                    setActiveStudioInstrumentPanel((prev) => (prev === 'sonic' ? null : 'sonic'))
                  }
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C] focus-visible:ring-offset-1 ${
                    activeStudioInstrumentPanel === 'sonic'
                      ? 'bg-[#109E6C] text-white border-[#109E6C]'
                      : editionSonicSpec
                      ? 'bg-[#E6F7F0]/55 dark:bg-emerald-950/30 border-[#109E6C]/40 text-[#0D7A53] dark:text-emerald-300 hover:border-[#109E6C]'
                      : 'bg-[#FAF8F5] dark:bg-stone-900 border-nous-border text-nous-subtle hover:text-nous-text hover:border-[#109E6C]/60'
                  }`}
                >
                  <Music size={16} />
                </motion.button>

                {/* 2. Editorial Layout Icon Trigger */}
                <motion.button
                  type="button"
                  data-testid="studio-editorial-layout-toggle"
                  aria-label="Editorial Layout"
                  aria-expanded={activeStudioInstrumentPanel === 'layout'}
                  aria-pressed={activeStudioInstrumentPanel === 'layout'}
                  whileHover={prefersReducedMotion ? undefined : { y: -1 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
                  transition={{ duration: 0.14, ease: EASE_EDITORIAL }}
                  title={`Editorial Layout · ${
                    EDITORIAL_LAYOUT_PRESETS[editionPresentation.preset]?.name ||
                    'Asymmetric Monograph'
                  } · ${editionPresentation.readingMode === 'spread' ? 'Spread / Lightbox' : 'Scroll'}`}
                  onClick={() =>
                    setActiveStudioInstrumentPanel((prev) => (prev === 'layout' ? null : 'layout'))
                  }
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C] focus-visible:ring-offset-1 ${
                    activeStudioInstrumentPanel === 'layout'
                      ? 'bg-[#109E6C] text-white border-[#109E6C]'
                      : 'bg-[#FAF8F5] dark:bg-stone-900 border-nous-border text-nous-text hover:text-[#0D7A53] hover:border-[#109E6C]/60'
                  }`}
                >
                  <LayoutTemplate size={16} />
                </motion.button>

                {/* 3. Aesthetic Calibration Icon Trigger (Personal Tailor + Brand Likeness) */}
                <motion.button
                  type="button"
                  data-testid="studio-brand-likeness-icon-toggle"
                  aria-label="Aesthetic Calibration (Personal Tailor & Brand Likeness)"
                  aria-expanded={activeStudioInstrumentPanel === 'brand'}
                  aria-pressed={activeStudioInstrumentPanel === 'brand'}
                  whileHover={prefersReducedMotion ? undefined : { y: -1 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
                  transition={{ duration: 0.14, ease: EASE_EDITORIAL }}
                  title={`Aesthetic Calibration · ${aestheticCalibrationSummary.label}`}
                  onClick={() =>
                    setActiveStudioInstrumentPanel((prev) => (prev === 'brand' ? null : 'brand'))
                  }
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C] focus-visible:ring-offset-1 ${
                    activeStudioInstrumentPanel === 'brand'
                      ? 'bg-[#109E6C] text-white border-[#109E6C]'
                      : aestheticCalibrationSummary.mode === 'dual' ||
                        aestheticCalibrationSummary.mode === 'brand_only' ||
                        aestheticCalibrationSummary.mode === 'personal_only'
                      ? 'bg-[#E6F7F0]/55 dark:bg-emerald-950/30 border-[#109E6C]/60 text-[#0D7A53] dark:text-emerald-300 hover:border-[#109E6C]'
                      : 'bg-[#FAF8F5] dark:bg-stone-900 border-nous-border text-nous-subtle hover:text-nous-text hover:border-[#109E6C]/60'
                  }`}
                >
                  <Stamp size={16} />
                </motion.button>
              </div>

              {/* Quiet unboxed archival metadata readout */}
              <div className="min-w-0 flex items-center justify-end gap-1.5 font-mono text-[10px] text-nous-subtle truncate">
                {activeStudioInstrumentPanel === 'sonic' ? (
                  <span className="text-[#0D7A53] dark:text-emerald-300 font-medium truncate">
                    Lyria / Sonic Direction
                  </span>
                ) : activeStudioInstrumentPanel === 'layout' ? (
                  <span className="text-[#0D7A53] dark:text-emerald-300 font-medium truncate">
                    Editorial Layout
                  </span>
                ) : activeStudioInstrumentPanel === 'brand' ? (
                  <span className="text-[#0D7A53] dark:text-emerald-300 font-medium truncate">
                    Aesthetic Calibration · {aestheticCalibrationSummary.shortLabel}
                  </span>
                ) : (
                  <span className="truncate">
                    {editionSonicSpec
                      ? `${
                          editionSonicSpec.sourceMode === 'query_curated'
                            ? 'Lyria Auto'
                            : editionSonicSpec.registrationCode
                        } · `
                      : ''}
                    {EDITORIAL_LAYOUT_PRESETS[editionPresentation.preset]?.name ||
                      'Asymmetric Monograph'}{' '}
                    · {aestheticCalibrationSummary.shortLabel}
                  </span>
                )}
              </div>
            </div>
            )}

            {/* Expandable Panel Drawer for Selected Instrument */}
            {activeStudioInstrumentPanel === 'sonic' && (
              <div
                data-testid="studio-sonic-colophon-panel"
                className="rounded-2xl border border-nous-border bg-[#FAF8F5]/90 dark:bg-stone-900/75 p-4 animate-in fade-in duration-150"
              >
                <SonicSignatureTailorControl
                  userId={user?.uid || 'guest'}
                  queryPremise={input}
                  compact={true}
                  embedded={true}
                  onChangeSonicSpec={setEditionSonicSpec}
                  onClose={() => setActiveStudioInstrumentPanel(null)}
                />
              </div>
            )}

            {activeStudioInstrumentPanel === 'layout' && (
              <div
                data-testid="studio-editorial-layout-panel"
                className="rounded-2xl border border-nous-border bg-[#FAF8F5]/90 dark:bg-stone-900/75 p-4 space-y-3 animate-in fade-in duration-150"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="font-serif italic text-base text-nous-text font-medium block">
                      Editorial Layout
                    </span>
                    <span className="font-mono text-[10px] text-nous-subtle block truncate mt-0.5">
                      {EDITORIAL_LAYOUT_PRESETS[editionPresentation.preset]?.name ||
                        'Asymmetric Monograph'}{' '}
                      · {editionPresentation.readingMode === 'spread' ? 'Spread / Lightbox' : 'Scroll'}
                      {editionPresentation.source === 'studio-override' ? ' · Issue Override' : ' · Tailor Default'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {editionPresentation.source === 'studio-override' && (
                      <button
                        type="button"
                        onClick={() => setEditionPresentation(loadTailorPresentationDefault(uid))}
                        className="px-2.5 py-1 border border-nous-border bg-nous-base font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle hover:text-nous-text hover:border-[#109E6C] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Reset to Tailor
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveStudioInstrumentPanel(null)}
                      aria-label="Close Editorial Layout panel"
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-nous-subtle hover:text-nous-text hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer shrink-0"
                    >
                      <X size={15} />
                    </button>
                  </div>
                </div>
                <div className="pt-2.5 border-t border-nous-border/70">
                  <EditorialPresentationControl
                    value={editionPresentation}
                    onChange={setEditionPresentation}
                    source="studio-override"
                    compact={true}
                    title="Issue Layout Override"
                    subtitle="Inherits your Tailor default. Adjust layout, typography, spacing, or reading mode for this publication."
                  />
                </div>
              </div>
            )}

            {activeStudioInstrumentPanel === 'brand' && (
              <div
                data-testid="studio-brand-likeness-panel"
                className={`rounded-2xl border p-4 space-y-3 transition-colors animate-in fade-in duration-150 ${
                  aestheticCalibrationSummary.mode === 'dual' ||
                  aestheticCalibrationSummary.mode === 'brand_only' ||
                  aestheticCalibrationSummary.mode === 'personal_only'
                    ? 'border-[#109E6C]/60 bg-[#E6F7F0]/35 dark:bg-emerald-950/25'
                    : 'border-nous-border bg-[#FAF8F5]/90 dark:bg-stone-900/75'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="font-serif italic text-base text-nous-text font-medium block">
                      Aesthetic Calibration
                    </span>
                    <span
                      data-testid="studio-calibration-mode-readout"
                      className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300 font-semibold block truncate mt-0.5"
                    >
                      {aestheticCalibrationSummary.label}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveStudioInstrumentPanel(null)}
                    aria-label="Close Aesthetic Calibration panel"
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-nous-subtle hover:text-nous-text hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer shrink-0"
                  >
                    <X size={15} />
                  </button>
                </div>

                {/* Dual-source independent conditioning switches */}
                <div className="pt-2.5 border-t border-nous-border/70 grid sm:grid-cols-2 gap-2.5">
                  {/* Source 1: Personal Tailor */}
                  <div className="p-3 rounded-xl bg-white/90 dark:bg-stone-900/90 border border-nous-border flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="font-serif text-sm font-semibold text-nous-text block">
                        Personal Tailor
                      </span>
                      <span className="font-sans text-[11px] text-nous-subtle leading-snug block mt-0.5">
                        {rawModeActive
                          ? 'Bypassed in Raw Mode'
                          : tailorGuideState.enabled
                          ? activeApprovedProofCode
                            ? `Unified profile active (${activeApprovedProofCode})`
                            : 'Unified personal calibration active'
                          : 'Off — personal taste excluded'}
                      </span>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={tailorGuideState.enabled && !rawModeActive}
                      aria-label="Toggle Personal Tailor calibration in Studio"
                      data-testid="studio-personal-tailor-toggle"
                      disabled={rawModeActive}
                      onClick={() =>
                        updateTailorGuideState((prev) => ({
                          ...prev,
                          enabled: !prev.enabled,
                        }))
                      }
                      className={`px-3 py-1.5 rounded-lg border font-mono text-[10px] font-bold uppercase tracking-[0.16em] transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0 ${
                        tailorGuideState.enabled && !rawModeActive
                          ? 'bg-[#109E6C] text-white border-[#109E6C]'
                          : 'bg-[#FAF8F5] dark:bg-zinc-800 border-nous-border text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      {tailorGuideState.enabled && !rawModeActive ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  {/* Source 2: Brand Likeness */}
                  <div className="p-3 rounded-xl bg-white/90 dark:bg-stone-900/90 border border-nous-border flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="font-serif text-sm font-semibold text-nous-text block truncate">
                        Brand Likeness · {resolvedBrandIdentity.brandName || 'House'}
                      </span>
                      <span className="font-sans text-[11px] text-nous-subtle leading-snug block mt-0.5">
                        {rawModeActive
                          ? 'Bypassed in Raw Mode'
                          : brandLikenessState.enabled
                          ? 'House typography, swatches & mandatory rules active'
                          : 'Off — organizational rules excluded'}
                      </span>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={brandLikenessState.enabled}
                      aria-label="Toggle Brand Likeness overlay in Studio"
                      data-testid="studio-brand-likeness-toggle"
                      disabled={rawModeActive}
                      onClick={() =>
                        updateTailorGuideState((prev) => ({
                          ...prev,
                          applyBrandLikeness: !prev.applyBrandLikeness,
                        }))
                      }
                      className={`px-3 py-1.5 rounded-lg border font-mono text-[10px] font-bold uppercase tracking-[0.16em] transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0 ${
                        brandLikenessState.enabled
                          ? 'bg-[#109E6C] text-white border-[#109E6C]'
                          : 'bg-[#FAF8F5] dark:bg-zinc-800 border-nous-border text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      {brandLikenessState.enabled ? 'ON' : 'OFF'}
                    </button>
                  </div>
                </div>

                {/* Tailor Lens Weight & Culturally Current Semiotic Guidance */}
                {!rawModeActive && (
                  <div className="pt-2.5 border-t border-nous-border/60 grid sm:grid-cols-2 gap-2.5 text-left">
                    {/* Tailor Lens Weight Slider */}
                    <div className="p-3 rounded-xl bg-white/90 dark:bg-stone-900/90 border border-nous-border space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="studio-inline-tailor-weight"
                          className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] text-nous-text"
                        >
                          Tailor Lens Weight
                        </label>
                        <span className="font-mono text-[10px] font-semibold text-[#0D7A53] dark:text-emerald-300 tabular-nums">
                          {Math.round(tailorGuideState.weight * 100)}% ·{' '}
                          {tailorGuideState.weight <= 0.35
                            ? 'Subtle'
                            : tailorGuideState.weight < 0.7
                            ? 'Balanced'
                            : 'Strong'}
                        </span>
                      </div>
                      <input
                        id="studio-inline-tailor-weight"
                        data-testid="studio-inline-tailor-weight-slider"
                        type="range"
                        min={10}
                        max={100}
                        step={5}
                        disabled={!tailorGuideState.enabled}
                        value={Math.round(tailorGuideState.weight * 100)}
                        onChange={(e) =>
                          updateTailorGuideState((prev) => ({
                            ...prev,
                            weight: Number(e.target.value) / 100,
                          }))
                        }
                        className="w-full accent-[#109E6C] cursor-pointer disabled:opacity-40"
                      />
                      <p className="font-sans text-[10.5px] text-nous-subtle leading-snug">
                        Keep around 35–55% so Tailor acts as a lens without constricting fresh ideas.
                      </p>
                    </div>

                    {/* Culturally Current Semiotic Guidance */}
                    <div className="p-3 rounded-xl bg-white/90 dark:bg-stone-900/90 border border-nous-border space-y-1.5">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] text-nous-text">
                          Semiotic Currency
                        </span>
                        <div className="flex items-center gap-1">
                          {(
                            [
                              { id: 'contemporary', label: '2020s' },
                              { id: 'balanced', label: 'Mix' },
                              { id: 'archival', label: 'Archive' },
                            ] as const
                          ).map((mode) => (
                            <button
                              key={mode.id}
                              type="button"
                              onClick={() =>
                                updateTailorGuideState((prev) => ({
                                  ...prev,
                                  semioticCulturalCurrency: mode.id,
                                }))
                              }
                              className={`px-1.5 py-0.5 rounded border font-mono text-[9px] uppercase tracking-wider cursor-pointer ${
                                tailorGuideState.semioticCulturalCurrency === mode.id
                                  ? 'bg-[#109E6C] text-white border-[#109E6C]'
                                  : 'bg-[#FAF8F5] dark:bg-stone-800 border-nous-border text-nous-subtle hover:text-nous-text'
                              }`}
                            >
                              {mode.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <FastStudioTextInput
                        type="text"
                        data-testid="studio-semiotic-guidance-input"
                        value={tailorGuideState.semioticGuidanceCue}
                        onCommit={(nextVal) =>
                          updateTailorGuideState((prev) => ({
                            ...prev,
                            semioticGuidanceCue: nextVal,
                          }))
                        }
                        placeholder="Steer living artists / designers (e.g. Tokyo craft 2025)"
                        className="w-full px-2.5 py-1 rounded-lg border border-nous-border bg-[#FAF8F5] dark:bg-stone-800 font-sans text-[11px] text-nous-text placeholder:text-nous-subtle/70"
                      />
                    </div>
                  </div>
                )}

                {/* Precedence & Conditioning Guidance */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-left">
                  <p className="font-sans text-[11px] text-nous-subtle leading-relaxed flex-1 min-w-[200px]">
                    {aestheticCalibrationSummary.description}
                  </p>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveStudioInstrumentPanel(null);
                        setActiveContextPanel('dna');
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-nous-border bg-white/80 dark:bg-stone-800 font-mono text-[10px] uppercase tracking-wider text-nous-text hover:border-[#109E6C] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Tailor Panel
                    </button>
                    {onOpenTailor && (
                      <button
                        type="button"
                        onClick={onOpenTailor}
                        className="px-2.5 py-1.5 rounded-lg border border-nous-border bg-nous-surface font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-nous-text hover:border-nous-text/40 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Edit in Tailor
                      </button>
                    )}
                  </div>
                </div>

                {brandLikenessState.enabled && brandLikenessState.overlay && (
                  <div
                    data-testid="studio-brand-likeness-overlay"
                    className="border-t border-[#109E6C]/25 pt-2.5 flex flex-wrap items-center justify-between gap-2 text-left"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
                        <span
                          className="w-2.5 h-2.5 border border-black/20 inline-block"
                          style={{
                            backgroundColor:
                              brandLikenessState.overlay.primarySwatch || '#1C1917',
                          }}
                        />
                        <span
                          className="w-2.5 h-2.5 border border-black/20 inline-block"
                          style={{
                            backgroundColor:
                              brandLikenessState.overlay.accentSwatch || '#109E6C',
                          }}
                        />
                      </div>
                      <p className="font-sans text-xs text-nous-text/85 truncate">
                        {brandLikenessState.overlay.brandThesis
                          ? brandLikenessState.overlay.brandThesis
                          : `${brandLikenessState.overlay.typographySystem || 'House editorial cadence'} · Style adherence active`}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <label className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-nous-subtle cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sessionApplyBrandKitAssets}
                          onChange={(e) => setSessionApplyBrandKitAssets(e.target.checked)}
                          className="accent-stone-900"
                        />
                        <span>{sessionApplyBrandKitAssets ? 'Kit + Likeness' : 'Likeness Only'}</span>
                      </label>
                      <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#0D7A53] dark:text-emerald-300">
                        {tailorGuideState.enabled ? 'Dual Calibration' : 'Brand Only'}
                      </span>
                    </div>
                  </div>
                )}

                {/* Ephemeral Studio Session Overrides (Aura & Chromatic Theme — never mutates Tailor) */}
                {!rawModeActive && (
                  <div
                    data-testid="studio-session-overrides"
                    className="border-t border-nous-border pt-3 space-y-2.5 text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle">
                        Session Override (This Edition Only · Does Not Alter Tailor)
                      </span>
                      {(sessionAuraOverride.trim() || sessionChromaticThemeId) && (
                        <button
                          type="button"
                          onClick={() => {
                            setSessionAuraOverride('');
                            setSessionChromaticThemeId('');
                          }}
                          className="font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle hover:text-nous-text cursor-pointer"
                        >
                          Clear Override
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <FastStudioTextInput
                        type="text"
                        value={sessionAuraOverride}
                        onCommit={(nextVal) => setSessionAuraOverride(nextVal)}
                        placeholder="Session Aura override (e.g., nocturnal, sharper tension...)"
                        className="w-full min-h-[36px] px-3 py-1.5 rounded-lg border border-nous-border bg-white/90 dark:bg-stone-900 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                      />
                      <div className="flex items-center gap-1.5">
                        <select
                          aria-label="Session Chromatic Theme Override"
                          value={sessionChromaticThemeId}
                          onChange={(e) => setSessionChromaticThemeId(e.target.value)}
                          className="flex-1 min-h-[36px] px-2.5 py-1.5 rounded-lg border border-nous-border bg-white/90 dark:bg-stone-900 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                        >
                          <option value="">
                            {availableChromaticThemes.length > 0
                              ? 'Session Chromatic Theme (None)'
                              : 'No saved Chromatic Themes in Tailor'}
                          </option>
                          {availableChromaticThemes.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name} (v{t.version})
                            </option>
                          ))}
                        </select>
                        {sessionChromaticThemeId && (
                          <select
                            aria-label="Session Chromatic Adherence"
                            value={sessionChromaticAdherence}
                            onChange={(e) =>
                              setSessionChromaticAdherence(e.target.value as ChromaticAdherenceMode)
                            }
                            className="min-h-[36px] px-2 py-1.5 rounded-lg border border-nous-border bg-white/90 dark:bg-stone-900 font-mono text-[10px] uppercase text-nous-text"
                          >
                            <option value="interpretive">Interpretive</option>
                            <option value="strict">Strict</option>
                          </select>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </motion.div>

          {/* MAIN COMPOSITION TEXTAREA — Portfolio Monograph Editorial Sheet */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.22, delay: prefersReducedMotion ? 0 : 0.06, ease: EASE_EDITORIAL }}
            className="py-5 sm:py-7 space-y-3"
          >
            {(() => {
              const previewBridgeLineage = compileContinuumBridgeLineage({
                stagedBridge: stagedContinuumBridge,
                linkedZines: allContinuumZines.filter((z) => selectedContinuumIds.includes(z.id)),
                bridgeNote: continuumBridgeNote,
              });
              if (!previewBridgeLineage) return null;
              const extraBridgedCount = Math.max(0, previewBridgeLineage.bridgedZines.length - 1);
              return (
                <div
                  data-testid="studio-continuum-bridge-banner"
                  className="rounded-xl border border-[#6E2C5D]/35 bg-[#FAF6F9] dark:bg-[#4B1D3F]/20 px-3 py-2.5 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#4B1D3F] text-[#FAF5F8] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] font-semibold shrink-0">
                        <GitBranch size={10} />
                        <span>{formatBridgedVersionLabel(previewBridgeLineage)}</span>
                      </span>
                      <span className="font-serif text-[13px] text-nous-text truncate">
                        Bridging <span className="italic font-medium">“{previewBridgeLineage.parentTitle}”</span>
                        {previewBridgeLineage.parentHandle ? (
                          <span className="font-mono text-[10px] text-nous-subtle ml-1">
                            @{previewBridgeLineage.parentHandle}
                          </span>
                        ) : null}
                        {extraBridgedCount > 0 ? (
                          <span className="font-mono text-[10px] text-[#4B1D3F] dark:text-[#F3D9EA] ml-1.5">
                            +{extraBridgedCount} in Continuum
                          </span>
                        ) : null}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        data-testid="studio-bridge-add-continuum-btn"
                        onClick={() => setIsContinuumDrawerOpen(true)}
                        className="px-2 py-1 rounded-lg border border-[#6E2C5D]/35 bg-white/85 dark:bg-stone-900/80 hover:border-[#4B1D3F] font-mono text-[9px] uppercase tracking-wider text-[#4B1D3F] dark:text-[#F3D9EA] font-semibold cursor-pointer transition-colors"
                      >
                        + Add to Continuum
                      </button>
                      <button
                        type="button"
                        data-testid="studio-bridge-note-toggle-btn"
                        onClick={() => setIsBridgeNoteOpen((prev) => !prev)}
                        className="px-2 py-1 rounded-lg border border-nous-border bg-white/75 dark:bg-stone-900/70 hover:border-nous-text font-mono text-[9px] uppercase tracking-wider text-nous-subtle hover:text-nous-text cursor-pointer transition-colors"
                      >
                        {isBridgeNoteOpen ? 'Hide Note' : continuumBridgeNote.trim() ? 'Edit Note' : 'Bridge Note'}
                      </button>
                      <button
                        type="button"
                        data-testid="studio-bridge-clear-btn"
                        onClick={() => {
                          setStagedContinuumBridge(null);
                          setContinuumBridgeNote('');
                          setIsBridgeNoteOpen(false);
                          setSelectedContinuumIds([]);
                        }}
                        title="Detach Bridged Continuum lineage and compose as a standalone edition"
                        aria-label="Detach Bridged Continuum lineage"
                        className="p-1 text-nous-subtle hover:text-rose-600 transition-colors cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  </div>
                  {isBridgeNoteOpen && (
                    <input
                      type="text"
                      data-testid="studio-bridge-note-input"
                      value={continuumBridgeNote}
                      onChange={(e) => setContinuumBridgeNote(e.target.value)}
                      maxLength={160}
                      placeholder="Optional fork / bridge note (e.g. Counter-reading in winter light, Act II continuation)..."
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#6E2C5D]/30 bg-white dark:bg-stone-900 font-serif text-xs text-nous-text placeholder:text-nous-subtle/65 focus:outline-none focus:border-[#4B1D3F]"
                    />
                  )}
                </div>
              );
            })()}
            {deferredDraftMedia && (
              <div className="mb-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="font-sans text-xs text-nous-text/90">
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] font-semibold mr-1.5">
                    Media Paused
                  </span>
                  {deferredDraftMedia.totalCount} saved attachment{deferredDraftMedia.totalCount === 1 ? '' : 's'} held back to prevent mobile memory crashes.
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setFacadeFile(deferredDraftMedia.facadeFile);
                      setMediaFiles(deferredDraftMedia.mediaFiles);
                      setStudioMediaItems(deferredDraftMedia.studioMediaItems);
                      setReferenceMediaItems(deferredDraftMedia.referenceMediaItems);
                      setDeferredDraftMedia(null);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-nous-text text-nous-base font-mono text-[10px] uppercase tracking-wider cursor-pointer"
                  >
                    Restore Media
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeferredDraftMedia(null)}
                    className="px-2 py-1 rounded-lg border border-nous-border font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-nous-text cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>
            )}
            <AnimatePresence initial={false}>
              {sourceZineAttribution && (() => {
                const customization = describePromptCustomization(input, sourceZineAttribution);
                const canResetPrompt = Boolean(
                  customization.isCustomized && sourceZineAttribution.prefilledPrompt
                );
                return (
                  <motion.div
                    key="studio-source-zine-credit"
                    data-testid="studio-source-zine-credit"
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0.14 }
                        : { ...TAILOR_SPRING, opacity: { duration: 0.2, ease: ARCHIVAL_EASE } }
                    }
                    className="rounded-xl border border-nous-border/85 bg-[#FAF8F4] dark:bg-stone-900/75 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-400 font-semibold shrink-0">
                        Source Zine
                      </span>
                      <span aria-hidden="true" className="text-nous-border">·</span>
                      <span className="font-serif italic text-[14px] text-nous-text truncate">
                        “{sourceZineAttribution.title}”
                      </span>
                      {sourceZineAttribution.userHandle && (
                        <span className="font-mono text-[10px] text-nous-subtle">
                          @{sourceZineAttribution.userHandle}
                        </span>
                      )}
                      {sourceZineAttribution.tone && (
                        <>
                          <span aria-hidden="true" className="text-nous-border">·</span>
                          <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-nous-subtle">
                            {sourceZineAttribution.tone}
                          </span>
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-sans text-[11px] text-nous-subtle hidden sm:inline tabular-nums">
                        {customization.label}
                      </span>
                      {canResetPrompt && (
                        <button
                          type="button"
                          data-testid="studio-source-zine-reset"
                          onClick={() => {
                            const restored = sourceZineAttribution.prefilledPrompt || '';
                            promptFieldRef.current?.setValue?.(restored);
                            latestInputRef.current = restored;
                            setInput(restored);
                            setIsLivePromptCustomized(false);
                            setSavedAttributedPrompt(null);
                            setSavedLocallyAsGuest(false);
                            setSavedCustomVersionNotice(null);
                            autoSyncedAttributionKeyRef.current = null;
                          }}
                          className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle hover:text-nous-text underline underline-offset-2 decoration-nous-border hover:decoration-nous-text/60 transition-colors cursor-pointer"
                        >
                          Reset
                        </button>
                      )}
                      <button
                        type="button"
                        data-testid="studio-source-zine-credit-clear"
                        onClick={() => {
                          clearPendingStudioAttribution();
                          setSourceZineAttribution(null);
                          setIsLivePromptCustomized(false);
                          setSavedAttributedPrompt(null);
                          setSavedLocallyAsGuest(false);
                          setSavedCustomVersionNotice(null);
                          autoSyncedAttributionKeyRef.current = null;
                        }}
                        aria-label="Clear source zine credit"
                        title="Clear source zine credit"
                        className="p-1 text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  </motion.div>
                );
              })()}
            </AnimatePresence>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="studio-thought-input"
                className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-nous-subtle"
              >
                COMPOSITION
              </label>
              <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle/75 tabular-nums">
                {input.trim()
                  ? `${input.trim().split(/\s+/).filter(Boolean).length} words`
                  : 'Monograph Sheet'}
              </span>
            </div>
            <FastStudioTextarea
              ref={promptFieldRef}
              id="studio-thought-input"
              value={input}
              debounceMs={180}
              autoResize={true}
              minHeightPx={148}
              maxHeightPx={440}
              onLiveChange={(nextVal) => {
                latestInputRef.current = nextVal;
                if (sourceZineAttribution) {
                  setIsLivePromptCustomized(hasEditedPrefilledPrompt(nextVal, sourceZineAttribution));
                }
                if (savedAttributedPrompt && nextVal.trim() !== savedAttributedPrompt.trim()) {
                  setSavedCustomVersionNotice(null);
                }
                if (validationError) setValidationError(null);
                if (detectTrailingStarQuery(nextVal) !== null) {
                  refreshStarTagCatalog();
                }
              }}
              shouldSyncImmediately={(nextVal) =>
                detectTrailingAtQuery(nextVal) !== null ||
                detectTrailingHashQuery(nextVal) !== null ||
                detectTrailingStarQuery(nextVal) !== null
              }
              onCommit={(nextVal) => {
                latestInputRef.current = nextVal;
                setInput(nextVal);
                if (sourceZineAttribution) {
                  setIsLivePromptCustomized(hasEditedPrefilledPrompt(nextVal, sourceZineAttribution));
                }
                if (savedAttributedPrompt && nextVal.trim() !== savedAttributedPrompt.trim()) {
                  setSavedCustomVersionNotice(null);
                }
              }}
              onSubmitShortcut={() => {
                if (!isThinking) handleRequestLift();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setIsAttachmentMenuOpen(false);
                  setIsAddressMenuOpen(false);
                  setIsTagMenuOpen(false);
                  setIsStarTagTrayOpen(false);
                  setIsMoreToolsMenuOpen(false);
                  setIsIdiolectPopoverOpen(false);
                  setDismissedAutocompleteInput(latestInputRef.current);
                }
              }}
              placeholder="Write a thought, paste a link, or describe the monograph you want to press…"
              rows={4}
              className={`w-full bg-transparent border-none p-0 font-serif font-normal text-nous-text placeholder:text-nous-text/28 placeholder:font-serif placeholder:font-normal focus:outline-none resize-none tracking-[-0.01em] transition-[font-size,line-height] duration-150 ${
                input.length > 220
                  ? 'text-[18px] sm:text-[21px] leading-[1.48]'
                  : 'text-[22px] sm:text-[30px] md:text-[34px] leading-[1.32]'
              }`}
            />

            {/* Natural "Save your version" invitation — appears only once the visitor edits the prefilled prompt */}
            <AnimatePresence initial={false}>
              {sourceZineAttribution &&
                (isLivePromptCustomized || hasEditedPrefilledPrompt(input, sourceZineAttribution)) && (() => {
                  const isGuestVisitor = !user || user.isAnonymous || uid.startsWith('ghost_');
                  const isCurrentEditSaved = Boolean(
                    savedAttributedPrompt && input.trim() === savedAttributedPrompt.trim()
                  );
                  const primaryLabel = isSavingCustomVersion
                    ? 'Saving…'
                    : isCurrentEditSaved
                    ? isGuestVisitor && savedLocallyAsGuest
                      ? 'Sign in to sync'
                      : 'Saved'
                    : savedAttributedPrompt
                    ? 'Save updated version'
                    : 'Save your version';
                  const isPrimaryDisabled =
                    isSavingCustomVersion ||
                    (isCurrentEditSaved && (!isGuestVisitor || !savedLocallyAsGuest));
                  return (
                    <motion.div
                      key="studio-save-your-version-bar"
                      data-testid="studio-save-your-version-bar"
                      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                      animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
                      transition={
                        prefersReducedMotion
                          ? { duration: 0.14 }
                          : { ...TAILOR_SPRING, opacity: { duration: 0.2, ease: ARCHIVAL_EASE } }
                      }
                      className="rounded-xl border border-nous-border bg-[#FBF9F5] dark:bg-stone-900/85 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-serif text-[14px] text-nous-text leading-snug">
                          {savedCustomVersionNotice
                            ? savedCustomVersionNotice
                            : isGuestVisitor
                            ? 'You’ve shaped this direction into your own. Sign in to keep your version across devices.'
                            : 'You’ve customized this direction. Keep a copy in your Studio drafts.'}
                        </p>
                        {!savedCustomVersionNotice && (
                          <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle">
                            Credited to “{sourceZineAttribution.title}”
                            {sourceZineAttribution.userHandle ? ` · @${sourceZineAttribution.userHandle}` : ''}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          data-testid="studio-save-your-version-btn"
                          disabled={isPrimaryDisabled}
                          onClick={() => void handleSaveAttributedVersion(isGuestVisitor)}
                          className={`min-h-[36px] px-3.5 py-1.5 rounded-full font-mono text-[10px] font-semibold uppercase tracking-[0.16em] transition-opacity whitespace-nowrap ${
                            isPrimaryDisabled && isCurrentEditSaved && !isSavingCustomVersion
                              ? 'bg-[#0D7A53]/12 text-[#0D7A53] dark:text-emerald-300 border border-[#0D7A53]/25 cursor-default'
                              : 'bg-nous-text text-nous-base hover:opacity-90 cursor-pointer disabled:opacity-60'
                          }`}
                        >
                          {primaryLabel}
                        </button>
                        {isGuestVisitor && !(isCurrentEditSaved && savedLocallyAsGuest) && (
                          <button
                            type="button"
                            data-testid="studio-save-local-only-btn"
                            disabled={isSavingCustomVersion}
                            onClick={() => void handleSaveAttributedVersion(false)}
                            className="min-h-[36px] px-3 py-1.5 rounded-full border border-nous-border bg-transparent text-nous-subtle hover:text-nous-text hover:border-nous-text/50 font-mono text-[9.5px] uppercase tracking-[0.14em] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                          >
                            Keep locally
                          </button>
                        )}
                      </div>
                    </motion.div>
                  );
                })()}
            </AnimatePresence>

            {/* Instant Clickable Daily Starter Sparks when composer is blank */}
            {!input.trim() && !inlineDictation.isListening && (
              <div
                data-testid="studio-starter-sparks"
                className="flex flex-wrap items-center gap-x-2 gap-y-2 pt-1"
              >
                <span
                  className="font-mono text-[10px] uppercase tracking-[0.14em] text-nous-subtle/80 mr-1 whitespace-nowrap"
                  title={
                    isShowingLiveDailySparks && dailySparkSources.length > 0
                      ? `Live selection for ${formattedDailySparkDate} grounded in ${dailySparkSources.length} web source${dailySparkSources.length === 1 ? '' : 's'}`
                      : `Daily selection for ${formattedDailySparkDate}`
                  }
                >
                  {isShowingLiveDailySparks
                    ? `Today's sparks · ${formattedDailySparkDate}:`
                    : `Try a spark · ${formattedDailySparkDate}:`}
                </span>
                {visibleStarterSparks.map((spark) => (
                  <button
                    key={spark.id}
                    type="button"
                    data-testid={`studio-spark-${spark.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                    onClick={() => {
                      latestInputRef.current = spark.prompt;
                      setInput(spark.prompt);
                      if (spark.marketBrief) {
                        setEnableMarketResearch(true);
                        setMarketResearchFocus(
                          spark.focus || spark.label.replace(/^Market brief:\s*/i, '')
                        );
                      }
                    }}
                    className="min-h-[34px] px-3 py-1.5 rounded-lg border border-nous-border/75 bg-[#FAF8F5] dark:bg-stone-900/70 hover:border-[#0D7A53] dark:hover:border-emerald-500 font-sans text-xs text-nous-text/85 hover:text-[#0D7A53] dark:hover:text-emerald-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {spark.label}
                  </button>
                ))}
                <button
                  type="button"
                  data-testid="studio-sparks-shuffle-btn"
                  aria-label="Show another set of daily sparks"
                  title="Show another set of sparks"
                  onClick={() => setSparkShuffleOffset((prev) => (prev + 1) % 8)}
                  className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-nous-subtle hover:text-nous-text hover:bg-nous-surface-alt/60 font-mono text-[10px] uppercase tracking-[0.1em] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RefreshCw size={11} aria-hidden="true" />
                  <span>Shuffle</span>
                </button>
              </div>
            )}

            {/* Inline Live Dictation Strip — Appears immediately on mic click, no modal */}
            <AnimatePresence initial={false}>
              {(inlineDictation.isListening || inlineDictation.isTranscribing || inlineDictation.error) && (
                <motion.div
                  key="studio-live-dictation-bar"
                  data-testid="studio-live-dictation-bar"
                  initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.16, ease: EASE_EDITORIAL }}
                  className={`flex flex-wrap items-center justify-between gap-2.5 px-3 py-2 rounded-md border ${
                    inlineDictation.error
                      ? 'bg-[#FEF2F2] dark:bg-red-950/30 border-red-300/80 dark:border-red-800/60'
                      : inlineDictation.isListening
                      ? 'bg-[#FBF9F5] dark:bg-stone-900 border-[#C84B31]/55'
                      : 'bg-[#FBF9F5] dark:bg-stone-900 border-[#D6CEBE] dark:border-stone-700'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {inlineDictation.isListening ? (
                      <span
                        aria-hidden="true"
                        className="w-2 h-2 rounded-full bg-red-600 animate-pulse shrink-0"
                      />
                    ) : inlineDictation.isTranscribing ? (
                      <Loader2 size={13} className="animate-spin text-[#0D7A53] shrink-0" />
                    ) : (
                      <Mic size={13} className="text-red-600 shrink-0" />
                    )}

                    <div className="min-w-0 flex-1">
                      {inlineDictation.error ? (
                        <p className="font-sans text-xs text-red-700 dark:text-red-300">
                          {inlineDictation.error}
                        </p>
                      ) : inlineDictation.isListening ? (
                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9A3412] dark:text-red-300 tabular-nums shrink-0">
                            LISTENING · {formatDictationTimer(inlineDictation.elapsedSeconds)}
                          </span>
                          <span className="font-serif italic text-sm text-nous-subtle truncate">
                            {inlineDictation.interimText
                              ? `"${inlineDictation.interimText}"`
                              : inlineDictation.statusNote || 'Speak naturally — transcribing live into Composition…'}
                          </span>
                        </div>
                      ) : (
                        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-300">
                          {inlineDictation.statusNote || 'Transcribing voice memo with Gemini 3.5…'}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {inlineDictation.isListening && (
                      <button
                        type="button"
                        data-testid="studio-stop-dictation-btn"
                        onClick={inlineDictation.stopDictation}
                        className="px-2.5 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white font-mono text-[10px] font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer"
                      >
                        Stop
                      </button>
                    )}
                    {inlineDictation.error && !inlineDictation.isListening && (
                      <button
                        type="button"
                        onClick={inlineDictation.clearError}
                        aria-label="Dismiss dictation notice"
                        className="p-1 text-nous-subtle hover:text-nous-text cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Saved Voice Memo Artifact Card — Playable archival voice memo captured alongside live dictation */}
            <AnimatePresence initial={false}>
              {inlineDictation.capturedMemo && !inlineDictation.isListening && (
                <motion.div
                  key={inlineDictation.capturedMemo.id}
                  data-testid="studio-voice-memo-artifact"
                  initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.18, ease: EASE_EDITORIAL }}
                  className="rounded-md bg-[#FBF9F5] dark:bg-stone-900/90 border border-[#D6CEBE] dark:border-stone-700 p-3 space-y-2.5"
                >
                  {(() => {
                    const memo = inlineDictation.capturedMemo;
                    const isAttached = studioMediaItems.some((item) => item.id === memo.id);
                    const isSavedToPocket = Boolean(savedVoiceMemoPocketIds[memo.id]);
                    const isSavingPocket = savingVoiceMemoToPocketId === memo.id;
                    const statusLabel =
                      memo.transcriptionStatus === 'verified_model'
                        ? 'GEMINI 3.5 VERIFIED'
                        : memo.transcriptionStatus === 'os_live_dictation'
                        ? 'LIVE TRANSCRIPT'
                        : 'AUDIO CAPTURED';
                    return (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <Headphones size={13} className="text-[#0D7A53] dark:text-emerald-400 shrink-0" />
                            <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.18em] text-[#1C1917] dark:text-stone-100 truncate">
                              VOICE MEMO ARTIFACT
                            </span>
                            <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#78716C] tabular-nums">
                              · {formatDictationTimer(memo.durationSeconds)} · {statusLabel}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={handleDiscardVoiceMemoArtifact}
                            aria-label="Discard voice memo artifact"
                            title="Discard voice memo artifact"
                            className="p-1 text-nous-subtle hover:text-red-600 transition-colors cursor-pointer"
                          >
                            <X size={13} />
                          </button>
                        </div>

                        <VoiceMemoPlayer
                          audioUrl={memo.url}
                          duration={memo.durationSeconds}
                          className="rounded-md bg-white/90 dark:bg-stone-800/80 border-[#E2DACB] dark:border-stone-700"
                        />

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              data-testid="studio-voice-memo-attach-toggle"
                              onClick={() => handleToggleVoiceMemoAttached(memo)}
                              className={`px-2.5 py-1 rounded-md border font-mono text-[9.5px] uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                                isAttached
                                  ? 'bg-[#1C1917] dark:bg-stone-100 text-white dark:text-stone-900 border-[#1C1917] dark:border-stone-100'
                                  : 'bg-white dark:bg-stone-800 text-nous-text border-[#D6CEBE] dark:border-stone-700 hover:border-[#1C1917]'
                              }`}
                            >
                              {isAttached ? <Check size={11} /> : <Plus size={11} />}
                              <span>{isAttached ? 'Attached as Artifact' : 'Attach to Zine'}</span>
                            </button>

                            <button
                              type="button"
                              data-testid="studio-voice-memo-save-pocket-btn"
                              disabled={isSavingPocket || isSavedToPocket}
                              onClick={() => void handleSaveVoiceMemoToPocket(memo)}
                              className={`px-2.5 py-1 rounded-md border font-mono text-[9.5px] uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors ${
                                isSavedToPocket
                                  ? 'bg-[#109E6C]/15 text-[#0D7A53] dark:text-emerald-300 border-[#109E6C]/40 cursor-default'
                                  : 'bg-white dark:bg-stone-800 text-nous-text border-[#D6CEBE] dark:border-stone-700 hover:border-[#109E6C] cursor-pointer'
                              }`}
                            >
                              {isSavingPocket ? (
                                <Loader2 size={11} className="animate-spin" />
                              ) : isSavedToPocket ? (
                                <Check size={11} />
                              ) : (
                                <Bookmark size={11} />
                              )}
                              <span>{isSavedToPocket ? 'Saved to Pocket' : 'Save to Pocket'}</span>
                            </button>

                            <button
                              type="button"
                              data-testid="studio-voice-memo-refine-gemini-btn"
                              disabled={inlineDictation.isTranscribing}
                              onClick={() => void inlineDictation.refineMemoWithGemini('editorial')}
                              className="px-2.5 py-1 rounded-md border border-[#D6CEBE] dark:border-stone-700 bg-white dark:bg-stone-800 hover:border-[#109E6C] font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {inlineDictation.isTranscribing ? (
                                <Loader2 size={11} className="animate-spin" />
                              ) : (
                                <Sparkles size={11} className="text-[#0D7A53]" />
                              )}
                              <span>
                                {memo.transcript ? 'Refine with Gemini' : 'Transcribe with Gemini'}
                              </span>
                            </button>
                          </div>

                          <span className="font-mono text-[9px] text-nous-subtle">
                            {isAttached ? 'Carries into Zine dossier' : 'Local artifact preview'}
                          </span>
                        </div>
                      </>
                    );
                  })()}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {/* @ ADDRESSING AUTOCOMPLETE POPOVER — Canonical Entities + Ascension Drawer Visual Linking */}
          <AnimatePresence initial={false}>
            {(isAddressMenuOpen || (trailingAtQuery !== null && dismissedAutocompleteInput !== input)) && (
              <motion.div
                key="studio-address-picker"
                role="region"
                aria-label="@ Canonical Entity Mentions"
                data-testid="studio-address-picker"
                initial={prefersReducedMotion ? false : { opacity: 0, y: -6, scale: 0.99 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.99 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.17, ease: EASE_EDITORIAL }}
                className="rounded-2xl bg-[#FAF8F5] dark:bg-stone-900 border border-[#109E6C]/50 p-3.5 space-y-2.5 shadow-md mb-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-nous-border/60 pb-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#0D7A53]">
                    @ Reference Canonical Entity (No Duplication)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="studio-at-open-ascension-btn"
                      onClick={() => {
                        setIsAddressMenuOpen(false);
                        setIsAscensionDrawerOpen(true);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#109E6C]/15 border border-[#109E6C]/35 font-mono text-[9.5px] font-semibold uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 hover:bg-[#109E6C] hover:text-white transition-colors cursor-pointer"
                    >
                      Ascension Visual Drawer
                      {ascensionSelections.length > 0 ? ` (${ascensionSelections.length})` : ''} →
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddressMenuOpen(false);
                        setDismissedAutocompleteInput(input);
                      }}
                      aria-label="Close @ Addressing Picker"
                      className="p-1 text-nous-subtle hover:text-nous-text cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                  {addressCandidates.map((cand) => (
                    <button
                      key={`${cand.kind}_${cand.id}`}
                      type="button"
                      onClick={() => handleInsertAtToken(cand.token, cand.id, cand.kind)}
                      className="p-2.5 rounded-xl bg-white dark:bg-stone-800 border border-nous-border hover:border-[#109E6C] transition-colors text-left cursor-pointer flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <span className="font-mono text-[10px] font-bold text-[#0D7A53] block truncate">
                          {cand.token}
                        </span>
                        <span className="font-serif text-xs text-nous-text block truncate">
                          {cand.title} · {cand.kind}
                        </span>
                      </div>
                      {cand.hasVisual && (
                        <span className="font-mono text-[8.5px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#E6F7F0] dark:bg-emerald-950/50 text-[#0D7A53] dark:text-emerald-300 shrink-0">
                          Visual
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* # SEMANTIC TAGS POPOVER — Explicit User Tags vs Account Tags vs Inferred Associations */}
          <AnimatePresence initial={false}>
          {(isTagMenuOpen || (trailingHashQuery !== null && dismissedAutocompleteInput !== input)) && (
            <motion.div
              key="studio-tag-picker"
              role="region"
              aria-label="# Semantic Tag Associations"
              data-testid="studio-tag-picker"
              initial={prefersReducedMotion ? false : { opacity: 0, y: -6, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.99 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.17, ease: EASE_EDITORIAL }}
              className="rounded-2xl bg-[#FAF8F5] dark:bg-stone-900 border border-[#109E6C]/50 p-3.5 space-y-3 shadow-md mb-4"
            >
              <div className="flex items-center justify-between gap-2 border-b border-nous-border/60 pb-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#0D7A53]">
                  # Semantic Tags & Associations
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsTagMenuOpen(false);
                    setDismissedAutocompleteInput(input);
                  }}
                  aria-label="Close # Tag Picker"
                  className="p-1 text-nous-subtle hover:text-nous-text cursor-pointer"
                >
                  <X size={12} />
                </button>
              </div>
              <div className="flex items-center gap-2">
                <FastStudioTextInput
                  ref={customTagFieldRef}
                  type="text"
                  value={customTagInput}
                  onCommit={(nextVal) => setCustomTagInput(nextVal)}
                  onEnterKey={(latestVal, e) => {
                    if (latestVal.trim()) {
                      e.preventDefault();
                      handleInsertHashTag(latestVal.trim());
                    }
                  }}
                  placeholder="Create emergent user #tag (press Enter)..."
                  className="flex-1 px-3 py-1.5 rounded-lg bg-white dark:bg-stone-800 border border-nous-border font-mono text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
                <button
                  type="button"
                  onClick={() => {
                    const latest = (customTagFieldRef.current?.flush() ?? customTagInput).trim();
                    if (latest) handleInsertHashTag(latest);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#109E6C] text-white font-mono text-[10px] uppercase font-bold disabled:opacity-40 cursor-pointer"
                >
                  Add Tag
                </button>
              </div>

              {/* Explicit User Tags assigned to this draft */}
              {customTopicTags.length > 0 && (
                <div className="space-y-1">
                  <span className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] font-semibold block">
                    Explicit User Tags (Assigned)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {customTopicTags.map((tag) => (
                      <span
                        key={`user_${tag}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#109E6C]/15 border border-[#109E6C]/40 font-mono text-[10px] font-semibold text-[#0D7A53] dark:text-emerald-300"
                      >
                        <span>{tag}</span>
                        <button
                          type="button"
                          aria-label={`Remove user tag ${tag}`}
                          onClick={() =>
                            setCustomTopicTags((prev) => prev.filter((t) => t !== tag))
                          }
                          className="hover:text-red-600 cursor-pointer"
                        >
                          <X size={10} />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Account-Level & Curatorial Reusable Tags */}
              <div className="space-y-1">
                <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle block">
                  Account & Archive Tags
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {Array.from(new Set([...accountSemanticTags, ...defaultTopicMotifs]))
                    .filter((t) => !trailingHashQuery || t.includes(trailingHashQuery))
                    .slice(0, 12)
                    .map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => handleInsertHashTag(tag)}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-stone-800 border border-nous-border hover:border-[#109E6C] font-mono text-[10px] text-nous-text cursor-pointer"
                      >
                        {tag}
                      </button>
                    ))}
                </div>
              </div>

              {/* Machine-Inferred Semantic Associations (Distinct from Explicit User Tags) */}
              {inferredSemanticSuggestions.length > 0 && (
                <div
                  data-testid="studio-inferred-semantic-tags"
                  className="pt-2 border-t border-nous-border/50 space-y-1"
                >
                  <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle block">
                    Inferred Associations (Machine-Suggested · Click to promote to user tag)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {inferredSemanticSuggestions.map((tag) => (
                      <button
                        key={`inferred_${tag}`}
                        type="button"
                        onClick={() => handleInsertHashTag(tag)}
                        className="px-2.5 py-1 rounded-lg bg-transparent border border-dashed border-nous-border hover:border-[#109E6C] font-mono text-[10px] italic text-nous-subtle hover:text-nous-text cursor-pointer"
                      >
                        + {tag}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}
          </AnimatePresence>

          {/* LIGHTWEIGHT + EXTERNAL MATERIAL ATTACHMENT POPOVER (Replaces heavy default modal) */}
          <AnimatePresence initial={false}>
          {isAttachmentMenuOpen && (
            <motion.div
              key="studio-attachment-popover"
              role="region"
              aria-label="External Material Attachment"
              data-testid="studio-attachment-popover"
              initial={prefersReducedMotion ? false : { opacity: 0, y: -6, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.99 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.17, ease: EASE_EDITORIAL }}
              className="rounded-2xl bg-[#FAF8F5] dark:bg-stone-900 border border-[#109E6C]/50 p-3.5 space-y-2.5 shadow-md mb-4"
            >
              <div className="flex items-center justify-between gap-2 border-b border-nous-border/60 pb-2">
                <div>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#0D7A53] block">
                    + Attach Material
                  </span>
                  <span className="font-sans text-[11px] text-nous-subtle">
                    Images, SVGs, PDFs, documents, audio, video, or links — auto-classified by Common Aperture.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAttachmentMenuOpen(false)}
                  aria-label="Close attachment menu"
                  className="p-1 text-nous-subtle hover:text-nous-text cursor-pointer"
                >
                  <X size={12} />
                </button>
              </div>
              <div className="grid sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="studio-attach-native-files-btn"
                  onClick={() => {
                    setIsAttachmentMenuOpen(false);
                    mediaInputRef.current?.click();
                  }}
                  className="p-3 rounded-xl bg-white dark:bg-stone-800 border border-[#109E6C]/45 hover:border-[#109E6C] text-left cursor-pointer flex items-start gap-2.5"
                >
                  <Upload size={15} className="text-[#109E6C] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="font-mono text-[10.5px] font-bold text-nous-text block">
                      Upload Files…
                    </span>
                    <span className="font-sans text-[11px] text-nous-subtle block">
                      Native OS picker (images, PDF, SVG, docs, audio, video)
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  data-testid="studio-attach-google-drive-btn"
                  disabled={isPickingFromDrive}
                  onClick={() => {
                    setIsAttachmentMenuOpen(false);
                    void handlePickFromGoogleDrive();
                  }}
                  className="p-3 rounded-xl bg-white dark:bg-stone-800 border border-[#109E6C]/45 hover:border-[#109E6C] text-left cursor-pointer flex items-start gap-2.5 disabled:opacity-50"
                >
                  {isPickingFromDrive ? (
                    <Loader2 size={15} className="animate-spin text-[#109E6C] shrink-0 mt-0.5" />
                  ) : (
                    <HardDrive size={15} className="text-[#0D7A53] shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <span className="font-mono text-[10.5px] font-bold text-nous-text block">
                      {isPickingFromDrive ? 'Opening Drive…' : 'Pick from Google Drive'}
                    </span>
                    <span className="font-sans text-[11px] text-nous-subtle block">
                      Import images, PDFs, or Google Docs directly into Studio
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  data-testid="studio-attach-link-btn"
                  onClick={() => {
                    setIsAttachmentMenuOpen(false);
                    handleOpenLinkModal();
                  }}
                  className="p-3 rounded-xl bg-white dark:bg-stone-800 border border-nous-border hover:border-[#109E6C] text-left cursor-pointer flex items-start gap-2.5"
                >
                  <Globe size={15} className="text-[#0D7A53] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="font-mono text-[10.5px] font-bold text-nous-text block">
                      Attach Web Link / URL
                    </span>
                    <span className="font-sans text-[11px] text-nous-subtle block">
                      Pin URL with OpenGraph preview metadata
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  data-testid="studio-attach-ascension-btn"
                  onClick={() => {
                    setIsAttachmentMenuOpen(false);
                    setIsAscensionDrawerOpen(true);
                  }}
                  className="p-3 rounded-xl bg-white dark:bg-stone-800 border border-nous-border hover:border-[#109E6C] text-left cursor-pointer flex items-start gap-2.5"
                >
                  <Layers size={15} className="text-[#0D7A53] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="font-mono text-[10.5px] font-bold text-nous-text block">
                      Ascension Visual Drawer
                    </span>
                    <span className="font-sans text-[11px] text-nous-subtle block">
                      Link canonical visual references for image generation
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  data-testid="studio-attach-advanced-aperture-btn"
                  onClick={() => {
                    setIsAttachmentMenuOpen(false);
                    setIsUniversalAttachmentOpen(true);
                  }}
                  className="p-3 rounded-xl bg-white/70 dark:bg-stone-800/70 border border-dashed border-nous-border hover:border-[#109E6C] text-left cursor-pointer flex items-start gap-2.5"
                >
                  <FileText size={15} className="text-nous-subtle shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="font-mono text-[10.5px] font-bold text-nous-text block">
                      Advanced Aperture Intake…
                    </span>
                    <span className="font-sans text-[11px] text-nous-subtle block">
                      Optional full chamber category intake modal
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  data-testid="studio-attach-voice-translate-btn"
                  onClick={() => {
                    setIsAttachmentMenuOpen(false);
                    setIsVoiceRecorderOpen(true);
                  }}
                  className="sm:col-span-2 p-2.5 rounded-xl bg-white/70 dark:bg-stone-800/70 border border-dashed border-nous-border hover:border-[#109E6C] text-left cursor-pointer flex items-center gap-2.5"
                >
                  <Mic size={14} className="text-nous-subtle shrink-0" />
                  <div className="min-w-0">
                    <span className="font-mono text-[10px] font-bold text-nous-text">
                      Voice Recorder &amp; Translate Modal…
                    </span>
                    <span className="font-sans text-[11px] text-nous-subtle ml-2">
                      Optional multi-language translation or verbatim stylometric mode
                    </span>
                  </div>
                </button>
              </div>
            </motion.div>
          )}
          </AnimatePresence>

          {/* Floating *Star-Tag Autocomplete & Specimen Cabinet Picker */}
          <AnimatePresence initial={false}>
          {(isStarTagTrayOpen || trailingStarQuery !== null) && (
            <motion.div
              key="studio-star-tag-tray"
              role="region"
              aria-label="*Star-Tag Specimen Cabinet & Semantic Marker Index"
              data-testid="studio-star-tag-picker"
              initial={prefersReducedMotion ? false : { opacity: 0, y: -6, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.99 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.17, ease: EASE_EDITORIAL }}
              className="rounded-md bg-[#FBF9F5] dark:bg-stone-900 border border-[#D6CEBE] dark:border-stone-700 p-4 space-y-3 shadow-md mb-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DEC9] dark:border-stone-800 pb-2.5">
                <div className="flex items-center gap-2">
                  <ShieldCheck size={14} className="text-[#3D5A47] dark:text-emerald-400" />
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#1C1917] dark:text-stone-100">
                    COMPOSITION REFERENCES · SPECIMEN CABINET &amp; *STAR-TAGS ({filteredStarCatalog.length})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsStarTagTrayOpen(false)}
                  aria-label="Close *Star-Tag Picker"
                  className="p-1 text-nous-subtle hover:text-nous-text cursor-pointer"
                >
                  <X size={13} />
                </button>
              </div>

              <FastStudioTextInput
                type="text"
                value={starTagSearchQuery}
                onCommit={(nextVal) => setStarTagSearchQuery(nextVal)}
                debounceMs={100}
                placeholder="Filter specimens or *star-tags (e.g. *honed-travertine, *raw-selvedge-drape)..."
                className="w-full px-3 py-1.5 rounded-md bg-white dark:bg-stone-800 border border-[#D6CEBE] dark:border-stone-700 font-mono text-xs text-nous-text focus:outline-none focus:border-[#1C1917]"
              />

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-60 overflow-y-auto pr-1">
                {filteredStarCatalog.map((item) => {
                  const sourceBadge =
                    item.kind === 'semantic_marker'
                      ? item.markerScope === 'attribute'
                        ? 'ATTR'
                        : 'MARKER'
                      : item.sourceType === 'wardrobe' || item.kind === 'wardrobe_garment'
                      ? 'WARDROBE'
                      : item.sourceType === 'edit'
                      ? 'EDIT'
                      : 'CABINET';
                  return (
                    <button
                      key={`${item.kind}_${item.id}`}
                      type="button"
                      data-testid={`studio-star-option-${item.id}`}
                      onClick={() => handleInsertStarTag(item.starTag, item, true)}
                      className="p-2 rounded-md bg-white dark:bg-stone-800/90 hover:bg-[#F4EFE6] dark:hover:bg-stone-800 border border-[#E2DACB] dark:border-stone-700 hover:border-[#1C1917] flex items-center gap-2.5 text-left transition-colors cursor-pointer"
                    >
                      <div className="h-9 w-8 shrink-0 overflow-hidden rounded-sm border border-[#E2DACB] bg-[#EFEAE0] flex items-center justify-center">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="font-mono text-[8px] text-[#78716C]">*</span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-mono text-[10px] font-semibold text-[#1C1917] dark:text-emerald-300 truncate">
                            {item.starTag}
                          </span>
                          <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-[#78716C] shrink-0">
                            {sourceBadge}
                          </span>
                        </div>
                        <p className="font-serif text-[13px] text-[#292524] dark:text-stone-200 truncate leading-snug">
                          {item.title}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
          </AnimatePresence>

          {/* Attached Specimen & *Star-Tag Reference Chips (Click to open Reference Inspector Modal) */}
          {(activeReferenceBindings.length > 0 || resolvedStarScene.matchedItems.length > 0) && (
            <div
              data-testid="studio-attached-specimen-strip"
              className="p-3 rounded-md bg-[#FBF9F5] dark:bg-stone-900/80 border border-[#D6CEBE] dark:border-stone-700 space-y-2 mb-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#57534E] dark:text-stone-400">
                  ATTACHED SPECIMENS &amp; MARKERS — CLICK CHIP TO INSPECT &amp; ROUTE
                </span>
                <span className="font-mono text-[9.5px] text-[#78716C]">
                  {activeReferenceBindings.length || resolvedStarScene.matchedItems.length} ACTIVE
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {activeReferenceBindings.map((binding) => {
                  const target = normalizeApplicationTarget(binding);
                  const targetTag =
                    target === 'image' ? 'IMG' : target === 'text' ? 'TXT' : 'BOTH';
                  const displayTag = formatStarTag(
                    binding.starTag || binding.objectName,
                    binding.sourceObjectId
                  );
                  return (
                    <div
                      key={binding.id}
                      className="inline-flex items-center rounded-md border border-[#D6CEBE] dark:border-stone-700 bg-white dark:bg-stone-800 overflow-hidden shadow-2xs"
                    >
                      <button
                        type="button"
                        data-testid={`studio-specimen-chip-${binding.sourceObjectId}`}
                        onClick={() => setInspectingReferenceId(binding.id)}
                        className="inline-flex items-center gap-2 px-2 py-1 text-left hover:bg-[#F4EFE6] dark:hover:bg-stone-700/70 transition-colors cursor-pointer"
                        title={
                          binding.directive
                            ? `Directive: ${binding.directive} — Click to edit`
                            : 'Click to open Specimen Reference Inspector'
                        }
                      >
                        <span className="h-6 w-5 shrink-0 overflow-hidden rounded-sm border border-[#E2DACB] bg-[#EFEAE0] flex items-center justify-center">
                          {binding.previewUrl ? (
                            <img
                              src={binding.previewUrl}
                              alt={binding.objectName}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="font-mono text-[8px] text-[#78716C]">*</span>
                          )}
                        </span>
                        <span className="min-w-0">
                          <span className="font-mono text-[10px] font-semibold text-[#1C1917] dark:text-stone-100 block leading-tight">
                            {displayTag}
                          </span>
                          <span className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-[#78716C] block leading-tight">
                            {targetTag}
                            {binding.directive ? ' · DIRECTED' : ''}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Detach ${binding.objectName}`}
                        onClick={() => handleRemoveInspectedReference(binding.id)}
                        className="px-1.5 py-2 border-l border-[#E5DEC9] dark:border-stone-700 text-[#78716C] hover:text-[#7F1D1D] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                      >
                        <X size={11} />
                      </button>
                    </div>
                  );
                })}

                {/* Any inline *star-tags typed manually that aren't yet explicitly configured */}
                {resolvedStarScene.matchedItems
                  .filter(
                    (item) =>
                      !activeReferenceBindings.some(
                        (b) =>
                          b.sourceObjectId === (item.specimenId || item.id) ||
                          (b.starTag || '').toLowerCase() === item.starTag.toLowerCase()
                      )
                  )
                  .map((item) => (
                    <button
                      key={`resolved_inline_${item.id}`}
                      type="button"
                      onClick={() => upsertBindingFromCatalogItem(item, true)}
                      className="inline-flex items-center gap-2 px-2 py-1 rounded-md border border-dashed border-[#B8AE9E] bg-white/90 dark:bg-stone-800 hover:border-[#1C1917] transition-colors cursor-pointer"
                      title="Click to inspect & configure routing for this inline *star-tag"
                    >
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="h-5 w-4 rounded-sm object-cover border border-[#E2DACB]"
                        />
                      ) : null}
                      <span className="font-mono text-[10px] font-semibold text-[#1C1917] dark:text-emerald-300">
                        {item.starTag}
                      </span>
                      <span className="font-mono text-[8.5px] uppercase text-[#78716C]">
                        CONFIGURE
                      </span>
                    </button>
                  ))}
              </div>
            </div>
          )}

          {/* Subtle Proposed Markers Auto-Proposal Strip */}
          {proposedCompositionMarkers.length > 0 && (
            <div
              data-testid="studio-proposed-markers-strip"
              className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-md border border-[#E5DEC9] dark:border-stone-800 bg-[#F7F4EE]/75 dark:bg-stone-900/50 mb-3"
            >
              <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#78716C] shrink-0">
                PROPOSED MARKERS
              </span>
              {proposedCompositionMarkers.map(({ catalogItem, matchedTerm }) => (
                <button
                  key={`proposed_${catalogItem.id}`}
                  type="button"
                  data-testid={`studio-proposed-marker-${catalogItem.id}`}
                  onClick={() => handleInsertStarTag(catalogItem.starTag, catalogItem, true)}
                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border border-[#D6CEBE] bg-[#FBF9F5] dark:bg-stone-800 hover:border-[#1C1917] text-left transition-colors cursor-pointer"
                  title={`Matches "${matchedTerm}" — click to attach and configure in Reference Inspector`}
                >
                  {catalogItem.imageUrl ? (
                    <img
                      src={catalogItem.imageUrl}
                      alt={catalogItem.title}
                      referrerPolicy="no-referrer"
                      className="h-4 w-4 rounded-sm object-cover border border-[#E2DACB]"
                    />
                  ) : null}
                  <span className="font-mono text-[10px] font-medium text-[#1C1917] dark:text-stone-100">
                    {catalogItem.starTag}
                  </span>
                  <span className="font-mono text-[8.5px] text-[#78716C]">
                    +{matchedTerm}
                  </span>
                </button>
              ))}
            </div>
          )}

          {validationError && (
            <p role="alert" className="text-xs font-sans text-red-600 font-semibold mb-3">
              {validationError}
            </p>
          )}

          {/* PRIMARY TOOLBAR ROW */}
          <motion.div
            data-testid="studio-primary-toolbar"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.22, delay: prefersReducedMotion ? 0 : 0.09, ease: EASE_EDITORIAL }}
            className="relative flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-2.5 border-t border-nous-border/50 pt-3.5 pb-2.5"
          >
            {/* Composition & Input Controls — Uniform Icon Row + Idiolect on One Level, All with Tooltips */}
            <div className="flex items-center justify-between sm:justify-start gap-1.5 w-full sm:w-auto">
              <div className="flex flex-wrap items-center gap-1.5">
                {/* 1. + External Material Attachment */}
                <div className="relative group/attach shrink-0">
                  <motion.button
                    type="button"
                    data-testid="studio-toolbar-attach-btn"
                    whileHover={prefersReducedMotion ? undefined : { y: -1 }}
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                    transition={{ duration: 0.14, ease: EASE_EDITORIAL }}
                    onClick={() => {
                      setIsAttachmentMenuOpen((prev) => !prev);
                      setIsAddressMenuOpen(false);
                      setIsTagMenuOpen(false);
                      setIsMoreToolsMenuOpen(false);
                      setIsIdiolectPopoverOpen(false);
                    }}
                    aria-expanded={isAttachmentMenuOpen}
                    aria-describedby="studio-attach-tooltip"
                    title="Attach files, PDFs, audio, video, or links"
                    aria-label="Attach external material"
                    className={`min-h-[40px] sm:min-h-0 h-10 sm:h-8 ${
                      studioMediaItems.length > 0
                        ? 'px-2.5 sm:px-2'
                        : 'w-10 sm:w-8 px-0'
                    } rounded-xl border flex items-center justify-center gap-1 font-mono text-[10.5px] sm:text-[10px] font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                      isAttachmentMenuOpen
                        ? 'bg-[#109E6C] text-white border-[#109E6C]'
                        : 'border-nous-border/80 bg-[#FAF8F5] dark:bg-stone-800/80 text-nous-text hover:border-[#109E6C]'
                    }`}
                  >
                    <motion.span
                      className="inline-flex items-center justify-center"
                      animate={prefersReducedMotion ? undefined : { rotate: isAttachmentMenuOpen ? 45 : 0 }}
                      transition={{ duration: 0.16, ease: EASE_EDITORIAL }}
                    >
                      <Plus size={15} />
                    </motion.span>
                    {studioMediaItems.length > 0 && (
                      <span
                        className={`font-semibold tabular-nums ${
                          isAttachmentMenuOpen ? 'text-white' : 'text-[#0D7A53] dark:text-emerald-300'
                        }`}
                      >
                        {studioMediaItems.length}
                      </span>
                    )}
                  </motion.button>
                  {!isAttachmentMenuOpen && (
                    <div
                      id="studio-attach-tooltip"
                      role="tooltip"
                      className="pointer-events-none absolute bottom-full left-0 mb-2 z-50 w-52 max-w-[calc(100vw-2rem)] rounded-xl border border-white/10 bg-[#181716] px-3 py-2 text-left text-[#FAF8F5] shadow-lg opacity-0 translate-y-1 group-hover/attach:opacity-100 group-hover/attach:translate-y-0 group-focus-within/attach:opacity-100 group-focus-within/attach:translate-y-0 transition-all duration-150"
                    >
                      <p className="font-mono text-[10px] uppercase tracking-[0.14em] font-semibold text-white">
                        Attach Material
                      </p>
                      <p className="mt-0.5 text-[11px] leading-snug text-stone-300">
                        Add images, PDFs, SVGs, audio, video, or links.
                      </p>
                    </div>
                  )}
                </div>

                {/* 2. Microphone — One-Click Inline Live Dictation + Saved Voice Memo Artifact */}
                <div className="relative group/mic shrink-0">
                  <motion.button
                    type="button"
                    data-testid="studio-toolbar-mic-btn"
                    whileHover={prefersReducedMotion ? undefined : { y: -1 }}
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.92 }}
                    transition={{ duration: 0.14, ease: EASE_EDITORIAL }}
                    onClick={handleMicTap}
                    aria-pressed={inlineDictation.isListening}
                    aria-describedby="studio-mic-tooltip"
                    title={
                      inlineDictation.isListening
                        ? 'Stop live dictation and save voice memo artifact'
                        : 'Click to dictate live into Composition & save a playable voice memo artifact'
                    }
                    aria-label={
                      inlineDictation.isListening
                        ? 'Stop live voice dictation'
                        : 'Start live voice dictation'
                    }
                    className={`min-h-[40px] sm:min-h-0 h-10 sm:h-8 ${
                      inlineDictation.isListening ? 'px-2.5 gap-1.5' : 'w-10 sm:w-8 px-0'
                    } rounded-xl border flex items-center justify-center transition-colors duration-150 cursor-pointer ${
                      inlineDictation.isListening
                        ? 'border-red-600 bg-red-600 text-white shadow-2xs'
                        : inlineDictation.isTranscribing
                        ? 'border-[#109E6C]/40 bg-[#109E6C]/15 text-[#0D7A53] dark:text-emerald-300'
                        : 'border-nous-border/80 bg-[#FAF8F5] dark:bg-stone-800/80 text-nous-subtle hover:text-nous-text hover:border-nous-text/40'
                    }`}
                  >
                    {inlineDictation.isListening ? (
                      <>
                        <span className="text-[10px] font-bold font-mono leading-none">■</span>
                        <span className="font-mono text-[10px] font-semibold tabular-nums leading-none">
                          {formatDictationTimer(inlineDictation.elapsedSeconds)}
                        </span>
                      </>
                    ) : inlineDictation.isTranscribing ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Mic size={15} />
                    )}
                  </motion.button>
                  <div
                    id="studio-mic-tooltip"
                    role="tooltip"
                    className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-52 max-w-[calc(100vw-2rem)] rounded-xl border border-white/10 bg-[#181716] px-3 py-2 text-left text-[#FAF8F5] shadow-lg opacity-0 translate-y-1 group-hover/mic:opacity-100 group-hover/mic:translate-y-0 group-focus-within/mic:opacity-100 group-focus-within/mic:translate-y-0 transition-all duration-150"
                  >
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] font-semibold text-white">
                      {inlineDictation.isListening ? 'Stop Dictation' : 'Voice Dictation'}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-stone-300">
                      {inlineDictation.isListening
                        ? 'Finish recording and save a playable voice memo.'
                        : 'Speak live into Composition and save a voice memo.'}
                    </p>
                  </div>
                </div>

                {/* 3. Google Search Grounding — Compact Icon Toggle on Same Level as Idiolect */}
                <div className="relative group/search shrink-0">
                  <motion.button
                    type="button"
                    data-testid="studio-toolbar-search-grounding-btn"
                    aria-pressed={useSearch}
                    aria-describedby="studio-search-tooltip"
                    aria-label={
                      useSearch
                        ? 'Disable Google Search grounding'
                        : 'Enable Google Search grounding'
                    }
                    whileHover={prefersReducedMotion ? undefined : { y: -1 }}
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
                    transition={{ duration: 0.15, ease: EASE_EDITORIAL }}
                    onClick={() => handleSetSearchGrounding(!useSearch)}
                    title={
                      useSearch
                        ? 'Search Grounding · On — Live web enrichment & citations'
                        : 'Search Grounding · Off — Click to enable live web enrichment'
                    }
                    className={`relative min-h-[40px] sm:min-h-0 h-10 sm:h-8 w-10 sm:w-8 rounded-xl border flex items-center justify-center transition-colors duration-200 cursor-pointer shrink-0 ${
                      useSearch
                        ? 'bg-[#109E6C] text-white border-[#109E6C] shadow-2xs'
                        : 'border-nous-border/80 bg-[#FAF8F5] dark:bg-stone-800/80 text-nous-subtle hover:text-nous-text hover:border-[#109E6C]'
                    }`}
                  >
                    <Globe size={15} aria-hidden="true" />
                    <span
                      data-testid="studio-search-grounding-switch-track"
                      aria-hidden="true"
                      className={`absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full transition-colors ${
                        useSearch
                          ? 'bg-emerald-100 ring-2 ring-[#109E6C]'
                          : 'bg-nous-border/80'
                      }`}
                    />
                  </motion.button>
                  <div
                    id="studio-search-tooltip"
                    role="tooltip"
                    className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-56 max-w-[calc(100vw-2rem)] rounded-xl border border-[#109E6C]/35 bg-[#121D19] px-3 py-2 text-left text-[#F4FBF8] shadow-lg opacity-0 translate-y-1 group-hover/search:opacity-100 group-hover/search:translate-y-0 group-focus-within/search:opacity-100 group-focus-within/search:translate-y-0 transition-all duration-150"
                  >
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] font-semibold text-emerald-300">
                      {useSearch ? 'Search Grounding · On' : 'Search Grounding · Off'}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-emerald-50/90">
                      {useSearch
                        ? 'Live web enrichment and verified citations active.'
                        : 'Enable real-time web enrichment and verified citations.'}
                    </p>
                  </div>
                </div>

                {/* 4. Idiolect — Velvet Account Dossier Phrasing Toggle + Inline Directions Inspector */}
                <div className="relative group/idiolect shrink-0">
                  <div
                    className={`inline-flex items-stretch rounded-xl border overflow-hidden transition-colors duration-200 ${
                      isIdiolectChipActive
                        ? 'bg-[#4B1D3F] text-[#FAF5F8] border-[#6E2C5D] shadow-2xs'
                        : 'border-nous-border/80 bg-[#FAF8F5] dark:bg-stone-800/80 text-nous-subtle hover:border-[#6E2C5D]'
                    }`}
                  >
                    <motion.button
                      type="button"
                      data-testid="studio-toolbar-idiolect-btn"
                      aria-pressed={isIdiolectChipActive}
                      aria-describedby="studio-idiolect-tooltip"
                      aria-label={
                        isIdiolectChipActive
                          ? 'Disable Idiolect phrasing, pacing, and rhetorical habits'
                          : 'Enable Idiolect phrasing, pacing, and rhetorical habits'
                      }
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                      transition={{ duration: 0.14, ease: EASE_EDITORIAL }}
                      onClick={handleToggleIdiolectChip}
                      title="Use my phrasing, pacing, and rhetorical habits in this draft."
                      className={`min-h-[40px] sm:min-h-0 h-10 sm:h-8 pl-2.5 pr-2 flex items-center gap-1.5 font-mono text-[10.5px] sm:text-[10px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isIdiolectChipActive
                          ? 'hover:bg-[#5E244F] text-[#FAF5F8]'
                          : 'hover:text-nous-text'
                      }`}
                    >
                      <IdiolectGestureIcon
                        size={14}
                        className={`shrink-0 transition-colors duration-150 ${
                          isIdiolectChipActive ? 'text-[#F5DCEB]' : 'text-current'
                        }`}
                      />
                      <span>Idiolect</span>
                      {isIdiolectChipActive && (
                        <Check
                          size={12}
                          strokeWidth={2.5}
                          aria-hidden="true"
                          data-testid="studio-toolbar-idiolect-check"
                          className="shrink-0 text-[#F3D9EA]"
                        />
                      )}
                    </motion.button>

                    <button
                      type="button"
                      data-testid="studio-toolbar-idiolect-inspect-btn"
                      aria-expanded={isIdiolectPopoverOpen}
                      aria-label="Inspect and toggle active Account Dossier Idiolect directions"
                      title="Inspect active Account Dossier directions for this draft"
                      onClick={() => {
                        setAccountDossierSnapshot(getLocalDossier(uid));
                        setIdiolectSignature(getLocalLinguisticSignature(uid));
                        setIsIdiolectPopoverOpen((prev) => !prev);
                        setIsMoreToolsMenuOpen(false);
                      }}
                      className={`px-1.5 min-h-[40px] sm:min-h-0 h-10 sm:h-8 border-l flex items-center justify-center transition-colors cursor-pointer ${
                        isIdiolectChipActive
                          ? 'border-white/15 hover:bg-[#5E244F] text-[#F3D9EA]'
                          : 'border-nous-border/70 hover:bg-black/5 dark:hover:bg-white/5 text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      <ChevronDown
                        size={11}
                        className={`transition-transform duration-150 ${
                          isIdiolectPopoverOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  </div>

                  {/* Hover Tooltip (hidden while inline inspector popover is open) */}
                  {!isIdiolectPopoverOpen && (
                    <div
                      id="studio-idiolect-tooltip"
                      role="tooltip"
                      className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-60 max-w-[calc(100vw-2rem)] rounded-xl border border-[#6E2C5D]/40 bg-[#1B1118] px-3 py-2 text-left text-[#FAF5F8] shadow-lg opacity-0 translate-y-1 group-hover/idiolect:opacity-100 group-hover/idiolect:translate-y-0 group-focus-within/idiolect:opacity-100 group-focus-within/idiolect:translate-y-0 transition-all duration-150"
                    >
                      <p className="text-[11px] leading-snug font-normal text-[#FAF5F8]">
                        Use my phrasing, pacing, and rhetorical habits in this draft.
                      </p>
                      {idiolectPromptPacket.allDirectives.length > 0 && (
                        <p className="mt-1 font-mono text-[9.5px] tracking-wide text-[#E6BFD9]/85">
                          Account Dossier · {idiolectPromptPacket.directives.length}/
                          {idiolectPromptPacket.allDirectives.length} active
                        </p>
                      )}
                    </div>
                  )}

                  {/* Inline Account Dossier Idiolect Directions Inspector & Per-Direction Toggles */}
                  <AnimatePresence initial={false}>
                    {isIdiolectPopoverOpen && (
                      <motion.div
                        key="studio-idiolect-inline-popover"
                        data-testid="studio-idiolect-inspector-popover"
                        initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
                        transition={{ duration: prefersReducedMotion ? 0 : 0.16, ease: EASE_EDITORIAL }}
                        className="absolute left-0 sm:left-auto sm:right-0 bottom-full mb-2.5 z-50 w-[min(352px,calc(100vw-2rem))] rounded-2xl border border-[#6E2C5D]/35 bg-white dark:bg-[#171316] shadow-2xl overflow-hidden text-left"
                      >
                        <div className="px-4 py-3 bg-[#4B1D3F] text-[#FAF5F8] flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <IdiolectGestureIcon size={14} className="text-[#F5DCEB] shrink-0" />
                            <div className="min-w-0">
                              <p className="font-mono text-[10px] uppercase tracking-[0.16em] font-semibold truncate">
                                Idiolect · Account Dossier
                              </p>
                              <p className="font-mono text-[9.5px] text-[#E6BFD9]/85 truncate">
                                {isIdiolectChipActive
                                  ? `${idiolectPromptPacket.directives.length} of ${idiolectPromptPacket.allDirectives.length} directions active`
                                  : 'Paused for this draft'}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setIsIdiolectPopoverOpen(false)}
                            aria-label="Close Idiolect directions inspector"
                            className="p-1 rounded-lg text-[#F3D9EA]/80 hover:text-white cursor-pointer"
                          >
                            <X size={13} />
                          </button>
                        </div>

                        <div className="p-3.5 space-y-3 max-h-[320px] overflow-y-auto">
                          {/* One-click Direction Synthesis from Saved Zine Lines */}
                          <div className="rounded-xl border border-[#6E2C5D]/20 bg-[#FAF6F9] dark:bg-[#4B1D3F]/15 p-2.5 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#4B1D3F] dark:text-[#E6BFD9] font-semibold">
                                From Saved Lines
                              </span>
                              <button
                                type="button"
                                data-testid="studio-idiolect-synthesize-direction-btn"
                                disabled={isDistillingIdiolectDirection}
                                onClick={() => void handleSynthesizeIdiolectDirectionFromLines()}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#4B1D3F] hover:bg-[#5E244F] text-[#FAF5F8] px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.12em] font-medium transition-colors cursor-pointer disabled:opacity-60"
                              >
                                {isDistillingIdiolectDirection ? (
                                  <Loader2 size={10} className="animate-spin" />
                                ) : (
                                  <Sparkles size={10} />
                                )}
                                <span>
                                  {isDistillingIdiolectDirection ? 'Synthesizing…' : 'Synthesize direction'}
                                </span>
                              </button>
                            </div>
                            {distilledDirectionNotice && (
                              <p
                                data-testid="studio-idiolect-synthesized-notice"
                                className="font-serif italic text-[11.5px] leading-snug text-[#4B1D3F] dark:text-[#F3D9EA]"
                              >
                                Added: “{distilledDirectionNotice.direction}”
                              </p>
                            )}
                          </div>

                          {idiolectPromptPacket.allDirectives.length > 0 ? (
                            <div className="space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle">
                                  Approved Writing Directions
                                </span>
                                {excludedIdiolectDirectives.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => setExcludedIdiolectDirectives([])}
                                    className="font-mono text-[9.5px] uppercase tracking-wider text-[#4B1D3F] dark:text-[#E6BFD9] hover:underline cursor-pointer"
                                  >
                                    Enable all
                                  </button>
                                )}
                              </div>
                              {idiolectPromptPacket.allDirectives.map((dir, idx) => {
                                const isIncluded = !excludedIdiolectDirectives.includes(dir);
                                return (
                                  <button
                                    key={`idiolect-dir-${idx}`}
                                    type="button"
                                    data-testid={`studio-idiolect-direction-toggle-${idx}`}
                                    aria-pressed={isIncluded}
                                    onClick={() => {
                                      if (!isIdiolectChipActive) {
                                        handleToggleIdiolectChip();
                                      }
                                      handleToggleSingleIdiolectDirective(dir);
                                    }}
                                    className={`w-full text-left px-3 py-2 rounded-xl border flex items-start gap-2.5 transition-colors cursor-pointer ${
                                      isIncluded && isIdiolectChipActive
                                        ? 'border-[#6E2C5D]/40 bg-[#4B1D3F]/[0.05] dark:bg-[#4B1D3F]/25 text-nous-text'
                                        : 'border-nous-border/70 bg-transparent text-nous-subtle opacity-75 hover:opacity-100'
                                    }`}
                                  >
                                    <span
                                      className={`mt-0.5 w-3.5 h-3.5 rounded-sm border flex items-center justify-center shrink-0 transition-colors ${
                                        isIncluded && isIdiolectChipActive
                                          ? 'bg-[#4B1D3F] border-[#4B1D3F] text-white'
                                          : 'border-nous-border'
                                      }`}
                                    >
                                      {isIncluded && isIdiolectChipActive && (
                                        <Check size={10} strokeWidth={3} />
                                      )}
                                    </span>
                                    <span className="font-serif text-[12.5px] leading-snug">
                                      {dir}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <p className="font-serif text-[13px] leading-relaxed text-nous-subtle">
                              No approved writing directions yet. Highlight standout lines in any zine and click <span className="font-semibold text-nous-text">Idiolect</span>, or click Synthesize direction above.
                            </p>
                          )}

                          {idiolectPromptPacket.cadenceSummary && (
                            <div className="pt-2 border-t border-nous-border/60">
                              <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-nous-subtle block mb-1">
                                Pacing Baseline
                              </span>
                              <p className="font-sans text-[11px] leading-snug text-nous-subtle">
                                {idiolectPromptPacket.cadenceSummary}
                              </p>
                            </div>
                          )}
                        </div>

                        <div className="px-4 py-2.5 border-t border-nous-border/60 bg-[#FAF8F5] dark:bg-stone-900/80 flex items-center justify-between gap-2">
                          <span className="font-mono text-[9.5px] text-nous-subtle tabular-nums">
                            {idiolectPromptPacket.sampleCount}{' '}
                            {idiolectPromptPacket.sampleCount === 1 ? 'sample' : 'samples'} in corpus
                          </span>
                          {onOpenDossier && (
                            <button
                              type="button"
                              onClick={() => {
                                setIsIdiolectPopoverOpen(false);
                                sessionStorage.setItem('mimi_pending_dossier_tab', 'idiolect');
                                onOpenDossier();
                              }}
                              className="font-mono text-[9.5px] uppercase tracking-[0.14em] font-semibold text-[#4B1D3F] dark:text-[#E6BFD9] hover:underline cursor-pointer"
                            >
                              Account Dossier →
                            </button>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* 5. More Tools Icon Popover — Folds Camera, @ Mentions, # Tags, * Specimens, and Assess Inquiry */}
                <div className="relative group/more shrink-0">
                  <button
                    type="button"
                    data-testid="studio-toolbar-more-btn"
                    aria-expanded={isMoreToolsMenuOpen}
                    aria-describedby="studio-more-tooltip"
                    aria-label="More composition tools"
                    title="Camera, @ mentions, # tags, * specimens, and Assess Inquiry"
                    onClick={() => {
                      setIsMoreToolsMenuOpen((prev) => !prev);
                      setIsIdiolectPopoverOpen(false);
                      setIsAttachmentMenuOpen(false);
                    }}
                    className={`min-h-[40px] sm:min-h-0 h-10 sm:h-8 w-10 sm:w-8 rounded-xl border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                      isMoreToolsMenuOpen || isAddressMenuOpen || isTagMenuOpen || isStarTagTrayOpen
                        ? 'bg-[#141413] text-white border-[#141413] dark:bg-white dark:text-[#141413]'
                        : 'border-nous-border/80 bg-[#FAF8F5] dark:bg-stone-800/80 text-nous-subtle hover:text-nous-text hover:border-nous-text/50'
                    }`}
                  >
                    <Sliders size={14} />
                  </button>

                  {!isMoreToolsMenuOpen && (
                    <div
                      id="studio-more-tooltip"
                      role="tooltip"
                      className="pointer-events-none absolute bottom-full right-0 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 mb-2 z-50 w-56 max-w-[calc(100vw-2rem)] rounded-xl border border-white/10 bg-[#181716] px-3 py-2 text-left text-[#FAF8F5] shadow-lg opacity-0 translate-y-1 group-hover/more:opacity-100 group-hover/more:translate-y-0 group-focus-within/more:opacity-100 group-focus-within/more:translate-y-0 transition-all duration-150"
                    >
                      <p className="font-mono text-[10px] uppercase tracking-[0.14em] font-semibold text-white">
                        More Tools
                      </p>
                      <p className="mt-0.5 text-[11px] leading-snug text-stone-300">
                        Camera, @ mentions, # tags, * specimens &amp; Assess Inquiry.
                      </p>
                    </div>
                  )}

                  <AnimatePresence initial={false}>
                    {isMoreToolsMenuOpen && (
                      <motion.div
                        key="studio-more-tools-menu"
                        data-testid="studio-more-tools-popover"
                        initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
                        transition={{ duration: prefersReducedMotion ? 0 : 0.15, ease: EASE_EDITORIAL }}
                        className="absolute right-0 sm:left-0 sm:right-auto bottom-full mb-2 z-50 w-56 rounded-2xl border border-nous-border bg-white dark:bg-[#171615] shadow-xl py-1.5 text-left"
                      >
                        <button
                          type="button"
                          data-testid="studio-toolbar-camera-btn"
                          onClick={() => {
                            setIsMoreToolsMenuOpen(false);
                            setActiveContextPanel('camera');
                          }}
                          className="w-full px-3 py-2 flex items-center gap-2.5 text-xs font-sans text-nous-text hover:bg-[#FAF8F5] dark:hover:bg-white/5 cursor-pointer"
                        >
                          <Camera size={14} className="text-nous-subtle" />
                          <span>Camera Capture</span>
                        </button>
                        <button
                          type="button"
                          data-testid="studio-toolbar-at-btn"
                          onClick={() => {
                            setIsMoreToolsMenuOpen(false);
                            setIsAddressMenuOpen((prev) => !prev);
                            setIsTagMenuOpen(false);
                          }}
                          className="w-full px-3 py-2 flex items-center gap-2.5 text-xs font-sans text-nous-text hover:bg-[#FAF8F5] dark:hover:bg-white/5 cursor-pointer"
                        >
                          <AtSign size={14} className="text-nous-subtle" />
                          <span>Mention Entity (@)</span>
                        </button>
                        <button
                          type="button"
                          data-testid="studio-toolbar-hash-btn"
                          onClick={() => {
                            setIsMoreToolsMenuOpen(false);
                            setIsTagMenuOpen((prev) => !prev);
                            setIsAddressMenuOpen(false);
                          }}
                          className="w-full px-3 py-2 flex items-center gap-2.5 text-xs font-sans text-nous-text hover:bg-[#FAF8F5] dark:hover:bg-white/5 cursor-pointer"
                        >
                          <Hash size={14} className="text-nous-subtle" />
                          <span>Semantic Tag (#)</span>
                        </button>
                        <button
                          type="button"
                          data-testid="studio-open-specimen-picker-btn"
                          onClick={() => {
                            setIsMoreToolsMenuOpen(false);
                            refreshStarTagCatalog();
                            setIsStarTagTrayOpen((prev) => !prev);
                          }}
                          className="w-full px-3 py-2 flex items-center justify-between gap-2 text-xs font-sans text-nous-text hover:bg-[#FAF8F5] dark:hover:bg-white/5 cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5">
                            <Asterisk size={14} className="text-nous-subtle" />
                            <span>Specimen Marker</span>
                          </span>
                          <span className="font-mono text-[10px] text-nous-subtle">
                            {starTagCatalog.length}
                          </span>
                        </button>
                        <div className="my-1 border-t border-nous-border/60" />
                        <button
                          type="button"
                          data-testid="studio-assess-inquiry-btn"
                          onClick={() => {
                            setIsMoreToolsMenuOpen(false);
                            setIsInquiryWorkbenchOpen(true);
                          }}
                          className="w-full px-3 py-2 flex items-center justify-between gap-2 text-xs font-sans text-nous-text hover:bg-[#FAF8F5] dark:hover:bg-white/5 cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5">
                            <Compass size={14} className="text-nous-subtle" />
                            <span>Assess Inquiry</span>
                          </span>
                          {validatedInquiriesCount > 0 && (
                            <span className="font-mono text-[10px] text-[#0D7A53]">
                              {validatedInquiriesCount}
                            </span>
                          )}
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Reset Composition */}
              <AnimatePresence initial={false}>
                {(input.trim().length > 0 || studioMediaItems.length > 0) && (
                  <div className="relative group/clear shrink-0">
                    <motion.button
                      key="studio-clear-btn"
                      type="button"
                      initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
                      whileHover={prefersReducedMotion ? undefined : { rotate: -35 }}
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.9 }}
                      transition={{ duration: 0.15, ease: EASE_EDITORIAL }}
                      onClick={handleClearInput}
                      aria-describedby="studio-clear-tooltip"
                      title="Clear active composition"
                      aria-label="Clear active composition"
                      className="w-10 h-10 sm:w-8 sm:h-8 rounded-xl border border-nous-border/80 bg-[#FAF8F5] dark:bg-stone-800/80 flex items-center justify-center text-nous-subtle hover:text-red-600 hover:border-red-400 transition-colors cursor-pointer shrink-0"
                    >
                      <RotateCcw size={14} />
                    </motion.button>
                    <div
                      id="studio-clear-tooltip"
                      role="tooltip"
                      className="pointer-events-none absolute bottom-full right-0 mb-2 z-50 w-44 max-w-[calc(100vw-2rem)] rounded-xl border border-white/10 bg-[#181716] px-3 py-2 text-left text-[#FAF8F5] shadow-lg opacity-0 translate-y-1 group-hover/clear:opacity-100 group-hover/clear:translate-y-0 group-focus-within/clear:opacity-100 group-focus-within/clear:translate-y-0 transition-all duration-150"
                    >
                      <p className="font-mono text-[10px] uppercase tracking-[0.14em] font-semibold text-white">
                        Clear Draft
                      </p>
                      <p className="mt-0.5 text-[11px] leading-snug text-stone-300">
                        Reset text and attached items.
                      </p>
                    </div>
                  </div>
                )}
              </AnimatePresence>
            </div>

            {/* Effort Mode + Intent & Tone + Compose / Secondary Actions */}
            <div className="flex flex-col gap-2.5 w-full sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-2 min-w-0 max-w-full">
              {/* Effort Mode + Intent & Form + Tone: clean stacked rhythm on mobile, inline on desktop */}
              <div className="flex flex-col gap-2 w-full sm:flex-row sm:flex-wrap sm:items-center sm:w-auto sm:gap-2">
                {/* Effort Mode Selector: Full-width spacious 3-part control on mobile */}
                <div
                  role="group"
                  aria-label="Composition Effort Mode"
                  data-testid="studio-effort-mode-selector"
                  className="grid grid-cols-3 sm:inline-flex items-center w-full sm:w-auto rounded-xl sm:rounded-lg border border-nous-border/80 bg-[#FAF8F5] dark:bg-stone-900 p-0.5 shrink-0"
                >
                  {(['lite', 'normal', 'deep'] as const).map((modeKey) => {
                    const isActiveMode = effortMode === modeKey;
                    return (
                      <motion.button
                        key={modeKey}
                        type="button"
                        aria-pressed={isActiveMode}
                        whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                        onClick={() => setEffortMode(modeKey)}
                        className={`relative min-h-[36px] sm:min-h-0 px-3 sm:px-2.5 py-1 rounded-lg sm:rounded-md font-mono text-[10px] font-medium uppercase tracking-wider transition-colors duration-150 cursor-pointer whitespace-nowrap text-center ${
                          isActiveMode
                            ? 'text-white dark:text-black font-semibold'
                            : 'text-nous-subtle hover:text-nous-text'
                        }`}
                      >
                        {isActiveMode && (
                          <motion.span
                            layoutId="studio-effort-mode-pill"
                            aria-hidden="true"
                            transition={
                              prefersReducedMotion
                                ? { duration: 0 }
                                : { duration: 0.18, ease: EASE_EDITORIAL }
                            }
                            className="absolute inset-0 rounded-lg sm:rounded-md bg-[#141413] dark:bg-white shadow-2xs"
                          />
                        )}
                        <span className="relative z-10">
                          {modeKey === 'normal' ? 'Normal' : modeKey === 'lite' ? 'Lite' : 'Deep'}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>

                {/* Intent & Form + Tone Register side-by-side with full room */}
                <div className="grid grid-cols-[1fr_auto] gap-2 w-full sm:flex sm:items-center sm:w-auto">
                  <CompositionalIntentTrigger
                    value={compositionalIntent}
                    gatewayPacket={compiledSession.gatewayPacket}
                    isOpen={isIntentPanelOpen}
                    onToggle={() => setIsIntentPanelOpen((prev) => !prev)}
                  />

                  <div className="relative shrink-0" title="Tone tag sets the writing mood and visual vibe without overriding your query">
                    <select
                      value={selectedTone}
                      onChange={(e) => setSelectedTone(e.target.value as ToneTag)}
                      aria-label="Select Tone Vibe"
                      className="h-[40px] sm:h-8 px-3 sm:px-2.5 pr-8 sm:pr-6 rounded-xl sm:rounded-lg bg-[#FAF8F5] dark:bg-stone-800 border border-nous-border/80 font-mono text-[10px] font-medium uppercase tracking-wider text-nous-text appearance-none cursor-pointer hover:border-[#109E6C] transition-colors duration-150 whitespace-nowrap"
                    >
                      {availableToneTags.map((t) => (
                        <option
                          key={t}
                          value={t}
                          className="bg-white dark:bg-stone-900 text-stone-900 dark:text-white font-mono text-xs"
                        >
                          {t}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={11} className="absolute right-2.5 sm:right-2 top-1/2 -translate-y-1/2 text-nous-subtle pointer-events-none" />
                  </div>
                </div>
              </div>

              {/* Primary CTA + Scribe: Stark Portfolio Ink Compose + Quiet Draft Save */}
              <div className="flex flex-col gap-2 w-full sm:flex-row sm:w-auto sm:items-center">
                {/* Compose — Primary Editorial Action */}
                <motion.button
                  type="button"
                  data-testid="studio-generate-submit-btn"
                  whileHover={prefersReducedMotion || isThinking ? undefined : { y: -1 }}
                  whileTap={prefersReducedMotion || isThinking ? undefined : { scale: 0.975 }}
                  transition={{ duration: 0.14, ease: EASE_EDITORIAL }}
                  onClick={handleRequestLift}
                  disabled={isThinking}
                  title="Compose — Review assembled composition context before generating (⌘↵)"
                  aria-label="Compose — Editorial Review Checkpoint"
                  className="order-1 sm:order-2 w-full sm:w-auto min-h-[44px] sm:min-h-[38px] px-5 rounded-xl bg-[#141413] hover:bg-[#2A2927] dark:bg-[#FAF8F5] dark:hover:bg-white text-white dark:text-[#141413] font-mono text-[11px] uppercase tracking-[0.16em] font-semibold flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {isThinking ? (
                    <>
                      <Loader2 size={13} className="animate-spin" />
                      <span>Composing…</span>
                    </>
                  ) : (
                    <span>Compose</span>
                  )}
                </motion.button>

                {/* Scribe — Quiet Draft Save */}
                <motion.button
                  type="button"
                  data-testid="studio-scribe-btn"
                  whileHover={prefersReducedMotion || isThinking ? undefined : { y: -1 }}
                  whileTap={prefersReducedMotion || isThinking ? undefined : { scale: 0.97 }}
                  transition={{ duration: 0.14, ease: EASE_EDITORIAL }}
                  onClick={() => handleSaveCurrentDraft()}
                  disabled={isThinking}
                  title="Scribe — Save current note and attachments as a private draft without generating"
                  aria-label="Scribe — Save current work to drafts"
                  className="order-2 sm:order-1 w-full sm:w-auto min-h-[40px] sm:min-h-[38px] px-3.5 rounded-xl border border-nous-border bg-transparent hover:border-[#141413] dark:hover:border-white text-nous-text font-mono text-[10.5px] uppercase tracking-[0.14em] font-medium flex items-center justify-center gap-1.5 transition-colors duration-150 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <Feather size={12} className="shrink-0" />
                  <span>Scribe</span>
                </motion.button>
              </div>
            </div>
          </motion.div>

          <AnimatePresence initial={false}>
            {isIntentPanelOpen && (
              <motion.div
                key="studio-intent-panel-motion"
                initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.18, ease: EASE_EDITORIAL }}
              >
                <CompositionalIntentPanel
                  value={compositionalIntent}
                  gatewayPacket={compiledSession.gatewayPacket}
                  onChange={setCompositionalIntent}
                  onClose={() => setIsIntentPanelOpen(false)}
                />
              </motion.div>
            )}
          </AnimatePresence>

          <StudioMintBar attached={attachedMints} onChange={setAttachedMints} />

          <AnimatePresence initial={false}>
            {activeValidatedInquiry && (
              <motion.div
                key="studio-bound-inquiry-banner"
                data-testid="studio-bound-inquiry-banner"
                initial={prefersReducedMotion ? false : { opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.18, ease: EASE_EDITORIAL }}
                className="mt-2 px-3.5 py-2.5 rounded-[12px] border border-[#109E6C]/40 bg-[#F4FBF8] dark:bg-emerald-950/25 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Compass size={13} className="text-[#109E6C] shrink-0" />
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0D7A53] dark:text-emerald-300 font-semibold shrink-0">
                    Validated Inquiry · {INQUIRY_INTENT_CATALOG[activeValidatedInquiry.intent]?.label || activeValidatedInquiry.intent}
                  </span>
                  <span className="font-serif italic text-sm text-nous-text truncate">
                    {activeValidatedInquiry.title}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsInquiryWorkbenchOpen(true)}
                    className="font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 underline cursor-pointer whitespace-nowrap"
                  >
                    Edit in Workbench
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveValidatedInquiry(null)}
                    aria-label="Clear bound validated inquiry"
                    className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-nous-text cursor-pointer whitespace-nowrap"
                  >
                    Clear
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence initial={false}>
            {saveDraftFeedback && !isDraftsModalOpen && (
              <motion.div
                key="studio-scribe-feedback"
                role="status"
                data-testid="studio-scribe-feedback"
                initial={prefersReducedMotion ? false : { opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.18, ease: EASE_EDITORIAL }}
                className="mt-2 px-3.5 py-2 rounded-xl border border-[#109E6C]/35 bg-[#E6F7F0]/50 dark:bg-emerald-950/30 flex flex-wrap items-center justify-between gap-2 text-xs font-sans text-[#0D7A53] dark:text-emerald-300"
              >
                <span>{saveDraftFeedback}</span>
                <button
                  type="button"
                  onClick={() => setIsDraftsModalOpen(true)}
                  className="font-mono text-[10px] uppercase tracking-wider underline cursor-pointer"
                >
                  Open Scribe ({savedDrafts.length})
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence initial={false}>
            {useSearch && (
              <motion.div
                key="studio-search-grounding-region"
                initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.2, ease: EASE_EDITORIAL }}
                className="mt-1.5 mb-2 space-y-2"
              >
                <div
                  role="status"
                  data-testid="studio-search-grounding-status"
                  className="px-3 py-1.5 rounded-xl border border-[#109E6C]/30 bg-[#E6F7F0]/45 dark:bg-emerald-950/25 flex flex-wrap items-center justify-between gap-2 text-[11px] font-sans text-[#0D7A53] dark:text-emerald-300"
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <Globe size={12} className="shrink-0" aria-hidden="true" />
                    <span className="truncate sm:whitespace-normal">
                      Google Search Grounding ·{' '}
                      {groundingSources.includes('cultural_news') ||
                      groundingSources.includes('combined')
                        ? 'Current Cultural Events & News'
                        : 'Live Web Context'}
                    </span>
                  </span>
                  <span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider shrink-0">
                    <motion.button
                      type="button"
                      data-testid="studio-cultural-context-fetch-btn"
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
                      onClick={handleFetchCulturalContext}
                      disabled={culturalContextLoading}
                      className="inline-flex items-center gap-1 font-semibold underline hover:text-nous-text dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                    >
                      {culturalContextLoading ? (
                        <Loader2 size={11} className="animate-spin" aria-hidden="true" />
                      ) : culturalContextBrief ? (
                        <RefreshCw size={10.5} aria-hidden="true" />
                      ) : (
                        <Radio size={10.5} aria-hidden="true" />
                      )}
                      <span>
                        {culturalContextLoading
                          ? 'Checking…'
                          : culturalContextBrief
                            ? 'Refresh Pulse'
                            : 'Live Pulse'}
                      </span>
                    </motion.button>
                    <span aria-hidden="true" className="opacity-40">·</span>
                    <motion.button
                      type="button"
                      data-testid="studio-search-grounding-configure-btn"
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
                      onClick={() => setActiveContextPanel('grounding')}
                      className="underline hover:text-nous-text dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Sources
                    </motion.button>
                    <span aria-hidden="true" className="opacity-40">·</span>
                    <motion.button
                      type="button"
                      data-testid="studio-search-grounding-disable-btn"
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
                      onClick={() => handleSetSearchGrounding(false)}
                      className="hover:text-nous-text dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Turn off
                    </motion.button>
                  </span>
                </div>

                <AnimatePresence initial={false}>
                  {culturalContextError && (
                    <motion.div
                      key="studio-cultural-context-error"
                      role="alert"
                      initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                      transition={{ duration: prefersReducedMotion ? 0 : 0.16, ease: EASE_EDITORIAL }}
                      className="px-3.5 py-2 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 flex items-center justify-between gap-2 text-xs font-sans text-red-700 dark:text-red-300"
                    >
                      <span>{culturalContextError}</span>
                      <button
                        type="button"
                        onClick={() => setCulturalContextError(null)}
                        aria-label="Dismiss cultural context error"
                        className="text-red-700/70 hover:text-red-900 dark:hover:text-white transition-colors cursor-pointer"
                      >
                        <X size={13} />
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>

                <AnimatePresence initial={false}>
                  {culturalContextBrief && (
                    <motion.div
                      key={culturalContextBrief.retrievedAt}
                      data-testid="studio-cultural-context-panel"
                      initial={prefersReducedMotion ? false : { opacity: 0, y: -8, scale: 0.99 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.99 }}
                      transition={{ duration: prefersReducedMotion ? 0 : 0.2, ease: EASE_EDITORIAL }}
                      className="p-4 rounded-2xl border border-nous-border bg-[#FBF9F5] dark:bg-stone-900/90 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-sans text-nous-subtle">
                          <span className="font-mono text-[10px] uppercase tracking-[0.14em] font-semibold text-[#0D7A53] dark:text-emerald-300">
                            Cultural Events &amp; News Context
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {culturalContextBrief.provider === 'google-search'
                              ? 'Google Search Grounded'
                              : 'Encyclopedic Context'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {new Date(culturalContextBrief.retrievedAt).toLocaleDateString(undefined, {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setCulturalContextBrief(null)}
                          aria-label="Dismiss live cultural context brief"
                          className="text-nous-subtle hover:text-nous-text transition-colors cursor-pointer shrink-0 p-0.5"
                        >
                          <X size={13} />
                        </button>
                      </div>

                      <p className="font-serif text-[13.5px] leading-relaxed text-nous-text">
                        {culturalContextBrief.summary}
                      </p>

                      {culturalContextBrief.highlights.length > 0 && (
                        <ul className="space-y-1 pt-0.5 text-xs font-sans text-nous-subtle list-disc pl-4">
                          {culturalContextBrief.highlights.map((item, idx) => (
                            <motion.li
                              key={idx}
                              initial={prefersReducedMotion ? false : { opacity: 0, x: -4 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{
                                duration: prefersReducedMotion ? 0 : 0.16,
                                delay: prefersReducedMotion ? 0 : 0.04 + idx * 0.035,
                                ease: EASE_EDITORIAL,
                              }}
                              className="leading-snug"
                            >
                              {item}
                            </motion.li>
                          ))}
                        </ul>
                      )}

                      {culturalContextBrief.sources.length > 0 && (
                        <div className="pt-2 border-t border-nous-border/60 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-sans">
                          {culturalContextBrief.sources.slice(0, 5).map((src, idx) => (
                            <a
                              key={`${src.uri}-${idx}`}
                              href={src.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#0D7A53] dark:text-emerald-300 hover:underline transition-colors truncate max-w-[240px]"
                              title={src.title}
                            >
                              {src.title}
                              {src.domain ? (
                                <span className="text-nous-subtle ml-1">({src.domain})</span>
                              ) : null}
                            </a>
                          ))}
                        </div>
                      )}

                      <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] font-sans text-nous-subtle">
                        <span>Automatically included in this Studio generation.</span>
                        <motion.button
                          type="button"
                          data-testid="studio-cultural-context-weave-btn"
                          whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                          onClick={handleWeaveCulturalContextIntoPrompt}
                          className="font-mono text-[10px] uppercase tracking-wider font-semibold text-[#0D7A53] dark:text-emerald-300 hover:underline cursor-pointer whitespace-nowrap"
                        >
                          Weave into prompt
                        </motion.button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>

          {/* COLLAPSIBLE STUDIO INSTRUMENTS, READINGS & INTELLIGENCE DRAWER */}
          {(() => {
            const bioLensActive =
              enableBiosemiotics || activeLenses.some((l) => l.id === 'biosemiotic');
            const obsidianMirrorActive = activeLenses.some(
              (l) => l.id === 'obsidian_mirror'
            );
            const showToolsDrawer =
              isStudioToolsExpanded ||
              activeStudioWorkbench !== 'none' ||
              Boolean(studioDecisionResult) ||
              Boolean(studioDecisionError);
            const activeSummaryItems = [
              !rawModeActive && aestheticCalibrationSummary.mode !== 'neither'
                ? `Tailor ${Math.round((tailorGuideState.weight ?? 0.5) * 100)}%`
                : null,
              activeTreatment ? activeTreatment.name : null,
              useSearch ? 'Search On' : null,
              bioLensActive ? 'Biosemiotic' : null,
              obsidianMirrorActive ? 'Obsidian Mirror' : null,
              enableCelestialCalibration ? 'Celestial' : null,
              enableMarketResearch ? 'Market Brief' : null,
              pulledLoomSpecLabel ? 'Loom Spec' : null,
              `Foundry · ${activeFoundryPresetName.slice(0, 16)}`,
            ].filter(Boolean) as string[];

            return (
              <div
                data-testid="studio-quick-access-strip"
                className="pt-3 border-t border-nous-border/45 space-y-3"
              >
                {/* Single Calm Toggle Bar — Zero pill soup, zero horizontal clipping */}
                <div className="flex items-center justify-between gap-3 min-w-0">
                  <button
                    type="button"
                    data-testid="studio-tools-toggle"
                    aria-expanded={showToolsDrawer}
                    onClick={() => setIsStudioToolsExpanded((prev) => !prev)}
                    className="flex items-center gap-2 min-w-0 text-left group cursor-pointer py-1"
                  >
                    <ChevronDown
                      size={13}
                      className={`text-nous-subtle group-hover:text-nous-text transition-transform duration-150 shrink-0 ${
                        showToolsDrawer ? 'rotate-180' : '-rotate-90'
                      }`}
                    />
                    <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-nous-text group-hover:text-[#0D7A53] transition-colors whitespace-nowrap shrink-0">
                      Tools &amp; Readings
                    </span>
                    <span className="hidden sm:inline font-mono text-[10px] text-nous-subtle truncate min-w-0">
                      {activeSummaryItems.slice(0, 2).join(' · ')}
                      {activeSummaryItems.length > 2 ? ` +${activeSummaryItems.length - 2}` : ''}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="studio-open-instruments-drawer-btn"
                    onClick={() => setIsInstrumentDrawerOpen(true)}
                    className="font-mono text-[10.5px] font-semibold text-nous-subtle hover:text-[#0D7A53] flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 py-1"
                  >
                    <Sliders size={11.5} aria-hidden="true" />
                    <span>All Tools →</span>
                  </button>
                </div>

                {showToolsDrawer && (
                  <div className="pt-3 border-t border-nous-border/40 space-y-3.5">
                    {/* Group 1: References — Consolidated to Wardrobe, Anchors, Continuum, Search Grounding */}
                    <div className="space-y-1.5">
                      <span className="block font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle/80">
                        References
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          data-testid="quick-access-material-refs"
                          onClick={() => setIsMaterialRefDrawerOpen(true)}
                          className={`font-mono text-[11px] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap min-h-[34px] px-2.5 py-1 rounded-lg border ${
                            compiledMaterialContext.resolved.length > 0
                              ? 'border-[#109E6C]/45 bg-[#E6F7F0]/60 dark:bg-emerald-950/35 text-[#0D7A53] dark:text-emerald-300 font-semibold'
                              : 'border-nous-border/70 bg-[#FAF8F5] dark:bg-stone-900/70 text-nous-subtle hover:text-nous-text hover:border-[#109E6C]/50'
                          }`}
                        >
                          <span>
                            Wardrobe
                            {compiledMaterialContext.resolved.length > 0
                              ? ` (${compiledMaterialContext.resolved.length})`
                              : ''}
                          </span>
                        </button>

                        <button
                          type="button"
                          data-testid="quick-access-anchors"
                          onClick={() => setIsAnchorsDrawerOpen(true)}
                          className={`font-mono text-[11px] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap min-h-[34px] px-2.5 py-1 rounded-lg border ${
                            activeAnchorIds.length > 0
                              ? 'border-[#109E6C]/45 bg-[#E6F7F0]/60 dark:bg-emerald-950/35 text-[#0D7A53] dark:text-emerald-300 font-semibold'
                              : 'border-nous-border/70 bg-[#FAF8F5] dark:bg-stone-900/70 text-nous-subtle hover:text-nous-text hover:border-[#109E6C]/50'
                          }`}
                        >
                          <span>Anchors{activeAnchorIds.length > 0 ? ` (${activeAnchorIds.length})` : ''}</span>
                        </button>

                        <button
                          type="button"
                          data-testid="quick-access-continuum"
                          onClick={() => setIsContinuumDrawerOpen(true)}
                          className={`font-mono text-[11px] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap min-h-[34px] px-2.5 py-1 rounded-lg border ${
                            selectedContinuumIds.length > 0
                              ? 'border-[#109E6C]/45 bg-[#E6F7F0]/60 dark:bg-emerald-950/35 text-[#0D7A53] dark:text-emerald-300 font-semibold'
                              : 'border-nous-border/70 bg-[#FAF8F5] dark:bg-stone-900/70 text-nous-subtle hover:text-nous-text hover:border-[#109E6C]/50'
                          }`}
                        >
                          <span>Continuum{selectedContinuumIds.length > 0 ? ` (${selectedContinuumIds.length})` : ''}</span>
                        </button>

                        <button
                          type="button"
                          data-testid="quick-access-grounding"
                          onClick={() => setActiveContextPanel('grounding')}
                          className={`font-mono text-[11px] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap min-h-[34px] px-2.5 py-1 rounded-lg border ${
                            useSearch
                              ? 'border-[#109E6C]/45 bg-[#E6F7F0]/60 dark:bg-emerald-950/35 text-[#0D7A53] dark:text-emerald-300 font-semibold'
                              : 'border-nous-border/70 bg-[#FAF8F5] dark:bg-stone-900/70 text-nous-subtle hover:text-nous-text hover:border-[#109E6C]/50'
                          }`}
                        >
                          <Globe size={11} aria-hidden="true" />
                          <span>Search Grounding{useSearch ? ' · On' : ''}</span>
                        </button>
                      </div>
                    </div>

                    {/* Group 2: Direction */}
                    <div className="space-y-1.5">
                      <span className="block font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle/80">
                        Direction
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          data-testid="quick-access-treatments"
                          onClick={() => setIsTreatmentsDrawerOpen(true)}
                          className={`font-mono text-[11px] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap min-h-[34px] px-2.5 py-1 rounded-lg border ${
                            activeTreatment || accountDefaultTreatment
                              ? 'border-[#109E6C]/45 bg-[#E6F7F0]/60 dark:bg-emerald-950/35 text-[#0D7A53] dark:text-emerald-300 font-semibold'
                              : 'border-nous-border/70 bg-[#FAF8F5] dark:bg-stone-900/70 text-nous-subtle hover:text-nous-text hover:border-[#109E6C]/50'
                          }`}
                        >
                          <span>
                            {activeTreatment
                              ? activeTreatment.name
                              : accountDefaultTreatment
                              ? `Look · ${accountDefaultTreatment.name}`
                              : 'Look'}
                          </span>
                        </button>

                        <button
                          type="button"
                          data-testid="quick-access-dna"
                          onClick={() => setActiveContextPanel('dna')}
                          className={`font-mono text-[11px] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap min-h-[34px] px-2.5 py-1 rounded-lg border ${
                            rawModeActive
                              ? 'border-nous-border/50 bg-[#FAF8F5]/60 dark:bg-stone-900/40 text-nous-subtle/60 line-through'
                              : aestheticCalibrationSummary.mode === 'dual' ||
                                aestheticCalibrationSummary.mode === 'brand_only' ||
                                aestheticCalibrationSummary.mode === 'personal_only'
                              ? 'border-[#109E6C]/45 bg-[#E6F7F0]/60 dark:bg-emerald-950/35 text-[#0D7A53] dark:text-emerald-300 font-semibold'
                              : 'border-nous-border/70 bg-[#FAF8F5] dark:bg-stone-900/70 text-nous-subtle hover:text-nous-text hover:border-[#109E6C]/50'
                          }`}
                        >
                          <span>
                            Tailor
                            {aestheticCalibrationSummary.mode === 'dual'
                              ? ' · Dual'
                              : aestheticCalibrationSummary.mode === 'brand_only'
                              ? ' · Brand'
                              : activeApprovedProofCode
                              ? ` · ${activeApprovedProofCode}`
                              : aestheticCalibrationSummary.mode === 'neither'
                              ? ' · Off'
                              : ''}
                          </span>
                        </button>

                        <button
                          type="button"
                          data-testid="quick-access-lens"
                          onClick={() => setActiveContextPanel('lens')}
                          className={`font-mono text-[11px] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap min-h-[34px] px-2.5 py-1 rounded-lg border ${
                            activeLenses.some((l) => l.id !== 'editorial') || activeLenses.length > 1
                              ? 'border-[#109E6C]/45 bg-[#E6F7F0]/60 dark:bg-emerald-950/35 text-[#0D7A53] dark:text-emerald-300 font-semibold'
                              : 'border-nous-border/70 bg-[#FAF8F5] dark:bg-stone-900/70 text-nous-subtle hover:text-nous-text hover:border-[#109E6C]/50'
                          }`}
                        >
                          <span>
                            Lenses
                            {activeLenses.length > 1 || activeLenses.some((l) => l.id !== 'editorial')
                              ? ` (${activeLenses.length})`
                              : ''}
                          </span>
                        </button>
                      </div>
                    </div>

                    {/* Optional Zine Readings Selector (Biosemiotic, Obsidian Mirror, Celestial Calibration, Market & Competitor Brief) */}
            {(() => {
              const bioLensActive =
                enableBiosemiotics || activeLenses.some((l) => l.id === 'biosemiotic');
              const obsidianMirrorActive = activeLenses.some(
                (l) => l.id === 'obsidian_mirror'
              );
              const toggleBiosemioticReading = () => {
                if (bioLensActive) {
                  setEnableBiosemiotics(false);
                  setActiveLenses((prev) => prev.filter((l) => l.id !== 'biosemiotic'));
                } else {
                  setEnableBiosemiotics(true);
                  setActiveLenses((prev) =>
                    prev.some((l) => l.id === 'biosemiotic')
                      ? prev
                      : [...prev, { id: 'biosemiotic', weight: 0.75, mode: biosemioticMode }]
                  );
                }
              };
              const toggleObsidianMirrorReading = () => {
                setActiveLenses((prev) =>
                  prev.some((l) => l.id === 'obsidian_mirror')
                    ? prev.filter((l) => l.id !== 'obsidian_mirror')
                    : [...prev, { id: 'obsidian_mirror', weight: 0.75 }]
                );
              };
              return (
                <div
                  data-testid="studio-readings-selector"
                  className="pt-3 border-t border-nous-border/40 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle/80">
                      Add Readings
                    </span>
                    <span className="font-mono text-[9.5px] tracking-[0.06em] text-nous-subtle/75">
                      Toggle add-on plates for this issue
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="studio-toggle-biosemiotic"
                      aria-pressed={bioLensActive}
                      onClick={toggleBiosemioticReading}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg border font-mono text-[11px] transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                        bioLensActive
                          ? 'bg-[#0D7A53] text-white border-[#0D7A53]'
                          : 'bg-[#FAF8F5] dark:bg-stone-900/70 border-nous-border/70 text-nous-subtle hover:text-nous-text hover:border-[#0D7A53]/50'
                      }`}
                    >
                      <span>{bioLensActive ? '✓ Biosemiotic Reading' : '+ Biosemiotic Reading'}</span>
                    </button>

                    {bioLensActive && (
                      <select
                        aria-label="Biosemiotic reading sub-mode"
                        data-testid="studio-biosemiotic-mode-select"
                        value={biosemioticMode}
                        onChange={(e) => {
                          const nextMode = e.target.value as BiosemioticMode;
                          setBiosemioticMode(nextMode);
                          setActiveLenses((prev) =>
                            prev.map((l) =>
                              l.id === 'biosemiotic' ? { ...l, mode: nextMode } : l
                            )
                          );
                        }}
                        className="min-h-[34px] px-2 py-1 rounded-lg border border-[#0D7A53]/40 bg-white dark:bg-stone-900 font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 focus:outline-none cursor-pointer"
                      >
                        <option value="morphological">Morphological</option>
                        <option value="systems_analogy">Systems Analogy</option>
                        <option value="scientific_inquiry">Scientific Inquiry</option>
                      </select>
                    )}

                    <button
                      type="button"
                      data-testid="studio-toggle-obsidian-mirror"
                      aria-pressed={obsidianMirrorActive}
                      onClick={toggleObsidianMirrorReading}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg border font-mono text-[11px] transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                        obsidianMirrorActive
                          ? 'bg-[#141413] text-white border-[#141413] dark:bg-white dark:text-black dark:border-white'
                          : 'bg-[#FAF8F5] dark:bg-stone-900/70 border-nous-border/70 text-nous-subtle hover:text-nous-text hover:border-nous-text/40'
                      }`}
                    >
                      <span>
                        {obsidianMirrorActive ? '✓ Obsidian Mirror' : '+ Obsidian Mirror'}
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="studio-toggle-celestial"
                      aria-pressed={enableCelestialCalibration}
                      onClick={() => setEnableCelestialCalibration((prev) => !prev)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg border font-mono text-[11px] transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                        enableCelestialCalibration
                          ? 'bg-[#141413] text-white border-[#141413] dark:bg-stone-100 dark:text-stone-950 dark:border-stone-100'
                          : 'bg-[#FAF8F5] dark:bg-stone-900/70 border-nous-border/70 text-nous-subtle hover:text-nous-text hover:border-nous-text/40'
                      }`}
                    >
                      <span>
                        {enableCelestialCalibration
                          ? '✓ Celestial Calibration'
                          : '+ Celestial Calibration'}
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="studio-toggle-market-research"
                      aria-pressed={enableMarketResearch}
                      onClick={() => setEnableMarketResearch((prev) => !prev)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg border font-mono text-[11px] transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                        enableMarketResearch
                          ? 'bg-[#0D7A53] text-white border-[#0D7A53]'
                          : 'bg-[#FAF8F5] dark:bg-stone-900/70 border-nous-border/70 text-nous-subtle hover:text-nous-text hover:border-[#0D7A53]/50'
                      }`}
                    >
                      <Globe size={11} aria-hidden="true" />
                      <span>
                        {enableMarketResearch
                          ? '✓ Market & Competitor Brief'
                          : '+ Market & Competitor Brief'}
                      </span>
                    </button>
                  </div>

                  {enableMarketResearch && (
                    <div className="pt-1">
                      <input
                        type="text"
                        data-testid="studio-market-research-focus-input"
                        value={marketResearchFocus}
                        onChange={(e) => setMarketResearchFocus(e.target.value)}
                        placeholder="Optional company or market focus (defaults to your prompt) · Live Google Search"
                        className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-[#0D7A53]/35 bg-white dark:bg-stone-900/90 text-xs text-nous-text placeholder:text-nous-subtle/75 focus:outline-none focus:border-[#0D7A53]"
                      />
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Mimi Intuition — Single Subtle Studio Observation (non-destructive Preview + immediate Undo) */}
            {studioSuggestions.suggestions[0] && (
              <div className="pt-2">
                <MimiObservationCard
                  suggestion={studioSuggestions.suggestions[0]}
                  compact
                  onPreviewInStudio={(patch) => {
                    if (studioPreviewBackupRef.current === null) {
                      studioPreviewBackupRef.current = input;
                    }
                    const addition = patch.promptAddition || patch.summary;
                    setInput((prev) =>
                      prev.trim() ? `${prev.trim()}\n\n${addition}` : addition
                    );
                  }}
                  onUndoStudioPreview={() => {
                    if (studioPreviewBackupRef.current !== null) {
                      setInput(studioPreviewBackupRef.current);
                      studioPreviewBackupRef.current = null;
                    }
                  }}
                  onExploreInScry={studioSuggestions.exploreSuggestionInScry}
                  onInspectEvidence={studioSuggestions.openEvidenceDrawer}
                  onFeedback={(action, details) => {
                    void studioSuggestions.submitFeedback({
                      suggestion: studioSuggestions.suggestions[0],
                      action,
                      correctedText: details?.correctedText,
                      correctedScope: details?.correctedScope,
                      note: details?.note,
                    });
                  }}
                />
              </div>
            )}

            {/* Studio Intelligence Workbench: Score & Route (gemini-decision-1), Analyze Docs (gemini-4-hydrogen), Deep Research */}
            <div
              data-testid="studio-intelligence-bar"
              className="pt-3 border-t border-nous-border/40 space-y-2"
            >
              <div className="space-y-1.5">
                <span className="block font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle/80">
                  Intelligence
                </span>
                <div className="flex flex-wrap items-center gap-1.5">

                  <button
                    type="button"
                    data-testid="studio-decision-score-btn"
                    disabled={studioDecisionLoading || !input.trim()}
                    onClick={async () => {
                      if (!input.trim()) return;
                      setStudioDecisionLoading(true);
                      setStudioDecisionError(null);
                      try {
                        const { runCalibratedDecisions } = await import('../services/geminiService');
                        const res = await runCalibratedDecisions({
                          input: input.trim(),
                          preset: 'studio_inquiry_routing',
                        });
                        setStudioDecisionResult(res);
                      } catch (err: any) {
                        setStudioDecisionError(err?.message || 'Calibrated scoring failed.');
                      } finally {
                        setStudioDecisionLoading(false);
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg border border-nous-border/80 bg-[#FAF8F5] dark:bg-stone-900/70 hover:border-[#0D7A53] text-nous-text font-mono text-[11px] transition-colors cursor-pointer disabled:opacity-45 whitespace-nowrap"
                    title="Score draft readiness and calibrate optimal format & tone with gemini-decision-1"
                  >
                    {studioDecisionLoading ? 'Scoring Draft...' : 'Score & Route'}
                  </button>

                  <button
                    type="button"
                    data-testid="studio-doc-analysis-btn"
                    aria-pressed={activeStudioWorkbench === 'document'}
                    onClick={() =>
                      setActiveStudioWorkbench((prev) => (prev === 'document' ? 'none' : 'document'))
                    }
                    className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                      activeStudioWorkbench === 'document'
                        ? 'bg-[#0D7A53] text-white border-[#0D7A53]'
                        : 'bg-[#FAF8F5] dark:bg-stone-900/70 border-nous-border/80 text-nous-text hover:border-[#0D7A53]'
                    }`}
                  >
                    Analyze Doc (PDF/Office)
                  </button>

                  <button
                    type="button"
                    data-testid="studio-deep-research-btn"
                    aria-pressed={activeStudioWorkbench === 'deep_research'}
                    onClick={() =>
                      setActiveStudioWorkbench((prev) =>
                        prev === 'deep_research' ? 'none' : 'deep_research'
                      )
                    }
                    className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      activeStudioWorkbench === 'deep_research'
                        ? 'bg-[#141413] text-white border-[#141413] dark:bg-white dark:text-black dark:border-white'
                        : 'bg-[#FAF8F5] dark:bg-stone-900/70 border-nous-border/80 text-nous-text hover:border-nous-text/50'
                    }`}
                  >
                    <span>Deep Research</span>
                    <ProAtelierBadge
                      unlocked={hasAtelierAccess}
                      surface={activeStudioWorkbench === 'deep_research' ? 'dark' : 'light'}
                      compact
                    />
                  </button>

                  <button
                    type="button"
                    data-testid="studio-pull-loom-spec-btn"
                    aria-pressed={activeStudioWorkbench === 'loom_spec'}
                    onClick={() =>
                      setActiveStudioWorkbench((prev) =>
                        prev === 'loom_spec' ? 'none' : 'loom_spec'
                      )
                    }
                    className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                      activeStudioWorkbench === 'loom_spec' || pulledLoomSpecLabel
                        ? 'bg-[#0D7A53] text-white border-[#0D7A53]'
                        : 'bg-[#FAF8F5] dark:bg-stone-900/70 border-nous-border/80 text-nous-text hover:border-[#0D7A53]'
                    }`}
                    title="Import a campaign brief or Asset Manifest deliverable (with its reference uploads) from The Loom into this Studio session"
                  >
                    {pulledLoomSpecLabel ? `Loom Spec · ${pulledLoomSpecLabel.slice(0, 20)}${pulledLoomSpecLabel.length > 20 ? '…' : ''}` : 'Pull Spec from Loom'}
                  </button>

                  <button
                    type="button"
                    data-testid="studio-foundry-plate-btn"
                    aria-pressed={activeStudioWorkbench === 'foundry'}
                    onClick={() =>
                      setActiveStudioWorkbench((prev) =>
                        prev === 'foundry' ? 'none' : 'foundry'
                      )
                    }
                    className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                      activeStudioWorkbench === 'foundry'
                        ? 'bg-[#141413] text-white border-[#141413] dark:bg-white dark:text-black dark:border-white'
                        : 'bg-[#FAF8F5] dark:bg-stone-900/70 border-nous-border/80 text-nous-text hover:border-[#0D7A53]'
                    }`}
                    title="Choose the Foundry stand-in plate identity applied to newly composed editions in this session"
                  >
                    <Stamp size={11} />
                    <span>
                      Foundry · {activeFoundryPresetName.slice(0, 18)}
                      {activeFoundryPresetName.length > 18 ? '…' : ''}
                    </span>
                  </button>
                </div>
              </div>

              {studioDecisionError && (
                <div
                  role="alert"
                  className="px-3 py-2 rounded-xl border border-red-300/70 bg-red-50/80 dark:bg-red-950/30 text-xs font-sans text-red-700 dark:text-red-300"
                >
                  {studioDecisionError}
                </div>
              )}

              {studioDecisionResult && (
                <CalibratedDecisionCard
                  title="Studio Draft Routing & Readiness"
                  result={studioDecisionResult}
                  onClose={() => setStudioDecisionResult(null)}
                  applyLabel="Apply Format & Tone"
                  onApplyRecommendation={() => {
                    const fmt = studioDecisionResult.answers?.recommended_format;
                    if (fmt?.type === 'choice') {
                      const mapFormat: Record<string, StudioOutputType> = {
                        zine: 'zine',
                        essay: 'dossier',
                        editorial: 'editorial',
                        archive_note: 'analysis',
                        manifesto: 'editorial',
                        dossier: 'dossier',
                        analysis: 'analysis',
                      };
                      const nextFmt = mapFormat[fmt.choice];
                      if (nextFmt) setOutputType(nextFmt);
                    }
                    const toneAns = studioDecisionResult.answers?.recommended_tone;
                    if (toneAns?.type === 'choice' && availableToneTags.includes(toneAns.choice as ToneTag)) {
                      setSelectedTone(toneAns.choice as ToneTag);
                    }
                  }}
                  onLaunchDeepResearch={() => setActiveStudioWorkbench('deep_research')}
                />
              )}

              {activeStudioWorkbench === 'document' && (
                <Suspense fallback={null}>
                  <DocumentAnalysisPanel
                    compact
                    title="Studio Document Desk"
                    onClose={() => setActiveStudioWorkbench('none')}
                    onUseInStudio={({ title, promptText }) => {
                      setCustomCoverTitle((prev) => prev || title);
                      setInput((prev) => (prev.trim() ? `${prev.trim()}\n\n${promptText}` : promptText));
                      setActiveStudioWorkbench('none');
                    }}
                    onSaveToPocket={async ({ fileName, title, summary, keyPoints, entities }) => {
                      const body = `${summary}\n\nKey Points:\n- ${keyPoints.join('\n- ')}`;
                      await addToPocket(
                        uid,
                        'script',
                        {
                          scriptHeadline: `${title} (${fileName})`,
                          scriptBody: body,
                          prompt: summary,
                          sourceChamber: 'studio',
                          tags: ['Document Analysis', ...entities.slice(0, 4)],
                        },
                        { folderId: 'folder_notes', source: 'user_stated', approvalState: 'approved' }
                      );
                    }}
                  />
                </Suspense>
              )}

              {activeStudioWorkbench === 'deep_research' && (
                <Suspense fallback={null}>
                  <DeepResearchPanel
                    initialPrompt={input}
                    onClose={() => setActiveStudioWorkbench('none')}
                    onPromoteToStudio={({ prompt: rPrompt, reportText, citations }) => {
                      const citationBlock =
                        citations.length > 0
                          ? `\n\nCited Sources:\n${citations
                              .slice(0, 8)
                              .map((c) => `- ${c.title}: ${c.uri}`)
                              .join('\n')}`
                          : '';
                      setInput(`${rPrompt}\n\nDeep Research Findings:\n${reportText.slice(0, 3500)}${citationBlock}`);
                      setUseSearch(true);
                      setActiveStudioWorkbench('none');
                    }}
                    onSaveToPocket={async ({ title, reportText, citations }) => {
                      const citationLines = citations
                        .slice(0, 8)
                        .map((c) => `- ${c.title}: ${c.uri}`)
                        .join('\n');
                      const body = `${reportText.slice(0, 5500)}${citationLines ? `\n\nSources:\n${citationLines}` : ''}`;
                      await addToPocket(
                        uid,
                        'script',
                        {
                          scriptHeadline: title,
                          scriptBody: body,
                          prompt: reportText.slice(0, 500),
                          sourceChamber: 'studio',
                          tags: ['Deep Research', 'Cited Findings'],
                        },
                        { folderId: 'folder_notes', source: 'user_stated', approvalState: 'approved' }
                      );
                    }}
                  />
                </Suspense>
              )}
              {activeStudioWorkbench === 'loom_spec' && (
                <Suspense fallback={null}>
                  <StudioLoomSpecPicker
                    uid={uid}
                    onClose={() => setActiveStudioWorkbench('none')}
                    onPullSpec={(spec: PulledLoomSpecPayload) => {
                      setInput((prev) =>
                        prev.trim()
                          ? `${prev.trim()}\n\n${spec.promptText}`
                          : spec.promptText
                      );
                      setCustomCoverTitle((prev) => prev || spec.suggestedTitle);
                      if (spec.sessionAuraOverride) {
                        setSessionAuraOverride(spec.sessionAuraOverride);
                      }
                      if (spec.chromaticThemeId) {
                        setSessionChromaticThemeId(spec.chromaticThemeId);
                      }
                      if (spec.chromaticAdherence) {
                        setSessionChromaticAdherence(spec.chromaticAdherence);
                      }
                      if (spec.referenceMedia.length > 0) {
                        const now = Date.now();
                        const importedItems: StudioMediaItem[] = [];
                        const importedMedia: MediaFile[] = [];
                        spec.referenceMedia.forEach((ref, idx) => {
                          const mediaType: 'image' | 'audio' | 'video' = ref.mimeType.startsWith('audio/')
                            ? 'audio'
                            : ref.mimeType.startsWith('video/')
                            ? 'video'
                            : 'image';
                          const base64Body = ref.dataUrl.includes(',')
                            ? ref.dataUrl.split(',')[1]
                            : ref.dataUrl;
                          const itemId = `loom_ref_${now}_${idx}`;
                          importedItems.push({
                            id: itemId,
                            name: ref.name,
                            type: mediaType,
                            role: 'reference',
                            data: base64Body,
                            mimeType: ref.mimeType,
                            subjectContext: ref.note || `Loom reference · ${spec.sourceLabel}`,
                            permissions: { analyze: true, publish: false, transform: false },
                            url: ref.dataUrl,
                            timestamp: now,
                          });
                          importedMedia.push({
                            type: mediaType,
                            url: ref.dataUrl,
                            data: base64Body,
                            mimeType: ref.mimeType,
                            name: ref.name,
                            isFacade: false,
                            accessionId: itemId,
                            permissions: { analyze: true, publish: false, transform: false },
                          });
                        });
                        setStudioMediaItems((prev) => [...prev, ...importedItems]);
                        setMediaFiles((prev) => [...prev, ...importedMedia]);
                      }
                      setPulledLoomSpecLabel(spec.sourceLabel);
                      setActiveStudioWorkbench('none');
                    }}
                  />
                </Suspense>
              )}
              {activeStudioWorkbench === 'foundry' && (
                <Suspense fallback={null}>
                  <StudioFoundryPicker
                    onOpenFoundryChamber={onOpenFoundry}
                    onSelectPreset={(preset) => {
                      if (preset) {
                        setActiveFoundryPresetName(preset.name);
                      }
                    }}
                  />
                </Suspense>
              )}
            </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* CROSS-CHAMBER CONTINUITY & PERMISSION LEDGER */}
          {studioContinuityEntries.length > 0 && (
            <div
              data-testid="studio-continuity-ledger"
              aria-label="Bound cross-chamber references"
              className="mt-3.5 pt-3.5 border-t border-nous-border/50 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-[#0D7A53] dark:text-emerald-400 font-medium">
                  Bound References ({studioContinuityEntries.length}) · Private composition context
                </span>
                <button
                  type="button"
                  onClick={() => setIsReceiptOpen(true)}
                  className="font-mono text-[11px] text-nous-subtle hover:text-nous-text underline underline-offset-2 cursor-pointer"
                >
                  Inspect full brief →
                </button>
              </div>
              <div className="space-y-1.5">
                {studioContinuityEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className={`px-3 py-2 rounded-xl border text-xs flex flex-wrap items-start justify-between gap-2 ${
                      entry.missing
                        ? 'border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200'
                        : 'border-nous-border bg-nous-panel/70 text-nous-text'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[11px] font-semibold text-[#0D7A53] dark:text-emerald-400">
                          {entry.originChamber}
                        </span>
                        <span className="text-nous-subtle">·</span>
                        <span className="font-serif italic text-sm text-nous-text truncate max-w-[220px]">
                          {entry.label}
                        </span>
                        {entry.versionLabel && (
                          <span className="font-mono text-[10px] text-nous-subtle">
                            {entry.versionLabel}
                          </span>
                        )}
                        <span className="font-mono text-[10px] text-nous-subtle">
                          ({entry.canonicalId})
                        </span>
                      </div>
                      <p className="font-sans text-[11px] text-nous-subtle">
                        {entry.operationLabel} · {entry.permissionLabel}
                      </p>
                    </div>
                    {!entry.missing && (entry.kind === 'pocket' || entry.kind === 'scry') && (
                      <button
                        type="button"
                        onClick={() =>
                          setActiveReferenceBindings((prev) => prev.filter((b) => b.id !== entry.id))
                        }
                        aria-label={`Remove bound reference ${entry.label}`}
                        className="p-1 text-nous-subtle hover:text-rose-600 cursor-pointer shrink-0"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ACTIVE MATERIAL REFERENCES INLINE STRIP (WARDROBE & THE EDIT) */}
          {compiledMaterialContext.resolved.length > 0 && (
            <div
              data-testid="studio-active-material-references"
              className="mt-3 pt-3 border-t border-nous-border/40 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-400">
                  {compiledMaterialContext.materialIndex.length} material reference
                  {compiledMaterialContext.materialIndex.length === 1 ? '' : 's'} bound
                </span>
                <button
                  type="button"
                  onClick={() => setIsMaterialRefDrawerOpen(true)}
                  className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-nous-text cursor-pointer"
                >
                  Configure →
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {compiledMaterialContext.resolved.map((res) => (
                  <div
                    key={res.reference.referenceId}
                    className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-nous-border bg-[#FAF8F5] dark:bg-stone-900 text-xs"
                  >
                    <span className="font-mono text-[10px] font-semibold text-[#0D7A53] dark:text-emerald-400">
                      {res.aliasToken}
                    </span>
                    <span className="font-serif italic text-nous-text max-w-[140px] truncate">
                      {res.title}
                    </span>
                    <select
                      value={res.reference.intent}
                      aria-label={`Intent for ${res.title}`}
                      onChange={(e) => {
                        const nextIntent = e.target.value as MaterialReferenceIntent;
                        setActiveMaterialReferences((prev) => {
                          const exists = prev.some((r) => r.referenceId === res.reference.referenceId);
                          if (exists) {
                            return prev.map((r) =>
                              r.referenceId === res.reference.referenceId
                                ? { ...r, intent: nextIntent }
                                : r
                            );
                          }
                          return [...prev, { ...res.reference, intent: nextIntent }];
                        });
                      }}
                      className="px-1.5 py-0.5 rounded border border-nous-border/80 bg-white dark:bg-stone-800 font-mono text-[9.5px] text-nous-text cursor-pointer"
                    >
                      {MATERIAL_REFERENCE_INTENTS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.shortLabel}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveMaterialReferences((prev) =>
                          prev.filter((r) => r.referenceId !== res.reference.referenceId)
                        )
                      }
                      aria-label={`Remove ${res.title}`}
                      className="text-nous-subtle hover:text-red-600 cursor-pointer"
                    >
                      <X size={11} />
                    </button>
                  </div>
                ))}
              </div>
              {compiledMaterialContext.missingReferences.length > 0 && (
                <p className="font-mono text-[10px] text-amber-700 dark:text-amber-400">
                  Unresolved reference:{' '}
                  {compiledMaterialContext.missingReferences.map((m) => m.reason).join(' · ')}
                </p>
              )}
            </div>
          )}
            </motion.section>

            {/* ALWAYS-PRESENT PRE-GENERATION PLATE BINDINGS & SELECTIVE INHERITANCE (All Studio entries, viewports & Focus Mode) */}
            <div className="space-y-3">
              {inheritedEnclosureState && (
                <StudioInheritedEnclosurePanel
                  state={inheritedEnclosureState}
                  dolls={studioDolls}
                  availableTreatments={availableStudioTreatments}
                  activeTreatment={activeTreatment || accountDefaultTreatment}
                  onToggleLayer={handleToggleInheritedLayer}
                  onSelectDollOption={handleSelectInheritedDoll}
                  onUploadConditioningPortrait={handleUploadConditioningPortrait}
                  onDetach={handleDetachInheritedEnclosure}
                />
              )}
              <StudioPlateBindingsStrip
                key={
                  inheritedEnclosureState
                    ? inheritedEnclosureState.handoff.enclosureUrn
                    : 'standalone_plate_bindings'
                }
                bindings={
                  inheritedEnclosureState
                    ? inheritedEnclosureState.plateBindings
                    : standalonePlateBindings
                }
                dollBinding={
                  inheritedEnclosureState
                    ? inheritedEnclosureState.layers.subject
                      ? inheritedEnclosureState.dollBinding
                      : null
                    : standaloneDollBinding
                }
                availableDolls={studioDolls}
                wardrobeCues={effectivePlateWardrobeCues}
                availableTreatments={availableStudioTreatments}
                activeTreatment={activeTreatment || accountDefaultTreatment}
                defaultExpanded={true}
                draftText={input}
                draftTitle={customCoverTitle}
                selectedTone={selectedTone}
                tailorCalibration={activeTasteVersion?.calibration || null}
                autoRevealImagesOnOpen={autoRevealImagesOnOpen}
                onToggleAutoRevealImagesOnOpen={handleToggleAutoRevealImagesOnOpen}
                autoAddUploadsToPassport={autoAddUploadsToPassport}
                onToggleAutoAddUploadsToPassport={handleToggleAutoAddUploadsToPassport}
                autoCreateDollsFromMentions={autoCreateDollsFromMentions}
                onToggleAutoCreateDollsFromMentions={handleToggleAutoCreateDollsFromMentions}
                onAutoAddPlateRefToPassport={handleAutoAddPlateRefToPassport}
                detectedMentionDolls={detectedMentionDolls}
                onCreateAutoDollFromMention={handleCreateAutoDollFromMention}
                onSelectDoll={handleSelectInheritedDoll}
                onUploadConditioningPortrait={handleUploadConditioningPortrait}
                onResetBindings={handleResetPlateBindings}
                onUpdateSlot={handleUpdatePlateBindingSlot}
              />
            </div>
          </div>

          {/* UNIFIED MOBILE DESK STRIP (<1024px) — Visible in Full Atelier mode */}
          {!isQuietView && (
            <div
              data-testid="studio-mobile-desk-summary"
              className="lg:hidden rounded-2xl bg-white dark:bg-[#121110] paper-card border border-nous-border/80 p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2 min-w-0">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle shrink-0">
                  <DestinationGlyph
                    kind="open_desk"
                    active={isMobileDeskOpen || canonicalOpenDeskRecords.length > 0}
                    className="text-xs leading-none"
                  />
                  <span>Desk</span>
                </span>
                <p className="font-mono text-[10.5px] text-nous-text truncate">
                  {customCoverTitle.trim() ? `“${customCoverTitle.trim()}” · ` : ''}
                  {canonicalOpenDeskRecords.length > 0 ? `${canonicalOpenDeskRecords.length} saved · ` : ''}
                  {studioMediaItems.length} media · {studioContinuityEntries.length} refs
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 w-full">
                <button
                  type="button"
                  data-testid="studio-desk-open-desk-icon-btn"
                  aria-expanded={isMobileDeskOpen}
                  aria-controls="studio-material-desk-panel"
                  onClick={() => setIsMobileDeskOpen((prev) => !prev)}
                  className={`min-h-[42px] px-3 py-1.5 rounded-xl border font-sans text-xs font-medium cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 transition-colors ${
                    isMobileDeskOpen
                      ? 'border-[#141413] bg-[#141413] text-white dark:border-white dark:bg-white dark:text-black'
                      : 'border-nous-border bg-[#FAF8F5] dark:bg-stone-900/80 text-nous-text hover:border-[#109E6C]'
                  }`}
                >
                  <DestinationGlyph
                    kind="open_desk"
                    active={isMobileDeskOpen || canonicalOpenDeskRecords.length > 0}
                    className="text-sm leading-none"
                  />
                  <span>
                    {isMobileDeskOpen
                      ? 'Hide Desk'
                      : `Desk${canonicalOpenDeskRecords.length > 0 ? ` (${canonicalOpenDeskRecords.length})` : ''}`}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="studio-mobile-preview-trigger"
                  onClick={() => setIsMobilePreviewOpen(true)}
                  className="min-h-[42px] px-3 py-1.5 rounded-xl border border-[#109E6C]/45 bg-[#E6F7F0]/70 dark:bg-emerald-950/40 font-sans text-xs font-semibold text-[#0D7A53] dark:text-emerald-300 hover:border-[#109E6C] cursor-pointer whitespace-nowrap flex items-center justify-center"
                >
                  Preview Proof
                </button>
                <button
                  type="button"
                  data-testid="studio-desk-pocket-icon-btn"
                  onClick={() => {
                    setReferencePickerInitialTab('pocket');
                    setIsPocketPickerOpen(true);
                  }}
                  aria-pressed={canonicalPocketRecords.length > 0}
                  title="Access your saved Pocket archive from Desk"
                  className="min-h-[42px] px-3 py-1.5 rounded-xl border border-nous-border bg-[#FAF8F5] dark:bg-stone-900/80 text-nous-text hover:border-[#109E6C] font-sans text-xs font-medium cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 transition-colors"
                >
                  <DestinationGlyph
                    kind="pocket"
                    active={canonicalPocketRecords.length > 0 || activeReferenceBindings.length > 0}
                    className="text-sm leading-none"
                  />
                  <span>
                    Pocket
                    {canonicalPocketRecords.length > 0 || activeReferenceBindings.length > 0
                      ? ` (${canonicalPocketRecords.length || activeReferenceBindings.length})`
                      : ''}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsReceiptOpen(true)}
                  className="min-h-[42px] px-3 py-1.5 rounded-xl border border-nous-border bg-[#FAF8F5] dark:bg-stone-900/80 text-nous-text hover:border-[#109E6C] font-sans text-xs font-medium cursor-pointer whitespace-nowrap flex items-center justify-center transition-colors"
                >
                  Inspect Brief
                </button>
              </div>
            </div>
          )}

          {/* MOBILE LIVE EDITION PREVIEW BOTTOM SHEET (<1024px) */}
          <MobileBottomSheet
            isOpen={isMobilePreviewOpen}
            onClose={() => setIsMobilePreviewOpen(false)}
            kicker="STUDIO / CURRENT EDITION"
            title={
              customCoverTitle.trim() ||
              (input.trim() ? input.trim().slice(0, 42) : 'Edition No. 01')
            }
            testId="studio-mobile-preview-sheet"
          >
            <div className="flex flex-col items-center space-y-4">
              <div className="w-full max-w-[260px] rounded-2xl bg-[#F3EFE8] dark:bg-[#1A1918] border border-nous-border/80 shadow-xs px-4 py-4 space-y-3 text-center">
                <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-subtle block">
                  {EDITORIAL_LAYOUT_PRESETS[editionPresentation.preset]?.name || 'Edition Proof'}
                </span>
                <button
                  type="button"
                  onClick={() => facadeInputRef.current?.click()}
                  className="w-full aspect-[4/3] rounded-xl overflow-hidden border border-nous-border/80 bg-[#141413]/90 dark:bg-stone-800 flex items-center justify-center relative cursor-pointer"
                >
                  {facadeFile?.url?.trim() ? (
                    <img
                      src={facadeFile.url.trim()}
                      alt="Edition cover preview"
                      className="w-full h-full object-cover"
                    />
                  ) : studioMediaItems.find(
                      (m) =>
                        m.type === 'image' &&
                        m.url &&
                        (m.url.startsWith('data:image/') ||
                          m.url.startsWith('blob:') ||
                          m.url.startsWith('http'))
                    )?.url ? (
                    <img
                      src={
                        studioMediaItems.find(
                          (m) =>
                            m.type === 'image' &&
                            m.url &&
                            (m.url.startsWith('data:image/') ||
                              m.url.startsWith('blob:') ||
                              m.url.startsWith('http'))
                        )!.url
                      }
                      alt="Lead staged plate preview"
                      className="w-full h-full object-cover opacity-90"
                    />
                  ) : (
                    <span className="text-white/80 text-2xl font-serif">{mimiIcons.specimens}</span>
                  )}
                  <span className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-md bg-black/70 text-white font-mono text-[9px] uppercase tracking-wider">
                    {facadeFile ? 'Swap cover' : '+ Cover'}
                  </span>
                </button>
                <p className="font-serif text-xs text-nous-subtle line-clamp-3 text-left leading-relaxed">
                  {input.trim()
                    ? input.trim()
                    : 'Your composition premise and editorial plates assemble here before Compose.'}
                </p>
                <div className="flex items-center justify-between pt-2 border-t border-nous-border/50 font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">
                  <span>{selectedTone}</span>
                  <span>{editionPresentation.readingMode === 'spread' ? 'Lightbox' : 'Scroll'}</span>
                </div>
              </div>
              <div className="w-full flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsMobilePreviewOpen(false);
                    setIsReceiptOpen(true);
                  }}
                  className="flex-1 min-h-[42px] px-4 py-2 rounded-full border border-nous-border bg-nous-panel font-mono text-[10px] uppercase tracking-wider text-nous-text cursor-pointer"
                >
                  Inspect Brief
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsMobilePreviewOpen(false);
                    handleRequestLift();
                  }}
                  disabled={isThinking}
                  className="flex-1 min-h-[42px] px-4 py-2 rounded-full bg-[#109E6C] text-white font-sans text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  Compose edition
                </button>
              </div>
            </div>
          </MobileBottomSheet>

          {/* RIGHT COLUMN: SINGLE UNIFIED EDITION DESK CARD (Visible in Full Atelier mode) */}
          {!isQuietView && (
            <aside
              id="studio-material-desk-panel"
              className={`${isMobileDeskOpen ? 'block' : 'hidden'} lg:block lg:col-span-5 lg:self-start lg:sticky lg:top-24 lg:overflow-visible min-w-0`}
            >
              <section
                data-testid="studio-accession-worktable"
                className="p-4 sm:p-5 lg:p-5 rounded-3xl bg-white dark:bg-[#121110] paper-container paper-card border border-nous-border/80 shadow-xs space-y-4"
              >
                {/* Live Desktop Edition Preview Specimen (Compact Editorial Cover Proof) */}
                <div
                  data-testid="studio-edition-preview-card"
                  className="hidden lg:flex items-center gap-4 rounded-2xl bg-[#FAF8F5] dark:bg-stone-900/60 border border-nous-border/70 p-3.5"
                >
                  <button
                    type="button"
                    onClick={() => facadeInputRef.current?.click()}
                    title={facadeFile ? 'Replace cover image' : 'Attach optional cover image'}
                    className="w-28 shrink-0 aspect-[4/3] rounded-xl overflow-hidden border border-nous-border/80 bg-[#141413]/90 dark:bg-stone-800 flex items-center justify-center relative group cursor-pointer"
                  >
                    {facadeFile?.url?.trim() ? (
                      <img
                        src={facadeFile.url.trim()}
                        alt="Edition cover preview"
                        className="w-full h-full object-cover"
                      />
                    ) : studioMediaItems.find(
                        (m) =>
                          m.type === 'image' &&
                          m.url &&
                          (m.url.startsWith('data:image/') ||
                            m.url.startsWith('blob:') ||
                            m.url.startsWith('http'))
                      )?.url ? (
                      <img
                        src={
                          studioMediaItems.find(
                            (m) =>
                              m.type === 'image' &&
                              m.url &&
                              (m.url.startsWith('data:image/') ||
                                m.url.startsWith('blob:') ||
                                m.url.startsWith('http'))
                          )!.url
                        }
                        alt="Lead staged plate preview"
                        className="w-full h-full object-cover opacity-90"
                      />
                    ) : (
                      <span className="text-white/80 text-xl font-serif">{mimiIcons.specimens}</span>
                    )}
                    <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/75 text-white font-mono text-[8px] uppercase tracking-wider opacity-85 group-hover:opacity-100 transition-opacity">
                      {facadeFile ? 'Swap' : '+ Cover'}
                    </span>
                  </button>
                  <div className="min-w-0 flex-1 space-y-1.5 text-left">
                    <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-nous-subtle block truncate">
                      {EDITORIAL_LAYOUT_PRESETS[editionPresentation.preset]?.name || 'Edition Proof'}
                    </span>
                    <p className="font-serif italic text-base text-nous-text leading-snug line-clamp-1">
                      {customCoverTitle.trim() ||
                        (input.trim() ? input.trim().slice(0, 42) : 'Edition No. 01')}
                    </p>
                    <p className="font-serif text-[11px] text-nous-subtle line-clamp-2 leading-snug">
                      {input.trim()
                        ? input.trim()
                        : 'Your composition premise and editorial plates assemble here before Compose.'}
                    </p>
                    <div className="flex items-center justify-between pt-1 border-t border-nous-border/50 font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                      <span>{selectedTone}</span>
                      <span>{editionPresentation.readingMode === 'spread' ? 'Lightbox' : 'Scroll'}</span>
                    </div>
                  </div>
                </div>

                {/* Cover + Live Draft Summary */}
                <div className="flex items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => facadeInputRef.current?.click()}
                    title={facadeFile ? 'Replace cover image' : 'Attach optional cover image'}
                    aria-label={facadeFile ? 'Replace Facade Cover Image' : 'Attach Facade Cover Image'}
                    className="lg:hidden relative w-20 h-20 rounded-2xl bg-[#141413] dark:bg-stone-900 flex items-center justify-center shrink-0 border border-nous-border overflow-hidden group cursor-pointer hover:border-[#109E6C] transition-colors"
                  >
                    {facadeFile?.url?.trim() ? (
                      <img src={facadeFile.url.trim()} alt="Issue cover facade" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-white text-2xl font-serif">{mimiIcons.specimens}</span>
                    )}
                    <span className="absolute inset-x-1 bottom-1 px-1.5 py-0.5 rounded-md bg-black/70 text-white font-mono text-[8px] uppercase tracking-wider text-center opacity-85 group-hover:opacity-100 transition-opacity">
                      {facadeFile ? 'Swap' : '+ Cover'}
                    </span>
                  </button>

                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
                        <DestinationGlyph
                          kind="open_desk"
                          active={canonicalOpenDeskRecords.length > 0}
                          className="text-xs leading-none"
                        />
                        <span>Desk</span>
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowCoverTitleExtras((prev) => !prev)}
                          className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-400 hover:underline cursor-pointer"
                        >
                          {showCoverTitleExtras ? 'Hide style' : 'Title style'}
                        </button>
                        {facadeFile && (
                          <button
                            type="button"
                            onClick={() => setFacadeFile(null)}
                            aria-label="Remove Facade Cover Image"
                            className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle hover:text-red-500 cursor-pointer"
                          >
                            Remove cover
                          </button>
                        )}
                      </div>
                    </div>
                    <FastStudioTextInput
                      ref={coverTitleFieldRef}
                      type="text"
                      data-testid="studio-cover-title-input"
                      aria-label="Custom Zine Cover Title"
                      value={customCoverTitle}
                      onCommit={(nextVal) => setCustomCoverTitle(nextVal)}
                      placeholder={
                        input.trim()
                          ? `Auto: ${input.trim().slice(0, 28)}…`
                          : 'Add your own cover title (optional)...'
                      }
                      maxLength={120}
                      className="w-full bg-transparent border-b border-nous-border/70 focus:border-[#109E6C] pb-0.5 font-serif italic font-normal text-xl text-nous-text placeholder:text-nous-subtle/60 focus:outline-none transition-colors"
                    />
                    <p className="font-mono text-[10px] text-nous-subtle tracking-wider capitalize truncate">
                      {outputType} · {effortMode} · {selectedTone} · {privacyLevel}
                      {brandLikenessState.enabled
                        ? ` · Brand: ${brandLikenessState.overlay?.brandName || 'House'}`
                        : ''}
                    </p>
                  </div>
                </div>

                {/* Optional Cover Deck & Display Style Selector */}
                {showCoverTitleExtras && (
                  <div className="pt-2.5 border-t border-nous-border/50 space-y-2.5 animate-in fade-in duration-150">
                    <FastStudioTextInput
                      ref={coverSubtitleFieldRef}
                      type="text"
                      data-testid="studio-cover-subtitle-input"
                      aria-label="Custom Cover Subtitle"
                      value={customCoverSubtitle}
                      onCommit={(nextVal) => setCustomCoverSubtitle(nextVal)}
                      placeholder="Optional cover deck / subtitle..."
                      maxLength={140}
                      className="w-full px-3 py-1.5 rounded-xl border border-nous-border bg-[#FAF8F5] dark:bg-stone-900/60 font-sans text-xs text-nous-text placeholder:text-nous-subtle/65 focus:outline-none focus:border-[#109E6C]"
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      {EDITORIAL_TITLE_STYLE_OPTIONS.map((opt) => {
                        const active = customTitleStyle === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              setCustomTitleStyle((prev) => (prev === opt.id ? '' : opt.id))
                            }
                            className={`px-2.5 py-1.5 rounded-xl border text-left transition-colors cursor-pointer ${
                              active
                                ? 'bg-nous-text text-nous-base border-nous-text'
                                : 'bg-[#FAF8F5] dark:bg-stone-900/50 border-nous-border text-nous-text hover:border-[#109E6C]'
                            }`}
                          >
                            <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] block">
                              {opt.shortLabel}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Materials & References Dropzone */}
                <div className="pt-3 border-t border-nous-border/50 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
                      Materials &amp; References
                    </span>
                    {studioMediaItems.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setIsMediaDrawerOpen(true)}
                        aria-label="Open Artifact Drawer Inspector"
                        className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0D7A53] dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        Manage ({studioMediaItems.length}) →
                      </button>
                    )}
                  </div>

                  <div
                    onClick={() => setIsMediaDrawerOpen(true)}
                    className="py-2.5 px-3.5 rounded-2xl border border-dashed border-nous-border/80 bg-[#FAF8F5] dark:bg-stone-900/50 flex flex-col items-center justify-center text-center cursor-pointer hover:border-[#109E6C] transition-colors group"
                  >
                    <span className="font-serif italic text-sm text-nous-text">
                      + Add material
                    </span>
                    <span className="font-sans text-[11px] text-nous-subtle mt-0.5">
                      Images, links, audio, Drive files, or saved Pocket items
                    </span>
                  </div>

                  {drivePickerStatus && (
                    <div className="px-2.5 py-1.5 rounded-lg border border-[#109E6C]/35 bg-[#109E6C]/8 text-[11px] font-sans text-nous-text flex items-center justify-between gap-2">
                      <span className="truncate">{drivePickerStatus}</span>
                      <button
                        type="button"
                        onClick={() => setDrivePickerStatus(null)}
                        aria-label="Dismiss Drive status"
                        className="text-nous-subtle hover:text-nous-text shrink-0 cursor-pointer"
                      >
                        <X size={11} />
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-4 gap-1.5">
                    <button
                      type="button"
                      onClick={() => mediaInputRef.current?.click()}
                      className="py-1.5 px-2 rounded-lg border border-nous-border bg-[#FAF8F5] dark:bg-stone-800/70 font-mono text-[10px] font-medium uppercase tracking-wider text-nous-text hover:border-[#109E6C] transition-colors cursor-pointer"
                    >
                      Upload
                    </button>
                    <button
                      type="button"
                      data-testid="studio-desktop-google-drive-btn"
                      disabled={isPickingFromDrive}
                      onClick={() => void handlePickFromGoogleDrive()}
                      title="Pick images, PDFs, or Docs from Google Drive"
                      className="py-1.5 px-2 rounded-lg border border-nous-border bg-[#FAF8F5] dark:bg-stone-800/70 font-mono text-[10px] font-medium uppercase tracking-wider text-nous-text hover:border-[#109E6C] transition-colors cursor-pointer flex items-center justify-center gap-1 disabled:opacity-50"
                    >
                      {isPickingFromDrive ? (
                        <Loader2 size={11} className="animate-spin text-[#109E6C]" />
                      ) : (
                        <HardDrive size={11} className="text-[#0D7A53]" />
                      )}
                      <span>Drive</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenLinkModal}
                      className="py-1.5 px-2 rounded-lg border border-nous-border bg-[#FAF8F5] dark:bg-stone-800/70 font-mono text-[10px] font-medium uppercase tracking-wider text-nous-text hover:border-[#109E6C] transition-colors cursor-pointer"
                    >
                      Link
                    </button>
                    <button
                      type="button"
                      data-testid="studio-desktop-pocket-icon-btn"
                      onClick={() => {
                        setReferencePickerInitialTab('pocket');
                        setIsPocketPickerOpen(true);
                      }}
                      title="Pocket (♡) — Open your Pocket archive from Desk"
                      aria-label="Open Pocket archive from Desk"
                      className="py-1.5 px-2 rounded-lg border border-nous-border bg-[#FAF8F5] dark:bg-stone-800/70 font-mono text-[10px] font-medium uppercase tracking-wider text-nous-text hover:border-[#109E6C] transition-colors cursor-pointer flex items-center justify-center gap-1"
                    >
                      <DestinationGlyph
                        kind="pocket"
                        active={canonicalPocketRecords.length > 0}
                        className="text-xs leading-none"
                      />
                      <span>
                        Pocket{canonicalPocketRecords.length > 0 ? ` (${canonicalPocketRecords.length})` : ''}
                      </span>
                    </button>
                  </div>

                  {/* Items Saved to Desk (♧) — Live Studio Desk Queue */}
                  <div
                    data-testid="studio-desk-saved-items"
                    className="pt-2.5 border-t border-nous-border/45 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 px-0.5">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle">
                        <DestinationGlyph
                          kind="open_desk"
                          active={canonicalOpenDeskRecords.length > 0}
                          className="text-xs leading-none"
                        />
                        <span>
                          Saved to Desk
                          {canonicalOpenDeskRecords.length > 0 ? ` (${canonicalOpenDeskRecords.length})` : ''}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setReferencePickerInitialTab('pocket');
                          setIsPocketPickerOpen(true);
                        }}
                        className="inline-flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        <DestinationGlyph kind="pocket" active={canonicalPocketRecords.length > 0} className="text-[11px] leading-none" />
                        <span>Pocket archive →</span>
                      </button>
                    </div>

                    {canonicalOpenDeskRecords.length > 0 ? (
                      <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                        {canonicalOpenDeskRecords.map((record) => {
                          const isBoundInDraft =
                            activeReferenceBindings.some((b) => b.sourceObjectId === record.canonicalObjectId) ||
                            activeConcordanceReferences.some((r) => r.sourceId === record.canonicalObjectId);
                          const chamberLabel =
                            CHAMBER_DISPLAY_LABELS[record.sourceChamber] || record.sourceChamber;

                          return (
                            <div
                              key={record.id}
                              data-testid={`studio-desk-item-${record.canonicalObjectId}`}
                              className={`p-2 rounded-xl border flex items-center gap-2.5 transition-colors ${
                                isBoundInDraft
                                  ? 'border-[#109E6C]/50 bg-[#E6F7F0]/45 dark:bg-emerald-950/25'
                                  : 'border-nous-border/70 bg-[#FAF8F5] dark:bg-stone-800/70'
                              }`}
                            >
                              {record.imageUrl ? (
                                <img
                                  src={record.imageUrl}
                                  alt={record.title}
                                  className="w-8 h-8 rounded-lg object-cover border border-nous-border/60 shrink-0"
                                />
                              ) : (
                                <div className="w-8 h-8 rounded-lg bg-white dark:bg-stone-900 border border-nous-border/60 flex items-center justify-center shrink-0 text-nous-subtle">
                                  <DestinationGlyph kind="open_desk" active={true} className="text-xs leading-none" />
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="font-sans text-xs font-medium text-nous-text truncate">
                                  {record.title}
                                </p>
                                <p className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle truncate">
                                  {chamberLabel}
                                  {record.subtitle ? ` · ${record.subtitle}` : ''}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  if (isBoundInDraft) {
                                    setActiveReferenceBindings((prev) =>
                                      prev.filter((b) => b.sourceObjectId !== record.canonicalObjectId)
                                    );
                                    setActiveConcordanceReferences((prev) =>
                                      prev.filter((r) => r.sourceId !== record.canonicalObjectId)
                                    );
                                  } else {
                                    const binding = destinationRecordToReferenceBinding(record);
                                    const universalRef = destinationRecordToUniversalReference(record);
                                    setActiveReferenceBindings((prev) => [
                                      ...prev.filter((b) => b.sourceObjectId !== binding.sourceObjectId),
                                      binding,
                                    ]);
                                    setActiveConcordanceReferences((prev) =>
                                      prev.some(
                                        (r) =>
                                          r.sourceId === universalRef.sourceId &&
                                          r.sourceType === universalRef.sourceType
                                      )
                                        ? prev
                                        : [...prev, universalRef]
                                    );
                                    setConcordanceRefreshTick((t) => t + 1);
                                  }
                                }}
                                className={`px-2 py-1 rounded-lg border font-mono text-[9px] uppercase tracking-wider cursor-pointer transition-colors shrink-0 ${
                                  isBoundInDraft
                                    ? 'border-[#109E6C] bg-[#109E6C] text-white'
                                    : 'border-nous-border bg-white dark:bg-stone-900 text-nous-text hover:border-[#109E6C]'
                                }`}
                              >
                                {isBoundInDraft ? 'In Draft ✓' : 'Use'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  toggleDestinationRecord(uid, record, 'open_desk');
                                  setActiveReferenceBindings((prev) =>
                                    prev.filter((b) => b.sourceObjectId !== record.canonicalObjectId)
                                  );
                                  setActiveConcordanceReferences((prev) =>
                                    prev.filter((r) => r.sourceId !== record.canonicalObjectId)
                                  );
                                }}
                                title="Remove from Studio Desk (keeps item in Pocket archive if saved)"
                                aria-label={`Remove ${record.title} from Desk`}
                                className="p-1 text-nous-subtle hover:text-rose-600 transition-colors shrink-0 cursor-pointer"
                              >
                                <X size={12} />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="font-sans text-[11px] leading-snug text-nous-subtle px-0.5">
                        Items saved to Desk (♧) land here for active Studio work. Saved archive items live in Pocket (♡).
                      </p>
                    )}
                  </div>

                  {/* Pre-Generation Plate Bindings & Selective Inheritance now render unconditionally in the primary Studio column across all viewports & Focus Mode */}

                  {studioMediaItems.length > 0 && (
                    <div className="pt-2 border-t border-nous-border/40 space-y-1.5">
                      <div className="flex items-center justify-between px-0.5">
                        <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#0D7A53] dark:text-emerald-300 font-semibold">
                          Pre-Map Media to Zine Plates
                        </span>
                        <span className="font-mono text-[8.5px] text-nous-subtle">
                          Appears in generated plates
                        </span>
                      </div>
                      {studioMediaItems.slice(0, 6).map((item) => {
                        const hasPreviewImage =
                          item.type === 'image' &&
                          item.mimeType !== 'text/uri-list' &&
                          Boolean(item.url) &&
                          (item.url!.startsWith('data:image/') ||
                            item.url!.startsWith('blob:') ||
                            item.url!.startsWith('https://') ||
                            item.url!.startsWith('http://'));
                        const currentPlateMapping =
                          item.targetSection === 'cover' ||
                          item.role === 'facade' ||
                          item.editorialRoles?.includes('facade')
                            ? 'cover'
                            : item.targetSection === 'semiotic'
                            ? 'semiotic'
                            : item.targetSection === 'conclusion'
                            ? 'conclusion'
                            : typeof item.targetPlateNumber === 'number'
                            ? `act:${item.targetPlateNumber}`
                            : 'auto';

                        const handleQuickPlateMapChange = (val: string) => {
                          setStudioMediaItems((prev) =>
                            prev.map((m) => {
                              if (m.id !== item.id) return m;
                              if (val === 'auto') {
                                return {
                                  ...m,
                                  role: m.role === 'facade' ? 'plate' : m.role,
                                  editorialRoles: (m.editorialRoles || ['plate']).filter((r) => r !== 'facade'),
                                  targetSection: undefined,
                                  targetPlateNumber: undefined,
                                };
                              }
                              if (val === 'cover') {
                                setFacadeFile({
                                  type: m.type,
                                  url: m.url,
                                  data: m.data,
                                  mimeType: m.mimeType,
                                  name: m.name,
                                  isFacade: true,
                                  targetSection: 'cover',
                                  accessionId: m.id,
                                  accessionCode: m.accessionCode,
                                  permissions: { ...(m.permissions || { analyze: true, transform: false }), publish: true },
                                });
                                return {
                                  ...m,
                                  role: 'facade',
                                  editorialRoles: Array.from(
                                    new Set([...(m.editorialRoles || []), 'facade'])
                                  ) as ('facade' | 'plate' | 'reference')[],
                                  targetSection: 'cover',
                                  targetPlateNumber: undefined,
                                  permissions: { ...(m.permissions || { analyze: true, transform: false }), publish: true },
                                };
                              }
                              if (val === 'semiotic' || val === 'conclusion') {
                                return {
                                  ...m,
                                  role: 'plate',
                                  editorialRoles: ['plate'],
                                  targetSection: val,
                                  targetPlateNumber: undefined,
                                  permissions: { ...(m.permissions || { analyze: true, transform: false }), publish: true },
                                };
                              }
                              const plateNum = Number(val.replace('act:', ''));
                              return {
                                ...m,
                                role: 'plate',
                                editorialRoles: ['plate'],
                                targetSection: 'act',
                                targetPlateNumber: Number.isFinite(plateNum) ? plateNum : 1,
                                permissions: { ...(m.permissions || { analyze: true, transform: false }), publish: true },
                              };
                            })
                          );
                        };

                        return (
                          <div
                            key={item.id}
                            data-testid={`studio-media-ref-row-${item.id}`}
                            className="p-2 rounded-xl bg-[#FAF8F5] dark:bg-stone-800/80 border border-nous-border/70 hover:border-[#109E6C] transition-colors space-y-1.5"
                          >
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setIsMediaDrawerOpen(true)}
                                className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                              >
                                {hasPreviewImage ? (
                                  <img
                                    src={item.url}
                                    alt={item.name}
                                    className="w-9 h-9 rounded-lg object-cover border border-nous-border/60 shrink-0 bg-stone-200 dark:bg-stone-700"
                                  />
                                ) : (
                                  <div className="w-9 h-9 rounded-lg bg-stone-100 dark:bg-stone-700 border border-nous-border/60 flex items-center justify-center shrink-0 text-nous-subtle font-mono text-xs">
                                    {item.type === 'audio' ? '♪' : item.type === 'video' ? '▶' : <Globe size={13} />}
                                  </div>
                                )}
                                <div className="min-w-0 flex-1">
                                  <p className="font-sans text-xs font-medium text-nous-text truncate">
                                    {item.name}
                                  </p>
                                  <p className="font-mono text-[9px] text-nous-subtle truncate">
                                    {item.subjectContext || item.role}
                                  </p>
                                </div>
                              </button>
                              <DestinationControls
                                canonicalObjectId={item.id}
                                sourceType="pocket_item"
                                sourceChamber="studio"
                                title={item.name || 'Studio Reference'}
                                subtitle={item.subjectContext || item.role}
                                imageUrl={hasPreviewImage ? item.url : undefined}
                                tags={[item.role, item.type].filter(Boolean) as string[]}
                                visibility="private"
                                publicationAuthorized={false}
                                variant="inline"
                                size="sm"
                                uid={uid}
                              />
                              <button
                                type="button"
                                onClick={() => removeReferenceItem(item.id)}
                                aria-label={`Remove ${item.name}`}
                                className="p-1 text-nous-subtle hover:text-rose-600 transition-colors shrink-0 cursor-pointer"
                              >
                                <X size={12} />
                              </button>
                            </div>
                            {item.type === 'image' && item.mimeType !== 'text/uri-list' && (
                              <div className="flex items-center justify-between gap-2 pt-1 border-t border-nous-border/40">
                                <span className="font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle">
                                  Plate Slot
                                </span>
                                <select
                                  aria-label={`Map ${item.name} to zine plate`}
                                  data-testid={`studio-plate-map-select-${item.id}`}
                                  value={currentPlateMapping}
                                  onChange={(e) => handleQuickPlateMapChange(e.target.value)}
                                  className={`px-2 py-0.5 rounded-md border font-mono text-[9.5px] cursor-pointer focus:outline-none focus:border-[#109E6C] ${
                                    currentPlateMapping !== 'auto'
                                      ? 'border-[#109E6C] bg-[#E6F7F0] dark:bg-emerald-950/50 text-[#0D7A53] dark:text-emerald-300 font-semibold'
                                      : 'border-nous-border bg-white dark:bg-stone-900 text-nous-text'
                                  }`}
                                >
                                  <option value="auto">Auto-assign</option>
                                  <option value="cover">Cover / Façade</option>
                                  <option value="act:1">Act I · Plate 01</option>
                                  <option value="act:2">Act II · Plate 02</option>
                                  <option value="act:3">Act III · Plate 03</option>
                                  <option value="act:4">Act IV · Plate 04</option>
                                  <option value="semiotic">Semiotic Object</option>
                                  <option value="conclusion">Conclusion Plate</option>
                                </select>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Quiet Brief Link */}
                <div className="pt-2.5 border-t border-nous-border/50 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-nous-subtle">
                  <span>
                    {studioMediaItems.length} media · {resolvedStudioRefs.resolvedReferenceBindings.length} refs
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsReceiptOpen(true)}
                    className="text-[#0D7A53] dark:text-emerald-400 hover:underline font-semibold cursor-pointer"
                  >
                    Preview brief →
                  </button>
                </div>
              </section>
            </aside>
          )}
        </div>

        {/* 3. FULL-WIDTH BOTTOM REFERENCES & CONTINUITY TRAY (Visible in Full Atelier mode) */}
        {!isQuietView && (
          <div
            data-testid="studio-bottom-references-tray"
            aria-label="Staged references and edition continuity bar"
            className="hidden lg:flex items-center justify-between gap-3 rounded-2xl border border-nous-border/80 bg-nous-surface/95 paper-card px-4 py-3 shadow-2xs"
          >
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 w-full lg:flex-1">
              <span className="font-mono text-[10px] sm:text-[10.5px] font-semibold uppercase tracking-[0.18em] text-nous-text shrink-0">
                REFERENCES
              </span>
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 min-w-0 flex-1">
                {studioMediaItems.slice(0, 5).map((item) => {
                  const hasPreview =
                    item.type === 'image' &&
                    item.url &&
                    (item.url.startsWith('data:image/') ||
                      item.url.startsWith('blob:') ||
                      item.url.startsWith('http'));
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setIsMediaDrawerOpen(true)}
                      title={item.name}
                      className="w-9 h-9 rounded-lg border border-nous-border bg-nous-base overflow-hidden flex items-center justify-center shrink-0 hover:border-[#109E6C] transition-colors cursor-pointer"
                    >
                      {hasPreview ? (
                        <img src={item.url} alt={item.name} className="w-full h-full object-cover" />
                      ) : (
                        <span className="font-mono text-[10px] text-nous-subtle uppercase">
                          {item.apertureCategory || item.type}
                        </span>
                      )}
                    </button>
                  );
                })}
                {studioContinuityEntries.slice(0, 4).map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setIsPocketPickerOpen(true)}
                    title={`${entry.originChamber}: ${entry.label}`}
                    className="h-9 px-2.5 rounded-lg border border-[#109E6C]/35 bg-[#E6F7F0]/45 dark:bg-emerald-950/30 font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300 truncate max-w-[140px] hover:border-[#109E6C] transition-colors cursor-pointer shrink-0"
                  >
                    {entry.label}
                  </button>
                ))}
                {studioMediaItems.length === 0 && studioContinuityEntries.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setIsPocketPickerOpen(true)}
                    className="h-9 px-3 rounded-lg border border-dashed border-nous-border bg-nous-base/60 font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-nous-text hover:border-[#109E6C] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span className="sm:hidden">+ Add reference</span>
                    <span className="hidden sm:inline">+ Bind from Pocket or Material Desk</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 w-full lg:w-auto lg:flex lg:items-center lg:shrink-0">
              <button
                type="button"
                onClick={() => handleSaveCurrentDraft()}
                disabled={isThinking}
                className="hidden lg:inline-flex min-h-[38px] px-3 py-1.5 rounded-xl border border-nous-border bg-nous-base font-mono text-[10px] uppercase tracking-wider text-nous-text hover:border-[#109E6C] hover:text-[#0D7A53] transition-colors cursor-pointer whitespace-nowrap items-center justify-center gap-1.5"
              >
                <Feather size={12} />
                <span>Scribe</span>
              </button>
              <button
                type="button"
                onClick={() => setIsReceiptOpen(true)}
                className="min-h-[42px] lg:min-h-[38px] px-3 py-1.5 rounded-xl border border-nous-border bg-nous-base font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-nous-text hover:border-[#109E6C] transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center"
              >
                Inspect brief
              </button>
              <button
                type="button"
                onClick={handleRequestLift}
                disabled={isThinking}
                className="min-h-[42px] lg:min-h-[38px] px-4 py-1.5 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {isThinking ? (
                  <>
                    <Loader2 size={13} className="animate-spin" />
                    <span>Composing…</span>
                  </>
                ) : (
                  <span>Compose edition</span>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Voice Recorder Modal (App-controlled capture + Gemini 3.5 Transcribe into Scribe with Provenance) */}
      {isVoiceRecorderOpen && (
        <Suspense fallback={null}>
          <VoiceRecorderModal
            isOpen={isVoiceRecorderOpen}
            onClose={() => setIsVoiceRecorderOpen(false)}
            onConfirmTranscript={(transcript, audioItem, provenance) => {
              if (transcript) {
                setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
              }
              if (audioItem) {
                const memoItem: StudioMediaItem = {
                  id: `memo_${Date.now()}`,
                  name:
                    provenance?.transcriptionMode === 'verbatim'
                      ? 'Voice Memo (Verbatim)'
                      : 'Voice Memo',
                  type: 'audio',
                  role: 'audio_memo',
                  data: audioItem.data,
                  mimeType: audioItem.mimeType,
                  url: audioItem.url,
                  transcript,
                  scribeProvenance: provenance,
                  timestamp: Date.now(),
                };
                setStudioMediaItems((prev) => [...prev, memoItem]);
              }
            }}
          />
        </Suspense>
      )}

      {/* Accession & Annotation Inspector Modal (Evolved from Multimodal Accession) */}
      {isMediaDrawerOpen && (
        <Suspense fallback={null}>
          <MediaManagerDrawer
            isOpen={isMediaDrawerOpen}
        onClose={() => setIsMediaDrawerOpen(false)}
        mediaItems={studioMediaItems}
        onAddMedia={(item: StudioMediaItem) => {
          setStudioMediaItems((prev) => [...prev, item]);
          const media: MediaFile = {
            type: item.type,
            url: item.url,
            data: item.data,
            mimeType: item.mimeType,
            name: item.name,
            isFacade:
              item.targetSection === 'cover' ||
              item.role === 'facade' ||
              item.editorialRoles?.includes('facade'),
            accessionId: item.id,
            accessionCode: item.accessionCode,
            ...(item.targetSection ? { targetSection: item.targetSection } : {}),
            ...(typeof item.targetPlateNumber === 'number'
              ? { targetPlateNumber: item.targetPlateNumber }
              : {}),
            permissions: item.permissions,
          };
          if (media.isFacade) {
            setFacadeFile(media);
          } else {
            setMediaFiles((prev) => [...prev, media]);
          }
        }}
        onRemoveMedia={(id: string) => {
          setStudioMediaItems((prev) => prev.filter((m) => m.id !== id));
          setMediaFiles((prev) => prev.filter((m) => m.accessionId !== id));
        }}
        onUpdateRole={(id: string, role: MediaRole) => {
          setStudioMediaItems((prev) =>
            prev.map((m) => (m.id === id ? { ...m, role } : m))
          );
        }}
        onUpdateItem={(id: string, patch: Partial<StudioMediaItem>) => {
          setStudioMediaItems((prev) =>
            prev.map((m) => {
              if (m.id !== id) return m;
              const updated = { ...m, ...patch };
              if (
                updated.mimeType !== 'text/uri-list' &&
                (updated.targetSection === 'cover' ||
                  updated.role === 'facade' ||
                  updated.editorialRoles?.includes('facade'))
              ) {
                setFacadeFile({
                  type: updated.type,
                  url: updated.url,
                  data: updated.data,
                  mimeType: updated.mimeType,
                  name: updated.name,
                  isFacade: true,
                  targetSection: 'cover',
                  accessionId: updated.id,
                });
              }
              return updated;
            })
          );
        }}
        collectiveThesis={input}
        onChangeCollectiveThesis={(val) => setInput(val)}
        onSaveTouchpointToCabinet={(item) => {
          if (!item.touchpoint?.label) return;
          const now = Date.now();
          const starTag = formatStarTag(item.touchpoint.label);
          const desc =
            item.touchpoint.annotation ||
            item.userCommentary ||
            item.subjectContext ||
            'Saved Semiotic Touchpoint from Studio Accession & Annotation Inspector.';
          const newSpec: any = {
            id: `spec_tp_${now}`,
            ownerId: uid,
            createdAt: now,
            updatedAt: now,
            schemaVersion: 1,
            source: 'user_stated',
            approvalState: 'approved',
            visibility: 'private',
            title: item.touchpoint.label,
            name: item.touchpoint.label,
            code: `SPEC.TP.${String(now).slice(-3)}`,
            starTag,
            category:
              item.touchpoint.kind === 'material'
                ? 'Material'
                : item.touchpoint.kind === 'product'
                ? 'Garment'
                : 'Symbol',
            description: desc,
            notes: desc,
            tags: [
              item.touchpoint.kind,
              ...(item.touchpoint.pillarTags || []).map((t) => t.toLowerCase()),
            ],
            imageUrl: item.url,
            ledger: computeCryptographicLedger({
              id: `spec_tp_${now}`,
              starTag,
              title: item.touchpoint.label,
              category: item.touchpoint.kind,
              description: desc,
              timestampMs: now,
            }),
            provenanceNote: item.touchpoint.sourceUrl || 'Studio Semiotic Touchpoint',
          };
          saveLocalSpecimen(uid, newSpec);
          refreshStarTagCatalog();
        }}
        wardrobeItems={wardrobeLibrary}
        cabinetSpecimens={allSpecimens}
      />
        </Suspense>
      )}

      {/* Visual Treatments Drawer (Archival tactile recipes & darkroom shaders) */}
      {isTreatmentsDrawerOpen && (
        <Suspense fallback={null}>
          <VisualTreatmentsDrawer
            isOpen={isTreatmentsDrawerOpen}
            onClose={() => setIsTreatmentsDrawerOpen(false)}
            activeTreatmentId={activeTreatment?.id || null}
            activeIntensity={treatmentIntensity}
            executionMode={treatmentExecutionMode}
            onChangeExecutionMode={setTreatmentExecutionMode}
            applicationScope={treatmentScope}
            onChangeApplicationScope={setTreatmentScope}
            selectedPlates={treatmentSelectedPlates}
            onToggleSelectedPlate={(plateNum) =>
              setTreatmentSelectedPlates((prev) =>
                prev.includes(plateNum)
                  ? prev.filter((p) => p !== plateNum)
                  : [...prev, plateNum].sort((a, b) => a - b)
              )
            }
            onSelectTreatment={(recipe, intensity) => {
              setActiveTreatment(recipe);
              if (typeof intensity === 'number') setTreatmentIntensity(intensity);
            }}
            uid={uid}
          />
        </Suspense>
      )}

      {/* Continuum Drawer (Link earlier zine issues & motifs from user archive as context) */}
      {isContinuumDrawerOpen && (
        <Suspense fallback={null}>
          <ContinuumDrawer
            isOpen={isContinuumDrawerOpen}
            onClose={() => setIsContinuumDrawerOpen(false)}
            selectedZineIds={selectedContinuumIds}
            onToggleZine={(id: string) => {
              setSelectedContinuumIds((prev) =>
                prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
              );
            }}
            onSelectMotifCallback={(reference, promptSeed) => {
              setActiveConcordanceReferences((prev) =>
                prev.some((r) => r.sourceType === reference.sourceType && r.sourceId === reference.sourceId)
                  ? prev
                  : [...prev, reference]
              );
              setInput((prev) => (prev.trim() ? `${prev.trim()}\n${promptSeed}` : promptSeed));
            }}
            onRevisitInquiry={(inquiry) => {
              const seed = buildStudioSeedFromInquiry(inquiry);
              setInput(seed.promptText);
              setActiveValidatedInquiry(inquiry);
              setIsContinuumDrawerOpen(false);
            }}
            onStageBridgeParent={(zine) => {
              const payload = buildPendingContinuumBridgeFromZine(zine, { kind: 'bridged_fork' });
              setStagedContinuumBridge(payload);
              setSelectedContinuumIds((prev) =>
                prev.includes(zine.id) ? prev : [zine.id, ...prev]
              );
              if (!input.trim() && payload.suggestedPrompt) {
                setInput(payload.suggestedPrompt);
              }
              setIsContinuumDrawerOpen(false);
            }}
            uid={uid}
          />
        </Suspense>
      )}

      {/* Anchors Drawer (Inspect, replace, or unbind semantic tags) */}
      {isAnchorsDrawerOpen && (
        <Suspense fallback={null}>
          <AnchorsDrawer
            isOpen={isAnchorsDrawerOpen}
            onClose={() => setIsAnchorsDrawerOpen(false)}
            activeAnchorIds={activeAnchorIds}
            onToggleAnchor={(anchorId) => {
              setActiveAnchorIds((prev) =>
                prev.includes(anchorId)
                  ? prev.filter((id) => id !== anchorId)
                  : [...prev, anchorId]
              );
            }}
            onSetActiveAnchorIds={setActiveAnchorIds}
            onAnchorsUpdated={(updated) => setApprovedAnchors(updated)}
            uid={uid}
          />
        </Suspense>
      )}

      {/* Universal Reference Compiler & Material Reference Picker Drawer */}
      {isMaterialRefDrawerOpen && (
        <Suspense fallback={null}>
          <StudioMaterialReferenceDrawer
            isOpen={isMaterialRefDrawerOpen}
            onClose={() => setIsMaterialRefDrawerOpen(false)}
            wardrobeItems={wardrobeLibrary}
            edits={savedEditLibrary}
            activeReferences={activeMaterialReferences}
            onAddReference={(ref) =>
              setActiveMaterialReferences((prev) =>
                prev.some((r) => r.sourceType === ref.sourceType && r.sourceId === ref.sourceId)
                  ? prev
                  : [...prev, ref]
              )
            }
            onUpdateReference={(referenceId, patch) =>
              setActiveMaterialReferences((prev) =>
                prev.map((r) => (r.referenceId === referenceId ? { ...r, ...patch } : r))
              )
            }
            onRemoveReference={(referenceId) =>
              setActiveMaterialReferences((prev) =>
                prev.filter((r) => r.referenceId !== referenceId)
              )
            }
            concordanceLibrary={concordanceLibrary}
            concordanceReferences={activeConcordanceReferences}
            onAddConcordanceRef={(ref) =>
              setActiveConcordanceReferences((prev) =>
                prev.some((r) => r.sourceType === ref.sourceType && r.sourceId === ref.sourceId)
                  ? prev
                  : [...prev, ref]
              )
            }
            onUpdateConcordanceRef={(referenceId, patch) =>
              setActiveConcordanceReferences((prev) =>
                prev.map((r) => (r.referenceId === referenceId ? { ...r, ...patch } : r))
              )
            }
            onRemoveConcordanceRef={(referenceId) => {
              setActiveConcordanceReferences((prev) => prev.filter((r) => r.referenceId !== referenceId));
              setActiveMaterialReferences((prev) => prev.filter((r) => r.referenceId !== referenceId));
            }}
            onInsertAliasIntoPrompt={(aliasToken) =>
              setInput((prev) =>
                prev.includes(aliasToken)
                  ? prev
                  : prev.trim()
                  ? `${prev.trim()} ${aliasToken} `
                  : `${aliasToken} `
              )
            }
          />
        </Suspense>
      )}

      {/* Pre-Flight Context Receipt Modal (Inspect entire creative brief before binding) */}
      {isReceiptOpen && (
        <Suspense fallback={null}>
          <ContextReceiptModal
            isOpen={isReceiptOpen}
            onClose={() => setIsReceiptOpen(false)}
            brief={brief}
            activeTreatment={activeTreatment}
            studioConfig={compiledSession.config}
            preflight={compiledSession.preflight}
            activeProofCode={activeApprovedProofCode}
            activeProofLabel={activeTasteVersion?.label || null}
            pocketGrantLabels={resolvedStudioRefs.resolvedReferenceBindings.filter(b => b.pocketSource && b.influenceStrength > 0 && !rawModeActive).map(b => b.objectName)}
            concordanceManifest={compiledConcordance.manifest}
            editorialThesis={compiledEditorialThesis}
            onRemoveConcordanceRef={(referenceId) => {
              setActiveConcordanceReferences((prev) => prev.filter((r) => r.referenceId !== referenceId));
              setActiveMaterialReferences((prev) => prev.filter((r) => r.referenceId !== referenceId));
            }}
            onProceedToBind={() => {
              setIsReceiptOpen(false);
              handleRequestLift();
            }}
          />
        </Suspense>
      )}

      {/* Shared Editorial Checkpoint: Action-Specific Generation Release */}
      {pendingLiftCheckpoint && (
        <Suspense fallback={null}>
          <EditorialCheckpointModal
            spec={pendingLiftCheckpoint}
            isBusy={isThinking}
            onCancel={() => setPendingLiftCheckpoint(null)}
            onConfirm={(spec) => {
              const op = recordAuthorizedOperation({
                spec,
                subjectLabel: input.trim().slice(0, 64) || 'Studio Composition',
              });
              setPendingLiftCheckpoint(null);
              reconcileOperationResult(op.id, {
                status: 'completed',
                actualResultSummary: `Dispatched Studio Lift (${effortMode}${
                  activeApprovedProofCode ? `, proof ${activeApprovedProofCode}` : ''
                }).`,
              });
              if (activeValidatedInquiry) {
                const updatedInquiry = attachReceiptToInquiryRecord(activeValidatedInquiry, op.id);
                upsertLocalValidatedInquiry(updatedInquiry, uid);
                setActiveValidatedInquiry(updatedInquiry);
              }
              handleSubmit();
            }}
          />
        </Suspense>
      )}

      {/* Phase P2: 8-Stage Inquiry-to-Knowledge Lifecycle Workbench */}
      {isInquiryWorkbenchOpen && (
        <Suspense fallback={null}>
          <InquiryWorkbenchModal
            isOpen={isInquiryWorkbenchOpen}
            onClose={() => setIsInquiryWorkbenchOpen(false)}
            uid={uid}
            initialThought={input}
            profile={profile}
            onSeedStudioFromInquiry={({ record, promptText }) => {
              setInput(promptText);
              setActiveValidatedInquiry(record);
            }}
            onLaunchScryQuery={(queryText) => {
              onOpenScry?.(queryText);
            }}
            onInquiriesUpdated={(records) => {
              setValidatedInquiriesCount(records.length);
              if (activeValidatedInquiry) {
                const refreshed = records.find((r) => r.id === activeValidatedInquiry.id) || null;
                setActiveValidatedInquiry(refreshed);
              }
            }}
          />
        </Suspense>
      )}

      {/* Surface 2: Full 53-Instrument Drawer */}
      {isInstrumentDrawerOpen && (
        <Suspense fallback={null}>
          <StudioInstrumentDrawer
            isOpen={isInstrumentDrawerOpen}
            onClose={() => setIsInstrumentDrawerOpen(false)}
            config={compiledSession.config}
            mediaCount={studioMediaItems.length}
            activeTreatmentName={activeTreatment?.name || null}
            onToggleInstrument={handleToggleInstrumentFromDrawer}
            onOpenPanel={(panelKey) => handleOpenContextPanel(panelKey)}
          />
        </Suspense>
      )}

      {/* Surface 3: Contextual Configuration Panels */}
      {activeContextPanel && (
        <Suspense fallback={null}>
          <StudioContextPanel
            activePanel={activeContextPanel}
        onClose={() => setActiveContextPanel(null)}
        config={compiledSession.config}
        activeLenses={activeLenses}
        onToggleLens={(id) =>
          setActiveLenses((prev) =>
            prev.some((l) => l.id === id)
              ? prev.filter((l) => l.id !== id)
              : [
                  ...prev,
                  {
                    id,
                    weight: 0.75,
                    ...(id === 'biosemiotic' ? { mode: biosemioticMode } : {}),
                  },
                ]
          )
        }
        onUpdateLensWeight={(id, weight) =>
          setActiveLenses((prev) =>
            prev.map((l) => (l.id === id ? { ...l, weight } : l))
          )
        }
        onSetBiosemioticMode={(mode) => {
          setBiosemioticMode(mode);
          setActiveLenses((prev) =>
            prev.some((l) => l.id === 'biosemiotic')
              ? prev.map((l) => (l.id === 'biosemiotic' ? { ...l, mode } : l))
              : [...prev, { id: 'biosemiotic', weight: 0.75, mode }]
          );
        }}
        onSetGroundingEnabled={handleSetSearchGrounding}
        onToggleGroundingSource={(source) =>
          setGroundingSources((prev) => {
            if (source === 'combined') return ['combined'];
            const cleaned = prev.filter((s) => s !== 'combined');
            if (cleaned.includes(source)) {
              const next = cleaned.filter((s) => s !== source);
              return next.length > 0 ? next : ['library'];
            }
            return [...cleaned, source];
          })
        }
        onSetResearchDepth={setResearchDepth}
        onSetRequireCitations={setRequireCitations}
        onSetUseMaps={setUseMaps}
        specimens={allSpecimens}
        selectedSpecimenIds={selectedSpecimenIds}
        onToggleSpecimen={(id) =>
          setSelectedSpecimenIds((prev) =>
            prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
          )
        }
        tailorScope={{
          prose: tailorGuideState.applyToText,
          spark: tailorGuideState.applyToSuggestions,
          plates: tailorGuideState.applyToImages,
          weight: tailorGuideState.weight,
          semioticCulturalCurrency: tailorGuideState.semioticCulturalCurrency,
          semioticGuidanceCue: tailorGuideState.semioticGuidanceCue,
        }}
        brandLikeness={{
          enabled: !rawModeActive && tailorGuideState.applyBrandLikeness,
          brandName: resolvedBrandIdentity.brandName || 'STUDIO NOUS',
          brandThesis: resolvedBrandIdentity.brandThesis,
        }}
        onUpdateTailorScope={(patch) => {
          if (patch.tailorDna !== undefined) {
            updateTailorGuideState((prev) => ({ ...prev, enabled: Boolean(patch.tailorDna) }));
          }
          if (patch.prose !== undefined) {
            updateTailorGuideState((prev) => ({ ...prev, applyToText: Boolean(patch.prose) }));
          }
          if (patch.spark !== undefined) {
            updateTailorGuideState((prev) => ({ ...prev, applyToSuggestions: Boolean(patch.spark) }));
          }
          if (patch.plates !== undefined) {
            updateTailorGuideState((prev) => ({ ...prev, applyToImages: Boolean(patch.plates) }));
          }
          if (patch.weight !== undefined) {
            updateTailorGuideState((prev) => ({
              ...prev,
              weight: Math.max(0.1, Math.min(1, Number(patch.weight) || 0.5)),
            }));
          }
          if (patch.semioticCulturalCurrency !== undefined) {
            updateTailorGuideState((prev) => ({
              ...prev,
              semioticCulturalCurrency: patch.semioticCulturalCurrency!,
            }));
          }
          if (patch.semioticGuidanceCue !== undefined) {
            updateTailorGuideState((prev) => ({
              ...prev,
              semioticGuidanceCue: String(patch.semioticGuidanceCue),
            }));
          }
          if (patch.brandLikeness !== undefined) {
            updateTailorGuideState((prev) => ({
              ...prev,
              applyBrandLikeness: Boolean(patch.brandLikeness),
            }));
          }
          if (patch.linguisticSignature !== undefined) {
            setLinguisticSigEnabled(Boolean(patch.linguisticSignature));
          }
          if (patch.aestheticDossier !== undefined) {
            setAestheticDossierEnabled(Boolean(patch.aestheticDossier));
          }
          if (patch.paletteMateriality !== undefined) {
            setPaletteMaterialityEnabled(Boolean(patch.paletteMateriality));
          }
          if (patch.visualGrammar !== undefined) {
            setVisualGrammarEnabled(Boolean(patch.visualGrammar));
          }
        }}
        idiolectSignature={idiolectSignature}
        onOpenTailor={onOpenTailor}
        onOpenDossier={onOpenDossier}
        availableTones={availableToneTags}
        onSetOutputType={setOutputType}
        onSetTone={setSelectedTone}
        onSetDriftLevel={setDriftLevel}
        protocolPresets={protocolPresets}
        onApplyPreset={handleApplyProtocolPreset}
        onSavePreset={(name) => {
          const created: StudioProtocolPreset = {
            id: `preset_${Date.now()}`,
            name,
            subtitle: `${effortMode.toUpperCase()} · ${outputType} · ${activeLenses.length} lenses`,
            isBuiltin: false,
            config: compiledSession.config.studio,
            updatedAt: Date.now(),
          };
          setProtocolPresets(saveLocalProtocolPreset(created, uid));
          setProtocolPresetId(created.id);
        }}
        onDeletePreset={(id) => {
          setProtocolPresets(deleteLocalProtocolPreset(id, uid));
          if (protocolPresetId === id) setProtocolPresetId(null);
        }}
        onOpenDrafts={() => {
          fetchCompleteDrafts(uid).then(drafts => setSavedDrafts(drafts.filter(draft => draft.id !== 'worktable_active'))).catch(error => setSaveDraftFeedback(error.message));
          setIsDraftsModalOpen(true);
        }}
        onSetPrivacy={setPrivacyLevel}
        onSetMemoryWriteback={setMemoryWriteback}
        onSetPublishApprovalRequired={setPublishApprovalRequired}
        onToggleRawMode={() => setRawModeActive((prev) => !prev)}
        onResetSession={handleClearInput}
        onCaptureImageFile={(file) => handleFileUpload(file, false)}
      />
        </Suspense>
      )}

      {/* Unified Pocket (♡) & Open Desk (♧) Reference Drawer */}
      {isPocketPickerOpen && (
        <Suspense fallback={null}>
          <PocketReferencePicker
            isOpen={isPocketPickerOpen}
            onClose={() => setIsPocketPickerOpen(false)}
            initialTab={referencePickerInitialTab}
            activeBoundSourceIds={[
              ...activeReferenceBindings.map((b) => b.sourceObjectId),
              ...activeConcordanceReferences.map((r) => r.sourceId),
            ]}
            onBindReference={(binding) => {
              setActiveReferenceBindings((prev) => [
                ...prev.filter((b) => b.sourceObjectId !== binding.sourceObjectId),
                binding,
              ]);
            }}
            onBindUniversalReference={(ref) => {
              setActiveConcordanceReferences((prev) =>
                prev.some((r) => r.sourceId === ref.sourceId && r.sourceType === ref.sourceType)
                  ? prev
                  : [...prev, ref]
              );
              setConcordanceRefreshTick((t) => t + 1);
            }}
            onRemoveActiveBinding={(sourceObjectId) => {
              setActiveReferenceBindings((prev) =>
                prev.filter((b) => b.sourceObjectId !== sourceObjectId)
              );
              setActiveConcordanceReferences((prev) =>
                prev.filter((r) => r.sourceId !== sourceObjectId)
              );
            }}
            userId={uid}
          />
        </Suspense>
      )}

      {/* Scribe & Saved Drafts Panel */}
      {isDraftsModalOpen && (() => {
        const activeMediaSummary = inspectScribeDraftMedia(activeDraft);
        const activeRefsCount = activeAnchorIds.length + selectedContinuumIds.length + activeReferenceBindings.length;
        const normalizedScribeQuery = scribeSearchQuery.trim().toLowerCase();
        const filteredScribeDrafts = normalizedScribeQuery
          ? savedDrafts.filter((d) =>
              `${d.title || ''} ${d.input || ''} ${d.tone || ''}`.toLowerCase().includes(normalizedScribeQuery)
            )
          : savedDrafts;

        return (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
            <div
              data-testid="studio-scribe-panel"
              className="bg-[#FAF8F5] dark:bg-stone-900 border border-nous-border rounded-3xl max-w-3xl w-full p-5 sm:p-8 space-y-6 shadow-2xl overflow-y-auto max-h-[90vh]"
            >
              <div className="flex items-start justify-between gap-4 border-b border-nous-border/80 pb-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Feather size={16} className="text-[#109E6C]" />
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#0D7A53] dark:text-emerald-400">
                      STUDIO SCRIBE // DRAFTS &amp; BASELINE TEMPLATES
                    </span>
                  </div>
                  <h2 className="font-serif italic text-2xl sm:text-3xl text-nous-text">
                    Scribe &amp; Saved Drafts
                  </h2>
                  <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                    Hold quick notes, images, video, audio, and references privately until you are ready to compose a full edition.
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close Scribe drafts panel"
                  onClick={() => setIsDraftsModalOpen(false)}
                  className="p-2 rounded-full border border-nous-border text-nous-subtle hover:text-nous-text cursor-pointer shrink-0"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Active Scribe Desk Capture Card */}
              <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-stone-800/80 border border-nous-border space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle font-bold">
                    ACTIVE STUDIO DESK
                  </span>
                  <span className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-400 font-semibold">
                    {formatScribeCountsLabel(activeMediaSummary.counts, activeRefsCount)}
                  </span>
                </div>

                {activeMediaSummary.items.length > 0 && (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {activeMediaSummary.items.slice(0, 6).map((asset) => (
                      <div
                        key={asset.key}
                        className="w-14 h-14 rounded-xl border border-nous-border bg-nous-panel overflow-hidden shrink-0 flex flex-col items-center justify-center text-nous-subtle"
                        title={asset.name}
                      >
                        {asset.kind === 'image' && asset.url ? (
                          <img
                            src={asset.url}
                            alt={asset.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : asset.kind === 'video' ? (
                          <>
                            <Film size={15} className="text-[#0D7A53]" />
                            <span className="font-mono text-[8px] uppercase mt-0.5">Video</span>
                          </>
                        ) : asset.kind === 'audio' ? (
                          <>
                            <Headphones size={15} className="text-[#0D7A53]" />
                            <span className="font-mono text-[8px] uppercase mt-0.5">Audio</span>
                          </>
                        ) : (
                          <>
                            <FileText size={15} className="text-[#0D7A53]" />
                            <span className="font-mono text-[8px] uppercase mt-0.5">Doc</span>
                          </>
                        )}
                      </div>
                    ))}
                    {activeMediaSummary.items.length > 6 && (
                      <span className="px-2.5 py-1 rounded-lg bg-nous-panel border border-nous-border font-mono text-[10px] text-nous-subtle shrink-0">
                        +{activeMediaSummary.items.length - 6}
                      </span>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <FastStudioTextInput
                    ref={draftTitleFieldRef}
                    type="text"
                    value={draftTitleInput}
                    onCommit={(nextVal) => setDraftTitleInput(nextVal)}
                    placeholder="Scribe title (e.g. Frosted glass study, voice note)..."
                    className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl bg-nous-panel border border-nous-border font-serif italic text-sm text-nous-text focus:outline-none focus:border-[#109E6C]"
                  />
                  <button
                    type="button"
                    data-testid="scribe-modal-save-btn"
                    onClick={() => handleSaveCurrentDraft()}
                    className="min-h-[38px] px-4 py-2 rounded-xl bg-[#141413] dark:bg-white text-white dark:text-black font-mono text-[10px] font-bold uppercase tracking-wider hover:bg-[#109E6C] dark:hover:bg-[#109E6C] dark:hover:text-white transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Feather size={12} />
                    <span>Scribe Desk</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleClearInput}
                    className="min-h-[38px] px-3.5 py-2 rounded-xl border border-dashed border-red-400/80 text-red-600 dark:text-red-400 font-mono text-[9.5px] font-bold uppercase tracking-wider hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw size={11} />
                    <span>New Blank Note</span>
                  </button>
                </div>

                {saveDraftFeedback && (
                  <p role="status" className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-400">
                    {saveDraftFeedback}
                  </p>
                )}
              </div>

              {/* Scribed User Drafts */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-nous-text font-bold">
                    SCRIBED DRAFTS ({savedDrafts.length})
                  </span>
                  <span className="font-mono text-[9px] text-nous-subtle">
                    Preserves text, images, video, audio &amp; references · Opens only when chosen
                  </span>
                </div>

                {savedDrafts.length >= 2 && (
                  <div className="relative">
                    <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-nous-subtle pointer-events-none" />
                    <FastStudioTextInput
                      type="search"
                      value={scribeSearchQuery}
                      onCommit={(nextVal) => setScribeSearchQuery(nextVal)}
                      debounceMs={100}
                      placeholder="Filter scribed notes..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white dark:bg-stone-800 border border-nous-border text-xs font-sans text-nous-text placeholder:text-nous-subtle focus:outline-none focus:border-[#109E6C]"
                    />
                  </div>
                )}

                {savedDrafts.length === 0 ? (
                  <div className="p-6 rounded-2xl border border-dashed border-nous-border bg-white/50 dark:bg-stone-800/40 text-center space-y-1.5">
                    <p className="font-serif italic text-sm text-nous-text">
                      Nothing scribed yet.
                    </p>
                    <p className="font-sans text-xs text-nous-subtle max-w-md mx-auto leading-relaxed">
                      Tap Scribe on the Studio desk anytime to hold quick thoughts, images, video, or audio clips until you are ready to compose them into a full edition.
                    </p>
                  </div>
                ) : filteredScribeDrafts.length === 0 ? (
                  <div className="p-5 rounded-2xl border border-dashed border-nous-border text-center font-sans text-xs text-nous-subtle">
                    No scribed drafts match “{scribeSearchQuery}”.
                  </div>
                ) : (
                  <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                    {filteredScribeDrafts.map((d) => {
                      const mediaSummary = inspectScribeDraftMedia(d);
                      const refsTotal =
                        (d.activeAnchorIds?.length || 0) +
                        (d.selectedContinuumIds?.length || 0) +
                        (d.activeReferenceBindings?.length || 0);
                      const savedDateLabel = d.updatedAt
                        ? new Date(d.updatedAt).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                          })
                        : 'Saved';

                      return (
                        <article
                          key={d.id}
                          data-testid="scribed-draft-card"
                          className="p-4 rounded-2xl bg-white dark:bg-stone-800 border border-nous-border hover:border-nous-text/35 space-y-3 transition-colors"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <h4 className="font-serif italic text-lg text-nous-text leading-snug truncate">
                                  {d.title}
                                </h4>
                                <span className="font-mono text-[9px] px-2 py-0.5 rounded-md bg-nous-panel border border-nous-border/70 text-nous-subtle uppercase tracking-wider">
                                  {d.tone || 'Draft'}
                                </span>
                                <span className="font-mono text-[9px] text-nous-subtle tabular-nums">
                                  {savedDateLabel}
                                </span>
                              </div>
                              <p className="font-serif italic text-xs text-nous-subtle line-clamp-2 leading-relaxed">
                                {d.input?.trim() || 'Media-only scribed note — open in Studio to add narrative direction.'}
                              </p>
                              <div className="font-mono text-[9.5px] text-[#0D7A53] dark:text-emerald-400">
                                {formatScribeCountsLabel(mediaSummary.counts, refsTotal)}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleRestoreDraft(d)}
                                className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#109E6C] text-white font-mono text-[9.5px] font-bold uppercase tracking-wider hover:bg-[#0D7A53] transition-colors cursor-pointer whitespace-nowrap"
                              >
                                Open in Studio →
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteDraft(d.id)}
                                title="Delete scribed draft"
                                aria-label={`Delete ${d.title}`}
                                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl border border-nous-border text-nous-subtle hover:text-red-600 hover:border-red-300 transition-colors cursor-pointer"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>

                          {mediaSummary.items.length > 0 && (
                            <div className="flex items-center gap-2 overflow-x-auto pt-2 border-t border-nous-border/50">
                              {mediaSummary.items.slice(0, 4).map((asset) => (
                                <div
                                  key={asset.key}
                                  className="h-12 min-w-[3rem] max-w-[10rem] rounded-xl border border-nous-border/80 bg-nous-panel overflow-hidden shrink-0 flex items-center gap-1.5"
                                  title={asset.name}
                                >
                                  {asset.kind === 'image' && asset.url ? (
                                    <img
                                      src={asset.url}
                                      alt={asset.name}
                                      referrerPolicy="no-referrer"
                                      className="w-12 h-12 object-cover"
                                    />
                                  ) : (
                                    <div className="px-2.5 py-1.5 flex items-center gap-1.5 text-nous-text">
                                      {asset.kind === 'video' ? (
                                        <Film size={13} className="text-[#0D7A53] shrink-0" />
                                      ) : asset.kind === 'audio' ? (
                                        <Headphones size={13} className="text-[#0D7A53] shrink-0" />
                                      ) : (
                                        <FileText size={13} className="text-[#0D7A53] shrink-0" />
                                      )}
                                      <span className="font-mono text-[9px] truncate max-w-[6.5rem]">
                                        {asset.name}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              ))}
                              {mediaSummary.items.length > 4 && (
                                <span className="px-2.5 py-1 rounded-lg bg-nous-panel border border-nous-border font-mono text-[9.5px] text-nous-subtle shrink-0">
                                  +{mediaSummary.items.length - 4} more
                                </span>
                              )}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Baseline Issue Templates (At most 3) */}
              <div className="space-y-3 pt-3 border-t border-nous-border/80">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-nous-text font-bold">
                    OPTIONAL BASELINE TEMPLATES ({SEED_ZINES.length})
                  </span>
                  <span className="font-mono text-[9px] text-nous-subtle">
                    Unselected by default · Choose one to seed
                  </span>
                </div>

                <div className="grid sm:grid-cols-3 gap-3">
                  {SEED_ZINES.slice(0, 3).map((tpl) => (
                    <div
                      key={tpl.id}
                      className="p-3.5 rounded-2xl bg-white dark:bg-stone-800 border border-nous-border flex flex-col justify-between space-y-2.5"
                    >
                      <div className="space-y-1.5">
                        {tpl.coverImageUrl && (
                          <img
                            src={tpl.coverImageUrl}
                            alt={tpl.title}
                            className="w-full h-20 rounded-lg object-cover border border-nous-border"
                          />
                        )}
                        <h5 className="font-serif italic text-sm text-nous-text font-bold leading-tight">
                          {tpl.title}
                        </h5>
                        <p className="font-mono text-[8.5px] text-[#0D7A53] uppercase tracking-wider">
                          {tpl.tone} · {tpl.content?.pages?.length || 0} Plates
                        </p>
                        <p className="font-serif italic text-[11px] text-nous-subtle line-clamp-2">
                          {tpl.content?.culturalContext || tpl.title}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleLoadBaselineTemplate(tpl)}
                        className="w-full py-1.5 rounded-xl border border-nous-border bg-nous-panel hover:bg-[#109E6C] hover:text-white font-mono text-[9px] font-bold uppercase tracking-wider text-nous-text transition-colors cursor-pointer"
                      >
                        Use As Template
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {isLinkModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-[#FAF8F5] dark:bg-stone-900 border border-nous-border rounded-3xl max-w-md w-full p-6 sm:p-8 space-y-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-nous-border pb-4">
              <div className="flex items-center gap-2">
                <Globe size={18} className="text-[#109E6C]" />
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-[#0D7A53]">
                  ACCESSION // ONLINE REFERENCE LINK
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsLinkModalOpen(false)}
                className="text-nous-subtle hover:text-nous-text p-1"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-4">
              <label className="block font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-subtle">
                ENTER WEB URL / OPENGRAPH REFERENCE
              </label>
              <FastStudioTextInput
                ref={linkInputFieldRef}
                type="url"
                value={linkInputVal}
                debounceMs={100}
                onLiveChange={() => {
                  if (linkModalError) setLinkModalError(null);
                }}
                onCommit={(nextVal) => {
                  setLinkInputVal(nextVal);
                }}
                onEnterKey={(latestVal) => {
                  handleSubmitReferenceUrl(latestVal);
                }}
                placeholder="https://example.com/exhibit or image.png"
                autoFocus
                className="w-full rounded-xl bg-white dark:bg-stone-800 border border-nous-border p-3.5 font-serif text-base text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
              {linkModalError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 space-y-2"
                >
                  <p className="font-mono text-[11px] leading-relaxed text-rose-700 dark:text-rose-300">
                    {linkModalError}
                  </p>
                  <button
                    type="button"
                    disabled={isResolvingLink}
                    onClick={() => {
                      const latest = linkInputFieldRef.current?.flush() ?? linkInputVal;
                      if (latest.trim()) handleSubmitReferenceUrl(latest, { allowUnfetchedFallback: true });
                    }}
                    className="font-mono text-[9.5px] uppercase tracking-wider font-semibold text-rose-700 dark:text-rose-300 underline hover:opacity-80 cursor-pointer"
                  >
                    Pin URL without preview instead →
                  </button>
                </div>
              )}
              <p className="font-serif italic text-xs text-nous-subtle">
                Mimi will extract OpenGraph metadata, preview imagery, title, and domain coordinates to pin the reference into your Accession Pile.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsLinkModalOpen(false)}
                className="px-4 py-2 rounded-full border border-nous-border font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle hover:text-nous-text"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const latest = linkInputFieldRef.current?.flush() ?? linkInputVal;
                  handleSubmitReferenceUrl(latest);
                }}
                disabled={isResolvingLink}
                className="px-6 py-2 rounded-full bg-[#109E6C] text-white font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] hover:bg-[#0D7A53] disabled:opacity-50 flex items-center gap-2 cursor-pointer"
              >
                {isResolvingLink ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                <span>{isResolvingLink ? 'RESOLVING...' : 'PIN REFERENCE'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ASCENSION VISUAL REFERENCE DRAWER MODAL (@ Visual Asset Linking) */}
      {isAscensionDrawerOpen && (
        <Suspense fallback={null}>
          <AscensionDrawerModal
            isOpen={isAscensionDrawerOpen}
            onClose={() => setIsAscensionDrawerOpen(false)}
            uid={uid}
            destination="zine_image_plate"
            translationMode="translation"
            onSelectionsChange={(nextSelections) => {
              setAscensionSelections(nextSelections);
            }}
          />
        </Suspense>
      )}

      {/* OPTIONAL ADVANCED APERTURE INTAKE MODAL */}
      {isUniversalAttachmentOpen && (
        <Suspense fallback={null}>
          <UniversalAttachmentDrawer
            isOpen={isUniversalAttachmentOpen}
            onClose={() => setIsUniversalAttachmentOpen(false)}
            chamber="journal"
            onFileUpload={handleUniversalFileUpload}
            onOpenLinkModal={handleOpenLinkModal}
            onOpenLibrary={() => setIsMediaDrawerOpen(true)}
            onOpenVoiceRecorder={() => setIsVoiceRecorderOpen(true)}
            onOpenCameraCapture={() => setActiveContextPanel('camera')}
          />
        </Suspense>
      )}

      {/* MIO CONSENT & APPROVAL GATEWAY MODAL */}
      {isMioGatewayOpen && (
        <Suspense fallback={null}>
          <MioApprovalGatewayModal
            isOpen={isMioGatewayOpen}
            onClose={() => setIsMioGatewayOpen(false)}
          />
        </Suspense>
      )}

      {/* WHY THIS? EVIDENCE INSPECTION DRAWER */}
      {Boolean(studioSuggestions.inspectingTarget) && (
        <Suspense fallback={null}>
          <SuggestionEvidenceDrawer
            ownerId={studioSuggestions.ownerId}
            isOpen={Boolean(studioSuggestions.inspectingTarget)}
            observation={studioSuggestions.inspectingTarget?.observation}
            suggestion={studioSuggestions.inspectingTarget?.suggestion}
            mios={studioSuggestions.workspaceData.mios}
            pocketItems={studioSuggestions.workspaceData.pocketItems}
            zines={studioSuggestions.workspaceData.zines}
            tasteNodes={studioSuggestions.workspaceData.tasteNodes}
            onClose={studioSuggestions.closeEvidenceDrawer}
            onExploreInScry={
              studioSuggestions.inspectingTarget?.suggestion
                ? () => studioSuggestions.exploreSuggestionInScry(studioSuggestions.inspectingTarget!.suggestion!)
                : undefined
            }
            onFeedback={
              studioSuggestions.inspectingTarget?.suggestion
                ? (action, details) => {
                    void studioSuggestions.submitFeedback({
                      suggestion: studioSuggestions.inspectingTarget!.suggestion!,
                      action,
                      correctedText: details?.correctedText,
                      correctedScope: details?.correctedScope,
                      note: details?.note,
                    });
                  }
                : undefined
            }
          />
        </Suspense>
      )}

      {/* MIO PROVENANCE TRACER MODAL */}
      {isMioTracerOpen && (
        <Suspense fallback={null}>
          <MioProvenanceTracerModal
            isOpen={isMioTracerOpen}
            onClose={() => setIsMioTracerOpen(false)}
            artifactId={selectedTraceArtifactId}
          />
        </Suspense>
      )}

      {/* SPECIMEN REFERENCE INSPECTOR MODAL (Opens immediately on attach or chip click) */}
      {Boolean(activeInspectedReferenceData) && (
        <Suspense fallback={null}>
          <SpecimenReferenceInspectorModal
            isOpen={Boolean(activeInspectedReferenceData)}
            mode="studio"
            reference={activeInspectedReferenceData}
            onClose={() => setInspectingReferenceId(null)}
            onSave={handleSaveInspectedReference}
            onRemove={handleRemoveInspectedReference}
          />
        </Suspense>
      )}

      <input
        type="file"
        ref={mediaInputRef}
        accept={STUDIO_APERTURE_ACCEPT_TYPES}
        multiple
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          if (files.length > 0) {
            ingestFilesThroughAperture(files, 'native_picker', false);
          }
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        type="file"
        ref={facadeInputRef}
        accept="image/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFileUpload(f, true);
        }}
        className="hidden"
      />
      <input
        type="file"
        ref={audioInputRef}
        accept="audio/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleAudioFileTranscribe(f);
        }}
        className="hidden"
      />
    </ChamberInterior>
  );
};
