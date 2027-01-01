import { ChamberInterior } from './ChamberInterior';
import { restoreCustomFonts } from '../services/accountTypography';
import React, { useState, useRef, useMemo, useEffect } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import {
  ARCHIVAL_EASE,
  TAILOR_CARD_HOVER,
  TAILOR_CARD_REST_SHADOW,
  TAILOR_CARD_TAP,
  TAILOR_LAYOUT_SPRING,
  TAILOR_REORDER_TRANSITION,
  TAILOR_ROW_HOVER,
  TAILOR_SPRING,
} from './EditorialPlateMotion';
import { TailorAttributeModal } from './tailor/TailorAttributeModal';
import { CompositionSubjectSection } from './tailor/CompositionSubjectSection';
import { normalizeCompositionSubject } from '../utils/preGenPromptAutocomplete';
import { TailorGridSearchInput } from './tailor/TailorGridSearchInput';
import { TailorCardOrderControls, TailorGridSortBar } from './tailor/TailorGridSortBar';
import {
  TailorCategoryFilterPills,
  type TailorCardCategory,
} from './tailor/TailorCategoryFilterPills';
import { TailorMultiSelectFilterBar } from './tailor/TailorMultiSelectFilterBar';
import {
  extractFacetOptions,
  matchesSelectedFacets,
  toggleFacetSelection,
  type TailorFacetMatchMode,
} from '../utils/tailorFacetFilter';
import { TailorCardAccordionDrawer } from './tailor/TailorCardAccordionDrawer';
import { TailorCardActionBar } from './tailor/TailorCardActionBar';
import { TailorResonanceBadge } from './tailor/TailorResonanceBadge';
import { TailorResonanceTagBar } from './tailor/TailorResonanceTagBar';
import { TailorCardSelectCheckbox, TailorExportMenu } from './tailor/TailorExportMenu';
import { TailorTouchpointBadge } from './tailor/TailorTouchpointBadge';
import {
  toggleSelectedCardId,
  type TailorExportProfileRecord,
} from '../utils/tailorProfileExport';
import {
  countResonanceTags,
  matchesResonanceTags,
  resolveResonanceTags,
  toggleResonanceTag,
  type TailorResonanceTagId,
} from '../utils/tailorResonanceTags';
import { scoreProofVersionResonance } from '../utils/tailorResonance';
import {
  handleTailorTiltPointerLeave,
  handleTailorTiltPointerMove,
} from '../utils/tailorParallaxTilt';
import {
  buildClonedProfileName,
  buildProfileDnaPayload,
  exportProfileDnaJson,
} from '../utils/tailorProfileActions';
import { matchesTailorQuery } from '../utils/tailorGridSearch';
import {
  collectCardTouchpoints,
  matchLinkedJournalTouchpoints,
} from '../utils/tailorTouchpoints';
import {
  applyCardOrder,
  hasCustomCardOrder,
  loadTailorGridOrder,
  moveCardById,
  saveTailorGridOrder,
  sortCardIdsByDate,
  sortCardIdsByLabel,
  sortCardIdsByScore,
  sortCardIdsByTouchpoints,
  type TailorGridSortMode,
} from '../utils/tailorGridOrder';
import {
  BrandDossierResult,
  CelestialProfile,
  CommencerAnalysisResult,
  CommencerGridSlot,
  CommencerSlotRole,
  ResearchFinding,
  StyleDNA,
  TailorAestheticDetailing,
  TailorCalibrationInput,
  TailorObservation,
  TasteProfileVersion,
  ToneTag,
  VisualDirective,
  WorktableDraft,
  ZineMetadata,
} from '../types';
import { useUser } from '../contexts/UserContext';
import { DEFAULT_CALIBRATION } from '../utils/tailorDefaults';
import { useTailorPersistence } from '../hooks/useTailorPersistence';
import { writeSavedState, type TailorDraft } from '../services/userStatePersistence';
import { EditorialPresentationControl } from './EditorialPresentationControl';
import {
  derivePresentationFromTailorCalibration,
  resolveEditorialPresentationTokens,
  saveTailorPresentationDefault,
} from '../utils/editorialPresentation';
import {
  compileStyleDna,
  createEditorialSvgDataUri,
  DEFAULT_TAILOR_DETAILING,
  DEFAULT_TAILOR_FREQUENCY,
  TONE_TAGS,
} from '../utils/zineLogic';
import {
  TAILOR_SPEC_CATEGORIES,
  TAILOR_SPEC_PRESETS,
  applyTailorSpecPreset,
  doesTailorSpecPresetMatch,
  type TailorSpecCategory,
} from '../utils/tailorSpecPresets';
import {
  hasConfiguredCelestialProfile,
  synthesizeInformedCosmicReading,
} from '../utils/celestialReadingEngine';
import { CosmicCoordinatesEditor } from './CosmicCoordinatesEditor';
import { NarrativeVoiceCalibrator } from './NarrativeVoiceCalibrator';
import { AestheticAuraAndOntologyPanel } from './tailor/AestheticAuraAndOntologyPanel';
import {
  PRIMARY_CHROMATIC_ROLES,
  compileEditorialCalibration,
} from '../utils/aestheticCorrespondenceEngine';
import {
  EPISTEMIC_LABELS,
  getOntologySource,
} from '../data/aestheticCorrespondenceOntology';
import { ChromaticThemeBuilder } from './tailor/ChromaticThemeBuilder';
import { BrandLikenessExpandedSection } from './tailor/BrandLikenessExpandedSection';
import { TailorGuidedInquiry } from './tailor/TailorGuidedInquiry';
import { TailorCompiledDossier } from './tailor/TailorCompiledDossier';
import {
  TailorLiveSpreadPreview,
  describeCalibrationDiffList,
  formatChangedAspectsPhrase,
} from './tailor/TailorLiveSpreadPreview';
import { TailorHistoryDrawer } from './tailor/TailorHistoryDrawer';
import { TailorObservationsStep } from './tailor/TailorObservationsStep';
import { TailorVoiceChoicesStep } from './tailor/TailorVoiceChoicesStep';
import { TailorPreviewApplyStep } from './tailor/TailorPreviewApplyStep';
import {
  buildDefaultReferenceNotes,
  compileHouseStyleLanes,
  computeUploadTargetIndices,
  deriveEvidenceObservations,
  isSampleCommencerSlot,
  moveRejectedColorsToUsuallyAvoid,
} from '../utils/tailorHouseStyle';
import {
  createFirestoreSafeImageDataUrl,
  normalizeUploadedImageFile,
} from '../utils/imageNormalization';
import { TailorStandAndOgPanel } from './TailorStandAndOgPanel';
import { syncProfileTasteCardToStand } from '../services/standService';
import { listCustomChromaticThemes } from '../services/chromaticThemeLibrary';
import { TasteReadingCard } from './TasteReadingCard';
import {
  buildTasteReadingSnapshot,
  resolveSharePaletteOptions,
} from '../utils/tasteReading';
import {
  applyInquiryAnswerToCalibration,
  approveDossierSection,
  compileTailorThreeRepresentations,
  generateRefineTasteInquiries,
  generateTailorInquiryQuestions,
  stripEmbeddedBrandApparatusFromIntent,
  type TailorInquiryOption,
  type TailorInquiryQuestion,
  type TailorInquiryResponseRecord,
} from '../utils/tailorInquiryEngine';
import {
  isInteractiveCardClick,
  PorcelainProvenanceDrawer,
} from './PorcelainProvenanceDrawer';
import {
  mergeExpressiveOntologyFromCommencer,
  normalizeExpressiveOntology,
} from '../utils/tailorExpressiveOntology';
import { FILM_FRAME_SPECS, createDefaultContactSheetSlots } from '../utils/contactSheetPresets';
import {
  canvasToPngBlob,
  createPngExportAsset,
  distributePngAssets,
  loadCorsSafeImage,
  sanitizePngFilename,
} from '../utils/pngExportEngine';
import {
  analyzeCommencerGrid,
  compileBrandDossier,
  discoverWithScry,
  extractImageDominantHex,
  generateZineImage,
  scrapeOpenGraphLink,
} from '../services/geminiService';
import {
  getLocalTasteVersions,
  getLocalScryFindings,
  getLocalWorktableDrafts,
  getLocalZines,
  recordLocalTasteDecision,
  saveLocalTasteVersions,
  getActiveStudioPalette,
  saveActiveStudioPalette,
} from '../services/localArchive';
import { fetchUserZines } from '../services/firebase';
import {
  extractJournalTouchpointsFromZines,
  populateCalibrationFromJournalTouchpoints,
} from '../utils/tailorJournalIntake';
import {
  consumePendingTailorLineage,
  deriveScryLineageSuggestions,
  SCRY_FINDINGS_UPDATED_EVENT,
  type ScryLineageSuggestion,
} from '../utils/scryLineageBridge';
import {
  approveProofVersion,
  compareProofVersions,
  createAnchoredProofVersion,
  createApprovedProofVersion,
  describePersistenceHonesty,
  forkDraftFromWorkingEdit,
  formatProofCode,
  resolveActiveApprovedProof,
  resolveVersionProofState,
} from '../utils/proofState';
import { describeTailorProofLifecycle } from '../utils/interiorContinuity';
import type { EditorialProofState, SavePersistenceState } from '../types';
import {
  Camera,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Eye,
  FileText,
  Grid,
  History,
  Image as ImageIcon,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Sliders,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  X,
  Palette,
  Save,
  Building2,
  BookOpen,
  Download,
  Link as LinkIcon,
  Share2,
  Code,
  ExternalLink,
  HelpCircle,
  Columns2,
  ArrowRight,
} from 'lucide-react';
import {
  PocketObjectHandoff,
  isPocketHandoffValidForOwner,
  inferTailorAxisForHandoff,
} from '../utils/interiorContinuity';

interface TailorChamberProps {
  onApplyToStudio?: (styleDna: StyleDNA) => void;
  onOpenScry?: () => void;
  incomingPocketHandoff?: PocketObjectHandoff | null;
  onClearPocketHandoff?: () => void;
}

export const CURATED_FONTS = [
  { name: 'Cormorant Garamond', category: 'Editorial Serif', url: 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,600;1,400&display=swap' },
  { name: 'Newsreader', category: 'Editorial Serif', url: 'https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,600;1,6..72,400&display=swap' },
  { name: 'Playfair Display', category: 'Display Serif', url: 'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;1,400&display=swap' },
  { name: 'Syne', category: 'High-Fashion Display', url: 'https://fonts.googleapis.com/css2?family=Syne:wght@500;700;800&display=swap' },
  { name: 'Cinzel', category: 'Monumental Serif', url: 'https://fonts.googleapis.com/css2?family=Cinzel:wght@400;600&display=swap' },
  { name: 'JetBrains Mono', category: 'Indexical Mono', url: 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&display=swap' },
  { name: 'IBM Plex Mono', category: 'Industrial Mono', url: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&display=swap' },
  { name: 'Space Grotesk', category: 'Swiss Sans', url: 'https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600&display=swap' },
  { name: 'Space Mono', category: 'Agency Mono', url: 'https://fonts.googleapis.com/css2?family=Space+Mono:ital,wght@0,400;0,700;1,400&display=swap' },
  { name: 'Libre Baskerville', category: 'Literary Serif', url: 'https://fonts.googleapis.com/css2?family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&display=swap' },
];



const COMMENCER_ROLE_OPTIONS: { value: CommencerSlotRole; label: string; short: string }[] = [
  { value: 'self_silhouette', label: 'Self / Silhouette', short: 'SILHOUETTE' },
  { value: 'space_architecture', label: 'Space / Architecture', short: 'ARCHITECTURE' },
  { value: 'object_texture', label: 'Object / Texture', short: 'TEXTURE' },
  { value: 'cinema_reference', label: 'Cinema / Reference', short: 'CINEMA' },
  { value: 'color_mood', label: 'Color / Mood', short: 'CHROMATIC' },
];

const DEFAULT_SLOT_ROLES: CommencerSlotRole[] = [
  'self_silhouette',
  'space_architecture',
  'object_texture',
  'cinema_reference',
  'color_mood',
  'self_silhouette',
  'space_architecture',
  'object_texture',
  'cinema_reference',
];

const GENERIC_COMMENCER_ROLE_TAGS = new Set([
  '',
  'specimen',
  'web reference',
  'self_silhouette',
  'space_architecture',
  'object_texture',
  'cinema_reference',
  'color_mood',
]);

function isGenericCommencerRoleTag(tag?: string): boolean {
  return GENERIC_COMMENCER_ROLE_TAGS.has((tag || '').trim().toLowerCase());
}

const IMAGE_FILE_EXTENSIONS = /\.(heic|heif|jpg|jpeg|png|webp|avif|gif|bmp|tif|tiff)$/i;

function isImageFileCandidate(file: File): boolean {
  const mime = (file.type || '').toLowerCase();
  if (mime.startsWith('image/')) return true;
  if (IMAGE_FILE_EXTENSIONS.test(file.name || '')) return true;
  // Many mobile/desktop browsers report empty or octet-stream MIME for valid photos
  if (!mime || mime === 'application/octet-stream') return true;
  return false;
}

function buildTailorObservationsFromReading(
  slots: CommencerGridSlot[],
  result: CommencerAnalysisResult,
  existingObservations: TailorObservation[] | undefined,
  calibration: TailorCalibrationInput
): TailorObservation[] {
  const existingList = Array.isArray(existingObservations) ? existingObservations : [];
  const keptById = new Map(
    existingList.filter((o) => o.status === 'kept').map((o) => [o.id, o])
  );
  const next: TailorObservation[] = [];

  for (const reading of result.slotReadings || []) {
    const slot = slots.find((s) => s.slotIndex === reading.slotIndex) || slots[reading.slotIndex];
    if (!slot?.imageUrl?.trim()) continue;
    const code = `0${slot.slotIndex + 1}A`;
    const id = `obs-frame-${code}`;
    const source: 'user' | 'sample' = isSampleCommencerSlot(slot) ? 'sample' : 'user';
    const text = (reading.observation || reading.suggestedJustification || '').trim();
    if (!text) continue;
    const priorKept = keptById.get(id);
    next.push(
      priorKept
        ? { ...priorKept, evidenceFrames: [code], source }
        : {
            id,
            text,
            evidenceFrames: [code],
            source,
            status: 'pending',
          }
    );
  }

  // Add tonal / temperature observations from the refreshed board
  const derived = deriveEvidenceObservations(slots, calibration);
  for (const obs of derived) {
    if (next.length >= 6) break;
    if (next.some((item) => item.id === obs.id || item.text.toLowerCase() === obs.text.toLowerCase())) {
      continue;
    }
    const priorKept = keptById.get(obs.id);
    next.push(priorKept || obs);
  }

  // Preserve any user-kept custom observations that weren't regenerated
  for (const kept of keptById.values()) {
    if (!next.some((item) => item.id === kept.id)) {
      next.push(kept);
    }
  }

  return next.slice(0, 8);
}

function createInitialCommencerSlots(saved?: CommencerGridSlot[]): CommencerGridSlot[] {
  if (saved && saved.some((s) => Boolean(s.imageUrl))) {
    return Array.from({ length: 9 }, (_, idx) => {
      const existing = saved.find((s) => s.slotIndex === idx);
      if (existing) {
        // Drop redundant base64 copy when imageUrl already holds a data URI to keep drafts compact
        if (
          existing.data &&
          typeof existing.imageUrl === 'string' &&
          existing.imageUrl.startsWith('data:image/')
        ) {
          return { ...existing, data: undefined };
        }
        return existing;
      }
      const defaultSpec = FILM_FRAME_SPECS[idx];
      return {
        slotIndex: idx,
        id: `contact_slot_${idx}`,
        imageUrl: defaultSpec?.svgDataUri || '',
        roleTag: defaultSpec?.roleTag || DEFAULT_SLOT_ROLES[idx] || 'object_texture',
        dominantHex: defaultSpec?.dominantHex || '#1C1917',
        visionNote: defaultSpec?.visionNote || '',
      };
    });
  }
  return createDefaultContactSheetSlots();
}

function normalizeTailorCalibration(
  raw?: Partial<TailorCalibrationInput> | null,
  fallbackFrequency?: TailorCalibrationInput['editorialFrequency'],
  fallbackCelestial?: TailorCalibrationInput['celestialProfile']
): TailorCalibrationInput {
  const safeRaw: Partial<TailorCalibrationInput> = raw && typeof raw === 'object' ? raw : {};
  const rawChromatics: Partial<TailorCalibrationInput['chromatics']> =
    safeRaw.chromatics && typeof safeRaw.chromatics === 'object' ? safeRaw.chromatics : {};
  const rawComposition: Partial<TailorCalibrationInput['composition']> =
    safeRaw.composition && typeof safeRaw.composition === 'object' ? safeRaw.composition : {};
  return {
    ...DEFAULT_CALIBRATION,
    ...safeRaw,
    visualVocabulary: Array.isArray(safeRaw.visualVocabulary)
      ? safeRaw.visualVocabulary
      : DEFAULT_CALIBRATION.visualVocabulary,
    materiality: Array.isArray(safeRaw.materiality)
      ? safeRaw.materiality
      : DEFAULT_CALIBRATION.materiality,
    culturalLineage: Array.isArray(safeRaw.culturalLineage)
      ? safeRaw.culturalLineage
      : DEFAULT_CALIBRATION.culturalLineage,
    narrativeRegister: Array.isArray(safeRaw.narrativeRegister)
      ? safeRaw.narrativeRegister
      : DEFAULT_CALIBRATION.narrativeRegister,
    creativeBoundaries: Array.isArray(safeRaw.creativeBoundaries)
      ? safeRaw.creativeBoundaries
      : DEFAULT_CALIBRATION.creativeBoundaries,
    editorialIntent:
      typeof safeRaw.editorialIntent === 'string'
        ? safeRaw.editorialIntent
        : DEFAULT_CALIBRATION.editorialIntent,
    chromatics: {
      ...DEFAULT_CALIBRATION.chromatics,
      ...rawChromatics,
      favoriteColors: Array.isArray(rawChromatics.favoriteColors)
        ? rawChromatics.favoriteColors
        : DEFAULT_CALIBRATION.chromatics.favoriteColors,
      rejectedColors: Array.isArray(rawChromatics.rejectedColors)
        ? rawChromatics.rejectedColors
        : DEFAULT_CALIBRATION.chromatics.rejectedColors,
    },
    composition: {
      ...DEFAULT_CALIBRATION.composition,
      ...rawComposition,
      ...(rawComposition.subject
        ? { subject: normalizeCompositionSubject(rawComposition.subject) }
        : {}),
    },
    detailing: safeRaw.detailing || DEFAULT_TAILOR_DETAILING,
    editorialFrequency:
      safeRaw.editorialFrequency || fallbackFrequency || DEFAULT_TAILOR_FREQUENCY,
    celestialProfile:
      safeRaw.celestialProfile !== undefined
        ? safeRaw.celestialProfile
        : fallbackCelestial !== undefined
        ? fallbackCelestial
        : DEFAULT_CALIBRATION.celestialProfile,
  };
}

export const TailorChamber: React.FC<TailorChamberProps> = ({
  onApplyToStudio,
  onOpenScry,
  incomingPocketHandoff,
  onClearPocketHandoff,
}) => {
  const { user, profile, updateProfile } = useUser();
  const uid = user?.uid || profile?.uid || 'ghost_user';

  const validPocketHandoff = isPocketHandoffValidForOwner(incomingPocketHandoff, uid)
    ? incomingPocketHandoff
    : null;
  const suggestedTailorAxis = useMemo(
    () => (validPocketHandoff ? inferTailorAxisForHandoff(validPocketHandoff) : null),
    [validPocketHandoff]
  );

  const [versions, setVersions] = useState<TasteProfileVersion[]>(() => {
    try {
      const list = getLocalTasteVersions(uid);
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  });
  const [calibration, setCalibration] = useState<TailorCalibrationInput>(() => {
    const existing = (() => {
      try {
        const list = getLocalTasteVersions(uid);
        return Array.isArray(list) ? list : [];
      } catch {
        return [];
      }
    })();
    const storedPalette = (() => {
      try {
        return getActiveStudioPalette(uid);
      } catch {
        return null;
      }
    })();
    const baseRaw = existing.length > 0 ? existing[0]?.calibration : null;
    const normalized = normalizeTailorCalibration(
      baseRaw,
      profile?.frequencyProfile,
      profile?.celestialProfile
    );
    return {
      ...normalized,
      narrativeRegister:
        Array.isArray(storedPalette) && storedPalette.length > 0
          ? (storedPalette as any)
          : normalized.narrativeRegister,
    };
  });

  // Active studio palette synchronization runs after persistTailor hydration (below) so
  // mounting Tailor never overwrites a saved cloud/IndexedDB palette with mount defaults.

  // Commencer 3x3 Contact Sheet state
  const [commencerSlots, setCommencerSlots] = useState<CommencerGridSlot[]>(() =>
    createInitialCommencerSlots(calibration.commencerSlots || (() => {
      try { return JSON.parse(localStorage.getItem(`mimi_contact_sheet_saved_${uid}`) || 'null'); } catch { return null; }
    })())
  );
  const [isAnalyzingCommencer, setIsAnalyzingCommencer] = useState(false);
  const [isUploadingCommencer, setIsUploadingCommencer] = useState(false);
  const [draftingCommencerSlotIndex, setDraftingCommencerSlotIndex] = useState<number | null>(null);
  const [specCategoryFilter, setSpecCategoryFilter] = useState<TailorSpecCategory>('all');
  const [commencerResult, setCommencerResult] = useState<CommencerAnalysisResult | null>(null);
  const [commencerFeedback, setCommencerFeedback] = useState<{
    kind: 'error' | 'success' | 'info';
    message: string;
  } | null>(null);
  const [preAnalysisSnapshot, setPreAnalysisSnapshot] = useState<{
    calibration: TailorCalibrationInput;
    slots: CommencerGridSlot[];
  } | null>(null);
  const [activeSlotUploadIndex, setActiveSlotUploadIndex] = useState<number | null>(null);
  const activeSlotUploadIndexRef = useRef<number | null>(null);
  const [selectedCommencerSlotIndex, setSelectedCommencerSlotIndex] = useState<number>(0);
  const [isDraggingOverGrid, setIsDraggingOverGrid] = useState(false);
  const commencerMultiInputRef = useRef<HTMLInputElement>(null);
  const commencerSingleInputRef = useRef<HTMLInputElement>(null);
  // Commencer Personal Taste Quick-Start & Optional Contact Sheet Export state
  const [contactSheetBrandingMode, setContactSheetBrandingMode] = useState<'house' | 'mimi'>('mimi');
  const [showBoardTools, setShowBoardTools] = useState(false);
  const [referenceLinkInput, setReferenceLinkInput] = useState('');
  const [isIngestingLink, setIsIngestingLink] = useState(false);
  const [linkIngestFeedback, setLinkIngestFeedback] = useState<{
    kind: 'error' | 'success';
    message: string;
  } | null>(null);
  const [showPinterestInfoModal, setShowPinterestInfoModal] = useState(false);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [showEmbedModal, setShowEmbedModal] = useState(false);
  const [embedCopied, setEmbedCopied] = useState(false);
  const [colorPickerTargetSlotIndex, setColorPickerTargetSlotIndex] = useState<number | null>(null);
  const slotColorPickerRef = useRef<HTMLInputElement>(null);
  const [showExportConfigPanel, setShowExportConfigPanel] = useState(false);
  const [exportFrameBg, setExportFrameBg] = useState('#FFFFFF'); // #FFFFFF default for light mode contact sheet
  const [exportBorderColor, setExportBorderColor] = useState('#E4E4E7');
  const [exportGrainIntensity, setExportGrainIntensity] = useState<number>(35);
  const [previewProvenanceExpanded, setPreviewProvenanceExpanded] = useState(false);
  const [commencerAuraExpanded, setCommencerAuraExpanded] = useState(false);
  const [axis01ProvenanceExpanded, setAxis01ProvenanceExpanded] = useState(false);

  // Quick input states for tag lists
  const [newVocab, setNewVocab] = useState('');
  const [newMaterial, setNewMaterial] = useState('');
  const [newLineage, setNewLineage] = useState('');
  const [newBoundary, setNewBoundary] = useState('');
  const [newFavColor, setNewFavColor] = useState('#109E6C');
  const [newRejColor, setNewRejColor] = useState('#FF0055');
  const [newNarrativeTag, setNewNarrativeTag] = useState('');
  const [newBorrowRef, setNewBorrowRef] = useState('');
  const [newBorrowNote, setNewBorrowNote] = useState('');
  const [promptLaneTab, setPromptLaneTab] = useState<'full' | 'writing' | 'image' | 'layout'>('full');
  const [scryLineageSuggestions, setScryLineageSuggestions] = useState<ScryLineageSuggestion[]>(
    () => deriveScryLineageSuggestions(getLocalScryFindings(uid))
  );

  useEffect(() => {
    const syncFromScry = () => {
      setScryLineageSuggestions(deriveScryLineageSuggestions(getLocalScryFindings(uid)));
      const queued = consumePendingTailorLineage(uid);
      if (queued.length > 0) {
        setCalibration((prev) => {
          const existingLower = new Set(prev.culturalLineage.map((x) => x.toLowerCase()));
          const additions = queued.filter((item) => !existingLower.has(item.toLowerCase()));
          if (additions.length === 0) return prev;
          return {
            ...prev,
            culturalLineage: [...prev.culturalLineage, ...additions],
          };
        });
        setApprovalStatus('draft');
      }
    };
    syncFromScry();
    window.addEventListener(SCRY_FINDINGS_UPDATED_EVENT, syncFromScry);
    window.addEventListener('storage', syncFromScry);
    return () => {
      window.removeEventListener(SCRY_FINDINGS_UPDATED_EVENT, syncFromScry);
      window.removeEventListener('storage', syncFromScry);
    };
  }, [uid]);

  // Celestial calibration state (supports searchable Birth Chart & Manual Big Three)
  const [celestialEnabled, setCelestialEnabled] = useState<boolean>(
    hasConfiguredCelestialProfile(calibration.celestialProfile)
  );

  // Manifestation & comparison state
  const [isGenerating, setIsGenerating] = useState(false);
  const [compareMode, setCompareMode] = useState(false);
  const [showPromptPreview, setShowPromptPreview] = useState(false);
  const [approvalStatus, setApprovalStatus] = useState<'draft' | 'anchored' | 'approved' | 'applied'>(() => {
    const initialApproved = resolveActiveApprovedProof(versions);
    return initialApproved ? 'approved' : versions.length > 0 ? 'anchored' : 'draft';
  });
  const [activeProofId, setActiveProofId] = useState<string | null>(() => versions[0]?.id || null);
  const [loadedHistoricalProofCode, setLoadedHistoricalProofCode] = useState<string | null>(null);
  const [activeAxisId, setActiveAxisId] = useState<string>('tailor-commencer');
  const [isMobileProofBarCollapsed, setIsMobileProofBarCollapsed] = useState(false);
  const [savePersistenceState, setSavePersistenceState] = useState<SavePersistenceState>('saved_local');
  const [compareBaseId, setCompareBaseId] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const prefersReducedMotion = Boolean(useReducedMotion());

  useEffect(() => {
    if (!validPocketHandoff || !suggestedTailorAxis) return;
    setActiveAxisId(suggestedTailorAxis.axisId);
  }, [validPocketHandoff?.handoffId, suggestedTailorAxis?.axisId]);

  const handleStagePocketNoteToDraft = () => {
    if (!validPocketHandoff) return;
    const noteLine = `[Pocket Ref · ${validPocketHandoff.title} (${validPocketHandoff.sourcePocketId})]: ${
      validPocketHandoff.excerpt || validPocketHandoff.artifactTypeLabel
    }`;
    setCalibration((prev) => {
      const existingIntent = (prev.editorialIntent || '').trim();
      if (existingIntent.includes(validPocketHandoff.sourcePocketId)) {
        return prev;
      }
      return {
        ...prev,
        editorialIntent: existingIntent ? `${existingIntent}\n${noteLine}` : noteLine,
      };
    });
    setApprovalStatus('draft');
    setStatusBanner(
      `Staged "${validPocketHandoff.title}" into your working Tailor draft. Your approved Style DNA remains unchanged until you explicitly approve a new revision.`
    );
  };

  // Custom Brand Identity & Style Sheet states
  const [brandName, setBrandName] = useState(() => localStorage.getItem('mimi_brand_name') || 'STUDIO NOUS');
  const [brandTagline, setBrandTagline] = useState(() => localStorage.getItem('mimi_brand_tagline') || 'Architectural quietude, warm travertine, and unhurried editorial authority.');
  const [brandPrimaryHex, setBrandPrimaryHex] = useState(() => localStorage.getItem('mimi_brand_primary') || '#1C1917');
  const [brandAccentHex, setBrandAccentHex] = useState(() => localStorage.getItem('mimi_brand_accent') || '#109E6C');
  const [brandTypography, setBrandTypography] = useState(() => localStorage.getItem('mimi_brand_typography') || 'Editorial Serif & Indexical Mono');
  const [brandRules, setBrandRules] = useState(() => localStorage.getItem('mimi_brand_rules') || '01. Prioritize negative space and 3:4 medium format\n02. Exclude glossy cyberpunk neon\n03. Maintain quiet, confident restraint');

  // Apparatus Logo & Dedicated Brand Scry Engine state
  const [logoType, setLogoType] = useState<'monogram' | 'upload'>(() => {
    return (localStorage.getItem('mimi_brand_logo_type') as 'monogram' | 'upload') || 'monogram';
  });
  const [logoUrl, setLogoUrl] = useState(() => localStorage.getItem('mimi_brand_logo_url') || '');
  const [monogramText, setMonogramText] = useState(() => localStorage.getItem('mimi_brand_monogram_text') || 'SN');
  const [monogramSubtext, setMonogramSubtext] = useState(() => localStorage.getItem('mimi_brand_monogram_subtext') || 'EDITIONS');
  const [brandDossierResult, setBrandDossierResult] = useState<BrandDossierResult | null>(null);
  const [isCompilingBrandDossier, setIsCompilingBrandDossier] = useState(false);
  const logoFileInputRef = useRef<HTMLInputElement>(null);

  // Custom Fonts & Foundry State
  const [customFonts, setCustomFonts] = useState<Array<{ name: string; url: string; source: 'upload' | 'fetched' }>>(() => {
    try {
      const saved = localStorage.getItem('mimi_custom_fonts');
      return saved ? JSON.parse(saved) : [
        { name: 'Cormorant Garamond', url: 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,600;1,400&display=swap', source: 'fetched' },
        { name: 'JetBrains Mono', url: 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&display=swap', source: 'fetched' },
      ];
    } catch {
      return [];
    }
  });
  const [isFontModalOpen, setIsFontModalOpen] = useState(false);
  const fontFileInputRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    CURATED_FONTS.forEach((font) => {
      if (!document.querySelector(`link[href="${font.url}"]`)) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = font.url;
        document.head.appendChild(link);
      }
    });
    restoreCustomFonts(customFonts).catch(error => setStatusBanner(`A saved font could not load: ${error.message}`));
  }, [customFonts]);

  const handleUploadFontFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (evt) => {
      const dataUrl = evt.target?.result as string;
      const fontName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
      try {
        const fontFace = new FontFace(fontName, `url(${dataUrl})`);
        await fontFace.load();
        document.fonts.add(fontFace);
        const updated = [...customFonts, { name: fontName, url: dataUrl, source: 'upload' as const }];
        setCustomFonts(updated);
        setBrandTypography(fontName);
        setStatusBanner(`Successfully uploaded & loaded font: "${fontName}". Active on canvas.`);
      } catch (err) {
        console.warn('Font upload loading error:', err);
        setStatusBanner(`Failed to load font file ${file.name}. Ensure it is a valid .woff2, .otf, or .ttf file.`);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFetchCuratedFont = (fontName: string, cssUrl: string) => {
    if (!document.querySelector(`link[href="${cssUrl}"]`)) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = cssUrl;
      document.head.appendChild(link);
    }
    const updated = [...customFonts.filter(f => f.name !== fontName), { name: fontName, url: cssUrl, source: 'fetched' as const }];
    setCustomFonts(updated);
    setBrandTypography(fontName);
    setIsFontModalOpen(false);
    setStatusBanner(`Fetched and applied curated font: "${fontName}".`);
  };

  // Scry Brand Directives Analysis states
  const [isScryingBrand, setIsScryingBrand] = useState(false);
  const [scryBrandDirectives, setScryBrandDirectives] = useState<VisualDirective[] | null>(null);
  const [scryBrandFindings, setScryBrandFindings] = useState<ResearchFinding[] | null>(null);

  const handleUploadLogoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      let dataUrl = '';
      if ((file.type || '').toLowerCase() === 'image/svg+xml' || /\.svg$/i.test(file.name)) {
        dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(reader.error || new Error('Could not read SVG file.'));
          reader.readAsDataURL(file);
        });
      } else {
        const normalized = await normalizeUploadedImageFile(file, {
          maxEdge: 640,
          quality: 0.85,
          maxBytes: 120_000,
        });
        dataUrl = normalized.dataUrl;
      }
      if (!dataUrl) throw new Error('Image data was empty.');
      setLogoUrl(dataUrl);
      setLogoType('upload');
      setStatusBanner(`Loaded brand insignia mark: ${file.name}`);
      persistTailor
        .save({
          ...draft,
          brand: { ...draft.brand, logoType: 'upload', logoUrl: dataUrl },
        })
        .catch(() => {});
    } catch (err: any) {
      setStatusBanner(
        `Could not load brand mark "${file.name}". ${err?.message || 'Try a PNG, JPG, SVG, or WebP file.'}`
      );
    }
  };

  const handleCompileBrandDossier = async () => {
    setIsCompilingBrandDossier(true);
    try {
      const detailing = calibration.detailing || DEFAULT_TAILOR_DETAILING;
      const res = await compileBrandDossier({
        houseName: brandName,
        thesis: brandTagline,
        typographySystem: brandTypography,
        primarySwatch: brandPrimaryHex,
        accentSwatch: brandAccentHex,
        detailing,
      });
      setBrandDossierResult(res);
      setStatusBanner(`Apparatus Brand Dossier compiled for ${res.houseName}. Ready for review.`);
    } catch (err) {
      console.warn('Brand dossier compilation error:', err);
      setStatusBanner('Compiled Apparatus Brand Dossier using studio deterministic engine.');
    } finally {
      setIsCompilingBrandDossier(false);
    }
  };

  const isSignedInAccount = Boolean(user && !user.isAnonymous && !uid.startsWith('ghost_'));

  const effectiveProofState: EditorialProofState =
    approvalStatus === 'applied' || approvalStatus === 'approved'
      ? 'approved'
      : approvalStatus === 'anchored'
      ? 'anchored'
      : 'draft';

  const activeApprovedProof = useMemo(
    () => resolveActiveApprovedProof(versions),
    [versions]
  );

  const activeProofRecord = useMemo(
    () => versions.find((v) => v.id === activeProofId) || versions[0] || null,
    [versions, activeProofId]
  );

  const activeProofCode =
    effectiveProofState === 'draft'
      ? null
      : activeProofRecord?.proofCode || formatProofCode(activeProofRecord?.versionNumber);

  const markWorkingDraftForked = () => {
    const { nextProofState } = forkDraftFromWorkingEdit(effectiveProofState, activeProofId);
    setApprovalStatus(nextProofState);
    setLoadedHistoricalProofCode(null);
    setSavePersistenceState('saved_local');
  };
  const handleAnchorPlate = (plateId: string, plateTitle: string) => {
    handleSaveBrandIdentity();
    const newVersion = createAnchoredProofVersion({
      existingVersions: versions,
      ownerId: uid,
      plateId,
      plateTitle,
      calibration: effectiveCalibration,
      styleDna: compileStyleDna(calibration),
      saveState: 'saved_local',
    });
    const next = [newVersion, ...versions];
    setVersions(next);
    try { saveLocalTasteVersions(next, uid); } catch { /* Full history is retained in the vault. */ }
    persistTailor.save({ ...draft, versions: next }).catch(() => {});
    setActiveProofId(newVersion.id);
    setLoadedHistoricalProofCode(null);
    setApprovalStatus('anchored');
    setSavePersistenceState('saved_local');
    setStatusBanner(
      `Proof ${newVersion.proofCode} anchored for ${plateId} (${plateTitle}) in local archive. Approve this proof when ready for Studio generation.`
    );
  };

  const handleApproveSpecificProof = async (versionId: string) => {
    const targetSaveState: SavePersistenceState = isSignedInAccount
      ? 'saved_cloud'
      : 'saved_local';
    const { versions: nextVersions, approvedVersion } = approveProofVersion(versions, versionId, {
      saveState: targetSaveState,
    });
    if (!approvedVersion) return;

    setVersions(nextVersions);
    try { saveLocalTasteVersions(nextVersions, uid); } catch { /* Full history is retained in the vault. */ }
    await writeSavedState(uid, `tailor_version_${approvedVersion.id}`, approvedVersion, 0, true).catch(() => {});
    await persistTailor.save({ ...draft, versions: nextVersions }).catch(() => {});
    setActiveProofId(approvedVersion.id);
    setLoadedHistoricalProofCode(null);
    saveTailorPresentationDefault(
      derivePresentationFromTailorCalibration(approvedVersion.calibration),
      uid
    );
    recordLocalTasteDecision(
      {
        id: `dec_${Date.now()}`,
        ownerId: uid,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        schemaVersion: 2,
        source: 'user_stated',
        approvalState: 'approved',
        visibility: 'private',
        targetType: 'taste_version',
        targetId: approvedVersion.id,
        decision: 'approved',
        note: `Approved proof ${approvedVersion.proofCode} (${approvedVersion.label})`,
      },
      uid
    );
    if (Array.isArray(approvedVersion.calibration.narrativeRegister) && approvedVersion.calibration.narrativeRegister.length > 0) {
      saveActiveStudioPalette(approvedVersion.calibration.narrativeRegister, uid);
    }

    let syncedCloud = false;
    if (profile) {
      try {
        const nextFreq =
          approvedVersion.calibration.editorialFrequency ||
          profile.frequencyProfile ||
          DEFAULT_TAILOR_FREQUENCY;
        await updateProfile({
          ...profile,
          celestialProfile: approvedVersion.calibration.celestialProfile,
          activeStyleDna: approvedVersion.styleDna,
          frequencyProfile: {
            ...nextFreq,
            version: (profile.frequencyProfile?.version || 1) + 1,
            updatedAt: Date.now(),
          },
          tasteProfile: {
            ...profile.tasteProfile,
            inspirations: approvedVersion.calibration.visualVocabulary.join(', '),
            keywords: approvedVersion.calibration.materiality.join(', '),
          },
        });
        syncedCloud = isSignedInAccount;
      } catch {
        syncedCloud = false;
      }
    }

    const finalSaveState: SavePersistenceState = syncedCloud ? 'saved_cloud' : 'saved_local';
    setSavePersistenceState(finalSaveState);
    approvedCalibration.current = calibrationKey;
    setApprovalStatus(latestCalibrationKey.current === calibrationKey ? 'approved' : 'draft');
    setStatusBanner(
      `${approvedVersion.proofCode} approved for Studio use (${
        syncedCloud ? 'cloud synced' : 'saved in local browser archive'
      }). Prior proofs remain intact.`
    );
  };

  const handleSaveBrandIdentity = () => {
    const nextCalibration = {
      ...calibration,
      brandIdentity: {
        ...calibration.brandIdentity,
        brandName, brandThesis: brandTagline, primarySwatch: brandPrimaryHex,
        accentSwatch: brandAccentHex, typographySystem: brandTypography,
        houseRules: brandRules, logoType, logoUrl, monogramText, monogramSubtext,
      },
    };
    setCalibration(nextCalibration);
    persistTailor.save({ ...draft, calibration: nextCalibration }).catch(() => {});
  };

  const handleRunScryBrandAnalysis = async () => {
    setIsScryingBrand(true);
    try {
      const res = await discoverWithScry({
        ownerId: uid,
        query: `${brandName}: ${brandTagline}. Vocabulary: ${calibration.visualVocabulary.join(', ')}. House Rules: ${brandRules}`,
        mode: 'Direct Search',
        approvedContext: `${calibration.narrativeRegister.join(', ')} // Brand Swatches: ${brandPrimaryHex}, ${brandAccentHex}`,
      });
      setScryBrandDirectives(res.directives);
      setScryBrandFindings(res.findings);
      setStatusBanner(`Scry Brand Directives generated for ${brandName}. Review and integrate below.`);
    } catch (err) {
      console.warn('Scry brand analysis fallback:', err);
    } finally {
      setIsScryingBrand(false);
    }
  };

  const handleIntegrateScryBrandDirectives = () => {
    if (!scryBrandDirectives || scryBrandDirectives.length === 0) return;
    const directiveQuotes = scryBrandDirectives.map((d) => `[${d.category.toUpperCase()}] ${d.title}: ${d.directiveQuote}`).join('\n');
    setCalibration((prev) => ({
      ...prev,
      editorialIntent: `${prev.editorialIntent}\n\nSCRY BRAND DIRECTIVES:\n${directiveQuotes}`,
    }));
    setApprovalStatus('draft');
    setStatusBanner(`Integrated ${scryBrandDirectives.length} Scry Brand Directives into active Editorial Intent.`);
  };

  // Out-of-order generation guard
  const generationSeqRef = useRef(0);

  // Keep personal chromatics separate from Brand Likeness swatches (Studio elects Brand Likeness ON/OFF independently)
  const effectiveCalibration = useMemo(() => ({
    ...calibration,
    commencerSlots,
    brandIdentity: {
      ...calibration.brandIdentity,
      brandName, brandThesis: brandTagline, primarySwatch: brandPrimaryHex,
      accentSwatch: brandAccentHex, typographySystem: brandTypography, houseRules: brandRules,
      logoType, logoUrl, monogramText, monogramSubtext,
    },
  }), [calibration, commencerSlots, brandName, brandTagline, brandPrimaryHex, brandAccentHex,
    brandTypography, brandRules, logoType, logoUrl, monogramText, monogramSubtext]);

  const compiledDna: StyleDNA = useMemo(
    () => compileStyleDna(effectiveCalibration),
    [effectiveCalibration]
  );

  const [manifestationUrl, setManifestationUrl] = useState<string>(() =>
    versions[0]?.manifestationImageUrl ||
    createEditorialSvgDataUri(
      'TAILOR MANIFESTATION',
      'LIVING STYLE DNA · V1',
      '#FBF9F5',
      '#141413',
      '#109E6C'
    )
  );

  const draft: TailorDraft = {
    calibration: effectiveCalibration,
    brand: { brandName, brandTagline, brandPrimaryHex, brandAccentHex, brandTypography, brandRules,
      logoType, logoUrl, monogramText, monogramSubtext },
    customFonts, manifestationUrl, versions,
  };
  const persistTailor = useTailorPersistence(uid, draft, saved => {
    if (!saved || typeof saved !== 'object') return;
    const normalizedCal = normalizeTailorCalibration(
      saved.calibration,
      profile?.frequencyProfile,
      profile?.celestialProfile
    );
    setCalibration(normalizedCal);
    if (Array.isArray(normalizedCal.narrativeRegister) && normalizedCal.narrativeRegister.length > 0) {
      saveActiveStudioPalette(normalizedCal.narrativeRegister, uid);
    }
    saveTailorPresentationDefault(
      derivePresentationFromTailorCalibration(normalizedCal),
      uid
    );
    setCommencerSlots(createInitialCommencerSlots(normalizedCal.commencerSlots));
    const safeVersions = Array.isArray(saved.versions) ? saved.versions : [];
    setVersions(safeVersions);
    if (safeVersions.length > 0 && !userNavigatedRef.current) {
      setTailorExperienceMode('advanced');
    }
    try { saveLocalTasteVersions(safeVersions, uid); } catch { /* Canonical vault copy remains intact. */ }
    setManifestationUrl(typeof saved.manifestationUrl === 'string' ? saved.manifestationUrl : '');
    if (Array.isArray(saved.customFonts)) setCustomFonts(saved.customFonts);
    const b = saved.brand;
    if (b && typeof b === 'object') {
      if (typeof b.brandName === 'string') setBrandName(b.brandName);
      if (typeof b.brandTagline === 'string') setBrandTagline(b.brandTagline);
      if (typeof b.brandPrimaryHex === 'string') setBrandPrimaryHex(b.brandPrimaryHex);
      if (typeof b.brandAccentHex === 'string') setBrandAccentHex(b.brandAccentHex);
      if (typeof b.brandTypography === 'string') setBrandTypography(b.brandTypography);
      if (typeof b.brandRules === 'string') setBrandRules(b.brandRules);
      setLogoType(b.logoType === 'upload' ? 'upload' : 'monogram');
      if (typeof b.logoUrl === 'string') setLogoUrl(b.logoUrl);
      if (typeof b.monogramText === 'string') setMonogramText(b.monogramText);
      if (typeof b.monogramSubtext === 'string') setMonogramSubtext(b.monogramSubtext);
    }
    setCelestialEnabled(hasConfiguredCelestialProfile(normalizedCal.celestialProfile));
  });

  // Automatically synchronize active studio palette whenever registers are toggled or modified
  // (guarded by persistTailor.ready so initial mount never clobbers persisted cloud/IDB tags)
  useEffect(() => {
    if (!persistTailor.ready) return;
    if (Array.isArray(calibration.narrativeRegister)) {
      saveActiveStudioPalette(calibration.narrativeRegister, uid);
    }
  }, [calibration.narrativeRegister, persistTailor.ready, uid]);

  const effectiveSaveState: SavePersistenceState =
    /saving|syncing/i.test(persistTailor.status)
      ? 'saving'
      : /needs attention|could not/i.test(persistTailor.status) && effectiveProofState === 'draft'
      ? 'unsaved'
      : (/synced to your account/i.test(persistTailor.status) || savePersistenceState === 'saved_cloud') && isSignedInAccount
      ? 'saved_cloud'
      : 'saved_local';

  const persistenceCopy = describePersistenceHonesty(effectiveSaveState);

  const tailorLifecycle = useMemo(
    () =>
      describeTailorProofLifecycle({
        effectiveProofState,
        activeProofCode,
        loadedHistoricalProofCode,
        manifestationUrl,
      }),
    [effectiveProofState, activeProofCode, loadedHistoricalProofCode, manifestationUrl]
  );

  useEffect(() => {
    if (!isFontModalOpen && !showEmbedModal && !showPinterestInfoModal) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (isFontModalOpen) setIsFontModalOpen(false);
      if (showEmbedModal) setShowEmbedModal(false);
      if (showPinterestInfoModal) setShowPinterestInfoModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFontModalOpen, showEmbedModal, showPinterestInfoModal]);

  const approvedCalibration = useRef<string | null>(null);
  const calibrationKey = JSON.stringify(effectiveCalibration);
  const latestCalibrationKey = useRef(calibrationKey); latestCalibrationKey.current = calibrationKey;
  useEffect(() => {
    if (approvedCalibration.current !== calibrationKey) setApprovalStatus('draft');
  }, [calibrationKey]);
  const previousVersion = versions[0] || null;

  // --- Tailor V2 Guided Formulation & Fine-Tune Workbench state ---
  // First-time users start at References; returning users with an active proof land on their spread + Fine-tune.
  const userNavigatedRef = useRef(false);
  const [tailorExperienceMode, setTailorExperienceMode] = useState<'guided' | 'advanced'>(() =>
    versions.length > 0 ? 'advanced' : 'guided'
  );
  const [guidedStage, setGuidedStage] = useState<'commencer' | 'observations' | 'voice' | 'preview' | 'inquiry' | 'dossier'>('commencer');
  type FineTuneGroupId =
    | 'house-palette'
    | 'layout-type'
    | 'visual-material'
    | 'voice-boundaries'
    | 'brand-extras'
    | 'profile-tools';
  const [activeFineTuneGroup, setActiveFineTuneGroup] = useState<FineTuneGroupId>('house-palette');
  const [isHistoryDrawerOpen, setIsHistoryDrawerOpen] = useState(false);
  const [historyInitialCompare, setHistoryInitialCompare] = useState(false);
  const [isRefineMode, setIsRefineMode] = useState(false);
  const [refineFeedback, setRefineFeedback] = useState('');
  const [includeBrandOverlayInDossier, setIncludeBrandOverlayInDossier] = useState(false);
  const [includeBrandKitInDossier, setIncludeBrandKitInDossier] = useState(
    calibration.brandIdentity?.applyBrandKitAssets !== false
  );
  const [includeCelestialInDossier, setIncludeCelestialInDossier] = useState(false);
  const [inspectedCommencerIndex, setInspectedCommencerIndex] = useState<number | null>(null);
  const [expandedProofId, setExpandedProofId] = useState<string | null>(null);
  const [inspectedProofId, setInspectedProofId] = useState<string | null>(null);
  const [proofSearchQuery, setProofSearchQuery] = useState('');
  const [proofCategory, setProofCategory] = useState<TailorCardCategory>('all');
  const [proofResonanceTags, setProofResonanceTags] = useState<TailorResonanceTagId[]>([]);
  const [proofSelectedFacets, setProofSelectedFacets] = useState<string[]>([]);
  const [proofSelectedExportIds, setProofSelectedExportIds] = useState<string[]>([]);
  const [proofFacetMatchMode, setProofFacetMatchMode] = useState<TailorFacetMatchMode>('any');
  const proofOrderStorageKey = `mimi_tailor_proof_order_${uid}`;
  const [proofOrder, setProofOrder] = useState<string[]>(() =>
    loadTailorGridOrder(proofOrderStorageKey)
  );
  const [proofSortMode, setProofSortMode] = useState<TailorGridSortMode>(() =>
    loadTailorGridOrder(proofOrderStorageKey).length > 0 ? 'custom' : 'default'
  );
  const [draggedProofId, setDraggedProofId] = useState<string | null>(null);
  const [dragOverProofId, setDragOverProofId] = useState<string | null>(null);
  const [commencerSearchQuery, setCommencerSearchQuery] = useState('');

  const commitProofOrder = (nextIds: string[], mode: TailorGridSortMode) => {
    setProofOrder(nextIds);
    setProofSortMode(mode);
    saveTailorGridOrder(proofOrderStorageKey, nextIds);
  };

  const inquiryStorageKey = `mimi_tailor_v2_inquiry_${uid}`;
  const [inquiryResponses, setInquiryResponses] = useState<Record<string, TailorInquiryResponseRecord>>(() => {
    try {
      const saved = localStorage.getItem(inquiryStorageKey);
      const parsed = saved ? JSON.parse(saved) : null;
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, TailorInquiryResponseRecord>)
        : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(inquiryStorageKey, JSON.stringify(inquiryResponses));
    } catch {
      // Ignore storage quota errors
    }
  }, [inquiryResponses, inquiryStorageKey]);

  const savedChromaticThemes = useMemo(() => {
    try {
      return listCustomChromaticThemes(uid);
    } catch {
      return [];
    }
  }, [uid]);

  const sharePaletteOptions = useMemo(
    () => resolveSharePaletteOptions(effectiveCalibration, savedChromaticThemes),
    [effectiveCalibration, savedChromaticThemes]
  );

  const activeTasteReading = useMemo(
    () =>
      buildTasteReadingSnapshot({
        uid,
        profile,
        calibration: effectiveCalibration,
        existing: profile?.tasteReadingProfile || null,
      }),
    [uid, profile, effectiveCalibration]
  );

  const [isSavingTasteReading, setIsSavingTasteReading] = useState(false);
  const [tasteReadingFeedback, setTasteReadingFeedback] = useState<{
    kind: 'saved' | 'error';
    message: string;
  } | null>(null);

  const handleUpdateTasteReadingPrefs = async (
    patch: Partial<NonNullable<NonNullable<typeof profile>['tasteReadingProfile']>>
  ) => {
    const nextSnapshot = buildTasteReadingSnapshot({
      uid,
      profile,
      calibration: effectiveCalibration,
      existing: {
        ...(profile?.tasteReadingProfile || activeTasteReading),
        ...patch,
      },
    });
    setIsSavingTasteReading(true);
    setTasteReadingFeedback(null);
    try {
      await updateProfile({ tasteReadingProfile: nextSnapshot });
      if (profile) {
        await syncProfileTasteCardToStand(
          uid,
          { ...profile, tasteReadingProfile: nextSnapshot },
          effectiveCalibration
        ).catch(() => {});
      }
      const message =
        patch?.enabled === false
          ? 'Taste Reading turned off for zines, your handshake card, and your Stand.'
          : nextSnapshot.showOnStand === false
            ? 'Taste Reading saved. Hidden from your public Stand.'
            : 'Taste Reading saved to your profile and synced to your Stand.';
      setTasteReadingFeedback({ kind: 'saved', message });
      setStatusBanner(message);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Could not save Taste Reading preferences. Please retry.';
      setTasteReadingFeedback({ kind: 'error', message });
      setStatusBanner(message);
    } finally {
      setIsSavingTasteReading(false);
    }
  };

  const [recentZines, setRecentZines] = useState<ZineMetadata[]>(() => {
    try {
      return getLocalZines(uid);
    } catch {
      return [];
    }
  });
  const [recentDrafts, setRecentDrafts] = useState<WorktableDraft[]>(() => {
    try {
      return getLocalWorktableDrafts(uid);
    } catch {
      return [];
    }
  });
  const [selectedJournalSourceIds, setSelectedJournalSourceIds] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    try {
      setRecentZines(getLocalZines(uid));
      setRecentDrafts(getLocalWorktableDrafts(uid));
    } catch {
      // Ignore archive read failures
    }
    if (uid) {
      void fetchUserZines(uid)
        .then((hydrated) => {
          if (!cancelled && Array.isArray(hydrated) && hydrated.length > 0) {
            setRecentZines(hydrated);
          }
        })
        .catch(() => {
          // Local archive remains active fallback
        });
    }
    return () => {
      cancelled = true;
    };
  }, [uid]);

  const journalExtraction = useMemo(
    () =>
      extractJournalTouchpointsFromZines({
        zines: recentZines,
        drafts: recentDrafts,
        calibration: effectiveCalibration,
        selectedSourceIds: selectedJournalSourceIds,
      }),
    [recentZines, recentDrafts, effectiveCalibration, selectedJournalSourceIds]
  );

  const inquiryQuestions = useMemo(
    () =>
      generateTailorInquiryQuestions({
        calibration: effectiveCalibration,
        commencerSlots,
        responses: inquiryResponses,
        journalExtraction,
      }),
    [effectiveCalibration, commencerSlots, inquiryResponses, journalExtraction]
  );

  const rejectedInquiryIds = useMemo(
    () =>
      (Object.values(inquiryResponses || {}) as TailorInquiryResponseRecord[])
        .filter((r) => Boolean(r && r.status === 'rejected' && typeof r.questionId === 'string'))
        .map((r) => r.questionId),
    [inquiryResponses]
  );

  const refineQuestions = useMemo(
    () =>
      generateRefineTasteInquiries({
        calibration: effectiveCalibration,
        commencerSlots,
        rejectedQuestionIds: rejectedInquiryIds,
        recentFeedback: refineFeedback,
        journalExtraction,
      }),
    [effectiveCalibration, commencerSlots, rejectedInquiryIds, refineFeedback, journalExtraction]
  );

  const compiledThreeReps = useMemo(
    () =>
      compileTailorThreeRepresentations({
        calibration: effectiveCalibration,
        commencerSlots,
        themes: savedChromaticThemes,
        includeBrandOverlay: includeBrandOverlayInDossier,
        includeCelestialSymbolic: includeCelestialInDossier,
        journalExtraction,
      }),
    [
      effectiveCalibration,
      commencerSlots,
      savedChromaticThemes,
      includeBrandOverlayInDossier,
      includeCelestialInDossier,
      journalExtraction,
    ]
  );

  const previousProofSummary = useMemo(() => {
    if (!previousVersion) return null;
    const prev = previousVersion.calibration;
    const changedFields: string[] = [];
    if (
      JSON.stringify(prev.expressiveOntology?.aestheticAura || {}) !==
      JSON.stringify(effectiveCalibration.expressiveOntology?.aestheticAura || {})
    ) {
      changedFields.push('Aesthetic Aura');
    }
    if (
      (prev.expressiveOntology?.sensoryLanguageWriteIn || '') !==
      (effectiveCalibration.expressiveOntology?.sensoryLanguageWriteIn || '')
    ) {
      changedFields.push('Sensory Language');
    }
    if (
      (prev.expressiveOntology?.perceptualGrammarWriteIn || '') !==
      (effectiveCalibration.expressiveOntology?.perceptualGrammarWriteIn || '')
    ) {
      changedFields.push('Perceptual Grammar');
    }
    if (
      (prev.expressiveOntology?.narrativeIntelligenceWriteIn || '') !==
      (effectiveCalibration.expressiveOntology?.narrativeIntelligenceWriteIn || '')
    ) {
      changedFields.push('Narrative Intelligence');
    }
    if (
      JSON.stringify(prev.expressiveOntology?.creativeLaws || []) !==
      JSON.stringify(effectiveCalibration.expressiveOntology?.creativeLaws || [])
    ) {
      changedFields.push('Creative Laws');
    }
    if (
      JSON.stringify(prev.narrativeRegister || []) !==
      JSON.stringify(effectiveCalibration.narrativeRegister || [])
    ) {
      changedFields.push('Narrative Register');
    }
    if (
      JSON.stringify(prev.creativeBoundaries || []) !==
      JSON.stringify(effectiveCalibration.creativeBoundaries || [])
    ) {
      changedFields.push('Boundaries');
    }
    if (changedFields.length === 0) return null;
    return {
      proofCode: previousVersion.proofCode || formatProofCode(previousVersion.versionNumber) || `V${previousVersion.versionNumber}`,
      label: previousVersion.label,
      changedFields,
    };
  }, [previousVersion, effectiveCalibration]);

  const handleAnswerInquiry = (params: {
    question: TailorInquiryQuestion;
    option?: TailorInquiryOption | null;
    freeformText?: string;
  }) => {
    const nextCal = applyInquiryAnswerToCalibration({
      calibration,
      question: params.question,
      option: params.option,
      freeformText: params.freeformText,
    });
    setCalibration(nextCal);
    setApprovalStatus('draft');
    setInquiryResponses((prev) => ({
      ...prev,
      [params.question.id]: {
        questionId: params.question.id,
        chapter: params.question.chapter,
        status: 'answered',
        selectedOptionId: params.option?.id,
        freeformText: params.freeformText,
        epistemicStatus: 'inferred',
        updatedAt: Date.now(),
      },
    }));
    setStatusBanner(`Staged provisional answer for "${params.question.title}". Review in Compiled Dossier before approving.`);
  };

  const handleSkipInquiry = (question: TailorInquiryQuestion) => {
    setInquiryResponses((prev) => ({
      ...prev,
      [question.id]: {
        questionId: question.id,
        chapter: question.chapter,
        status: 'skipped',
        epistemicStatus: 'observed',
        updatedAt: Date.now(),
      },
    }));
  };

  const handleRejectInquiry = (question: TailorInquiryQuestion, reason: string) => {
    setInquiryResponses((prev) => ({
      ...prev,
      [question.id]: {
        questionId: question.id,
        chapter: question.chapter,
        status: 'rejected',
        rejectionReason: reason,
        epistemicStatus: 'observed',
        updatedAt: Date.now(),
      },
    }));
    setStatusBanner(`Rejected Mimi's reading for "${question.title}". Your canonical fields were not modified.`);
  };

  const handleToggleJournalSource = (sourceId: string) => {
    setSelectedJournalSourceIds((prev) => {
      if (prev.length === 0) {
        return [sourceId];
      }
      if (prev.includes(sourceId)) {
        return prev.filter((id) => id !== sourceId);
      }
      return [...prev, sourceId];
    });
  };

  const handlePopulateFromJournals = (onlyTouchpointIds?: string[]) => {
    const result = populateCalibrationFromJournalTouchpoints({
      calibration,
      extraction: journalExtraction,
      onlyTouchpointIds,
    });
    if (result.addedCount > 0) {
      let nextCal = result.nextCalibration;
      const existingObs = nextCal.editorialStyle?.observations || [];
      const journalObsId = 'obs-journal-intake';
      const hasKeptJournalObs = existingObs.some((o) => o.id === journalObsId && o.status === 'kept');
      if (!hasKeptJournalObs) {
        const cues = [
          ...(nextCal.visualVocabulary || []).slice(0, 3),
          ...(nextCal.materiality || []).slice(0, 2),
        ].filter(Boolean);
        if (cues.length > 0) {
          const nextObs: TailorObservation = {
            id: journalObsId,
            text: `Recent journals lean toward ${cues.join(', ')}.`,
            evidenceFrames: [],
            source: 'user',
            status: 'pending',
          };
          nextCal = {
            ...nextCal,
            editorialStyle: {
              ...nextCal.editorialStyle,
              observations: [nextObs, ...existingObs.filter((o) => o.id !== journalObsId)].slice(0, 8),
            },
          };
        }
      }
      if (!nextCal.editorialIntent?.trim() && nextCal.expressiveOntology?.aestheticAura?.emotionalAtmosphere) {
        nextCal = {
          ...nextCal,
          editorialIntent: nextCal.expressiveOntology.aestheticAura.emotionalAtmosphere,
        };
      }
      setCalibration(nextCal);
      setApprovalStatus('draft');
      persistTailor.save({ ...draft, calibration: nextCal }).catch(() => {});
    }
    setStatusBanner(result.summary);
  };

  const mapAxisToFineTuneGroup = (targetAxisId: string): FineTuneGroupId => {
    if (targetAxisId === 'tailor-axis-02') return 'house-palette';
    if (targetAxisId === 'tailor-axis-04') return 'layout-type';
    if (
      targetAxisId === 'tailor-axis-aura' ||
      targetAxisId === 'tailor-axis-01' ||
      targetAxisId === 'tailor-axis-03'
    ) {
      return 'visual-material';
    }
    if (
      targetAxisId === 'tailor-axis-05' ||
      targetAxisId === 'tailor-axis-06' ||
      targetAxisId === 'tailor-axis-07' ||
      targetAxisId === 'tailor-axis-08' ||
      targetAxisId === 'tailor-axis-08b'
    ) {
      return 'voice-boundaries';
    }
    return 'brand-extras';
  };

  const openContextualRefinement = (targetAxisId: string) => {
    userNavigatedRef.current = true;
    setTailorExperienceMode('advanced');
    setActiveFineTuneGroup(mapAxisToFineTuneGroup(targetAxisId));
    setActiveAxisId(targetAxisId);
    window.setTimeout(() => {
      document.getElementById(targetAxisId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const activeStudioProof = activeApprovedProof || versions[0] || null;
  const draftDiffAspects = useMemo(
    () => describeCalibrationDiffList(activeStudioProof?.calibration, effectiveCalibration),
    [activeStudioProof, effectiveCalibration]
  );
  const hasUnsavedDraftChanges = useMemo(() => {
    if (!activeStudioProof) return true;
    if (draftDiffAspects.length > 0) return true;
    return approvedCalibration.current !== calibrationKey && effectiveProofState !== 'approved';
  }, [activeStudioProof, draftDiffAspects, calibrationKey, effectiveProofState]);

  const activeStudioProofDisplayLabel = useMemo(() => {
    if (!activeStudioProof) return null;
    if (typeof activeStudioProof.versionNumber === 'number' && activeStudioProof.versionNumber > 0) {
      return `proof ${activeStudioProof.versionNumber}`;
    }
    return activeStudioProof.proofCode || 'your active proof';
  }, [activeStudioProof]);

  const studioStatusLine = useMemo(() => {
    if (!activeStudioProof || !activeStudioProofDisplayLabel) {
      return 'Working draft autosaved. Apply to Studio when your spread feels right.';
    }
    if (!hasUnsavedDraftChanges) {
      return `Studio is using ${activeStudioProofDisplayLabel}. All changes are live.`;
    }
    const aspectPhrase = formatChangedAspectsPhrase(draftDiffAspects);
    if (aspectPhrase) {
      return `Studio is using ${activeStudioProofDisplayLabel}. Your ${aspectPhrase} changes are saved as a draft.`;
    }
    return `Studio is using ${activeStudioProofDisplayLabel}. Your draft changes are autosaved.`;
  }, [activeStudioProof, activeStudioProofDisplayLabel, hasUnsavedDraftChanges, draftDiffAspects]);

  const hasSaveError = /needs attention|could not save|could not load/i.test(persistTailor.status);

  const firstCommencerImageUrl = useMemo(
    () => commencerSlots.find((s) => s.imageUrl?.trim())?.imageUrl?.trim() || '',
    [commencerSlots]
  );

  const handleDiscardDraftToActive = () => {
    if (!activeStudioProof) return;
    const restoredCal = normalizeTailorCalibration(
      activeStudioProof.calibration,
      profile?.frequencyProfile,
      profile?.celestialProfile
    );
    setCalibration(restoredCal);
    if (restoredCal.commencerSlots) {
      setCommencerSlots(createInitialCommencerSlots(restoredCal.commencerSlots));
    }
    setManifestationUrl(activeStudioProof.manifestationImageUrl || '');
    setActiveProofId(activeStudioProof.id);
    approvedCalibration.current = JSON.stringify({
      ...restoredCal,
      commencerSlots: restoredCal.commencerSlots
        ? createInitialCommencerSlots(restoredCal.commencerSlots)
        : commencerSlots,
    });
    setLoadedHistoricalProofCode(null);
    setApprovalStatus('approved');
    setStatusBanner(`Draft discarded. Returned to ${activeStudioProofDisplayLabel}.`);
  };

  const handleResetToDefaults = () => {
    setCalibration(DEFAULT_CALIBRATION);
    approvedCalibration.current = null;
    setLoadedHistoricalProofCode(null);
    setApprovalStatus('draft');
    setStatusBanner('Reset working draft to studio defaults. Saved proofs remain in History.');
  };

  const handleCelestialProfileChange = (nextCelestial: CelestialProfile | null) => {
    setCalibration((prev) => ({
      ...prev,
      celestialProfile: nextCelestial,
    }));
    setLoadedHistoricalProofCode(null);
    setApprovalStatus('draft');
  };

  const handleRegenerateManifestation = async () => {
    const seq = ++generationSeqRef.current;
    setIsGenerating(true);
    setStatusBanner(null);
    try {
      const url = await generateZineImage(
        compiledDna.compiledPromptBlock,
        '3:4',
        '1K',
        false
      );
      // Guard against out-of-order completion
      if (seq === generationSeqRef.current) {
        setManifestationUrl(url);
      }
    } finally {
      if (seq === generationSeqRef.current) {
        setIsGenerating(false);
      }
    }
  };

  const handleApproveVersion = async () => {
    try {
      // If the currently viewed record is an unapproved anchored proof, approve it in place;
      // otherwise capture a new immutable approved proof version from the working draft.
      if (
        effectiveProofState === 'anchored' &&
        activeProofRecord &&
        resolveVersionProofState(activeProofRecord) === 'anchored'
      ) {
        await handleApproveSpecificProof(activeProofRecord.id);
        return true;
      }

      const now = Date.now();
      let syncedCloud = false;
      if (profile) {
        try {
          const nextFreq =
            calibration.editorialFrequency ||
            profile.frequencyProfile ||
            DEFAULT_TAILOR_FREQUENCY;
          await updateProfile({
            ...profile,
            celestialProfile: calibration.celestialProfile,
            activeStyleDna: compiledDna,
            frequencyProfile: {
              ...nextFreq,
              version: (profile.frequencyProfile?.version || 1) + 1,
              updatedAt: now,
            },
            tasteProfile: {
              ...profile.tasteProfile,
              inspirations: calibration.visualVocabulary.join(', '),
              keywords: calibration.materiality.join(', '),
            },
          });
          syncedCloud = isSignedInAccount;
        } catch {
          syncedCloud = false;
        }
      }

      const finalSaveState: SavePersistenceState = syncedCloud ? 'saved_cloud' : 'saved_local';
      const newVersion = createApprovedProofVersion({
        existingVersions: versions,
        ownerId: uid,
        calibration: effectiveCalibration,
        styleDna: compiledDna,
        saveState: finalSaveState,
        manifestationImageUrl: manifestationUrl,
        manifestationPrompt: compiledDna.compiledPromptBlock,
        now,
      });

      const nextVersions = [newVersion, ...versions];
      setVersions(nextVersions);
      try { saveLocalTasteVersions(nextVersions, uid); } catch { /* Full history is retained in the vault. */ }
      // Preserve the approved snapshot separately from the mutable working draft.
      await writeSavedState(uid, `tailor_version_${newVersion.id}`, newVersion, 0, true);
      await persistTailor.save({ ...draft, versions: nextVersions });
      setActiveProofId(newVersion.id);
      recordLocalTasteDecision(
        {
          id: `dec_${now}`,
          ownerId: uid,
          createdAt: now,
          updatedAt: now,
          schemaVersion: 2,
          source: 'user_stated',
          approvalState: 'approved',
          visibility: 'private',
          targetType: 'taste_version',
          targetId: newVersion.id,
          decision: 'approved',
          note: `Approved ${newVersion.proofCode} (${newVersion.label})`,
        },
        uid
      );

      approvedCalibration.current = calibrationKey;
      setLoadedHistoricalProofCode(null);
      setSavePersistenceState(finalSaveState);
      setApprovalStatus(latestCalibrationKey.current === calibrationKey ? 'approved' : 'draft');
      setStatusBanner(
        `${newVersion.proofCode} approved for Studio use (${
          syncedCloud ? 'cloud synced' : 'saved in local browser archive'
        }). Prior proofs remain immutable.`
      );
      return true;
    } catch (error) {
      setStatusBanner(`Approval could not finish. Your draft is retained. ${error instanceof Error ? error.message : 'Please retry.'}`);
      return false;
    }
  };

  const handleApplyToStudio = async () => {
    if (effectiveProofState !== 'approved' || approvedCalibration.current !== calibrationKey) {
      if (!(await handleApproveVersion())) return;
    }
    if (latestCalibrationKey.current !== calibrationKey) return;
    setApprovalStatus('applied');
    setStatusBanner('Approved Style DNA proof applied to active Studio & Continuum pipeline.');
    onApplyToStudio?.(compiledDna);
  };

  const handleRollbackVersion = (ver: TasteProfileVersion) => {
    setCalibration({
      ...ver.calibration,
      detailing: ver.calibration.detailing || DEFAULT_TAILOR_DETAILING,
      editorialFrequency:
        ver.calibration.editorialFrequency ||
        profile?.frequencyProfile ||
        DEFAULT_TAILOR_FREQUENCY,
    });
    if (ver.calibration.commencerSlots) {
      setCommencerSlots(createInitialCommencerSlots(ver.calibration.commencerSlots));
    }
    setManifestationUrl(ver.manifestationImageUrl || '');
    setActiveProofId(ver.id);
    const loadedCode = ver.proofCode || formatProofCode(ver.versionNumber) || 'Historical';
    // Restoring historical proofs always enters editable draft state — never silently re-approves.
    approvedCalibration.current = null;
    setLoadedHistoricalProofCode(loadedCode);
    setApprovalStatus('draft');
    setStatusBanner(
      `Loaded historical proof ${loadedCode} into working draft for review. Re-approve explicitly when ready for Studio.`
    );
  };

  const handleCloneProofVersion = (ver: TasteProfileVersion) => {
    const now = Date.now();
    const maxVersion = versions.reduce((max, item) => Math.max(max, item.versionNumber || 0), 0);
    const nextNum = maxVersion + 1;
    const nextCode = formatProofCode(nextNum) || `P/${String(nextNum).padStart(2, '0')}`;
    const clonedLabel = buildClonedProfileName(
      ver.label,
      versions.map((item) => item.label)
    );
    const clonedVersion: TasteProfileVersion = {
      ...ver,
      id: `tailor_p${String(nextNum).padStart(2, '0')}_${now}`,
      createdAt: now,
      updatedAt: now,
      approvalState: 'draft',
      proofState: 'draft',
      saveState: 'saved_local',
      proofCode: nextCode,
      approvedAt: undefined,
      versionNumber: nextNum,
      label: clonedLabel,
      parentVersionId: ver.id,
      calibration: { ...ver.calibration },
      styleDna: { ...ver.styleDna },
    };
    const nextVersions = [clonedVersion, ...versions];
    setVersions(nextVersions);
    try {
      saveLocalTasteVersions(nextVersions, uid);
    } catch {
      /* Vault persistence still retains the working list. */
    }
    void persistTailor.save({ ...draft, versions: nextVersions });
    setStatusBanner(`Cloned ${ver.proofCode || ver.label} as draft ${nextCode} ("${clonedLabel}").`);
  };

  const handleExportProofDna = (ver: TasteProfileVersion) => {
    const vCode = ver.proofCode || formatProofCode(ver.versionNumber) || `P/${ver.versionNumber}`;
    const payload = buildProfileDnaPayload({
      profileType: 'proof_version',
      id: ver.id,
      name: `${vCode} ${ver.label}`,
      summary: ver.calibration?.editorialIntent || undefined,
      attributes: {
        proofCode: vCode,
        versionNumber: ver.versionNumber,
        approvalState: ver.approvalState,
        proofState: resolveVersionProofState(ver),
        createdAt: ver.createdAt,
        parentVersionId: ver.parentVersionId ?? null,
      },
      dna: {
        styleDna: ver.styleDna,
        calibration: ver.calibration,
        manifestationPrompt: ver.manifestationPrompt,
      },
    });
    const filename = exportProfileDnaJson(payload);
    setStatusBanner(`Exported DNA for ${vCode} (${filename}).`);
  };

  // Commencer 3x3 file ingestion helpers
  const ingestFilesIntoCommencerSlots = async (
    fileList: FileList | File[],
    targetSlotIndex: number | null = null
  ) => {
    const allFiles = Array.from(fileList);
    if (allFiles.length === 0) return;

    const candidateFiles = allFiles.filter(isImageFileCandidate);
    const skippedCount = allFiles.length - candidateFiles.length;
    if (candidateFiles.length === 0) {
      const msg = 'No supported image files found. Try JPG, PNG, WebP, GIF, or iPhone HEIC/HEIF photos.';
      setCommencerFeedback({ kind: 'error', message: msg });
      setStatusBanner(msg);
      return;
    }

    const nextSlots = [...commencerSlots];
    const targetIndices = computeUploadTargetIndices(
      nextSlots,
      candidateFiles.length,
      targetSlotIndex
    );

    if (targetIndices.length === 0) {
      const msg =
        'All 9 frames hold your personal uploads. Clear a frame or drop directly onto one frame to replace it.';
      setCommencerFeedback({ kind: 'info', message: msg });
      setStatusBanner(msg);
      return;
    }

    setIsUploadingCommencer(true);
    setCommencerFeedback({
      kind: 'info',
      message: `Processing ${Math.min(targetIndices.length, candidateFiles.length)} photo${
        Math.min(targetIndices.length, candidateFiles.length) === 1 ? '' : 's'
      } for your contact sheet…`,
    });

    let assignedCount = 0;
    let firstAssignedIdx: number | null = null;
    const failedNames: string[] = [];

    try {
      for (let i = 0; i < targetIndices.length && i < candidateFiles.length; i++) {
        const resolvedIdx = targetIndices[i];
        const file = candidateFiles[i];
        try {
          const normalized = await normalizeUploadedImageFile(file, {
            maxEdge: 1024,
            quality: 0.82,
            maxBytes: 250_000,
          });
          // Compress for Firestore-safe persistence (9 frames fit cleanly under document limit)
          const safe = await createFirestoreSafeImageDataUrl(normalized.blob, {
            maxEdge: 760,
            maxDataUrlChars: 65_000,
          });
          const dominantHex = await extractImageDominantHex(safe.dataUrl).catch(() => '#1C1917');
          nextSlots[resolvedIdx] = {
            ...nextSlots[resolvedIdx],
            imageUrl: safe.dataUrl,
            data: undefined,
            mimeType: safe.mimeType || 'image/jpeg',
            fileName: normalized.fileName || file.name,
            dominantHex,
            source: 'user',
          };
          assignedCount += 1;
          if (firstAssignedIdx === null) firstAssignedIdx = resolvedIdx;
        } catch (fileErr) {
          console.warn('Commencer image upload failed for file:', file.name, fileErr);
          failedNames.push(file.name || `image ${i + 1}`);
        }
      }

      if (assignedCount === 0) {
        const msg =
          failedNames.length > 0
            ? `Could not decode ${failedNames.join(', ')}. Try exporting as JPG or PNG and re-uploading.`
            : 'No images were added. Please try again with a JPG, PNG, WebP, or HEIC photo.';
        setCommencerFeedback({ kind: 'error', message: msg });
        setStatusBanner(msg);
        return;
      }

      const nextCalibration: TailorCalibrationInput = {
        ...calibration,
        commencerSlots: nextSlots,
      };
      setCommencerSlots(nextSlots);
      setCalibration(nextCalibration);
      if (firstAssignedIdx !== null) {
        setSelectedCommencerSlotIndex(firstAssignedIdx);
      }
      setApprovalStatus('draft');
      persistTailor.save({ ...draft, calibration: nextCalibration }).catch(() => {});

      const notes: string[] = [];
      if (failedNames.length > 0) {
        notes.push(`Skipped unreadable: ${failedNames.join(', ')}`);
      } else if (candidateFiles.length > assignedCount) {
        notes.push('remaining frames kept your existing uploads');
      } else if (skippedCount > 0) {
        notes.push(`skipped ${skippedCount} non-image file${skippedCount === 1 ? '' : 's'}`);
      }
      const msg = `Uploaded ${assignedCount} photo${assignedCount === 1 ? '' : 's'} to your board${
        notes.length > 0 ? ` (${notes.join(' · ')})` : ''
      }. Click Formulate to read and refill your Tailor draft.`;
      setCommencerFeedback({ kind: 'success', message: msg });
      setStatusBanner(msg);
    } finally {
      setIsUploadingCommencer(false);
    }
  };

  const handleLoadSampleCommencerGrid = () => {
    const populated = createDefaultContactSheetSlots().map((slot) => ({
      ...slot,
      source: 'sample' as const,
    }));
    const nextCalibration = { ...calibration, commencerSlots: populated };
    setCommencerSlots(populated);
    setCalibration(nextCalibration);
    persistTailor.save({ ...draft, calibration: nextCalibration }).catch(() => {});
    const msg =
      'Loaded the 3×3 sample board. Sample frames are labeled clearly so you can mix in your own uploads anytime.';
    setCommencerFeedback({ kind: 'info', message: msg });
    setStatusBanner(msg);
  };

  const handleUndoCommencerRefill = () => {
    if (!preAnalysisSnapshot) return;
    setCalibration(preAnalysisSnapshot.calibration);
    setCommencerSlots(preAnalysisSnapshot.slots);
    setCommencerResult(null);
    setPreAnalysisSnapshot(null);
    setApprovalStatus('draft');
    persistTailor
      .save({ ...draft, calibration: preAnalysisSnapshot.calibration })
      .catch(() => {});
    const msg = 'Restored your Tailor draft and board to how they looked before the reading.';
    setCommencerFeedback({ kind: 'info', message: msg });
    setStatusBanner(msg);
  };

  const handleRunCommencerAnalysis = async () => {
    const populatedCount = commencerSlots.filter((s) => Boolean(s.imageUrl)).length;
    if (populatedCount === 0) {
      const msg =
        'Upload at least 1 reference image (or load the sample 3×3 film contact sheet) before running board reading.';
      setCommencerFeedback({ kind: 'error', message: msg });
      setStatusBanner(msg);
      return;
    }
    setIsAnalyzingCommencer(true);
    setCommencerFeedback({
      kind: 'info',
      message: `Reading ${populatedCount} reference frame${populatedCount === 1 ? '' : 's'} and refilling your Tailor draft…`,
    });

    const snapshotCalibration = calibration;
    const snapshotSlots = commencerSlots;

    try {
      const result = await analyzeCommencerGrid(commencerSlots, calibration);
      setPreAnalysisSnapshot({
        calibration: snapshotCalibration,
        slots: snapshotSlots,
      });
      setCommencerResult(result);

      // Refill per-slot tags, notes, swatches, and empty curatorial justifications
      let draftedCount = 0;
      const nextSlots = commencerSlots.map((slot) => {
        const reading = result.slotReadings.find((r) => r.slotIndex === slot.slotIndex);
        if (!reading) return slot;
        const shouldFillRole =
          (!slot.roleTag?.trim() || isGenericCommencerRoleTag(slot.roleTag)) &&
          Boolean(reading.suggestedRoleTag?.trim());
        const shouldFillJustification =
          !slot.justification?.trim() && Boolean(reading.suggestedJustification?.trim());
        if (shouldFillRole || shouldFillJustification) draftedCount += 1;
        return {
          ...slot,
          dominantHex: reading.dominantHex || slot.dominantHex,
          visionNote: reading.observation || slot.visionNote,
          roleTag: shouldFillRole ? reading.suggestedRoleTag!.trim() : slot.roleTag,
          justification: shouldFillJustification
            ? reading.suggestedJustification!.trim()
            : slot.justification,
        };
      });

      // Immediately refill the working Tailor calibration so Steps 01–04 and Fine-Tune populate for the user
      const p = result.proposedCalibration;
      const freq = result.proposedFrequency;
      const proposedAura =
        result.proposedAestheticAura || p.expressiveOntology?.aestheticAura;
      const proposedWriteIns = result.proposedExpressiveWriteIns || {
        sensoryLanguageWriteIn: p.expressiveOntology?.sensoryLanguageWriteIn,
        perceptualGrammarWriteIn: p.expressiveOntology?.perceptualGrammarWriteIn,
        narrativeIntelligenceWriteIn: p.expressiveOntology?.narrativeIntelligenceWriteIn,
      };
      const evidenceRefs = result.compiledAuraSignals?.sourceEvidenceRefs || [];

      const nextExpressiveOntology = mergeExpressiveOntologyFromCommencer({
        currentOntology: snapshotCalibration.expressiveOntology,
        proposedAura,
        proposedWriteIns,
        evidenceRefs,
        mode: 'replace',
      });

      const baseRefilledCalibration: TailorCalibrationInput = {
        ...snapshotCalibration,
        visualVocabulary: p.visualVocabulary?.length
          ? p.visualVocabulary
          : snapshotCalibration.visualVocabulary,
        materiality: p.materiality?.length
          ? p.materiality
          : snapshotCalibration.materiality,
        narrativeRegister: p.narrativeRegister?.length
          ? (p.narrativeRegister as ToneTag[])
          : snapshotCalibration.narrativeRegister,
        culturalLineage: p.culturalLineage?.length
          ? p.culturalLineage
          : snapshotCalibration.culturalLineage,
        chromatics: {
          ...snapshotCalibration.chromatics,
          ...(p.chromatics || {}),
          favoriteColors: p.chromatics?.favoriteColors?.length
            ? p.chromatics.favoriteColors
            : snapshotCalibration.chromatics.favoriteColors,
          rejectedColors: snapshotCalibration.chromatics.rejectedColors,
        },
        composition: {
          ...snapshotCalibration.composition,
          ...(p.composition || {}),
        },
        editorialIntent: p.editorialIntent || snapshotCalibration.editorialIntent,
        detailing: p.detailing || snapshotCalibration.detailing || DEFAULT_TAILOR_DETAILING,
        editorialFrequency: freq,
        commencerSlots: nextSlots,
        expressiveOntology: nextExpressiveOntology,
      };

      const nextObservations = buildTailorObservationsFromReading(
        nextSlots,
        result,
        snapshotCalibration.editorialStyle?.observations,
        baseRefilledCalibration
      );

      const nextCalibration: TailorCalibrationInput = {
        ...baseRefilledCalibration,
        editorialStyle: {
          ...snapshotCalibration.editorialStyle,
          observations: nextObservations,
        },
      };

      setCommencerSlots(nextSlots);
      setCalibration(nextCalibration);
      if (profile) {
        updateProfile({
          ...profile,
          frequencyProfile: {
            ...freq,
            version: (profile.frequencyProfile?.version || 1) + 1,
            updatedAt: Date.now(),
          },
        });
      }
      setApprovalStatus('draft');
      persistTailor.save({ ...draft, calibration: nextCalibration }).catch(() => {});

      const msg = `Read ${result.slotCount} frame${result.slotCount === 1 ? '' : 's'} and refilled your Tailor draft${
        draftedCount > 0 ? ` (${draftedCount} frame card${draftedCount === 1 ? '' : 's'} updated)` : ''
      } with ${nextObservations.length} observation${nextObservations.length === 1 ? '' : 's'}, palette, and Aura. Edit freely, merge with your previous draft, or Undo below.`;
      setCommencerFeedback({ kind: 'success', message: msg });
      setStatusBanner(msg);
    } catch (err: any) {
      console.warn('Commencer analysis failed:', err);
      const msg = `Could not finish reading your board. ${err?.message || 'Please try again.'}`;
      setCommencerFeedback({ kind: 'error', message: msg });
      setStatusBanner(msg);
    } finally {
      setIsAnalyzingCommencer(false);
    }
  };

  const handleDraftSingleSpecimenWithVision = async (slotIdx: number) => {
    const targetSlot = commencerSlots[slotIdx];
    if (!targetSlot?.imageUrl) return;
    setDraftingCommencerSlotIndex(slotIdx);
    try {
      const result = await analyzeCommencerGrid([targetSlot], calibration);
      const reading =
        result.slotReadings.find((r) => r.slotIndex === targetSlot.slotIndex) ||
        result.slotReadings[0];
      if (!reading) {
        const msg = 'No vision reading was returned for this frame. Try again in a moment.';
        setCommencerFeedback({ kind: 'error', message: msg });
        setStatusBanner(msg);
        return;
      }
      const nextSlots = commencerSlots.map((slot, i) => {
        if (i !== slotIdx) return slot;
        return {
          ...slot,
          dominantHex: reading.dominantHex || slot.dominantHex,
          visionNote: reading.observation || slot.visionNote,
          roleTag: reading.suggestedRoleTag?.trim() || slot.roleTag,
          justification:
            reading.suggestedJustification?.trim() ||
            reading.observation?.trim() ||
            slot.justification,
        };
      });
      const nextCalibration: TailorCalibrationInput = {
        ...calibration,
        commencerSlots: nextSlots,
        editorialStyle: {
          ...calibration.editorialStyle,
          observations: buildTailorObservationsFromReading(
            nextSlots,
            result,
            calibration.editorialStyle?.observations,
            calibration
          ),
        },
      };
      setCommencerSlots(nextSlots);
      setCalibration(nextCalibration);
      setApprovalStatus('draft');
      persistTailor.save({ ...draft, calibration: nextCalibration }).catch(() => {});
      const frameLabel = FILM_FRAME_SPECS[slotIdx]?.frameCode || `0${slotIdx + 1}A`;
      const msg = `Drafted Specimen Intent & Curatorial Justification for Frame ${frameLabel}. Edit freely to make it yours.`;
      setCommencerFeedback({ kind: 'success', message: msg });
      setStatusBanner(msg);
    } catch (err: any) {
      const msg = `Could not draft this frame with vision. ${err?.message || 'Please retry.'}`;
      setCommencerFeedback({ kind: 'error', message: msg });
      setStatusBanner(msg);
    } finally {
      setDraftingCommencerSlotIndex(null);
    }
  };

  const handleApplyCommencerDiff = (mode: 'replace' | 'merge') => {
    if (!commencerResult) return;
    const p = commencerResult.proposedCalibration;
    const freq = commencerResult.proposedFrequency;
    const proposedAura =
      commencerResult.proposedAestheticAura || p.expressiveOntology?.aestheticAura;
    const proposedWriteIns = commencerResult.proposedExpressiveWriteIns || {
      sensoryLanguageWriteIn: p.expressiveOntology?.sensoryLanguageWriteIn,
      perceptualGrammarWriteIn: p.expressiveOntology?.perceptualGrammarWriteIn,
      narrativeIntelligenceWriteIn: p.expressiveOntology?.narrativeIntelligenceWriteIn,
    };
    const evidenceRefs = commencerResult.compiledAuraSignals?.sourceEvidenceRefs || [];
    // When merging after auto-refill, merge against the pre-analysis snapshot so we preserve prior traits
    const baseCal = mode === 'merge' && preAnalysisSnapshot ? preAnalysisSnapshot.calibration : calibration;
    const nextExpressiveOntology = mergeExpressiveOntologyFromCommencer({
      currentOntology: baseCal.expressiveOntology,
      proposedAura,
      proposedWriteIns,
      evidenceRefs,
      mode,
    });

    const coreCalibration: TailorCalibrationInput =
      mode === 'replace'
        ? {
            ...baseCal,
            visualVocabulary: p.visualVocabulary || baseCal.visualVocabulary,
            materiality: p.materiality || baseCal.materiality,
            narrativeRegister: (p.narrativeRegister as ToneTag[]) || baseCal.narrativeRegister,
            culturalLineage: p.culturalLineage || baseCal.culturalLineage,
            chromatics: {
              ...baseCal.chromatics,
              ...(p.chromatics || {}),
              favoriteColors: p.chromatics?.favoriteColors || baseCal.chromatics.favoriteColors,
              rejectedColors: baseCal.chromatics.rejectedColors,
            },
            composition: {
              ...baseCal.composition,
              ...(p.composition || {}),
            },
            editorialIntent: p.editorialIntent || baseCal.editorialIntent,
            detailing: p.detailing || baseCal.detailing || DEFAULT_TAILOR_DETAILING,
            editorialFrequency: freq,
            commencerSlots,
            expressiveOntology: nextExpressiveOntology,
          }
        : (() => {
            const currentFreq = baseCal.editorialFrequency || DEFAULT_TAILOR_FREQUENCY;
            const mergedFreq = {
              melancholy: Math.round((currentFreq.melancholy + freq.melancholy) / 2),
              irony: Math.round((currentFreq.irony + freq.irony) / 2),
              glamour: Math.round((currentFreq.glamour + freq.glamour) / 2),
              grit: Math.round((currentFreq.grit + freq.grit) / 2),
              esotericism: Math.round((currentFreq.esotericism + freq.esotericism) / 2),
            };
            return {
              ...baseCal,
              visualVocabulary: Array.from(
                new Set([...baseCal.visualVocabulary, ...(p.visualVocabulary || [])])
              ).slice(0, 12),
              materiality: Array.from(
                new Set([...baseCal.materiality, ...(p.materiality || [])])
              ).slice(0, 10),
              narrativeRegister: Array.from(
                new Set([...baseCal.narrativeRegister, ...((p.narrativeRegister as ToneTag[]) || [])])
              ).slice(0, 5),
              culturalLineage: Array.from(
                new Set([...baseCal.culturalLineage, ...(p.culturalLineage || [])])
              ).slice(0, 10),
              chromatics: {
                ...baseCal.chromatics,
                favoriteColors: Array.from(
                  new Set([
                    ...(p.chromatics?.favoriteColors || []),
                    ...baseCal.chromatics.favoriteColors,
                  ])
                ).slice(0, 10),
              },
              editorialIntent: baseCal.editorialIntent || p.editorialIntent,
              detailing: p.detailing || baseCal.detailing || DEFAULT_TAILOR_DETAILING,
              editorialFrequency: mergedFreq,
              commencerSlots,
              expressiveOntology: nextExpressiveOntology,
            };
          })();

    const nextCalibration: TailorCalibrationInput = {
      ...coreCalibration,
      editorialStyle: {
        ...baseCal.editorialStyle,
        observations: buildTailorObservationsFromReading(
          commencerSlots,
          commencerResult,
          baseCal.editorialStyle?.observations,
          coreCalibration
        ),
      },
    };

    setCalibration(nextCalibration);
    persistTailor.save({ ...draft, calibration: nextCalibration }).catch(() => {});

    if (profile) {
      updateProfile({
        ...profile,
        frequencyProfile: {
          ...freq,
          version: (profile.frequencyProfile?.version || 1) + 1,
          updatedAt: Date.now(),
        },
      });
    }

    setApprovalStatus('draft');
    const msg =
      mode === 'replace'
        ? 'Applied Contact Sheet 3×3 vision synthesis & Aesthetic Aura as your new Tailor baseline.'
        : 'Merged Contact Sheet 3×3 vision motifs, Aura, swatches, and observations with your previous Tailor draft.';
    setCommencerFeedback({ kind: 'success', message: msg });
    setStatusBanner(msg);
    setCommencerResult(null);
    setPreAnalysisSnapshot(null);
  };

  const handleClearContactSheet = () => {
    const emptySlots: CommencerGridSlot[] = Array.from({ length: 9 }, (_, idx) => ({
      slotIndex: idx,
      id: `contact_slot_${idx}`,
      imageUrl: '',
      data: undefined,
      fileName: undefined,
      roleTag: '',
      dominantHex: '',
      visionNote: '',
      justification: '',
    }));
    const nextCalibration = { ...calibration, commencerSlots: emptySlots };
    setCommencerSlots(emptySlots);
    setCommencerResult(null);
    setPreAnalysisSnapshot(null);
    setCalibration(nextCalibration);
    persistTailor.save({ ...draft, calibration: nextCalibration }).catch(() => {});
    if (typeof window !== 'undefined') {
      localStorage.removeItem(`mimi_contact_sheet_saved_${uid}`);
    }
    const msg = 'Cleared all contact sheet frames. Grid reset to blank state.';
    setCommencerFeedback({ kind: 'info', message: msg });
    setStatusBanner(msg);
  };

  const handleSaveContactSheet = () => {
    const nextCalibration = { ...calibration, commencerSlots };
    setCalibration(nextCalibration);
    persistTailor.save({ ...draft, calibration: nextCalibration }).catch(() => {});
    const msg = 'Saved your concept board to your Tailor archive.';
    setCommencerFeedback({ kind: 'success', message: msg });
    setStatusBanner(msg);
  };

  const handleIngestReferenceLink = async (targetIdx?: number) => {
    const rawUrl = referenceLinkInput.trim();
    if (!rawUrl) {
      const msg = 'Please paste a valid reference URL (Pinterest pin, Are.na, direct image, or web page).';
      setLinkIngestFeedback({ kind: 'error', message: msg });
      setStatusBanner(msg);
      return;
    }
    setIsIngestingLink(true);
    setLinkIngestFeedback(null);
    try {
      const scraped = await scrapeOpenGraphLink(rawUrl);
      if (!scraped.imageUrl) {
        throw new Error(
          scraped.error ||
            `No preview image found on "${scraped.title || scraped.domain || 'this page'}". Try a direct image URL or a public pin.`
        );
      }

      const rawResolvedIdx =
        targetIdx !== undefined
          ? targetIdx
          : selectedCommencerSlotIndex !== null && !commencerSlots[selectedCommencerSlotIndex]?.imageUrl
          ? selectedCommencerSlotIndex
          : (() => {
              const emptyIdx = commencerSlots.findIndex((s) => !s.imageUrl);
              return emptyIdx !== -1 ? emptyIdx : selectedCommencerSlotIndex;
            })();
      const resolvedSlotIdx =
        typeof rawResolvedIdx === 'number' &&
        rawResolvedIdx >= 0 &&
        rawResolvedIdx < commencerSlots.length
          ? rawResolvedIdx
          : 0;

      let finalImageUrl = scraped.imageUrl;
      let finalMime = scraped.mimeType || 'image/jpeg';
      if (finalImageUrl.startsWith('data:image/') && finalImageUrl.length > 90_000) {
        try {
          const compacted = await createFirestoreSafeImageDataUrl(finalImageUrl, {
            maxEdge: 760,
            maxDataUrlChars: 65_000,
          });
          finalImageUrl = compacted.dataUrl;
          finalMime = compacted.mimeType;
        } catch {
          // Keep original data URL if browser couldn't re-encode
        }
      }

      const dominantHex = await extractImageDominantHex(finalImageUrl).catch(() => '#1C1917');
      const nextSlots = [...commencerSlots];
      nextSlots[resolvedSlotIdx] = {
        ...nextSlots[resolvedSlotIdx],
        imageUrl: finalImageUrl,
        data: undefined,
        mimeType: finalMime,
        fileName: scraped.title || `Specimen ${FILM_FRAME_SPECS[resolvedSlotIdx]?.frameCode || resolvedSlotIdx + 1}`,
        dominantHex,
        visionNote: scraped.sourceUrl
          ? `Ingested from ${scraped.domain || 'web'}: ${scraped.resolvedUrl || scraped.sourceUrl}`
          : '',
        roleTag: nextSlots[resolvedSlotIdx]?.roleTag || 'Web Reference',
        source: 'user',
      };

      const nextCalibration = { ...calibration, commencerSlots: nextSlots };
      setCommencerSlots(nextSlots);
      setCalibration(nextCalibration);
      setApprovalStatus('draft');
      persistTailor.save({ ...draft, calibration: nextCalibration }).catch(() => {});
      setReferenceLinkInput('');
      setSelectedCommencerSlotIndex(resolvedSlotIdx);
      const frameLabel = FILM_FRAME_SPECS[resolvedSlotIdx]?.frameCode || `${resolvedSlotIdx + 1}`;
      const successMsg = `Ingested "${(scraped.title || scraped.domain || 'reference').slice(0, 60)}" into Frame ${frameLabel}.`;
      setLinkIngestFeedback({ kind: 'success', message: successMsg });
      setCommencerFeedback({ kind: 'success', message: successMsg });
      setStatusBanner(successMsg);
    } catch (err: any) {
      console.warn('Link ingestion failed:', err);
      const errMsg = `${err?.message || 'Could not ingest link preview.'}`;
      setLinkIngestFeedback({ kind: 'error', message: errMsg });
      setCommencerFeedback({ kind: 'error', message: `Link notice: ${errMsg}` });
      setStatusBanner(`Link notice: ${errMsg}`);
    } finally {
      setIsIngestingLink(false);
    }
  };

  const handleCustomSwatchChange = (slotIndex: number, newHex: string) => {
    setCommencerSlots((prev) => {
      const next = prev.map((s, idx) => (idx === slotIndex ? { ...s, dominantHex: newHex } : s));
      setCalibration((calPrev) => ({ ...calPrev, commencerSlots: next }));
      return next;
    });
    setStatusBanner(
      `Updated frame swatch for ${FILM_FRAME_SPECS[slotIndex]?.frameCode || slotIndex + 1} to ${newHex.toUpperCase()}. House palette unchanged.`
    );
  };

  const handlePromoteFrameSwatchToHousePalette = (slotIndex: number) => {
    const slot = commencerSlots[slotIndex];
    const hex = (slot?.dominantHex || FILM_FRAME_SPECS[slotIndex]?.dominantHex || '').toUpperCase();
    if (!hex) return;
    setCalibration((prev) => ({
      ...prev,
      chromatics: {
        ...prev.chromatics,
        favoriteColors: Array.from(
          new Set([hex, ...(prev.chromatics.favoriteColors || []).map((c) => c.toUpperCase())])
        ).slice(0, 12),
      },
    }));
    setApprovalStatus('draft');
    setStatusBanner(`Added ${hex} to your House palette.`);
  };

  const exportContactSheetAsPng = async (isUserBranded: boolean) => {
    setIsExportingPng(true);
    try {
      const canvas = document.createElement('canvas');
      const width = 1600;
      const height = 2100;
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not initialize canvas context');

      const isDark = document.documentElement.classList.contains('dark');

      // Background:
      ctx.fillStyle = isDark ? '#0D0C0B' : '#F6F3EC';
      ctx.fillRect(0, 0, width, height);

      // Header:
      const displayHouse = isUserBranded && brandName ? brandName : 'Mimi::you';
      ctx.fillStyle = isDark ? '#FFFFFF' : '#141413';
      ctx.font = 'bold 36px "JetBrains Mono", monospace';

      if (isUserBranded && brandName) {
        ctx.fillText(brandName.toUpperCase(), 80, 105);
        ctx.font = '500 16px "JetBrains Mono", monospace';
        ctx.fillStyle = '#109E6C';
        ctx.fillText('THE CONTACT SHEET // 35MM PROOF BOARD', 80, 138);
        ctx.fillStyle = isDark ? '#A1A1AA' : '#71717A';
        ctx.font = '14px "Cormorant Garamond", serif';
        ctx.fillText(brandTagline || 'Visual baseline proof & chromatic calibration', 80, 164);
      } else {
        ctx.fillText('Mimi::', 80, 100);
        ctx.fillText('  ::you', 80, 140);
        ctx.font = '500 14px "JetBrains Mono", monospace';
        ctx.fillStyle = '#109E6C';
        ctx.fillText('THE CONTACT SHEET · 35MM PROOF SPECIMEN', 80, 172);
      }

      ctx.textAlign = 'right';
      ctx.fillStyle = isDark ? '#71717A' : '#8A847C';
      ctx.font = '12px "JetBrains Mono", monospace';
      ctx.fillText(`SPECIMEN ID: CS-${Date.now().toString().slice(-6)}`, width - 80, 100);
      ctx.fillText(`CALIBRATION: 9-FRAME 35MM REBATE`, width - 80, 124);
      ctx.fillText(`STATUS: VERIFIED BASELINE`, width - 80, 148);
      ctx.textAlign = 'left';

      // Rule separator
      ctx.strokeStyle = isDark ? '#27272A' : '#DED8CD';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(80, 195);
      ctx.lineTo(width - 80, 195);
      ctx.stroke();

      // 3x3 Grid
      const gridLeft = 80;
      const gridTop = 230;
      const gridWidth = width - 160;
      const gap = 28;
      const cellWidth = (gridWidth - gap * 2) / 3;
      const cellHeight = cellWidth * 1.08;

      const loadImage = async (src: string): Promise<HTMLImageElement> => {
        const img = await loadCorsSafeImage(src);
        if (!img) throw new Error('Image unavailable for proof export');
        return img;
      };

      for (let i = 0; i < 9; i++) {
        const row = Math.floor(i / 3);
        const col = i % 3;
        const x = gridLeft + col * (cellWidth + gap);
        const y = gridTop + row * (cellHeight + gap);
        const spec = FILM_FRAME_SPECS[i] || { frameCode: `0${i + 1}A`, exposureNum: 13 + i };
        const slot = commencerSlots[i];

        // Custom Frame Background & Border Color with default #FFFFFF for light mode
        ctx.fillStyle = exportFrameBg || (isDark ? '#FFFFFF' : '#FFFFFF');
        ctx.strokeStyle = exportBorderColor || (isDark ? '#E4E4E7' : '#D1D1D6');
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(x, y, cellWidth, cellHeight, 14);
        ctx.fill();
        ctx.stroke();

        // Bonus: Film grain texture overlay for light and dark modes
        if (exportGrainIntensity > 0) {
          ctx.save();
          ctx.fillStyle = isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
          const grainCount = Math.floor((cellWidth * cellHeight * exportGrainIntensity) / 900);
          for (let g = 0; g < grainCount; g++) {
            const gx = x + Math.random() * cellWidth;
            const gy = y + Math.random() * cellHeight;
            ctx.fillRect(gx, gy, 1.5, 1.5);
          }
          ctx.restore();
        }

        // Sprocket holes
        ctx.fillStyle = isDark ? '#E4E4E7' : '#1F1D1A';
        ctx.fillRect(x + 16, y + 10, 18, 9);
        ctx.fillRect(x + cellWidth - 34, y + 10, 18, 9);

        // Film stock label
        ctx.fillStyle = isDark ? '#52525B' : '#71717A';
        ctx.font = 'bold 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('MIMI CO-100', x + cellWidth / 2, y + 18);

        // Inner image container
        const imgPadX = 14;
        const imgPadTop = 28;
        const imgW = cellWidth - imgPadX * 2;
        const imgH = cellHeight - 64;
        const imgX = x + imgPadX;
        const imgY = y + imgPadTop;

        ctx.fillStyle = isDark ? '#F4F4F5' : '#050505';
        ctx.fillRect(imgX, imgY, imgW, imgH);

        if (slot?.imageUrl) {
          try {
            const imgObj = await loadImage(slot.imageUrl);
            ctx.save();
            ctx.beginPath();
            ctx.rect(imgX, imgY, imgW, imgH);
            ctx.clip();
            const hRatio = imgW / imgObj.width;
            const vRatio = imgH / imgObj.height;
            const ratio = Math.max(hRatio, vRatio);
            const centerShiftX = (imgW - imgObj.width * ratio) / 2;
            const centerShiftY = (imgH - imgObj.height * ratio) / 2;
            ctx.drawImage(
              imgObj,
              0,
              0,
              imgObj.width,
              imgObj.height,
              imgX + centerShiftX,
              imgY + centerShiftY,
              imgObj.width * ratio,
              imgObj.height * ratio
            );
            ctx.restore();
          } catch {
            ctx.fillStyle = isDark ? '#E4E4E7' : '#141413';
            ctx.fillRect(imgX, imgY, imgW, imgH);
          }
        } else {
          ctx.fillStyle = isDark ? '#A1A1AA' : '#3F3F46';
          ctx.font = '32px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('+', imgX + imgW / 2, imgY + imgH / 2 + 10);
        }

        // Frame badge (01A - 09A)
        ctx.fillStyle = 'rgba(0,0,0,0.85)';
        ctx.fillRect(imgX + imgW - 46, imgY + imgH - 22, 42, 18);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 10.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(spec.frameCode, imgX + imgW - 25, imgY + imgH - 9);

        // Role tag
        if (slot?.roleTag) {
          const tagText = slot.roleTag.toUpperCase().slice(0, 18);
          ctx.fillStyle = 'rgba(0,0,0,0.75)';
          ctx.fillRect(imgX + 6, imgY + 6, Math.min(imgW - 12, tagText.length * 7.5 + 14), 18);
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '8.5px "JetBrains Mono", monospace';
          ctx.textAlign = 'left';
          ctx.fillText(tagText, imgX + 11, imgY + 18);
        }

        // Bottom rebate stock & exposure number
        ctx.fillStyle = isDark ? '#71717A' : '#7A746B';
        ctx.font = '11px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText('MIMI CO-100', x + 16, y + cellHeight - 12);

        // Chromatic indicator
        const swatchColor = slot.dominantHex || spec.dominantHex || '#1C1917';
        ctx.fillStyle = swatchColor;
        ctx.beginPath();
        ctx.arc(x + 105, y + cellHeight - 15, 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isDark ? '#C82A18' : '#E24A33';
        ctx.font = 'bold 13px "JetBrains Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(String(spec.exposureNum), x + cellWidth - 16, y + cellHeight - 12);
      }

      // Bottom Telemetry & Swatches
      const footerY = height - 125;
      ctx.strokeStyle = isDark ? '#27272A' : '#DED8CD';
      ctx.beginPath();
      ctx.moveTo(80, footerY);
      ctx.lineTo(width - 80, footerY);
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = isDark ? '#A1A1AA' : '#71717A';
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText('CALIBRATED CHROMATIC VECTORS:', 80, footerY + 32);

      let swatchX = 330;
      commencerSlots.forEach((slot, idx) => {
        const hex = slot.dominantHex || FILM_FRAME_SPECS[idx]?.dominantHex || '#1C1917';
        ctx.fillStyle = hex;
        ctx.beginPath();
        ctx.roundRect(swatchX, footerY + 18, 22, 22, 4);
        ctx.fill();
        ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.2)';
        ctx.stroke();
        swatchX += 32;
      });

      ctx.textAlign = 'right';
      ctx.fillStyle = isDark ? '#71717A' : '#8A847C';
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText('MIMI ATELIER // ALL RIGHTS RESERVED // 35MM PROOF ARCHIVE', width - 80, footerY + 32);

      const pngBlob = await canvasToPngBlob(canvas);
      if (!pngBlob) {
        throw new Error('Could not encode proof canvas to PNG.');
      }
      const cleanHouse = (brandName || 'MIMI').toLowerCase().replace(/[^a-z0-9]/g, '_');
      const asset = await createPngExportAsset({
        blob: pngBlob,
        filename: sanitizePngFilename(`${cleanHouse}_contact_sheet_proof`),
        width,
        height,
        label: `${brandName || 'Mimi::you'} · 35mm Contact Sheet Proof`,
        subtitle: '9-Specimen Archival Proof Board',
        formatTag: 'CONTACT SHEET',
      });
      const outcome = await distributePngAssets([asset], {
        title: `${brandName || 'Mimi::you'} — Contact Sheet Proof`,
        subtitle: `Verified PNG (${width}×${height}) · 9-Specimen Proof Board`,
        shareText: `${brandName || 'Mimi::you'} — 35mm Archival Contact Sheet Proof`,
      });
      setStatusBanner(outcome.message);
    } catch (err: any) {
      console.error('Export failed:', err);
      setStatusBanner('Export notice: Some images could not be reached. Uploaded or scraped cards export cleanly.');
    } finally {
      setIsExportingPng(false);
    }
  };

  const generateEmbedCode = (isUserBranded: boolean) => {
    const house = isUserBranded && brandName ? brandName : 'Mimi::you';
    return `<!-- Mimi The Contact Sheet Photographic Proof Embed -->
<figure class="mimi-contact-sheet-proof" style="max-width: 760px; margin: 2rem auto; font-family: 'JetBrains Mono', monospace; background: #0E0D0C; color: #FFFFFF; border-radius: 24px; padding: 24px; border: 1px solid #27272A; box-shadow: 0 20px 40px rgba(0,0,0,0.6);">
  <header style="display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1px solid #27272A; padding-bottom: 14px; margin-bottom: 18px;">
    <div>
      <h3 style="font-size: 20px; font-weight: 700; margin: 0; letter-spacing: 0.05em;">${house}</h3>
      <p style="font-size: 10px; color: #109E6C; margin: 4px 0 0; letter-spacing: 0.18em; text-transform: uppercase;">The Contact Sheet // 35mm Proof Board</p>
    </div>
    <span style="font-size: 9px; color: #71717A; letter-spacing: 0.2em;">9-SPECIMEN ARCHIVE</span>
  </header>
  <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px;">
    ${commencerSlots
      .map((s, idx) => {
        const code = FILM_FRAME_SPECS[idx]?.frameCode || `0${idx + 1}A`;
        const num = FILM_FRAME_SPECS[idx]?.exposureNum || 13 + idx;
        return `<div style="background: #000000; border-radius: 10px; border: 1px solid #222; padding: 8px;">
      <div style="font-size: 7px; color: #666; display: flex; justify-content: space-between; margin-bottom: 4px;"><span>MIMI CO-100</span><span style="color: #E24A33; font-weight: bold;">EXP ${num}</span></div>
      <div style="aspect-ratio: 1/1; background: #111; overflow: hidden; border-radius: 4px; display: flex; align-items: center; justify-content: center; position: relative;">
        ${s.imageUrl ? `<img src="${s.imageUrl}" alt="${code}" style="width: 100%; height: 100%; object-fit: cover;" />` : `<span style="color: #444; font-size: 20px;">+</span>`}
        <span style="position: absolute; bottom: 4px; right: 4px; background: rgba(0,0,0,0.8); color: #fff; font-size: 8px; padding: 2px 4px; border-radius: 2px;">${code}</span>
      </div>
    </div>`;
      })
      .join('\n    ')}
  </div>
  <footer style="margin-top: 18px; padding-top: 12px; border-top: 1px dashed #27272A; font-size: 9px; color: #71717A; display: flex; justify-content: space-between;">
    <span>VERIFIED PROOF SPECIMEN</span>
    <span style="color: #109E6C;">CALIBRATION APPLIED</span>
  </footer>
</figure>`;
  };

  if (!persistTailor.ready) {
    return (
      <ChamberInterior
        chamber="tailor"
        className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-16 flex items-center justify-center"
      >
        <div className="max-w-lg w-full rounded-2xl border border-nous-border bg-nous-surface/90 p-6 text-center space-y-2">
          <p
            role="status"
            className="font-mono text-xs uppercase tracking-[0.16em] text-nous-subtle break-words"
          >
            {persistTailor.status}
          </p>
        </div>
      </ChamberInterior>
    );
  }

  return (
    <ChamberInterior
      chamber="tailor"
      className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-6 lg:py-8 pb-44 lg:pb-36 space-y-6 lg:space-y-7 min-w-0 overflow-x-clip"
    >
      {/* Clean Editorial Header — Title + History / Compare only (no Reset, no mode wall) */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-nous-border pb-5 min-w-0">
        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle tabular-nums">
            <span>The Tailor</span>
            <span aria-hidden="true">·</span>
            <span>
              {activeStudioProofDisplayLabel
                ? `Studio active: ${activeStudioProofDisplayLabel}`
                : 'New style profile'}
            </span>
          </div>
          <h1 className="font-serif italic text-[2.2rem] sm:text-5xl leading-[1.05] text-nous-text tracking-tight break-words [text-wrap:balance]">
            The Tailor.
          </h1>
          <p className="font-sans text-[13px] text-nous-subtle max-w-2xl leading-relaxed break-words">
            Shape how your editions look and read. Your spread updates under your hand while Studio stays on your active proof until you apply.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
          {versions.length > 0 && (
            <button
              type="button"
              data-testid="tailor-header-compare-btn"
              onClick={() => {
                setHistoryInitialCompare(true);
                setIsHistoryDrawerOpen(true);
              }}
              className="flex-1 sm:flex-none justify-center min-h-[40px] px-3.5 py-2 rounded-lg border border-nous-border bg-nous-surface hover:border-[#0D7A53] font-sans text-xs font-medium text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Columns2 size={13} aria-hidden="true" />
              <span>Compare</span>
            </button>
          )}

          <button
            type="button"
            data-testid="tailor-header-history-btn"
            onClick={() => {
              setHistoryInitialCompare(false);
              setIsHistoryDrawerOpen(true);
            }}
            className="flex-1 sm:flex-none justify-center min-h-[40px] px-3.5 py-2 rounded-lg border border-nous-border bg-nous-surface hover:border-nous-text font-sans text-xs font-medium text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <History size={13} aria-hidden="true" />
            <span>History</span>
            {versions.length > 0 && (
              <span className="font-mono text-[10px] text-nous-subtle tabular-nums">
                ({versions.length})
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Single Primary Flow Bar: References → Questions → Review & Apply, plus direct Fine-tune */}
      <div className="space-y-3 min-w-0 max-w-full">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 min-w-0">
          <nav
            data-testid="tailor-guided-stage-rail"
            aria-label="Tailor workflow"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 min-w-0"
          >
            {(
              [
                {
                  id: 'commencer' as const,
                  label: '01 Add references',
                  active: tailorExperienceMode === 'guided' && guidedStage === 'commencer',
                  onClick: () => {
                    userNavigatedRef.current = true;
                    setTailorExperienceMode('guided');
                    setGuidedStage('commencer');
                  },
                },
                {
                  id: 'observations' as const,
                  label: '02 What Tailor noticed',
                  active: tailorExperienceMode === 'guided' && guidedStage === 'observations',
                  onClick: () => {
                    userNavigatedRef.current = true;
                    setTailorExperienceMode('guided');
                    setGuidedStage('observations');
                  },
                },
                {
                  id: 'voice' as const,
                  label: '03 Review house style',
                  active: tailorExperienceMode === 'guided' && guidedStage === 'voice',
                  onClick: () => {
                    userNavigatedRef.current = true;
                    setTailorExperienceMode('guided');
                    setGuidedStage('voice');
                  },
                },
                {
                  id: 'preview' as const,
                  label: '04 Use in Studio',
                  active: tailorExperienceMode === 'guided' && guidedStage === 'preview',
                  onClick: () => {
                    userNavigatedRef.current = true;
                    setTailorExperienceMode('guided');
                    setGuidedStage('preview');
                  },
                },
              ] as const
            ).map((step, idx) => (
              <React.Fragment key={step.id}>
                <button
                  type="button"
                  data-testid={`tailor-stage-${step.id}`}
                  aria-current={step.active ? 'step' : undefined}
                  onClick={step.onClick}
                  className={`min-h-[38px] sm:min-h-[34px] px-3.5 py-1.5 rounded-lg border font-sans text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    step.active
                      ? 'bg-[#141413] dark:bg-[#FAF8F5] text-white dark:text-[#141413] border-[#141413] dark:border-[#FAF8F5]'
                      : 'bg-nous-surface border-nous-border text-nous-subtle hover:border-[#0D7A53] hover:text-nous-text'
                  }`}
                >
                  {step.label}
                </button>
                {idx < 3 && (
                  <span aria-hidden="true" className="text-nous-subtle/50 text-xs shrink-0">
                    →
                  </span>
                )}
              </React.Fragment>
            ))}
          </nav>

          <button
            type="button"
            data-testid="tailor-mode-advanced-btn"
            aria-pressed={tailorExperienceMode === 'advanced'}
            onClick={() => {
              userNavigatedRef.current = true;
              setTailorExperienceMode('advanced');
            }}
            className={`min-h-[38px] sm:min-h-[34px] inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg border font-sans text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              tailorExperienceMode === 'advanced'
                ? 'bg-[#0D7A53] text-white border-[#0D7A53]'
                : 'bg-nous-surface border-nous-border text-nous-text hover:border-[#0D7A53]'
            }`}
          >
            <SlidersHorizontal size={12} aria-hidden="true" />
            <span>Fine-tune</span>
          </button>
        </div>

        {/* 6 Clean Fine-tune Groups */}
        {tailorExperienceMode === 'advanced' && (
          <nav
            data-testid="tailor-axis-nav"
            aria-label="Fine-tune groups"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1 min-w-0"
          >
            {(
              [
                { id: 'house-palette' as const, label: 'House palette' },
                { id: 'layout-type' as const, label: 'Layout & type' },
                { id: 'visual-material' as const, label: 'Visual & Material' },
                { id: 'voice-boundaries' as const, label: 'Voice & Boundaries' },
                { id: 'brand-extras' as const, label: 'Optional brand & extras' },
                { id: 'profile-tools' as const, label: 'Profile tools' },
              ] as const
            ).map((grp) => {
              const isActive = activeFineTuneGroup === grp.id;
              return (
                <button
                  key={grp.id}
                  type="button"
                  data-testid={`tailor-finetune-tab-${grp.id}`}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => setActiveFineTuneGroup(grp.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-md font-sans text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#E6F7F0] dark:bg-emerald-950/60 text-[#0D7A53] dark:text-emerald-300 border border-[#0D7A53]/35'
                      : 'text-nous-subtle hover:text-nous-text hover:bg-nous-surface border border-transparent'
                  }`}
                >
                  {grp.label}
                </button>
              );
            })}
          </nav>
        )}
      </div>

      {/* Pocket Reference Context Banner (Non-Mutating until Explicit Draft Action) */}
      {validPocketHandoff && suggestedTailorAxis && (
        <div
          data-testid="tailor-pocket-handoff-banner"
          className="paper-card rounded-2xl border border-[#109E6C]/35 bg-[#E6F7F0]/45 dark:bg-emerald-950/30 px-4 sm:px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 min-w-0 max-w-full overflow-hidden"
        >
          <div className="flex items-start gap-3.5 min-w-0 flex-1">
            {validPocketHandoff.hasMedia && validPocketHandoff.imageUrl && (
              <img
                src={validPocketHandoff.imageUrl}
                alt={validPocketHandoff.title}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-xl object-cover border border-nous-border shrink-0"
              />
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] uppercase tracking-[0.12em] sm:tracking-[0.16em]">
                <span className="text-[#0D7A53] dark:text-emerald-300 font-semibold">
                  Pocket Reference
                </span>
                <span className="text-nous-subtle">·</span>
                <span className="text-nous-text">Suggested: {suggestedTailorAxis.axisLabel}</span>
              </div>
              <p className="font-serif italic text-base text-nous-text break-words sm:truncate">
                {validPocketHandoff.title}
              </p>
              <p className="font-sans text-xs text-nous-subtle leading-relaxed break-words">
                {suggestedTailorAxis.rationale} Loaded as reference only — Studio stays untouched until you apply.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0 w-full lg:w-auto">
            <button
              type="button"
              onClick={() => openContextualRefinement(suggestedTailorAxis.axisId)}
              className="flex-1 sm:flex-none justify-center min-h-[40px] px-3.5 py-1.5 rounded-lg border border-[#109E6C]/40 bg-nous-surface text-nous-text font-sans text-xs font-medium hover:border-[#109E6C] transition-colors cursor-pointer whitespace-nowrap"
            >
              Open {suggestedTailorAxis.axisLabel}
            </button>
            <button
              type="button"
              data-testid="tailor-stage-pocket-draft-btn"
              onClick={handleStagePocketNoteToDraft}
              className="flex-1 sm:flex-none justify-center min-h-[40px] px-4 py-1.5 rounded-lg bg-nous-text text-nous-base font-sans text-xs font-medium hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
            >
              Stage into draft
            </button>
            <button
              type="button"
              aria-label="Dismiss Pocket reference context"
              onClick={() => onClearPocketHandoff?.()}
              className="min-h-[40px] px-3 py-1.5 rounded-lg border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text font-sans text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <X size={12} />
              <span>Dismiss</span>
            </button>
          </div>
        </div>
      )}

      {/* Save Failure Notice — ONLY surfaced when autosave actually fails */}
      {hasSaveError && (
        <div
          data-testid="tailor-save-error-bar"
          role="alert"
          className="rounded-xl border border-amber-500/45 bg-amber-50/80 dark:bg-amber-950/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <p className="font-sans text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
            {persistTailor.status}
          </p>
          <button
            type="button"
            onClick={() => persistTailor.save().catch(() => {})}
            className="min-h-[34px] px-3.5 py-1.5 rounded-lg bg-amber-900 dark:bg-amber-200 text-white dark:text-amber-950 font-sans text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {statusBanner && (
        <div
          role="status"
          className="px-4 sm:px-5 py-3 rounded-xl bg-[#E6F7F0] dark:bg-emerald-950/40 border border-[#109E6C]/35 text-[#0D7A53] dark:text-emerald-300 font-sans text-xs flex items-center justify-between gap-4 min-w-0"
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Check size={14} className="shrink-0" />
            <span className="break-words">{statusBanner}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss status message"
            onClick={() => setStatusBanner(null)}
            className="min-h-[36px] min-w-[36px] shrink-0 flex items-center justify-center rounded-lg text-[#0D7A53] dark:text-emerald-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* UNIFIED 2-COLUMN WORKSPACE: Active Step or Fine-Tune Group (Left) + Persistent Live Editorial Spread (Right) */}
      <div
        data-testid="tailor-desktop-workspace"
        className="tailor-chamber-grid grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-8 items-start"
      >
        <div className="lg:col-span-7 2xl:col-span-8 min-w-0 space-y-5 xl:space-y-6">
          {/* GUIDED FORMULATION STAGES (Observations, Voice Choices, Preview & Apply, plus optional legacy Inquiry & Dossier) */}
          {tailorExperienceMode === 'guided' && guidedStage !== 'commencer' && (
            <div className="space-y-5 min-w-0 max-w-full">
              <AnimatePresence mode="wait" initial={false}>
                {guidedStage === 'observations' && (
                  <motion.div
                    key="guided-observations"
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                    animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0.1 }
                        : { ...TAILOR_LAYOUT_SPRING, opacity: { duration: 0.18, ease: ARCHIVAL_EASE } }
                    }
                    className="min-w-0 max-w-full"
                  >
                    <TailorObservationsStep
                      commencerSlots={commencerSlots}
                      calibration={effectiveCalibration}
                      onUpdateObservations={(nextObs) => {
                        setCalibration((prev) => ({
                          ...prev,
                          editorialStyle: {
                            ...prev.editorialStyle,
                            observations: nextObs,
                          },
                        }));
                        setApprovalStatus('draft');
                      }}
                      onAnalyzeBoard={handleRunCommencerAnalysis}
                      isAnalyzingBoard={isAnalyzingCommencer}
                      feedbackMessage={commencerFeedback?.message || null}
                      auraSummary={
                        normalizeExpressiveOntology(calibration.expressiveOntology).aestheticAura?.ambientIdentity
                      }
                      onBackToReferences={() => {
                        userNavigatedRef.current = true;
                        setGuidedStage('commencer');
                      }}
                      onContinue={() => {
                        userNavigatedRef.current = true;
                        setGuidedStage('voice');
                      }}
                    />
                  </motion.div>
                )}

                {guidedStage === 'voice' && (
                  <motion.div
                    key="guided-voice"
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                    animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0.1 }
                        : { ...TAILOR_LAYOUT_SPRING, opacity: { duration: 0.18, ease: ARCHIVAL_EASE } }
                    }
                    className="min-w-0 max-w-full"
                  >
                    <TailorVoiceChoicesStep
                      calibration={effectiveCalibration}
                      onUpdateEditorialStyle={(patch) => {
                        setCalibration((prev) => ({
                          ...prev,
                          editorialStyle: {
                            ...prev.editorialStyle,
                            ...patch,
                          },
                        }));
                        setApprovalStatus('draft');
                      }}
                      onOpenFineTune={() => {
                        userNavigatedRef.current = true;
                        setTailorExperienceMode('advanced');
                        setActiveFineTuneGroup('house-palette');
                      }}
                      onOpenLegacyInquiry={() => {
                        userNavigatedRef.current = true;
                        setIsRefineMode(false);
                        setGuidedStage('inquiry');
                      }}
                      onBack={() => {
                        userNavigatedRef.current = true;
                        setGuidedStage('observations');
                      }}
                      onContinue={() => {
                        userNavigatedRef.current = true;
                        setGuidedStage('preview');
                      }}
                    />
                  </motion.div>
                )}

                {guidedStage === 'preview' && (
                  <motion.div
                    key="guided-preview"
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                    animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0.1 }
                        : { ...TAILOR_LAYOUT_SPRING, opacity: { duration: 0.18, ease: ARCHIVAL_EASE } }
                    }
                    className="min-w-0 max-w-full"
                  >
                    <TailorPreviewApplyStep
                      calibration={effectiveCalibration}
                      compiledDna={compiledDna}
                      manifestationUrl={manifestationUrl}
                      referencePreviewUrl={firstCommencerImageUrl}
                      isGeneratingMood={isGenerating}
                      onGenerateMoodRender={handleRegenerateManifestation}
                      onBack={() => {
                        userNavigatedRef.current = true;
                        setGuidedStage('voice');
                      }}
                      onOpenFineTune={() => {
                        userNavigatedRef.current = true;
                        setTailorExperienceMode('advanced');
                      }}
                      onUseInStudio={() => {
                        void handleApplyToStudio();
                      }}
                    />
                  </motion.div>
                )}

                {guidedStage === 'inquiry' && (
                  <motion.div
                    key="guided-inquiry"
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                    animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0.1 }
                        : { ...TAILOR_LAYOUT_SPRING, opacity: { duration: 0.18, ease: ARCHIVAL_EASE } }
                    }
                    className="min-w-0 max-w-full"
                  >
                    <TailorGuidedInquiry
                      calibration={effectiveCalibration}
                      commencerSlots={commencerSlots}
                      questions={inquiryQuestions}
                      refineQuestions={refineQuestions}
                      responses={inquiryResponses}
                      isRefineMode={isRefineMode}
                      recentFeedback={refineFeedback}
                      onRecentFeedbackChange={setRefineFeedback}
                      onToggleRefineMode={setIsRefineMode}
                      onAnswerQuestion={handleAnswerInquiry}
                      onSkipQuestion={handleSkipInquiry}
                      onRejectInterpretation={handleRejectInquiry}
                      onResetInquiryProgress={() => {
                        setInquiryResponses({});
                        setIsRefineMode(false);
                        setStatusBanner('Question progress reset. Your existing style fields remain intact.');
                      }}
                      onProceedToDossier={() => {
                        userNavigatedRef.current = true;
                        setGuidedStage('dossier');
                      }}
                      onJumpToCommencer={() => {
                        userNavigatedRef.current = true;
                        setGuidedStage('commencer');
                      }}
                      journalExtraction={journalExtraction}
                      selectedJournalIds={selectedJournalSourceIds}
                      onToggleJournalSource={handleToggleJournalSource}
                      onClearJournalFilter={() => setSelectedJournalSourceIds([])}
                      onPopulateFromJournals={handlePopulateFromJournals}
                    />
                  </motion.div>
                )}

                {guidedStage === 'dossier' && (
                  <motion.div
                    key="guided-dossier"
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                    animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0.1 }
                        : { ...TAILOR_LAYOUT_SPRING, opacity: { duration: 0.18, ease: ARCHIVAL_EASE } }
                    }
                    className="min-w-0 max-w-full"
                  >
                    <TailorCompiledDossier
                      compiled={compiledThreeReps}
                      includeBrandOverlay={includeBrandOverlayInDossier}
                      onToggleBrandOverlay={setIncludeBrandOverlayInDossier}
                      includeBrandKitAssets={includeBrandKitInDossier}
                      onToggleBrandKitAssets={(next) => {
                        setIncludeBrandKitInDossier(next);
                        setCalibration((prev) => ({
                          ...prev,
                          brandIdentity: {
                            ...prev.brandIdentity,
                            brandName,
                            applyBrandKitAssets: next,
                          },
                        }));
                      }}
                      includeCelestialSymbolic={includeCelestialInDossier}
                      onToggleCelestialSymbolic={setIncludeCelestialInDossier}
                      onApproveSection={(fieldKey) => {
                        setCalibration((prev) => approveDossierSection(prev, fieldKey));
                        setApprovalStatus('draft');
                        setStatusBanner('Section confirmed in your working draft. Apply to Studio when ready.');
                      }}
                      onSeparateBrandFromPersonalIntent={() => {
                        setCalibration((prev) => stripEmbeddedBrandApparatusFromIntent(prev));
                        setApprovalStatus('draft');
                        setStatusBanner('Separated Brand Likeness from your personal editorial intent.');
                      }}
                      onApproveAndLockProof={() => {
                        void handleApplyToStudio();
                      }}
                      onApplyToStudio={() => {
                        void handleApplyToStudio();
                      }}
                      onOpenAdvancedCalibration={() => {
                        userNavigatedRef.current = true;
                        setTailorExperienceMode('advanced');
                      }}
                      onOpenRefineTaste={() => {
                        userNavigatedRef.current = true;
                        setIsRefineMode(true);
                        setGuidedStage('inquiry');
                      }}
                      studioStatusLine={studioStatusLine}
                      hasUnsavedDraftChanges={hasUnsavedDraftChanges}
                      onOpenCompare={
                        versions.length > 0
                          ? () => {
                              setHistoryInitialCompare(true);
                              setIsHistoryDrawerOpen(true);
                            }
                          : undefined
                      }
                      previousProofSummary={previousProofSummary}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* 01 REFERENCES — Concept Board (Shown when in References step) */}
          <section
            id="tailor-commencer"
            hidden={!(tailorExperienceMode === 'guided' && guidedStage === 'commencer')}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingOverGrid(true);
        }}
        onDragLeave={() => setIsDraggingOverGrid(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingOverGrid(false);
          if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            ingestFilesIntoCommencerSlots(e.dataTransfer.files, null);
          }
        }}
        className={`bg-white dark:bg-[#121110] paper-container paper-card border border-nous-border/80 rounded-3xl p-4 sm:p-8 space-y-6 sm:space-y-7 shadow-md relative transition-all min-w-0 max-w-full overflow-hidden ${
          isDraggingOverGrid
            ? 'ring-2 ring-[#109E6C]/50 bg-[#EBF6F0] dark:bg-[#1C2520]'
            : ''
        }`}
      >
        <input
          ref={commencerMultiInputRef}
          type="file"
          accept="image/*,.heic,.heif,.webp,.avif,.png,.jpg,.jpeg"
          multiple
          className="hidden"
          onChange={(e) => {
            const files = e.target.files;
            e.target.value = '';
            if (files && files.length > 0) {
              void ingestFilesIntoCommencerSlots(files, null);
            }
          }}
        />
        <input
          ref={commencerSingleInputRef}
          type="file"
          accept="image/*,.heic,.heif,.webp,.avif,.png,.jpg,.jpeg"
          className="hidden"
          onChange={(e) => {
            const files = e.target.files;
            const targetIdx =
              activeSlotUploadIndexRef.current ??
              activeSlotUploadIndex ??
              selectedCommencerSlotIndex ??
              0;
            activeSlotUploadIndexRef.current = null;
            setActiveSlotUploadIndex(null);
            e.target.value = '';
            if (files && files.length > 0) {
              void ingestFilesIntoCommencerSlots(files, targetIdx);
            }
          }}
        />

        {/* 00. Commencer — Personal Taste Quick-Start Header */}
        <div className="space-y-5 pb-6 border-b border-[#DDD7CD]/90 dark:border-zinc-800">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] uppercase tracking-[0.14em] sm:tracking-[0.2em]">
                <span className="text-[#0D7A53] dark:text-emerald-400 font-bold">
                  00 · COMMENCER
                </span>
                <span className="text-nous-subtle" aria-hidden="true">·</span>
                <span className="text-nous-subtle">
                  PERSONAL TASTE QUICK-START
                </span>
              </div>
              <h2 className="font-serif italic text-[1.6rem] sm:text-3xl lg:text-4xl text-nous-text leading-[1.15] break-words [text-wrap:balance]">
                Commencer — Personal Taste Concept Board
              </h2>
              <p className="font-sans text-xs sm:text-sm text-nous-subtle leading-relaxed">
                Gather up to 9 visual references, film frames, or pins to seed your personal aesthetic. House / Brand Likeness stays separate in{' '}
                <button
                  type="button"
                  onClick={() => openContextualRefinement('tailor-apparatus')}
                  className="text-[#0D7A53] dark:text-emerald-400 underline underline-offset-2 cursor-pointer"
                >
                  Brand &amp; Extras
                </button>{' '}
                and can be toggled on or off per session inside Studio.
              </p>
            </div>

            {/* Primary Actions — Clean, Uncluttered Editorial Bar */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isUploadingCommencer}
                onClick={() => commencerMultiInputRef.current?.click()}
                className="min-h-[38px] px-3.5 py-2 rounded-xl bg-nous-text text-nous-base hover:opacity-90 font-mono text-[10px] uppercase tracking-wider font-semibold flex items-center gap-1.5 transition-opacity cursor-pointer disabled:opacity-60"
              >
                {isUploadingCommencer ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Upload size={12} />
                )}
                <span>{isUploadingCommencer ? 'Uploading…' : 'Upload (1–9)'}</span>
              </button>

              <button
                type="button"
                onClick={handleSaveContactSheet}
                className="min-h-[38px] px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-nous-border hover:border-[#109E6C] font-mono text-[10px] uppercase tracking-wider text-nous-text flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Save personal concept board to local archive & Style DNA"
              >
                <Save size={12} className="text-[#109E6C]" />
                <span>Save</span>
              </button>

              <button
                type="button"
                onClick={() => exportContactSheetAsPng(contactSheetBrandingMode === 'house')}
                disabled={isExportingPng}
                className="min-h-[38px] px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-nous-border hover:border-nous-text font-mono text-[10px] uppercase tracking-wider text-nous-text flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                title="Export high-resolution photographic proof PNG"
              >
                {isExportingPng ? (
                  <Loader2 size={12} className="animate-spin text-[#109E6C]" />
                ) : (
                  <Download size={12} className="text-[#109E6C]" />
                )}
                <span>Export PNG</span>
              </button>

              <button
                type="button"
                data-testid="commencer-board-tools-toggle"
                aria-expanded={showBoardTools}
                onClick={() => setShowBoardTools((prev) => !prev)}
                className={`min-h-[38px] px-3 py-2 rounded-xl border font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer ${
                  showBoardTools
                    ? 'border-[#109E6C] bg-[#E6F7F0] dark:bg-emerald-950/40 text-[#0D7A53] dark:text-emerald-300 font-semibold'
                    : 'border-nous-border bg-[#FAF8F5] dark:bg-zinc-900 text-nous-subtle hover:text-nous-text'
                }`}
              >
                <Sliders size={12} />
                <span>{showBoardTools ? 'Hide Tools' : 'Board Tools'}</span>
              </button>
            </div>
          </div>

          {/* Collapsible Secondary Board & Print Utilities */}
          {showBoardTools && (
            <div className="pt-3 border-t border-nous-border/70 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleLoadSampleCommencerGrid}
                className="px-3 py-1.5 rounded-lg bg-[#FAF8F5] dark:bg-zinc-800/80 border border-nous-border hover:border-nous-text font-mono text-[9.5px] uppercase tracking-wider text-nous-text transition-colors cursor-pointer"
              >
                Reset to Film
              </button>

              <button
                type="button"
                onClick={() => setShowExportConfigPanel(!showExportConfigPanel)}
                className={`px-3 py-1.5 rounded-lg border font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer ${
                  showExportConfigPanel
                    ? 'bg-[#E6F7F0] text-[#0D7A53] border-[#109E6C]'
                    : 'bg-white dark:bg-zinc-900 border-nous-border text-nous-subtle hover:text-nous-text'
                }`}
                title="Configure export frame background color, border, and film grain"
              >
                <Sliders size={11} className="text-[#109E6C]" />
                <span>Frame Style</span>
              </button>

              <button
                type="button"
                onClick={() => setShowEmbedModal(true)}
                className="px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-nous-border hover:border-[#109E6C] font-mono text-[9.5px] uppercase tracking-wider text-nous-text flex items-center gap-1.5 cursor-pointer"
                title="Get copyable embed snippet"
              >
                <Code size={11} className="text-[#109E6C]" />
                <span>Embed</span>
              </button>

              <button
                type="button"
                onClick={() => setContactSheetBrandingMode((m) => (m === 'house' ? 'mimi' : 'house'))}
                className="px-3 py-1.5 rounded-lg border border-nous-border bg-white dark:bg-zinc-900 font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
                title="Optional PNG print stamp header (does not alter personal taste calibration)"
              >
                Print Stamp: <span className="text-[#0D7A53] font-bold">{contactSheetBrandingMode === 'house' ? brandName || 'HOUSE' : 'PERSONAL'}</span>
              </button>

              <button
                type="button"
                onClick={handleClearContactSheet}
                className="px-3 py-1.5 rounded-lg border border-dashed border-nous-border text-nous-subtle hover:text-red-600 font-mono text-[9.5px] uppercase tracking-wider cursor-pointer transition-colors"
                title="Clear all frames to minimalist blank state"
              >
                Clear All
              </button>
            </div>
          )}
        </div>

        {/* Export & Frame Configuration Panel */}
        {showExportConfigPanel && (
          <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-[#109E6C]/50 space-y-4 shadow-sm animate-fadeIn">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-nous-border pb-3">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="px-2 py-0.5 rounded-full bg-[#109E6C] text-white font-mono text-[8.5px] uppercase tracking-wider font-bold shrink-0">
                  PNG EXPORT CONFIGURATION
                </span>
                <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle break-words">
                  FRAME BACKGROUND, BORDER & FILM GRAIN
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowExportConfigPanel(false)}
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 min-w-0">
              {/* Frame Background Color Well */}
              <div className="space-y-1.5 min-w-0">
                <label className="block font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle">
                  FRAME BACKGROUND COLOR (DEFAULT #FFFFFF)
                </label>
                <div className="flex items-center gap-2 min-w-0">
                  <input
                    type="color"
                    aria-label="Frame Background Color"
                    value={exportFrameBg}
                    onChange={(e) => setExportFrameBg(e.target.value)}
                    className="w-10 h-10 rounded-lg border-0 bg-transparent cursor-pointer shrink-0"
                  />
                  <input
                    type="text"
                    value={exportFrameBg}
                    onChange={(e) => setExportFrameBg(e.target.value)}
                    className="flex-1 min-w-0 max-w-[120px] min-h-[40px] px-3 py-2 rounded-xl bg-[#F7F4EE] dark:bg-zinc-800 border border-nous-border font-mono text-base sm:text-xs uppercase box-border"
                  />
                  <div
                    className="w-10 h-10 rounded-xl border border-nous-border shadow-xs shrink-0"
                    style={{ backgroundColor: exportFrameBg }}
                  />
                </div>
              </div>

              {/* Border Color Well */}
              <div className="space-y-1.5 min-w-0">
                <label className="block font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle">
                  FRAME BORDER COLOR
                </label>
                <div className="flex items-center gap-2 min-w-0">
                  <input
                    type="color"
                    aria-label="Frame Border Color"
                    value={exportBorderColor}
                    onChange={(e) => setExportBorderColor(e.target.value)}
                    className="w-10 h-10 rounded-lg border-0 bg-transparent cursor-pointer shrink-0"
                  />
                  <input
                    type="text"
                    value={exportBorderColor}
                    onChange={(e) => setExportBorderColor(e.target.value)}
                    className="flex-1 min-w-0 max-w-[120px] min-h-[40px] px-3 py-2 rounded-xl bg-[#F7F4EE] dark:bg-zinc-800 border border-nous-border font-mono text-base sm:text-xs uppercase box-border"
                  />
                  <div
                    className="w-10 h-10 rounded-xl border border-nous-border shadow-xs shrink-0"
                    style={{ backgroundColor: exportBorderColor }}
                  />
                </div>
              </div>

              {/* Film Grain Intensity Slider */}
              <div className="space-y-1.5">
                <div className="flex justify-between font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle">
                  <span>FILM GRAIN INTENSITY</span>
                  <span>{exportGrainIntensity}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  aria-label="Film Grain Intensity"
                  value={exportGrainIntensity}
                  onChange={(e) => setExportGrainIntensity(Number(e.target.value))}
                  className="w-full accent-[#109E6C] mt-2 cursor-pointer"
                />
                <span className="font-mono text-[8px] text-nous-subtle block">
                  Adds tactile silver halide noise texture to export frames.
                </span>
              </div>
            </div>

            {/* Quick Presets */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-nous-border/60">
              <span className="font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle mr-2">
                PRESETS:
              </span>
              {[
                { name: 'Pure Lightbox White', bg: '#FFFFFF', border: '#E4E4E7', grain: 35 },
                { name: 'Pitch Black', bg: '#000000', border: '#1C1A17', grain: 40 },
                { name: 'Warm Travertine', bg: '#F9F7F2', border: '#D8D3CA', grain: 30 },
                { name: 'Obsidian Noir', bg: '#141413', border: '#27272A', grain: 45 },
              ].map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => {
                    setExportFrameBg(p.bg);
                    setExportBorderColor(p.border);
                    setExportGrainIntensity(p.grain);
                    setStatusBanner(`Applied preset: ${p.name}`);
                  }}
                  className="px-3 py-1 rounded-full border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 font-mono text-[8.5px] uppercase tracking-wider text-nous-text hover:border-[#109E6C] transition-colors cursor-pointer"
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Reference Link & OpenGraph Share Card Ingestion Bar */}
        <div className="p-3 sm:p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-[#DDD7CD] dark:border-zinc-800 space-y-2.5 paper-card shadow-xs min-w-0 max-w-full overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <LinkIcon size={12} className="text-[#109E6C] shrink-0" />
              <span className="font-mono text-[9px] uppercase tracking-[0.14em] sm:tracking-[0.22em] text-nous-text font-semibold break-words">
                DROP REFERENCE LINK OR OPENGRAPH PIN
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
              <span className="font-mono text-[8.5px] text-nous-subtle shrink-0">
                Target: Frame {FILM_FRAME_SPECS[selectedCommencerSlotIndex]?.frameCode || selectedCommencerSlotIndex + 1}
              </span>
              <button
                type="button"
                onClick={() => setShowPinterestInfoModal(true)}
                className="font-mono text-[8.5px] text-[#109E6C] hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <HelpCircle size={10} className="shrink-0" />
                <span>Pinterest / Web Ingestion Logic</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 min-w-0">
            <div className="relative flex-1 min-w-0 w-full">
              <input
                type="url"
                value={referenceLinkInput}
                onChange={(e) => {
                  setReferenceLinkInput(e.target.value);
                  if (linkIngestFeedback) setLinkIngestFeedback(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleIngestReferenceLink();
                  }
                }}
                placeholder="Paste reference link or Pinterest pin (e.g. https://pin.it/5fbp6rFYp)..."
                className="w-full min-w-0 max-w-full box-border min-h-[44px] sm:min-h-[38px] pl-3.5 pr-10 py-2 rounded-xl bg-white dark:bg-zinc-800 border border-nous-border font-mono text-base sm:text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
              {referenceLinkInput && (
                <button
                  type="button"
                  onClick={() => {
                    setReferenceLinkInput('');
                    setLinkIngestFeedback(null);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-nous-subtle hover:text-nous-text text-xs"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
              <button
                type="button"
                onClick={() => handleIngestReferenceLink()}
                disabled={isIngestingLink || !referenceLinkInput.trim()}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-xl bg-[#141413] hover:bg-black text-white font-mono text-[9.5px] uppercase tracking-wider font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 shadow-xs whitespace-nowrap"
              >
                {isIngestingLink ? (
                  <>
                    <Loader2 size={12} className="animate-spin text-[#109E6C]" />
                    <span>INGESTING...</span>
                  </>
                ) : (
                  <>
                    <Download size={12} className="text-[#109E6C]" />
                    <span>INGEST LINK</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setReferenceLinkInput('https://pin.it/5fbp6rFYp');
                  setLinkIngestFeedback(null);
                }}
                className="px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 border border-[#DDD7CD] dark:border-zinc-700 font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle hover:text-nous-text cursor-pointer shrink-0"
                title="Load user Pinterest reference sample link"
              >
                Sample Pin
              </button>
            </div>
          </div>

          {linkIngestFeedback && (
            <div
              role={linkIngestFeedback.kind === 'error' ? 'alert' : 'status'}
              className={`px-3 py-2 rounded-xl border font-mono text-[10px] leading-relaxed ${
                linkIngestFeedback.kind === 'error'
                  ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300'
                  : 'bg-[#E6F7F0] dark:bg-emerald-950/30 border-[#109E6C]/35 text-[#0D7A53] dark:text-emerald-300'
              }`}
            >
              {linkIngestFeedback.message}
            </div>
          )}
        </div>

        {commencerFeedback && (
          <div
            role={commencerFeedback.kind === 'error' ? 'alert' : 'status'}
            className={`px-3.5 py-2.5 rounded-xl border text-xs flex items-start justify-between gap-3 ${
              commencerFeedback.kind === 'error'
                ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300'
                : commencerFeedback.kind === 'info'
                ? 'bg-[#F7F4EE] dark:bg-zinc-800/70 border-nous-border text-nous-text'
                : 'bg-[#E6F7F0] dark:bg-emerald-950/30 border-[#109E6C]/35 text-[#0D7A53] dark:text-emerald-300'
            }`}
          >
            <span className="leading-relaxed">{commencerFeedback.message}</span>
            <button
              type="button"
              aria-label="Dismiss board message"
              onClick={() => setCommencerFeedback(null)}
              className="shrink-0 opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* 3×3 Photographic Film Proof Board (Theme Inversion: Lightbox in Dark Mode, Pitch Black in Light Mode) */}
        {(() => {
          const hasAnyPopulatedSlot = commencerSlots.some(
            (s) => Boolean(s.imageUrl || s.visionNote || s.justification || s.fileName)
          );
          if (!hasAnyPopulatedSlot) return null;
          const matchingCount = commencerSlots.filter((s, i) => {
            const sp = FILM_FRAME_SPECS[i] || { frameCode: `0${i + 1}A` };
            return matchesTailorQuery(commencerSearchQuery, [
              sp.frameCode,
              s.roleTag,
              s.fileName,
              s.dominantHex,
              s.visionNote,
              s.justification,
            ]);
          }).length;
          return (
            <TailorGridSearchInput
              value={commencerSearchQuery}
              onChange={setCommencerSearchQuery}
              placeholder="Filter specimens by role, frame code, hex, or vision note..."
              ariaLabel="Filter film proof specimens"
              matchCount={matchingCount}
              totalCount={commencerSlots.length}
              testId="tailor-commencer-search"
              compact
              className="w-full sm:max-w-md"
            />
          );
        })()}
        <LayoutGroup id="tailor-commencer-grid">
        <motion.div
          layout
          transition={prefersReducedMotion ? { duration: 0 } : TAILOR_LAYOUT_SPRING}
          onPointerMove={handleTailorTiltPointerMove}
          onPointerLeave={handleTailorTiltPointerLeave}
          onPointerCancel={handleTailorTiltPointerLeave}
          className="tailor-chamber-grid grid grid-cols-3 gap-1.5 sm:gap-4 md:gap-5 min-w-0"
        >
          {commencerSlots.map((slot, idx) => {
            const spec = FILM_FRAME_SPECS[idx] || {
              frameCode: `0${idx + 1}A`,
              exposureNum: 13 + idx,
            };
            const isSelected = selectedCommencerSlotIndex === idx;
            const hasImage = Boolean(slot.imageUrl);
            const matchesFilter = matchesTailorQuery(commencerSearchQuery, [
              spec.frameCode,
              slot.roleTag,
              slot.fileName,
              slot.dominantHex,
              slot.visionNote,
              slot.justification,
            ]);
            const isDimmedByFilter = commencerSearchQuery.trim().length > 0 && !matchesFilter;

            return (
              <motion.div
                key={slot.id}
                layout
                initial={false}
                animate={{
                  y: 0,
                  scale: 1,
                  zIndex: isSelected ? 10 : 0,
                  ...(prefersReducedMotion ? {} : { boxShadow: TAILOR_CARD_REST_SHADOW }),
                }}
                whileHover={prefersReducedMotion ? undefined : TAILOR_CARD_HOVER}
                whileTap={prefersReducedMotion ? undefined : TAILOR_CARD_TAP}
                transition={prefersReducedMotion ? { duration: 0 } : TAILOR_REORDER_TRANSITION}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setSelectedCommencerSlotIndex(idx);
                  if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                    ingestFilesIntoCommencerSlots(e.dataTransfer.files, idx);
                  }
                }}
                onClick={() => {
                  setSelectedCommencerSlotIndex(idx);
                  if (!hasImage) {
                    activeSlotUploadIndexRef.current = idx;
                    setActiveSlotUploadIndex(idx);
                    commencerSingleInputRef.current?.click();
                  }
                }}
                style={{
                  backgroundColor: exportFrameBg || '#FFFFFF',
                  borderColor: exportBorderColor || '#E4E4E7',
                }}
                data-filter-match={matchesFilter ? 'true' : 'false'}
                className={`tailor-luminous-card min-w-0 will-change-transform rounded-lg sm:rounded-xl p-1.5 sm:p-2.5 md:p-3 space-y-1.5 sm:space-y-2 cursor-pointer group relative border transition-[opacity,filter,border-color] duration-200 ${
                  isSelected
                    ? 'shadow-md z-10'
                    : 'hover:border-[#109E6C]/50'
                } ${isDimmedByFilter ? 'opacity-30 grayscale-[45%]' : ''}`}
              >
                {isSelected && (
                  <motion.div
                    layoutId="tailor-commencer-active-ring"
                    aria-hidden="true"
                    transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
                    className="pointer-events-none absolute -inset-[2px] rounded-[10px] sm:rounded-[14px] ring-2 ring-[#109E6C] z-10"
                  />
                )}
                {/* Top film rebate sprocket indicators */}
                <div className="flex items-center justify-between px-0.5 sm:px-1 opacity-60">
                  <div className="w-2 sm:w-2.5 h-1 rounded-xs bg-[#22201D] dark:bg-zinc-200" />
                  <span className="hidden sm:inline font-mono text-[7px] text-zinc-500 dark:text-zinc-600 tracking-widest uppercase font-bold">
                    MIMI CO-100
                  </span>
                  <div className="w-2 sm:w-2.5 h-1 rounded-xs bg-[#22201D] dark:bg-zinc-200" />
                </div>

                {/* Film Frame Image */}
                <div className="relative aspect-[4/3] sm:aspect-square bg-[#050505] dark:bg-[#F4F4F5] rounded-xs overflow-hidden border border-black dark:border-zinc-300 flex items-center justify-center">
                  {hasImage ? (
                    <>
                      <img
                        src={slot.imageUrl}
                        alt={slot.fileName || `Specimen ${spec.frameCode}`}
                        data-parallax-layer="media"
                        className="w-full h-full object-cover filter contrast-[1.06]"
                      />
                      {/* Frame badge in bottom right (01A - 09A) */}
                      <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-xs bg-black/85 border border-white/20 font-mono text-[8.5px] font-bold text-white tracking-widest shadow-xs">
                        {spec.frameCode}
                      </div>

                      {/* Intent tag & provenance in top left */}
                      <div className="absolute top-1 left-1 max-w-[72%] truncate px-1.5 py-0.5 rounded-xs bg-black/80 border border-white/10 font-mono text-[7.5px] text-white/95 tracking-wider">
                        {isSampleCommencerSlot(slot) ? 'SAMPLE · ' : 'YOURS · '}
                        {slot.roleTag || 'SPECIMEN'}
                      </div>

                      {/* Deep Attribute Inspector Button */}
                      <button
                        type="button"
                        aria-label={`Inspect Frame ${spec.frameCode} attributes`}
                        data-testid={`commencer-inspect-${spec.frameCode}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedCommencerSlotIndex(idx);
                          setInspectedCommencerIndex(idx);
                        }}
                        className="absolute top-1 right-1 p-1 rounded-full bg-black/75 text-white/85 hover:text-emerald-300 hover:bg-black/90 transition-colors cursor-pointer"
                        title="Inspect specimen attributes"
                      >
                        <Eye size={10} />
                      </button>

                      {/* Clear Button */}
                      <button
                        type="button"
                        aria-label={`Clear Frame ${spec.frameCode}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setCommencerSlots((prev) =>
                            prev.map((s, i) =>
                              i === idx
                                ? {
                                    ...s,
                                    imageUrl: '',
                                    data: undefined,
                                    fileName: undefined,
                                    dominantHex: '',
                                    visionNote: '',
                                    justification: '',
                                  }
                                : s
                            )
                          );
                        }}
                        className="absolute bottom-1 left-1 p-1 rounded-full bg-black/80 text-white/80 opacity-0 group-hover:opacity-100 hover:text-red-400 transition-opacity"
                      >
                        <X size={10} />
                      </button>
                    </>
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-1 p-2 text-center">
                      <span className="font-mono text-[8px] text-zinc-500 dark:text-zinc-600 font-bold">{spec.frameCode}</span>
                      <Plus size={16} className="text-[#109E6C]" />
                      <span className="font-mono text-[7.5px] uppercase tracking-wider line-clamp-1 text-zinc-500 dark:text-zinc-600 font-medium">
                        {slot.roleTag || 'BLANK'}
                      </span>
                    </div>
                  )}
                </div>

                {/* Bottom Film Rebate Markings: Stock Code, Customizable Color Swatch, & Red Exposure Number */}
                <div className="flex items-center justify-between px-0.5 pt-0.5 font-mono leading-none">
                  <div className="flex items-center gap-1.5">
                    {/* Interactive Color Well Swatch */}
                    <button
                      type="button"
                      title={`Frame ${spec.frameCode} chromatic swatch: ${slot.dominantHex || spec.dominantHex || '#1C1917'} (Click to open color well)`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setColorPickerTargetSlotIndex(idx);
                        slotColorPickerRef.current?.click();
                      }}
                      className="w-3.5 h-3.5 rounded-full border border-black/20 dark:border-white/40 shadow-xs hover:scale-125 transition-transform cursor-pointer"
                      style={{ backgroundColor: slot.dominantHex || spec.dominantHex || '#1C1917' }}
                    />
                    <span className="hidden sm:inline text-[#7A746B] dark:text-zinc-600 text-[8px] uppercase tracking-wider font-semibold">
                      MIMI CO-100
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 min-w-0">
                    <TailorTouchpointBadge
                      touchpoints={collectCardTouchpoints([
                        slot.roleTag,
                        slot.visionNote,
                        slot.justification,
                        matchLinkedJournalTouchpoints(
                          [slot.roleTag, slot.fileName, slot.visionNote, slot.justification, slot.dominantHex],
                          journalExtraction.touchpoints
                        ),
                      ])}
                      journalCount={
                        matchLinkedJournalTouchpoints(
                          [slot.roleTag, slot.fileName, slot.visionNote, slot.justification, slot.dominantHex],
                          journalExtraction.touchpoints
                        ).length
                      }
                      active={inspectedCommencerIndex === idx}
                      inspectHint="Click to inspect frame"
                      testId={`commencer-touchpoints-${spec.frameCode}`}
                      onInspect={() => {
                        setSelectedCommencerSlotIndex(idx);
                        setInspectedCommencerIndex(idx);
                      }}
                    />
                    <span className="text-[#E24A33] dark:text-[#C82A18] font-bold text-[9.5px] sm:text-[10px] tabular-nums tracking-wide">
                      {spec.exposureNum}
                    </span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </motion.div>
        </LayoutGroup>

        {/* Hidden Global Color Well Input for Contact Sheet Swatches */}
        <input
          ref={slotColorPickerRef}
          type="color"
          className="hidden"
          value={
            colorPickerTargetSlotIndex !== null
              ? (commencerSlots[colorPickerTargetSlotIndex]?.dominantHex || '#1C1917')
              : '#1C1917'
          }
          onChange={(e) => {
            if (colorPickerTargetSlotIndex !== null) {
              handleCustomSwatchChange(colorPickerTargetSlotIndex, e.target.value);
            }
          }}
        />

        {/* 9-Frame Chromatic Vector Strip with Customizable Color Wells */}
        <div className="p-3 rounded-2xl bg-white/60 dark:bg-zinc-900/60 border border-[#DDD7CD] dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2.5 min-w-0 max-w-full overflow-hidden">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
            <Palette size={13} className="text-[#109E6C] shrink-0" />
            <span className="font-mono text-[9px] uppercase tracking-[0.14em] sm:tracking-[0.2em] text-nous-text font-semibold">
              CHROMATIC VECTOR REBATE:
            </span>
            <span className="font-mono text-[8px] text-nous-subtle">
              (Click any swatch to open color well)
            </span>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full py-0.5 min-w-0">
            {commencerSlots.map((s, i) => {
              const hex = s.dominantHex || FILM_FRAME_SPECS[i]?.dominantHex || '#1C1917';
              const code = FILM_FRAME_SPECS[i]?.frameCode || `0${i + 1}A`;
              return (
                <button
                  key={s.id}
                  type="button"
                  title={`Frame ${code} Swatch: ${hex} (Click to customize)`}
                  onClick={() => {
                    setColorPickerTargetSlotIndex(i);
                    slotColorPickerRef.current?.click();
                  }}
                  className="group relative flex items-center gap-1 px-2 py-1 rounded-md border border-nous-border hover:border-[#109E6C] bg-white dark:bg-zinc-800 transition-all cursor-pointer shadow-xs"
                >
                  <span
                    className="w-3 h-3 rounded-full border border-black/20 dark:border-white/20 group-hover:scale-110 transition-transform"
                    style={{ backgroundColor: hex }}
                  />
                  <span className="font-mono text-[8px] uppercase text-nous-subtle group-hover:text-nous-text font-bold">
                    {code}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Perforated Divider & Personal Taste Formulation CTA */}
        <div className="pt-6 border-t border-dashed border-[#DDD7CD] dark:border-zinc-800 space-y-4 min-w-0">
          <div className="text-center space-y-1">
            <div className="font-mono text-xs sm:text-sm font-bold uppercase tracking-[0.14em] sm:tracking-[0.24em] text-nous-text break-words">
              PERSONAL TASTE FORMULATION
            </div>
            <div className="font-sans text-xs text-nous-subtle leading-relaxed">
              Extract vocabulary, palette, materiality, and 5-axis tone directly from your 9-frame Commencer board.
            </div>
          </div>

          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={handleRunCommencerAnalysis}
              disabled={isAnalyzingCommencer}
              className="w-full max-w-md min-h-[48px] py-3.5 px-4 sm:px-6 rounded-2xl bg-[#141413] hover:bg-black text-white font-mono text-[11px] sm:text-xs font-semibold uppercase tracking-[0.12em] sm:tracking-[0.22em] transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm active:scale-[0.99] disabled:opacity-50 text-center"
            >
              {isAnalyzingCommencer ? (
                <>
                  <Loader2 size={14} className="animate-spin text-[#109E6C] shrink-0" />
                  <span>FORMULATING TASTE BASELINE...</span>
                </>
              ) : (
                <span>FORMULATE PERSONAL TASTE BASELINE</span>
              )}
            </button>
          </div>
        </div>

        {/* Specimen Intent & Curatorial Justification Drawer */}
        {(() => {
          const activeIdx = selectedCommencerSlotIndex;
          const activeSlot = commencerSlots[activeIdx] || commencerSlots[0];
          const activeSpec = FILM_FRAME_SPECS[activeIdx] || {
            frameCode: `0${activeIdx + 1}A`,
            exposureNum: 13 + activeIdx,
          };
          const hasActiveImage = Boolean(activeSlot?.imageUrl);

          return (
            <motion.div
              key={activeSlot?.id || `slot-${activeIdx}`}
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
              animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
              transition={{ duration: prefersReducedMotion ? 0.12 : 0.24, ease: ARCHIVAL_EASE }}
              className="p-3.5 sm:p-5 rounded-2xl bg-white/80 dark:bg-zinc-900/80 border border-[#DDD7CD] dark:border-zinc-700/80 space-y-4 min-w-0 max-w-full overflow-hidden"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDD7CD] dark:border-zinc-800 pb-3 min-w-0">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="px-2.5 py-1 rounded bg-[#0D0C0B] text-white font-mono text-[9px] font-bold tracking-widest border border-white/20 shrink-0">
                    FRAME {activeSpec.frameCode} (EXP. {activeSpec.exposureNum})
                  </span>
                  <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle break-words">
                    SPECIMEN INTENT & CURATORIAL JUSTIFICATION
                  </span>
                </div>

                {/* Quick 01A-09A Frame Selector Strip */}
                <div className="flex flex-wrap items-center gap-1 max-w-full">
                  {commencerSlots.map((s, i) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedCommencerSlotIndex(i)}
                      className={`w-7 h-7 sm:w-6 sm:h-6 rounded font-mono text-[9px] sm:text-[8.5px] font-bold transition-all cursor-pointer ${
                        selectedCommencerSlotIndex === i
                          ? 'bg-[#109E6C] text-white shadow-xs'
                          : 'bg-[#F2EFE9] dark:bg-zinc-800 text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      {FILM_FRAME_SPECS[i]?.frameCode.replace('A', '') || i + 1}
                    </button>
                  ))}
                </div>
              </div>

              {/* Freeform Role Intent Tag + Suggestion Chips */}
              <div className="space-y-2 min-w-0 max-w-full">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <label className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                    SPECIMEN ROLE INTENT / TAG (FREEFORM TEXT)
                  </label>
                  <span className="font-mono text-[8.5px] text-nous-subtle">
                    Type custom intent or click suggestions below
                  </span>
                </div>
                <input
                  type="text"
                  value={activeSlot?.roleTag || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCommencerSlots((prev) =>
                      prev.map((s, i) => (i === activeIdx ? { ...s, roleTag: val } : s))
                    );
                  }}
                  placeholder="e.g. Sculptural Form, Raw Material Enclosure, Typographic Eclipse..."
                  className="w-full min-w-0 max-w-full box-border min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F7F4EE] dark:bg-zinc-800 border border-nous-border font-serif italic text-base sm:text-sm text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
                {/* Suggestion Chips */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[
                    'Sculptural Form',
                    'Typographic Eclipse',
                    'Material Envelope',
                    'Window Prose',
                    'Polaroid Astronomy',
                    'Archival Folio',
                    'Collage Letterform',
                    'Price List Ephemera',
                    'Wrought-Iron Insignia',
                    'Architectural Shadow',
                    'Botanical Specimen',
                    'Textile Weave',
                  ].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => {
                        setCommencerSlots((prev) =>
                          prev.map((s, i) => (i === activeIdx ? { ...s, roleTag: chip } : s))
                        );
                      }}
                      className={`min-h-[30px] sm:min-h-0 px-2.5 sm:px-2 py-1 sm:py-0.5 rounded-full font-mono text-[8.5px] sm:text-[8px] uppercase tracking-wider transition-colors cursor-pointer border ${
                        activeSlot?.roleTag === chip
                          ? 'bg-[#109E6C] text-white border-[#109E6C]'
                          : 'bg-white dark:bg-zinc-800 border-[#DDD7CD] text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>

              {/* Curatorial Justification */}
              <div className="space-y-1.5 min-w-0 max-w-full">
                <label className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                  CURATORIAL JUSTIFICATION & AESTHETIC RATIONALE
                </label>
                <textarea
                  rows={3}
                  value={activeSlot?.justification || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCommencerSlots((prev) =>
                      prev.map((s, i) => (i === activeIdx ? { ...s, justification: val } : s))
                    );
                  }}
                  placeholder="State why this image belongs on your contact sheet and how it guides your zine's materiality, geometry, or mood..."
                  className="w-full min-w-0 max-w-full box-border min-h-[84px] px-3.5 py-2.5 rounded-xl bg-[#F7F4EE] dark:bg-zinc-800 border border-nous-border font-serif italic text-base sm:text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>

              {/* Source Upload and Extracted Palette */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-nous-border">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      activeSlotUploadIndexRef.current = activeIdx;
                      setActiveSlotUploadIndex(activeIdx);
                      commencerSingleInputRef.current?.click();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-nous-border hover:border-[#109E6C] font-mono text-[9px] uppercase tracking-wider text-nous-text flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Upload size={10} className="text-[#109E6C]" />
                    <span>{hasActiveImage ? 'Replace Specimen Image' : 'Upload Specimen Image'}</span>
                  </button>

                  {hasActiveImage && (
                    <button
                      type="button"
                      data-testid="tailor-draft-specimen-vision-btn"
                      onClick={() => handleDraftSingleSpecimenWithVision(activeIdx)}
                      disabled={draftingCommencerSlotIndex === activeIdx || isAnalyzingCommencer}
                      className="px-3 py-1.5 rounded-lg bg-[#E6F7F0] dark:bg-emerald-950/60 border border-[#109E6C]/45 hover:bg-[#109E6C] text-[#0D7A53] dark:text-emerald-300 hover:text-white font-mono text-[9px] font-semibold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                    >
                      {draftingCommencerSlotIndex === activeIdx ? (
                        <Loader2 size={10} className="animate-spin" />
                      ) : (
                        <Sparkles size={10} />
                      )}
                      <span>
                        {draftingCommencerSlotIndex === activeIdx
                          ? 'Drafting...'
                          : activeSlot?.justification?.trim()
                            ? 'Re-draft with Vision'
                            : 'Draft with Vision'}
                      </span>
                    </button>
                  )}

                  {hasActiveImage && (
                    <button
                      type="button"
                      onClick={() =>
                        setCommencerSlots((prev) =>
                          prev.map((s, i) =>
                            i === activeIdx
                              ? {
                                  ...s,
                                  imageUrl: '',
                                  data: undefined,
                                  fileName: undefined,
                                  dominantHex: '',
                                  visionNote: '',
                                  justification: '',
                                }
                              : s
                          )
                        )
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-nous-border hover:border-red-400 font-mono text-[9px] uppercase tracking-wider text-nous-subtle hover:text-red-600 cursor-pointer"
                    >
                      Clear Frame
                    </button>
                  )}
                </div>

                {activeSlot?.dominantHex && (
                  <div className="flex items-center gap-1.5 font-mono text-[9.5px] text-nous-subtle">
                    <span>EXTRACTED CHROMATIC:</span>
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/20"
                      style={{ backgroundColor: activeSlot.dominantHex }}
                    />
                    <span className="uppercase">{activeSlot.dominantHex}</span>
                  </div>
                )}
              </div>
            </motion.div>
          );
        })()}

        {/* Commencer Diff Preview & Apply / Merge Modal Drawer */}
        {commencerResult && (
          <div className="p-4 sm:p-6 rounded-2xl bg-[#FBF9F5] dark:bg-zinc-800/95 border border-[#109E6C]/50 shadow-xs space-y-5 min-w-0 max-w-full overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-nous-border pb-4 min-w-0">
              <div className="min-w-0 flex-1 space-y-1">
                <span className="block font-mono text-[9px] font-semibold uppercase tracking-[0.12em] sm:tracking-[0.24em] text-[#0D7A53] break-words">
                  COMMENCER VISION SYNTHESIS · TAILOR DRAFT REFILLED
                </span>
                <h3 className="font-serif italic text-xl sm:text-2xl text-nous-text leading-snug break-words [text-wrap:balance]">
                  Your Tailor Draft Has Been Refilled From This Board
                </h3>
              </div>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 shrink-0 w-full sm:w-auto">
                {preAnalysisSnapshot && (
                  <button
                    type="button"
                    onClick={handleUndoCommencerRefill}
                    className="w-full sm:w-auto min-h-[44px] sm:min-h-[38px] justify-center px-4 py-2 rounded-full bg-white dark:bg-zinc-900 text-nous-text border border-nous-border font-mono text-[10px] font-semibold uppercase tracking-wider hover:border-red-400 hover:text-red-600 transition-colors cursor-pointer text-center"
                  >
                    UNDO REFILL
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleApplyCommencerDiff('merge')}
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-[38px] justify-center px-4 py-2 rounded-full bg-[#E6F7F0] text-[#0D7A53] border border-[#109E6C] font-mono text-[10px] font-semibold uppercase tracking-wider hover:bg-[#109E6C] hover:text-white transition-colors cursor-pointer text-center"
                >
                  MERGE WITH PREVIOUS
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyCommencerDiff('replace')}
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-[38px] justify-center px-4 py-2 rounded-full bg-[#141413] text-white font-mono text-[10px] font-semibold uppercase tracking-wider hover:opacity-90 transition-opacity cursor-pointer text-center"
                >
                  KEEP AS BASELINE
                </button>
                <button
                  type="button"
                  aria-label="Close diff preview"
                  onClick={() => setCommencerResult(null)}
                  className="min-h-[40px] sm:min-h-[34px] min-w-[40px] sm:min-w-[34px] self-end sm:self-auto inline-flex items-center justify-center rounded-full border border-nous-border text-nous-subtle hover:text-nous-text cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            <p className="font-serif italic text-sm sm:text-base text-nous-text leading-relaxed bg-white dark:bg-zinc-900 p-3.5 sm:p-4 rounded-xl border border-nous-border break-words">
              “{commencerResult.collectiveSummary}”
            </p>

            {/* Per-Slot Vision Observations */}
            <div className="space-y-2 min-w-0">
              <span className="block font-mono text-[9px] uppercase tracking-[0.14em] sm:tracking-[0.2em] text-nous-subtle">
                PER-FRAME VISION OBSERVATIONS ({commencerResult.slotReadings.length})
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 min-w-0">
                {commencerResult.slotReadings.map((reading) => (
                  <div
                    key={reading.slotIndex}
                    className="p-3 rounded-xl bg-white dark:bg-zinc-900 border border-nous-border space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[8px] uppercase tracking-widest text-[#0D7A53] font-semibold">
                        FRAME 0{reading.slotIndex + 1} · {reading.roleTag.replace('_', ' ')}
                      </span>
                      <span
                        className="w-3 h-3 rounded-full border border-black/20"
                        style={{ backgroundColor: reading.dominantHex }}
                      />
                    </div>
                    <p className="font-serif italic text-xs text-nous-text">
                      {reading.observation}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Side-by-Side Diff Table: Current vs. Proposed */}
            <div className="grid md:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-white/70 dark:bg-zinc-900/60 border border-nous-border space-y-2.5">
                <span className="block font-mono text-[9px] uppercase tracking-widest text-nous-subtle">
                  CURRENT WORKING PROFILE
                </span>
                <div className="text-xs space-y-1.5">
                  <p>
                    <strong className="font-mono text-[9px] uppercase text-nous-subtle">VOCABULARY: </strong>
                    <span className="font-serif italic">{calibration.visualVocabulary.join(', ')}</span>
                  </p>
                  <p>
                    <strong className="font-mono text-[9px] uppercase text-nous-subtle">MATERIALITY: </strong>
                    <span className="font-serif italic">{calibration.materiality.join(', ')}</span>
                  </p>
                  <p>
                    <strong className="font-mono text-[9px] uppercase text-nous-subtle">OPTICAL / PRINT: </strong>
                    <span className="font-mono text-[10px]">
                      {(calibration.detailing || DEFAULT_TAILOR_DETAILING).opticalSignature.lensCharacter} ·{' '}
                      {(calibration.detailing || DEFAULT_TAILOR_DETAILING).printFinishing.paperStock}
                    </span>
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#E6F7F0]/40 dark:bg-zinc-900 border border-[#109E6C]/50 space-y-2.5">
                <span className="block font-mono text-[9px] uppercase tracking-widest text-[#0D7A53] font-semibold">
                  EXTRACTED COMMENCER BASELINE (PROPOSED)
                </span>
                <div className="text-xs space-y-1.5">
                  <p>
                    <strong className="font-mono text-[9px] uppercase text-[#0D7A53]">VOCABULARY: </strong>
                    <span className="font-serif italic">
                      {(commencerResult.proposedCalibration.visualVocabulary || []).join(', ')}
                    </span>
                  </p>
                  <p>
                    <strong className="font-mono text-[9px] uppercase text-[#0D7A53]">MATERIALITY: </strong>
                    <span className="font-serif italic">
                      {(commencerResult.proposedCalibration.materiality || []).join(', ')}
                    </span>
                  </p>
                  <p>
                    <strong className="font-mono text-[9px] uppercase text-[#0D7A53]">OPTICAL / PRINT: </strong>
                    <span className="font-mono text-[10px]">
                      {commencerResult.proposedCalibration.detailing?.opticalSignature.lensCharacter} ·{' '}
                      {commencerResult.proposedCalibration.detailing?.printFinishing.paperStock}
                    </span>
                  </p>
                  <div className="flex items-center gap-1.5 pt-1">
                    <strong className="font-mono text-[9px] uppercase text-[#0D7A53]">SWATCHES: </strong>
                    {(commencerResult.proposedCalibration.chromatics?.favoriteColors || []).map((hex, i) => (
                      <span
                        key={i}
                        className="w-4 h-4 rounded-full border border-black/20"
                        style={{ backgroundColor: hex }}
                        title={hex}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Extracted Aesthetic Aura & Compiled Upload Signals Preview */}
            {(commencerResult.proposedAestheticAura ||
              commencerResult.proposedCalibration.expressiveOntology?.aestheticAura) && (() => {
              const extractedAura =
                commencerResult.proposedAestheticAura ||
                commencerResult.proposedCalibration.expressiveOntology?.aestheticAura;
              const signals = commencerResult.compiledAuraSignals;
              if (!extractedAura) return null;
              return (
                <div
                  data-testid="tailor-extracted-aura-card"
                  data-provenance-card="true"
                  onClick={(e) => {
                    if (isInteractiveCardClick(e.target)) return;
                    setCommencerAuraExpanded((prev) => !prev);
                  }}
                  className="porcelain-card rounded-3xl p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-nous-border/70 pb-2.5">
                    <div>
                      <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
                        Synthesized Aesthetic Aura · Applied on Merge or Baseline
                      </span>
                      <h4 className="font-serif italic text-lg text-nous-text">
                        Medium-Independent Aura Extracted from Uploads
                      </h4>
                    </div>
                    {signals && (
                      <span className="font-mono text-[9.5px] text-nous-subtle">
                        {signals.chromaticTemperature}
                      </span>
                    )}
                  </div>
                  <div className="grid md:grid-cols-2 gap-3 text-xs">
                    <div className="space-y-1">
                      <span className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                        Ambient Identity
                      </span>
                      <p className="font-serif text-sm text-nous-text leading-relaxed">
                        {extractedAura.ambientIdentity}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <span className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                        Emotional Atmosphere
                      </span>
                      <p className="font-serif text-sm text-nous-text leading-relaxed">
                        {extractedAura.emotionalAtmosphere}
                      </p>
                    </div>
                    {extractedAura.aestheticTensions.length > 0 && (
                      <div className="space-y-1">
                        <span className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                          Aesthetic Tensions
                        </span>
                        <p className="font-sans text-xs text-nous-text">
                          {extractedAura.aestheticTensions.join(' · ')}
                        </p>
                      </div>
                    )}
                    {extractedAura.conceptualAssociations.length > 0 && (
                      <div className="space-y-1">
                        <span className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                          Conceptual Associations
                        </span>
                        <p className="font-sans text-xs text-nous-text">
                          {extractedAura.conceptualAssociations.join(' · ')}
                        </p>
                      </div>
                    )}
                  </div>

                  <PorcelainProvenanceDrawer
                    eyebrow="COMMENCER · EXTRACTED AURA PROVENANCE"
                    title="Upload-Synthesized Aesthetic Aura"
                    subtitle="Distilled from your uploaded Commencer contact sheet references prior to baseline merge."
                    expanded={commencerAuraExpanded}
                    onExpandedChange={setCommencerAuraExpanded}
                    notes={[
                      { heading: 'Ambient Identity', body: extractedAura.ambientIdentity },
                      { heading: 'Emotional Atmosphere', body: extractedAura.emotionalAtmosphere },
                    ]}
                    provenance={[
                      {
                        label: 'Chromatic Temp',
                        value: signals?.chromaticTemperature || 'Balanced',
                        accent: true,
                      },
                      {
                        label: 'Extraction Source',
                        value: 'Commencer Upload Grid',
                      },
                      {
                        label: 'Tensions Extracted',
                        value: `${extractedAura.aestheticTensions.length}`,
                      },
                      {
                        label: 'Conceptual Links',
                        value: `${extractedAura.conceptualAssociations.length}`,
                      },
                    ]}
                    lineageItems={[
                      ...extractedAura.aestheticTensions,
                      ...extractedAura.conceptualAssociations,
                    ]}
                    testIdPrefix="tailor-extracted-aura-provenance"
                  />
                </div>
              );
            })()}
          </div>
        )}
          {/* Continue to Step 02 (What Tailor noticed) */}
          {tailorExperienceMode === 'guided' && guidedStage === 'commencer' && (
            <div className="pt-4 border-t border-nous-border/70 flex flex-wrap items-center justify-between gap-3">
              <span className="font-sans text-xs text-nous-subtle">
                Start with even 1 reference image — 9 is optional.
              </span>
              <button
                type="button"
                data-testid="tailor-references-next-btn"
                onClick={() => {
                  userNavigatedRef.current = true;
                  setGuidedStage('observations');
                }}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0D7A53] hover:bg-[#0A6343] text-white font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>See what Tailor noticed</span>
                <ArrowRight size={13} aria-hidden="true" />
              </button>
            </div>
          )}
      </section>

      {/* FINE-TUNE 5-GROUP WORKBENCH (Left column inside unified 2-column grid) */}
      <div
        hidden={tailorExperienceMode !== 'advanced'}
        data-testid="tailor-calibration-column"
        className="space-y-5 xl:space-y-6 min-w-0"
      >
          {/* Visual & Material Group: Aura & Ontology + Visual Vocabulary */}
          <div hidden={activeFineTuneGroup !== 'visual-material'} className="space-y-5 xl:space-y-6 min-w-0">
          <AestheticAuraAndOntologyPanel
            calibration={effectiveCalibration}
            onUpdateOntology={(nextOntology) => {
              setCalibration((prev) => ({
                ...prev,
                expressiveOntology: nextOntology,
              }));
              setApprovalStatus('draft');
            }}
            onImportLegacyCalibration={(merged, summary) => {
              setCalibration(merged);
              if (merged.brandIdentity?.brandName) setBrandName(merged.brandIdentity.brandName);
              if (merged.brandIdentity?.brandThesis) setBrandTagline(merged.brandIdentity.brandThesis);
              if (merged.brandIdentity?.houseRules) setBrandRules(merged.brandIdentity.houseRules);
              setApprovalStatus('draft');
              setStatusBanner(summary);
            }}
          />

          <section
            id="tailor-axis-01"
            data-provenance-card="true"
            onClick={(e) => {
              if (isInteractiveCardClick(e.target)) return;
              setAxis01ProvenanceExpanded((prev) => !prev);
            }}
            className="porcelain-card rounded-3xl p-5 sm:p-6 space-y-4 min-w-0"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-nous-subtle block">
                  Visual Vocabulary (Artists, Films, Aesthetics)
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {calibration.visualVocabulary.map((item, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FBF9F5] dark:bg-zinc-800 border border-nous-border font-serif italic text-base text-nous-text"
                >
                  <span>{item}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${item}`}
                    onClick={() => {
                      setCalibration((prev) => ({
                        ...prev,
                        visualVocabulary: prev.visualVocabulary.filter((_, i) => i !== idx),
                      }));
                      markWorkingDraftForked();
                    }}
                    className="text-nous-subtle hover:text-red-600"
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                data-testid="tailor-vocab-input"
                value={newVocab}
                onChange={(e) => setNewVocab(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newVocab.trim()) {
                    e.preventDefault();
                    setCalibration((prev) => ({
                      ...prev,
                      visualVocabulary: [...prev.visualVocabulary, newVocab.trim()],
                    }));
                    setNewVocab('');
                    markWorkingDraftForked();
                  }
                }}
                placeholder="Add artist, director, monograph, or reference..."
                className="flex-1 rounded-full bg-[#F7F4EE] dark:bg-zinc-800/80 border border-nous-border px-4 py-2 text-sm font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
              <button
                type="button"
                data-testid="tailor-vocab-add-btn"
                onClick={() => {
                  if (!newVocab.trim()) return;
                  setCalibration((prev) => ({
                    ...prev,
                    visualVocabulary: [...prev.visualVocabulary, newVocab.trim()],
                  }));
                  setNewVocab('');
                  markWorkingDraftForked();
                }}
                className="px-4 py-2 rounded-full bg-[#141413] text-white font-sans text-[10px] font-semibold uppercase tracking-[0.2em] flex items-center gap-1 cursor-pointer"
              >
                <Plus size={12} />
                <span>ADD</span>
              </button>
            </div>

            <PorcelainProvenanceDrawer
              eyebrow="TAILOR AXIS 01 · VOCABULARY PROVENANCE"
              title="Visual Vocabulary & Proof Ledger"
              subtitle="Reference canon anchoring Studio generation and Proof Archive revisions."
              expanded={axis01ProvenanceExpanded}
              onExpandedChange={setAxis01ProvenanceExpanded}
              notes={[
                {
                  heading: 'Calibration Notes',
                  body:
                    calibration.editorialIntent ||
                    'Visual vocabulary terms steer visual composition, lighting references, and archival citations across Studio zines.',
                },
                {
                  heading: 'Proof Governance',
                  body:
                    effectiveProofState === 'approved'
                      ? `Approved proof ${activeProofCode || 'P/01'} is actively inherited by Studio. Any edit forks a working draft until re-anchored.`
                      : effectiveProofState === 'anchored'
                      ? `Proof ${activeProofCode || 'P/01'} is versioned in the Proof Archive and awaits approval to become Studio's active baseline.`
                      : 'Working draft is currently editable locally; anchor a proof to preserve a versioned snapshot.',
                },
              ]}
              provenance={[
                {
                  label: 'Proof State',
                  value:
                    effectiveProofState === 'approved'
                      ? `${activeProofCode || 'P/01'} Approved`
                      : effectiveProofState === 'anchored'
                      ? `${activeProofCode || 'P/01'} Anchored`
                      : 'Draft (Editable)',
                  accent: effectiveProofState === 'approved',
                },
                { label: 'Persistence', value: persistenceCopy.label },
                { label: 'Vocabulary Terms', value: `${calibration.visualVocabulary.length}` },
                { label: 'Cultural Lineage', value: `${calibration.culturalLineage.length}` },
                { label: 'Saved Proofs', value: `${versions.length}` },
              ]}
              lineageItems={calibration.visualVocabulary}
              triggerHint={`${calibration.visualVocabulary.length} references · ${persistenceCopy.label}`}
              testIdPrefix="tailor-axis01-provenance"
            />
          </section>
          </div>

          {/* House palette Group */}
          <section
            id="tailor-axis-02"
            hidden={activeFineTuneGroup !== 'house-palette'}
            className="porcelain-card rounded-3xl p-6 space-y-5"
          >
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-nous-text">House palette</h3>
              <p className="text-xs text-nous-subtle">
                Reusable publishing preferences for your zines. App UI theme colors live in the global menu.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-6">
              <div className="space-y-2.5">
                <span className="block text-xs font-medium text-nous-text">
                  House swatches
                </span>
                <p className="text-xs text-nous-subtle">
                  Editing a frame swatch on your board leaves this palette untouched until you choose Add to house palette.
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {calibration.chromatics.favoriteColors.map((hex, i) => (
                    <button
                      key={i}
                      type="button"
                      title={`Remove ${hex} from house palette`}
                      onClick={() => {
                        setCalibration((prev) => ({
                          ...prev,
                          chromatics: {
                            ...prev.chromatics,
                            favoriteColors: prev.chromatics.favoriteColors.filter(
                              (_, idx) => idx !== i
                            ),
                          },
                        }));
                        setApprovalStatus('draft');
                      }}
                      className="w-8 h-8 rounded-full border border-black/20 flex items-center justify-center group cursor-pointer"
                      style={{ backgroundColor: hex }}
                    >
                      <X
                        size={10}
                        className="opacity-0 group-hover:opacity-100 text-white drop-shadow"
                      />
                    </button>
                  ))}
                  <input
                    type="color"
                    aria-label="Pick house swatch color"
                    value={newFavColor}
                    onChange={(e) => setNewFavColor(e.target.value)}
                    className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setCalibration((prev) => ({
                        ...prev,
                        chromatics: {
                          ...prev.chromatics,
                          favoriteColors: Array.from(
                            new Set([...prev.chromatics.favoriteColors, newFavColor.toUpperCase()])
                          ),
                        },
                      }));
                      setApprovalStatus('draft');
                    }}
                    className="px-3 py-1 rounded-lg border border-nous-border bg-nous-surface text-xs font-medium text-nous-text hover:border-[#0D7A53] cursor-pointer"
                  >
                    + Add swatch
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                <span className="block text-xs font-medium text-nous-text">
                  Usually avoid
                </span>
                <p className="text-xs text-nous-subtle">
                  Soft preferences that yield whenever an issue brief calls for them.
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {(calibration.chromatics.usuallyAvoidColors || []).map((hex, i) => (
                    <button
                      key={`${hex}-${i}`}
                      type="button"
                      title={`Remove ${hex} from Usually avoid`}
                      onClick={() => {
                        setCalibration((prev) => ({
                          ...prev,
                          chromatics: {
                            ...prev.chromatics,
                            usuallyAvoidColors: (prev.chromatics.usuallyAvoidColors || []).filter(
                              (_, idx) => idx !== i
                            ),
                          },
                        }));
                        setApprovalStatus('draft');
                      }}
                      className="w-8 h-8 rounded-full border border-nous-border relative flex items-center justify-center cursor-pointer"
                      style={{ backgroundColor: hex }}
                    >
                      <span className="w-full h-0.5 bg-neutral-900/70 rotate-45 absolute" />
                    </button>
                  ))}
                  <input
                    type="color"
                    aria-label="Pick color to usually avoid"
                    value={newRejColor}
                    onChange={(e) => setNewRejColor(e.target.value)}
                    className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setCalibration((prev) => ({
                        ...prev,
                        chromatics: {
                          ...prev.chromatics,
                          usuallyAvoidColors: Array.from(
                            new Set([
                              ...(prev.chromatics.usuallyAvoidColors || []),
                              newRejColor.toUpperCase(),
                            ])
                          ),
                        },
                      }));
                      setApprovalStatus('draft');
                    }}
                    className="px-3 py-1 rounded-lg border border-nous-border bg-nous-surface text-xs font-medium text-nous-text hover:border-[#0D7A53] cursor-pointer"
                  >
                    + Usually avoid
                  </button>
                </div>

                {/* Legacy strict exclusions preserved until explicit user migration */}
                {calibration.chromatics.rejectedColors.length > 0 && (
                  <div
                    data-testid="tailor-legacy-rejected-colors"
                    className="mt-3 rounded-xl border border-nous-border bg-nous-surface p-3 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-nous-text">
                        Saved strict exclusions ({calibration.chromatics.rejectedColors.length})
                      </span>
                      <button
                        type="button"
                        data-testid="tailor-migrate-rejected-colors-btn"
                        onClick={() => {
                          setCalibration((prev) => moveRejectedColorsToUsuallyAvoid(prev));
                          setApprovalStatus('draft');
                          setStatusBanner(
                            'Moved saved color exclusions to Usually avoid (now yields to issue briefs).'
                          );
                        }}
                        className="text-xs font-medium text-[#0D7A53] dark:text-[#109E6C] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
                      >
                        Move these to Usually avoid
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {calibration.chromatics.rejectedColors.map((hex, i) => (
                        <button
                          key={`legacy-${hex}-${i}`}
                          type="button"
                          title={`Remove legacy exclusion ${hex}`}
                          onClick={() => {
                            setCalibration((prev) => ({
                              ...prev,
                              chromatics: {
                                ...prev.chromatics,
                                rejectedColors: prev.chromatics.rejectedColors.filter(
                                  (_, idx) => idx !== i
                                ),
                              },
                            }));
                            setApprovalStatus('draft');
                          }}
                          className="w-6 h-6 rounded-full border border-red-400/70 relative flex items-center justify-center cursor-pointer"
                          style={{ backgroundColor: hex }}
                        >
                          <span className="w-full h-0.5 bg-red-600 rotate-45 absolute" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Lightweight saved-palette picker (full creation/editing lives in Foundry) */}
            <ChromaticThemeBuilder
              ownerId={uid}
              scope="personal"
              pickerOnly
              activeThemeRef={calibration.chromatics.activeThemeRef}
              calibration={effectiveCalibration}
              onManageInFoundry={() => {
                userNavigatedRef.current = true;
                setActiveFineTuneGroup('brand-extras');
              }}
              onSelectThemeRef={(nextRef) => {
                setCalibration((prev) => ({
                  ...prev,
                  chromatics: {
                    ...prev.chromatics,
                    activeThemeRef: nextRef,
                  },
                }));
                setApprovalStatus('draft');
              }}
            />

            {/* Opt-in: Choose which curated branding palette leads first when sharing an issue */}
            <div
              data-testid="tailor-share-branding-toggle"
              className="pt-5 border-t border-nous-border/70 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-0.5 max-w-xl">
                  <span className="block text-xs font-semibold text-nous-text">
                    Share &amp; OpenGraph Branding (Opt-in)
                  </span>
                  <p className="text-xs text-nous-subtle">
                    Choose whether an issue&rsquo;s cover art or a curated branding palette leads first when sharing links.
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="Default share branding mode"
                  className="inline-flex rounded-lg bg-nous-surface p-0.5 border border-nous-border/70 shrink-0"
                >
                  {(
                    [
                      { id: 'cover', label: 'Edition cover' },
                      { id: 'calibration', label: 'Curated palette' },
                    ] as const
                  ).map((opt) => {
                    const active =
                      (calibration.editorialStyle?.defaultShareBrandingMode || 'cover') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setCalibration((prev) => ({
                            ...prev,
                            editorialStyle: {
                              ...prev.editorialStyle,
                              defaultShareBrandingMode: opt.id,
                              preferredSharePaletteId:
                                prev.editorialStyle?.preferredSharePaletteId || 'issue_calibration',
                            },
                          }));
                          setApprovalStatus('draft');
                          setStatusBanner(
                            opt.id === 'calibration'
                              ? 'Curated palette set to lead first when sharing issues (opt-in).'
                              : 'Edition cover set to lead first when sharing issues.'
                          );
                        }}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-nous-base text-nous-text shadow-xs'
                            : 'text-nous-subtle hover:text-nous-text'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {(calibration.editorialStyle?.defaultShareBrandingMode || 'cover') ===
                'calibration' && (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
                  {sharePaletteOptions.map((option) => {
                    const selectedId =
                      calibration.editorialStyle?.preferredSharePaletteId || 'issue_calibration';
                    const isSelected = selectedId === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => {
                          setCalibration((prev) => ({
                            ...prev,
                            editorialStyle: {
                              ...prev.editorialStyle,
                              defaultShareBrandingMode: 'calibration',
                              preferredSharePaletteId: option.id,
                              preferredSharePaletteLabel: option.label,
                            },
                          }));
                          setApprovalStatus('draft');
                          setStatusBanner(`“${option.label}” will lead first on shared issue previews.`);
                        }}
                        className={`text-left rounded-xl border p-3 space-y-2 transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#109E6C] bg-[#FAF8F4] dark:bg-stone-900/85'
                            : 'border-nous-border bg-nous-surface hover:border-nous-text/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-nous-text truncate">
                            {option.label}
                          </span>
                          <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
                            {option.swatches.map((s) => (
                              <span
                                key={`${option.id}-${s.role}`}
                                className="w-3 h-3 rounded-sm border border-black/15 dark:border-white/20"
                                style={{ backgroundColor: s.hex }}
                              />
                            ))}
                          </div>
                        </div>
                        <p className="text-[11px] text-nous-subtle leading-snug line-clamp-2">
                          {option.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Opt-in: Taste Reading Add-On & Handshake Share Card */}
            <div
              data-testid="tailor-taste-reading-optin"
              className="pt-5 border-t border-nous-border/70 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-0.5 max-w-xl">
                  <span className="block text-xs font-semibold text-nous-text">
                    Taste Reading &amp; Handshake Card (Profile Opt-in)
                  </span>
                  <p className="text-xs text-nous-subtle">
                    Share an understated reading card—taste profile, house swatches, and Foundry plate—as an added zine plate and on your profile handshake card. Prompt blocks stay private unless you opt in.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isSavingTasteReading}
                  aria-pressed={activeTasteReading.enabled}
                  onClick={() =>
                    void handleUpdateTasteReadingPrefs({
                      enabled: !activeTasteReading.enabled,
                    })
                  }
                  className={`px-3 py-1.5 rounded-xl font-sans text-xs font-medium border transition-colors cursor-pointer shrink-0 disabled:opacity-60 ${
                    activeTasteReading.enabled
                      ? 'border-[#109E6C]/50 bg-[#109E6C]/12 text-[#0D7A53] dark:text-[#109E6C]'
                      : 'border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {isSavingTasteReading
                    ? 'Saving…'
                    : activeTasteReading.enabled
                      ? 'Enabled'
                      : 'Enable'}
                </button>
              </div>

              {tasteReadingFeedback && (
                <p
                  role={tasteReadingFeedback.kind === 'error' ? 'alert' : 'status'}
                  className={`text-xs font-sans ${
                    tasteReadingFeedback.kind === 'error'
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-[#0D7A53] dark:text-[#109E6C]'
                  }`}
                >
                  {tasteReadingFeedback.message}
                </p>
              )}

              {activeTasteReading.enabled && (
                <div className="space-y-4">
                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    <label className="flex items-start gap-2.5 rounded-xl border border-nous-border bg-nous-surface p-3 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={isSavingTasteReading}
                        checked={activeTasteReading.includeAsZinePlateByDefault}
                        onChange={(e) =>
                          void handleUpdateTasteReadingPrefs({
                            includeAsZinePlateByDefault: e.target.checked,
                          })
                        }
                        className="mt-0.5 h-3.5 w-3.5 accent-[#109E6C]"
                      />
                      <span className="space-y-0.5 text-xs">
                        <span className="block font-medium text-nous-text">Add as zine plate</span>
                        <span className="block text-[11px] text-nous-subtle">
                          Attach as a collapsible plate in new editions.
                        </span>
                      </span>
                    </label>

                    <label className="flex items-start gap-2.5 rounded-xl border border-nous-border bg-nous-surface p-3 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={isSavingTasteReading}
                        checked={activeTasteReading.showOnHandshakeCard}
                        onChange={(e) =>
                          void handleUpdateTasteReadingPrefs({
                            showOnHandshakeCard: e.target.checked,
                          })
                        }
                        className="mt-0.5 h-3.5 w-3.5 accent-[#109E6C]"
                      />
                      <span className="space-y-0.5 text-xs">
                        <span className="block font-medium text-nous-text">Handshake card</span>
                        <span className="block text-[11px] text-nous-subtle">
                          Display on your profile card when adding friends.
                        </span>
                      </span>
                    </label>

                    <label className="flex items-start gap-2.5 rounded-xl border border-nous-border bg-nous-surface p-3 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={isSavingTasteReading}
                        checked={activeTasteReading.showOnStand !== false}
                        onChange={(e) =>
                          void handleUpdateTasteReadingPrefs({
                            showOnStand: e.target.checked,
                          })
                        }
                        className="mt-0.5 h-3.5 w-3.5 accent-[#109E6C]"
                      />
                      <span className="space-y-0.5 text-xs">
                        <span className="block font-medium text-nous-text">Show on Stand</span>
                        <span className="block text-[11px] text-nous-subtle">
                          Show as a profile card on your public /@handle Stand.
                        </span>
                      </span>
                    </label>

                    <label className="flex items-start gap-2.5 rounded-xl border border-nous-border bg-nous-surface p-3 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={isSavingTasteReading}
                        checked={activeTasteReading.includePromptBlock}
                        onChange={(e) =>
                          void handleUpdateTasteReadingPrefs({
                            includePromptBlock: e.target.checked,
                          })
                        }
                        className="mt-0.5 h-3.5 w-3.5 accent-[#109E6C]"
                      />
                      <span className="space-y-0.5 text-xs">
                        <span className="block font-medium text-nous-text">Share prompt block</span>
                        <span className="block text-[11px] text-nous-subtle">
                          Off by default. Includes your Tailor prompt block.
                        </span>
                      </span>
                    </label>
                  </div>

                  <TasteReadingCard reading={activeTasteReading} variant="preview" />
                </div>
              )}
            </div>
          </section>

          {/* Visual & Material Group: Material & Sensory Language */}
          <section
            id="tailor-axis-03"
            hidden={activeFineTuneGroup !== 'visual-material'}
            className="porcelain-card rounded-3xl p-5 sm:p-6 space-y-4 min-w-0 flex flex-col"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-nous-subtle">
                Material &amp; Sensory Language
              </span>
            </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Honed travertine',
                  'Frosted glass',
                  'Uncoated cotton rag',
                  '35mm silver gelatin grain',
                  'Silk velvet',
                  'Board-formed concrete',
                  'Translucent vellum',
                  'Obsidian glass',
                ].map((mat) => {
                  const active = calibration.materiality.includes(mat);
                  return (
                    <button
                      key={mat}
                      type="button"
                      onClick={() => {
                        setCalibration((prev) => ({
                          ...prev,
                          materiality: active
                            ? prev.materiality.filter((m) => m !== mat)
                            : [...prev.materiality, mat],
                        }));
                        setApprovalStatus('draft');
                      }}
                      className={`px-3 py-1.5 rounded-full font-sans text-[10px] uppercase tracking-[0.14em] border transition-all ${
                        active
                          ? 'bg-[#E6F7F0] text-[#0D7A53] border-[#109E6C] font-semibold'
                          : 'bg-[#FBF9F5] dark:bg-zinc-800 text-nous-subtle border-nous-border hover:text-nous-text'
                      }`}
                    >
                      {mat}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2 mt-auto pt-1 min-w-0">
                <input
                  type="text"
                  value={newMaterial}
                  onChange={(e) => setNewMaterial(e.target.value)}
                  placeholder="Custom texture..."
                  className="flex-1 min-w-0 rounded-full bg-[#F7F4EE] dark:bg-zinc-800 border border-nous-border px-3.5 py-1.5 text-xs font-serif"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newMaterial.trim()) return;
                    setCalibration((prev) => ({
                      ...prev,
                      materiality: [...prev.materiality, newMaterial.trim()],
                    }));
                    setNewMaterial('');
                  }}
                  className="px-3 py-1.5 rounded-full bg-[#141413] text-white text-[9px] font-mono uppercase shrink-0"
                >
                  Add
                </button>
              </div>
              <div className="pt-2 border-t border-nous-border">
                <label className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle mb-1">
                  SENSORY &amp; TACTILE ATMOSPHERE WRITE-IN (OPTIONAL)
                </label>
                <textarea
                  rows={2}
                  value={normalizeExpressiveOntology(calibration.expressiveOntology).sensoryLanguageWriteIn || ''}
                  onChange={(e) => {
                    const note = e.target.value;
                    setCalibration((prev) => ({
                      ...prev,
                      expressiveOntology: {
                        ...normalizeExpressiveOntology(prev.expressiveOntology),
                        sensoryLanguageWriteIn: note,
                      },
                    }));
                    setApprovalStatus('draft');
                  }}
                  placeholder="Describe tactile weight, surface temperature, acoustics, or finish beyond physical paper..."
                  className="w-full rounded-xl bg-[#F7F4EE] dark:bg-zinc-800 border border-nous-border px-3 py-2 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>

              <div className="pt-3 border-t border-nous-border space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-nous-subtle font-semibold">
                    References &amp; what to borrow
                  </span>
                  <span className="text-[10px] text-nous-subtle">
                    Describe what to borrow instead of bare names.
                  </span>
                </div>
                <div className="space-y-2">
                  {buildDefaultReferenceNotes(calibration).map((note) => (
                    <div
                      key={note.id}
                      className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl bg-[#FBF9F5] dark:bg-zinc-800/60 border border-nous-border px-3 py-2"
                    >
                      <input
                        type="text"
                        value={note.reference}
                        onChange={(e) => {
                          const nextRef = e.target.value;
                          setCalibration((prev) => {
                            const current = buildDefaultReferenceNotes(prev);
                            return {
                              ...prev,
                              editorialStyle: {
                                ...prev.editorialStyle,
                                referenceNotes: current.map((n) =>
                                  n.id === note.id ? { ...n, reference: nextRef } : n
                                ),
                              },
                            };
                          });
                          setApprovalStatus('draft');
                        }}
                        placeholder="Reference (e.g. Carlo Scarpa)"
                        className="sm:w-44 shrink-0 rounded-lg bg-white dark:bg-zinc-900 border border-nous-border px-2.5 py-1 text-xs font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
                      />
                      <input
                        type="text"
                        value={note.borrowNote}
                        onChange={(e) => {
                          const nextBorrow = e.target.value;
                          setCalibration((prev) => {
                            const current = buildDefaultReferenceNotes(prev);
                            return {
                              ...prev,
                              editorialStyle: {
                                ...prev.editorialStyle,
                                referenceNotes: current.map((n) =>
                                  n.id === note.id ? { ...n, borrowNote: nextBorrow } : n
                                ),
                              },
                            };
                          });
                          setApprovalStatus('draft');
                        }}
                        placeholder="What to borrow (e.g. precise material junctions)"
                        className="flex-1 min-w-0 rounded-lg bg-white dark:bg-zinc-900 border border-nous-border px-2.5 py-1 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setCalibration((prev) => {
                            const current = buildDefaultReferenceNotes(prev);
                            return {
                              ...prev,
                              editorialStyle: {
                                ...prev.editorialStyle,
                                referenceNotes: current.filter((n) => n.id !== note.id),
                              },
                            };
                          });
                          setApprovalStatus('draft');
                        }}
                        className="self-end sm:self-center text-[10px] font-mono uppercase tracking-wider text-nous-subtle hover:text-rose-600 px-1.5 py-1 cursor-pointer shrink-0"
                        aria-label={`Remove reference ${note.reference}`}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                  {buildDefaultReferenceNotes(calibration).length === 0 && (
                    <p className="text-[11px] italic text-nous-subtle">
                      No reference notes yet. Add one below (for example: &ldquo;Carlo Scarpa&rdquo; &rarr; &ldquo;precise material junctions&rdquo;).
                    </p>
                  )}
                </div>
                <div className="flex flex-col sm:flex-row gap-2 pt-1 min-w-0">
                  <input
                    type="text"
                    value={newBorrowRef}
                    onChange={(e) => setNewBorrowRef(e.target.value)}
                    placeholder="Reference name..."
                    className="sm:w-44 shrink-0 rounded-full bg-[#F7F4EE] dark:bg-zinc-800 border border-nous-border px-3.5 py-1.5 text-xs font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
                  />
                  <input
                    type="text"
                    value={newBorrowNote}
                    onChange={(e) => setNewBorrowNote(e.target.value)}
                    placeholder="What to borrow from it..."
                    className="flex-1 min-w-0 rounded-full bg-[#F7F4EE] dark:bg-zinc-800 border border-nous-border px-3.5 py-1.5 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const ref = newBorrowRef.trim();
                      const borrowNote = newBorrowNote.trim();
                      if (!ref && !borrowNote) return;
                      setCalibration((prev) => {
                        const current = buildDefaultReferenceNotes(prev);
                        return {
                          ...prev,
                          editorialStyle: {
                            ...prev.editorialStyle,
                            referenceNotes: [
                              ...current,
                              {
                                id: `ref-${Date.now().toString(36)}`,
                                reference: ref || 'Reference',
                                borrowNote,
                              },
                            ],
                          },
                        };
                      });
                      setNewBorrowRef('');
                      setNewBorrowNote('');
                      setApprovalStatus('draft');
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-[#141413] text-white text-[9px] font-mono uppercase shrink-0 hover:bg-[#109E6C] transition-colors cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>
          </section>

          {/* Optional brand & extras: Font uploads & Foundry */}
          <section
            id="tailor-foundry-typography"
            hidden={activeFineTuneGroup !== 'brand-extras'}
            className="porcelain-card rounded-3xl p-5 sm:p-6 space-y-4 min-w-0 flex flex-col"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="block font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-nous-subtle">
                Typography &amp; Foundry
              </span>
              <span className="font-mono text-[10px] text-[#0D7A53] font-medium shrink-0 tabular-nums">
                {customFonts.length} loaded
              </span>
            </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => fontFileInputRef.current?.click()}
                  className="px-3.5 py-1.5 rounded-full bg-[#141413] text-white font-mono text-[9px] uppercase tracking-wider font-bold hover:bg-[#109E6C] transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus size={11} />
                  <span>Upload Font (.woff2 / .otf / .ttf)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsFontModalOpen(true)}
                  className="px-3.5 py-1.5 rounded-full border border-nous-border bg-white dark:bg-stone-800 font-mono text-[9px] uppercase tracking-wider text-nous-text hover:border-[#109E6C] transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Compass size={11} className="text-[#109E6C]" />
                  <span>Fetch Curated Font</span>
                </button>
              </div>

              <div className="space-y-2 pt-2 border-t border-nous-border/60">
                <span className="font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle block">
                  LOADED FOUNDRY FAMILIES
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {customFonts.map((font, idx) => (
                    <span
                      key={idx}
                      style={{ fontFamily: `'${font.name}', serif` }}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white dark:bg-stone-800 border border-nous-border text-sm text-nous-text shadow-2xs"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#109E6C]" />
                      <span style={{ fontFamily: `'${font.name}', serif` }}>{font.name}</span>
                      <span className="font-mono text-[8px] uppercase tracking-widest text-nous-subtle opacity-70">
                        ({font.source})
                      </span>
                    </span>
                  ))}
                </div>
              </div>

              <input
                type="file"
                ref={fontFileInputRef}
                accept=".woff2,.otf,.ttf,.woff"
                onChange={handleUploadFontFile}
                className="hidden"
              />
          </section>

          {/* Layout & Imagery Group: Editorial Presentation & Image Subjects */}
          <section
            id="tailor-axis-04"
            hidden={activeFineTuneGroup !== 'layout-type'}
            data-testid="tailor-layout-plate"
            className="porcelain-card rounded-3xl p-5 sm:p-6 space-y-4 min-w-0"
          >
            <EditorialPresentationControl
              compact
              source="tailor-default"
              title="Layout & Typography"
              subtitle="Defaults for new editions. Individual issues can override freely."
              value={derivePresentationFromTailorCalibration(calibration)}
              onChange={(nextPresentation) => {
                saveTailorPresentationDefault(nextPresentation, uid);
                setCalibration((prev) => ({
                  ...prev,
                  editorialPresentation: nextPresentation,
                  composition: {
                    ...prev.composition,
                    symmetry: nextPresentation.symmetry,
                    imageToTextRatio: nextPresentation.imageToTextRatio,
                    spacing:
                      nextPresentation.spacing === 'compact'
                        ? 'Compressed'
                        : nextPresentation.spacing === 'balanced'
                        ? 'Balanced'
                        : 'Generous',
                    typography:
                      nextPresentation.typography === 'atelier-sans'
                        ? 'Swiss Sans'
                        : nextPresentation.typography === 'archival-mono'
                        ? 'Indexical Mono'
                        : 'Editorial Serif',
                    imageCadence: nextPresentation.imageCadence,
                    layoutPreset: nextPresentation.preset,
                    readingMode: nextPresentation.readingMode,
                  },
                }));
                setApprovalStatus('draft');
              }}
            />

            <CompositionSubjectSection
              value={calibration.composition?.subject}
              onChange={(nextSubject) => {
                setCalibration((prev) => ({
                  ...prev,
                  composition: {
                    ...prev.composition,
                    subject: nextSubject,
                  },
                }));
                setApprovalStatus('draft');
              }}
            />

            {(() => {
              const summaryPresentation = derivePresentationFromTailorCalibration(calibration);
              const summaryTokens = resolveEditorialPresentationTokens(summaryPresentation);
              return (
                <p
                  data-testid="tailor-preview-layout-summary"
                  className="pt-2 border-t border-nous-border/50 font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle flex flex-wrap items-center justify-between gap-2"
                >
                  <span>
                    {summaryPresentation.preset.replace(/-/g, ' ')} · {summaryPresentation.readingMode}
                  </span>
                  <span>
                    {summaryTokens.fonts.pairing.displayName} + {summaryTokens.fonts.pairing.bodyName} · {summaryTokens.optical.scalePct}%
                  </span>
                </p>
              );
            })()}
          </section>

          {/* Voice & Boundaries Group: Register, Lineage, Boundaries, Intent & Frequency */}
          <div hidden={activeFineTuneGroup !== 'voice-boundaries'} className="space-y-5 xl:space-y-6 min-w-0">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 xl:gap-6 items-stretch">
            <section id="tailor-axis-05" className="porcelain-card rounded-3xl p-5 sm:p-6 space-y-4 min-w-0 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-nous-border/60 pb-3">
                <span className="block font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-nous-subtle">
                  Narrative Register
                </span>
                <span className="font-mono text-[10px] text-nous-subtle tabular-nums">
                  {calibration.narrativeRegister.length}/9 active
                </span>
              </div>

              {/* Architectural Definition & Guidance */}
              <div className="p-3.5 rounded-2xl bg-[#FAF8F5] dark:bg-zinc-800/80 border border-nous-border/70 space-y-1.5">
                <div className="flex items-center gap-1.5 font-mono text-[8.5px] uppercase tracking-widest text-[#109E6C] font-semibold">
                  <Sparkles size={11} />
                  <span>REGISTER DEFINITION & WORKTABLE PURPOSE</span>
                </div>
                <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                  Categorize and direct narrative register, rhetorical posture, or <span className="italic font-serif text-nous-text font-medium">*vibes*</span> of output. The active tags configured here (up to 9) populate the visible tone selectors in the Worktable/Studio.
                </p>
              </div>

              {/* Text Input for Custom Tone Tags */}
              <div className="space-y-1.5">
                <label className="block font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle">
                  ADD CUSTOM TONE / VIBE TAG
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newNarrativeTag}
                    onChange={(e) => setNewNarrativeTag(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const tag = newNarrativeTag.trim();
                        if (!tag) return;
                        if (calibration.narrativeRegister.length >= 9) {
                          setStatusBanner('Maximum of 9 active narrative tone tags reached. Remove a tag first.');
                          return;
                        }
                        if (calibration.narrativeRegister.some((t) => t.toLowerCase() === tag.toLowerCase())) {
                          setStatusBanner(`Tone tag "${tag}" is already active.`);
                          setNewNarrativeTag('');
                          return;
                        }
                        setCalibration((prev) => ({
                          ...prev,
                          narrativeRegister: [...prev.narrativeRegister, tag as any],
                        }));
                        setNewNarrativeTag('');
                        setApprovalStatus('draft');
                        setStatusBanner(`Added "${tag}" to active Narrative Register (${calibration.narrativeRegister.length + 1}/9).`);
                      }
                    }}
                    disabled={calibration.narrativeRegister.length >= 9}
                    placeholder={
                      calibration.narrativeRegister.length >= 9
                        ? 'Max 9 tags reached (remove a tag to add new)'
                        : 'Type custom tone tag (e.g. Acid House, Brutalist, Flâneur)...'
                    }
                    className="flex-1 px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-800 border border-nous-border font-serif italic text-sm text-nous-text focus:outline-none focus:border-[#109E6C] disabled:opacity-50"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const tag = newNarrativeTag.trim();
                      if (!tag) return;
                      if (calibration.narrativeRegister.length >= 9) {
                        setStatusBanner('Maximum of 9 active narrative tone tags reached. Remove a tag first.');
                        return;
                      }
                      if (calibration.narrativeRegister.some((t) => t.toLowerCase() === tag.toLowerCase())) {
                        setStatusBanner(`Tone tag "${tag}" is already active.`);
                        setNewNarrativeTag('');
                        return;
                      }
                      setCalibration((prev) => ({
                        ...prev,
                        narrativeRegister: [...prev.narrativeRegister, tag as any],
                      }));
                      setNewNarrativeTag('');
                      setApprovalStatus('draft');
                      setStatusBanner(`Added "${tag}" to active Narrative Register (${calibration.narrativeRegister.length + 1}/9).`);
                    }}
                    disabled={!newNarrativeTag.trim() || calibration.narrativeRegister.length >= 9}
                    className="px-4 py-2 rounded-xl bg-[#141413] hover:bg-black text-white font-mono text-[9px] uppercase tracking-wider font-semibold transition-colors cursor-pointer disabled:opacity-40 shrink-0"
                  >
                    ADD TAG
                  </button>
                </div>
              </div>

              {/* Active Selected Tone Tags (Max 9) */}
              <div className="space-y-1.5">
                <span className="block font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle">
                  ACTIVE STUDIO PALETTE ({calibration.narrativeRegister.length}/9)
                </span>
                <div className="flex flex-wrap gap-1.5 min-h-[38px] p-2.5 rounded-2xl bg-white/70 dark:bg-zinc-900/70 border border-dashed border-nous-border">
                  {calibration.narrativeRegister.length === 0 ? (
                    <span className="font-mono text-[8.5px] text-nous-subtle italic py-1">
                      No tone tags active. Select from suggestions below or type a custom tag.
                    </span>
                  ) : (
                    calibration.narrativeRegister.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-mono text-[9px] font-bold uppercase tracking-wider bg-[#E6F7F0] text-[#0D7A53] dark:bg-emerald-950/80 dark:text-emerald-300 border border-[#109E6C] shadow-2xs group"
                      >
                        <span>{tag}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setCalibration((prev) => ({
                              ...prev,
                              narrativeRegister: prev.narrativeRegister.filter((t) => t !== tag),
                            }));
                            setApprovalStatus('draft');
                          }}
                          aria-label={`Remove ${tag}`}
                          className="hover:text-red-600 transition-colors cursor-pointer"
                        >
                          <X size={11} />
                        </button>
                      </span>
                    ))
                  )}
                </div>
              </div>

              {/* Curated Suggestion Tags Bank */}
              <div className="space-y-1.5 pt-2 border-t border-nous-border/60">
                <div className="flex items-center justify-between">
                  <span className="block font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle">
                    SUGGESTED REGISTERS (CLICK TO TOGGLE)
                  </span>
                  <span className="font-mono text-[8px] text-nous-subtle">
                    {Math.max(0, 9 - calibration.narrativeRegister.length)} SLOTS REMAINING
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'Chic',
                    'Unhinged',
                    'Romantic',
                    'Cryptic',
                    'Corporate',
                    '2014-Tumblr',
                    'Academic',
                    'Brutalist',
                    'Melancholic',
                    'Obsessive',
                    'Calculated',
                    'Playful',
                    'Nihilist',
                    'Sovereign',
                    'Flâneur',
                    'Acid House',
                  ].map((sugg) => {
                    const isActive = calibration.narrativeRegister.includes(sugg as any);
                    return (
                      <button
                        key={sugg}
                        type="button"
                        onClick={() => {
                          if (isActive) {
                            setCalibration((prev) => ({
                              ...prev,
                              narrativeRegister: prev.narrativeRegister.filter((t) => t !== sugg),
                            }));
                            setApprovalStatus('draft');
                          } else {
                            if (calibration.narrativeRegister.length >= 9) {
                              setStatusBanner('Maximum of 9 active narrative tone tags reached. Remove a tag first.');
                              return;
                            }
                            setCalibration((prev) => ({
                              ...prev,
                              narrativeRegister: [...prev.narrativeRegister, sugg as any],
                            }));
                            setApprovalStatus('draft');
                          }
                        }}
                        className={`px-2.5 py-1 rounded-full font-sans text-[9px] font-semibold uppercase tracking-wider border transition-all cursor-pointer ${
                          isActive
                            ? 'bg-[#109E6C] text-white border-[#109E6C]'
                            : 'bg-[#FBF9F5] dark:bg-zinc-800 text-nous-subtle border-nous-border hover:border-nous-text/40 hover:text-nous-text'
                        }`}
                      >
                        {isActive && <Check size={9} className="inline mr-1" />}
                        {sugg}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Narrative Voice Calibrator (embedded directly in the Tone Tags / Register area) */}
              <NarrativeVoiceCalibrator
                value={calibration.narrativeVoice}
                activeToneTags={calibration.narrativeRegister}
                onChange={(nextVoice) => {
                  setCalibration((prev) => ({
                    ...prev,
                    narrativeVoice: nextVoice,
                  }));
                  setApprovalStatus('draft');
                }}
              />
            </section>

            <section id="tailor-axis-06" className="porcelain-card rounded-3xl p-5 sm:p-6 space-y-4 min-w-0 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-nous-subtle">
                  Cultural Lineage (Movements &amp; Eras)
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {calibration.culturalLineage.map((era, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FBF9F5] dark:bg-zinc-800 border border-nous-border font-serif italic text-sm"
                  >
                    <span>{era}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setCalibration((prev) => ({
                          ...prev,
                          culturalLineage: prev.culturalLineage.filter((_, idx) => idx !== i),
                        }))
                      }
                      className="text-nous-subtle hover:text-red-500"
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newLineage}
                  onChange={(e) => setNewLineage(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newLineage.trim()) {
                      e.preventDefault();
                      setCalibration((prev) => ({
                        ...prev,
                        culturalLineage: [...prev.culturalLineage, newLineage.trim()],
                      }));
                      setNewLineage('');
                      setApprovalStatus('draft');
                    }
                  }}
                  placeholder="Add movement or era..."
                  className="flex-1 rounded-full bg-[#F7F4EE] dark:bg-zinc-800 border border-nous-border px-3.5 py-1.5 text-xs font-serif"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newLineage.trim()) return;
                    setCalibration((prev) => ({
                      ...prev,
                      culturalLineage: [...prev.culturalLineage, newLineage.trim()],
                    }));
                    setNewLineage('');
                    setApprovalStatus('draft');
                  }}
                  className="px-3 py-1.5 rounded-full bg-[#141413] text-white text-[9px] font-mono uppercase cursor-pointer"
                >
                  Add
                </button>
              </div>

              <div className="space-y-2.5 pt-3 border-t border-nous-border/60">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#0D7A53] font-semibold">
                    Surfaced from Scry
                  </span>
                  {onOpenScry && (
                    <button
                      type="button"
                      onClick={onOpenScry}
                      className="font-mono text-[9px] uppercase tracking-[0.16em] text-nous-subtle hover:text-nous-text underline cursor-pointer"
                    >
                      Open Scry →
                    </button>
                  )}
                </div>

                {scryLineageSuggestions.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5" data-testid="tailor-scry-lineage-suggestions">
                    {scryLineageSuggestions.map((suggestion) => {
                      const alreadyAdded = calibration.culturalLineage.some(
                        (item) => item.toLowerCase() === suggestion.label.toLowerCase()
                      );
                      return (
                        <button
                          key={suggestion.id}
                          type="button"
                          title={
                            suggestion.era
                              ? `${suggestion.label} · ${suggestion.era}`
                              : suggestion.label
                          }
                          onClick={() => {
                            if (!alreadyAdded) {
                              setCalibration((prev) => ({
                                ...prev,
                                culturalLineage: [...prev.culturalLineage, suggestion.label],
                              }));
                              setApprovalStatus('draft');
                            }
                          }}
                          disabled={alreadyAdded}
                          className={`px-2.5 py-1.5 border font-mono text-[9.5px] tracking-wide transition-colors flex items-center gap-1.5 ${
                            alreadyAdded
                              ? 'bg-[#F4F0E8] dark:bg-zinc-800 text-nous-subtle border-nous-border cursor-not-allowed'
                              : 'bg-white dark:bg-zinc-900 hover:border-[#109E6C] text-nous-text border-nous-border cursor-pointer'
                          }`}
                        >
                          <span className="text-[#0D7A53] font-semibold">
                            {alreadyAdded ? '✓' : '+'}
                          </span>
                          <span>{suggestion.label}</span>
                          {suggestion.era && (
                            <span className="text-[8.5px] text-nous-subtle">
                              · {suggestion.era}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="font-serif italic text-xs text-nous-subtle leading-relaxed">
                    Movements, eras, and cultural references surfaced in Scry appear here so you can add them directly to your lineage.
                  </p>
                )}
              </div>
            </section>
          </div>

          {/* 07. Creative Boundaries & 08. Editorial Intent */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 xl:gap-6 items-stretch">
            <section id="tailor-axis-07" className="porcelain-card rounded-3xl p-5 sm:p-6 space-y-4 min-w-0 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-nous-text">
                  Usually avoid
                </span>
                <span className="text-xs text-nous-subtle shrink-0">
                  Issue briefs may override
                </span>
              </div>
              <div className="space-y-1.5">
                {calibration.creativeBoundaries.map((b, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-red-50/70 dark:bg-red-950/20 border border-red-200/70 dark:border-red-900/40 text-xs font-serif italic text-red-900 dark:text-red-200"
                  >
                    <span>{b}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setCalibration((prev) => ({
                          ...prev,
                          creativeBoundaries: prev.creativeBoundaries.filter(
                            (_, idx) => idx !== i
                          ),
                        }))
                      }
                      className="text-red-500 hover:text-red-700"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2 mt-auto pt-1 min-w-0">
                <input
                  type="text"
                  value={newBoundary}
                  onChange={(e) => setNewBoundary(e.target.value)}
                  placeholder="Prohibit motif or convention..."
                  className="flex-1 min-w-0 rounded-full bg-[#F7F4EE] dark:bg-zinc-800 border border-nous-border px-3.5 py-1.5 text-xs font-serif"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newBoundary.trim()) return;
                    setCalibration((prev) => ({
                      ...prev,
                      creativeBoundaries: [
                        ...prev.creativeBoundaries,
                        newBoundary.trim(),
                      ],
                    }));
                    setNewBoundary('');
                  }}
                  className="px-3 py-1.5 rounded-full bg-[#141413] text-white text-[9px] font-mono uppercase shrink-0"
                >
                  Exclude
                </button>
              </div>
            </section>

            <section id="tailor-axis-08" className="porcelain-card rounded-3xl p-5 sm:p-6 space-y-4 min-w-0 flex flex-col">
              <span className="block font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-nous-subtle">
                08 // EDITORIAL INTENT
              </span>
              <textarea
                aria-label="Editorial Intent"
                value={calibration.editorialIntent}
                onChange={(e) => {
                  setCalibration((prev) => ({
                    ...prev,
                    editorialIntent: e.target.value,
                  }));
                  setApprovalStatus('draft');
                }}
                rows={4}
                placeholder="What should your work communicate, and to whom?"
                className="w-full flex-1 rounded-2xl bg-[#F7F4EE] dark:bg-zinc-800/80 border border-nous-border p-3.5 font-serif italic text-base text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </section>
          </div>

          {/* Optional collapsed tone frequency sliders + writing-only prose sample */}
          <section id="tailor-axis-08b" className="porcelain-card rounded-3xl p-5 sm:p-6 space-y-4 min-w-0">
            <div className="space-y-1.5">
              <label
                htmlFor="tailor-finetune-prose-sample"
                className="block text-xs font-semibold text-nous-text"
              >
                Short prose sample (writing passes only)
              </label>
              <p className="text-xs text-nous-subtle">
                Guides rhythm and diction for essays and captions without entering image prompts.
              </p>
              <textarea
                id="tailor-finetune-prose-sample"
                rows={2}
                value={calibration.editorialStyle?.proseSample || ''}
                onChange={(e) => {
                  const proseSample = e.target.value;
                  setCalibration((prev) => ({
                    ...prev,
                    editorialStyle: {
                      ...prev.editorialStyle,
                      proseSample,
                    },
                  }));
                  setApprovalStatus('draft');
                }}
                placeholder="Paste 1–2 sentences whose cadence you admire…"
                className="w-full rounded-xl border border-nous-border bg-nous-base px-3.5 py-2 text-sm leading-relaxed text-nous-text outline-none focus:border-[#0D7A53]"
              />
            </div>

            <details className="border-t border-nous-border pt-3">
              <summary className="cursor-pointer text-xs font-medium text-nous-subtle hover:text-nous-text select-none">
                Advanced tone balance sliders (optional)
              </summary>
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3.5">
                {(
                  [
                    { key: 'melancholy', label: 'Melancholy' },
                    { key: 'irony', label: 'Irony' },
                    { key: 'glamour', label: 'Glamour' },
                    { key: 'grit', label: 'Grit' },
                    { key: 'esotericism', label: 'Esotericism' },
                  ] as const
                ).map((axis) => {
                  const freqObj = calibration.editorialFrequency || DEFAULT_TAILOR_FREQUENCY;
                  const val = freqObj[axis.key] ?? 50;
                  return (
                    <div key={axis.key}>
                      <div className="flex justify-between text-xs text-nous-subtle mb-0.5 tabular-nums">
                        <span>{axis.label}</span>
                        <span className="font-mono text-nous-text">{val}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        aria-label={axis.label}
                        value={val}
                        onChange={(e) => {
                          const nextVal = Number(e.target.value);
                          setCalibration((prev) => ({
                            ...prev,
                            editorialFrequency: {
                              ...(prev.editorialFrequency || DEFAULT_TAILOR_FREQUENCY),
                              [axis.key]: nextVal,
                            },
                          }));
                          setApprovalStatus('draft');
                        }}
                        className="w-full accent-[#109E6C]"
                      />
                    </div>
                  );
                })}
              </div>
            </details>
          </section>
          </div>

          {/* Profile tools group: legacy 10-question inquiry, history, and exports */}
          <div hidden={activeFineTuneGroup !== 'profile-tools'} className="space-y-5 min-w-0">
            <section className="porcelain-card rounded-3xl p-5 sm:p-6 space-y-5">
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-nous-text">Profile tools</h3>
                <p className="text-xs text-nous-subtle">
                  Legacy questionnaires, saved version history, and prompt exports.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    userNavigatedRef.current = true;
                    setTailorExperienceMode('guided');
                    setIsRefineMode(false);
                    setGuidedStage('inquiry');
                  }}
                  className="inline-flex min-h-[38px] items-center rounded-lg border border-nous-border bg-nous-base px-3.5 py-2 text-xs font-medium text-nous-text hover:border-[#0D7A53] cursor-pointer"
                >
                  Open full 10-question inquiry
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHistoryInitialCompare(false);
                    setIsHistoryDrawerOpen(true);
                  }}
                  className="inline-flex min-h-[38px] items-center rounded-lg border border-nous-border bg-nous-base px-3.5 py-2 text-xs font-medium text-nous-text hover:border-[#0D7A53] cursor-pointer"
                >
                  Proof version history ({versions.length})
                </button>
              </div>
            </section>
          </div>

          {/* Brand & Extras Group: Celestial Calibration & Brand Likeness */}
          <div hidden={activeFineTuneGroup !== 'brand-extras'} className="space-y-5 xl:space-y-6 min-w-0">
          <section id="tailor-axis-09" className="porcelain-card rounded-3xl p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Compass size={16} className="text-[#109E6C]" />
                <div>
                  <span className="block font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-nous-subtle">
                    CHAMBER 03 · ORACLE PROVENANCE
                  </span>
                  <h3 className="font-serif italic text-2xl text-nous-text">
                    Rising · Moon · Sun Fortune Reading
                  </h3>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-2 text-[10px] font-mono uppercase tracking-wider cursor-pointer">
                  <input
                    type="checkbox"
                    checked={celestialEnabled}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setCelestialEnabled(next);
                      if (!next) {
                        handleCelestialProfileChange(null);
                      }
                    }}
                    className="accent-[#109E6C]"
                  />
                  <span>{celestialEnabled ? 'ENABLED' : 'OFF'}</span>
                </label>

                {celestialEnabled && calibration.celestialProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      setCelestialEnabled(false);
                      handleCelestialProfileChange(null);
                    }}
                    title="Clear Cosmic Coordinates"
                    aria-label="Clear Cosmic Coordinates"
                    className="p-1.5 rounded-full border border-nous-border text-nous-subtle hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            </div>

            {!celestialEnabled && (
              <p className="text-xs font-serif italic text-nous-subtle">
                Optional creative layer. Enable to search your birth location for full Sun · Moon ·
                Rising computation, or enter your Big Three manually if you don’t have a birth time.
              </p>
            )}

            {celestialEnabled && (
              <div className="space-y-4">
                <CosmicCoordinatesEditor
                  value={calibration.celestialProfile || null}
                  onChange={handleCelestialProfileChange}
                  variant="editorial"
                  showInfluenceStrength
                  showHideOnShareDefault
                  onClear={() => handleCelestialProfileChange(null)}
                />

                {calibration.celestialProfile &&
                  hasConfiguredCelestialProfile(calibration.celestialProfile) && (() => {
                    const reading = synthesizeInformedCosmicReading({
                      sunSign: calibration.celestialProfile.sunSign,
                      moonSign: calibration.celestialProfile.moonSign,
                      risingSign: calibration.celestialProfile.risingSign,
                      lunarPhaseLabel:
                        calibration.celestialProfile.astronomical?.lunarPhaseLabel,
                      sourceKind:
                        calibration.celestialProfile.inputMode === 'manual_big_three'
                          ? 'personal_manual'
                          : 'personal_natal',
                    });
                    return (
                      <div className="p-4 sm:p-5 rounded-2xl bg-[#FBF9F5] dark:bg-zinc-900/90 border border-nous-border space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-[#109E6C] font-semibold">
                            Tailor Cosmic Synthesis
                          </span>
                          <span className="font-mono text-[10px] text-nous-subtle">
                            {reading.elementalSummary}
                          </span>
                        </div>
                        <p className="font-serif text-sm text-nous-text leading-relaxed">
                          {reading.interplay}
                        </p>
                        <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                          {reading.creativeDirective}
                        </p>
                      </div>
                    );
                  })()}
              </div>
            )}
          </section>

          {/* 10. THE APPARATUS — The Machinery of an Identity */}
          <section
            id="tailor-apparatus"
            className="porcelain-card rounded-3xl p-6 sm:p-8 space-y-8 border border-nous-border/80 relative"
          >
            {/* Apparatus Header */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-nous-border pb-6">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal size={14} className="text-[#109E6C]" />
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-[#0D7A53]">
                    AXIS 10 // BRAND LIKENESS &amp; APPARATUS
                  </span>
                </div>
                <h2 className="font-serif italic text-3xl sm:text-4xl text-nous-text">
                  Brand Likeness Apparatus
                </h2>
                <p className="font-mono text-xs uppercase tracking-wider text-[#109E6C] font-semibold">
                  Electable house overlay — toggled on or off inside Studio
                </p>
                <p className="font-sans text-xs text-nous-subtle max-w-2xl">
                  Configure house rules, typography, swatches, and insignias independently from your personal taste baseline. Studio runs your personal taste by default and only applies Brand Likeness when you switch it ON.
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                  {persistTailor.status || persistenceCopy.label}
                </span>
                <button
                  type="button"
                  onClick={handleSaveBrandIdentity}
                  className="px-4 py-2 rounded-full bg-[#109E6C] text-white font-mono text-[10px] font-semibold uppercase tracking-[0.2em] flex items-center gap-1.5 hover:bg-[#0D7A53] transition-colors cursor-pointer shadow-sm"
                >
                  <Save size={12} />
                  <span>SAVE APPARATUS</span>
                </button>
              </div>
            </div>

            {/* Hidden file input for logo SVG/PNG */}
            <input
              ref={logoFileInputRef}
              type="file"
              accept="image/svg+xml,image/png,image/jpeg,image/webp,.heic,.heif,image/*"
              className="hidden"
              onChange={handleUploadLogoFile}
            />

            {/* 01. CORE IDENTITY & TYPOGRAPHY SYSTEM */}
            <div className="space-y-4">
              <span className="block font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle font-semibold">
                01 // CORE NOMENCLATURE & TYPOGRAPHIC GOVERNANCE
              </span>
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                    BRAND / HOUSE NAME
                  </label>
                  <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#F7F4EE] dark:bg-zinc-800 border border-nous-border">
                    <Building2 size={14} className="text-[#109E6C] shrink-0" />
                    <input
                      type="text"
                      aria-label="Brand / House Name"
                      value={brandName}
                      onChange={(e) => setBrandName(e.target.value)}
                      placeholder="e.g. STUDIO NOUS"
                      className="w-full bg-transparent font-serif italic text-lg text-nous-text focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                      TYPOGRAPHY SYSTEM
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsFontModalOpen(true)}
                      className="font-mono text-[8.5px] uppercase tracking-wider text-[#109E6C] hover:underline cursor-pointer"
                    >
                      + BROWSE / LOAD FONTS
                    </button>
                  </div>
                  <input
                    type="text"
                    aria-label="Typography System"
                    value={brandTypography}
                    onChange={(e) => setBrandTypography(e.target.value)}
                    placeholder="e.g. Editorial Serif & Swiss Mono"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F4EE] dark:bg-zinc-800 border border-nous-border font-serif italic text-base text-nous-text focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                    BRAND THESIS / MISSION
                  </label>
                  <input
                    type="text"
                    aria-label="Brand Thesis or Mission"
                    value={brandTagline}
                    onChange={(e) => setBrandTagline(e.target.value)}
                    placeholder="e.g. Architectural quietude, warm travertine, and unhurried editorial authority."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F4EE] dark:bg-zinc-800 border border-nous-border font-serif text-sm text-nous-text focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* 02. LOGO REFERENCE (DUAL OPTION: TYPOGRAPHIC MONOGRAM GENERATOR vs SVG UPLOAD) */}
            <div className="space-y-4 pt-4 border-t border-nous-border">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="block font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle font-semibold">
                  02 // LOGO & INSIGNIA REFERENCE (DUAL GENERATOR / VECTOR)
                </span>
                {/* Selector pills */}
                <div className="flex items-center gap-1.5 p-1 rounded-full bg-[#F7F4EE] dark:bg-zinc-800 border border-nous-border">
                  <button
                    type="button"
                    onClick={() => setLogoType('monogram')}
                    className={`px-3 py-1 rounded-full font-mono text-[8.5px] uppercase tracking-wider transition-colors cursor-pointer ${
                      logoType === 'monogram'
                        ? 'bg-[#109E6C] text-white font-semibold shadow-xs'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    Typographic Monogram
                  </button>
                  <button
                    type="button"
                    onClick={() => setLogoType('upload')}
                    className={`px-3 py-1 rounded-full font-mono text-[8.5px] uppercase tracking-wider transition-colors cursor-pointer ${
                      logoType === 'upload'
                        ? 'bg-[#109E6C] text-white font-semibold shadow-xs'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    Upload SVG / Mark
                  </button>
                </div>
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-[#F7F4EE] dark:bg-zinc-800/60 border border-nous-border flex flex-col sm:flex-row items-center gap-6">
                {/* Left: Rendered Mark / Seal */}
                <div className="shrink-0 flex flex-col items-center gap-2">
                  {logoType === 'monogram' ? (
                    <div className="w-24 h-24 rounded-full border-2 border-dashed border-[#109E6C]/50 bg-white dark:bg-zinc-900 flex flex-col items-center justify-center p-2 text-center shadow-inner relative group">
                      <div className="absolute inset-1 rounded-full border border-nous-border pointer-events-none" />
                      <span className="font-serif italic text-2xl font-bold tracking-tight text-nous-text">
                        {monogramText || 'SN'}
                      </span>
                      <span className="font-mono text-[6.5px] uppercase tracking-[0.26em] text-[#109E6C] mt-0.5 max-w-[76px] truncate font-semibold">
                        {monogramSubtext || 'EDITIONS'}
                      </span>
                    </div>
                  ) : (
                    <div className="w-24 h-24 rounded-2xl border border-nous-border bg-white dark:bg-zinc-900 flex items-center justify-center p-2 overflow-hidden shadow-inner">
                      {logoUrl ? (
                        <img src={logoUrl} alt="Uploaded Brand Mark" className="w-full h-full object-contain" />
                      ) : (
                        <span className="font-mono text-[8px] uppercase tracking-wider text-nous-subtle text-center">
                          NO VECTOR LOADED
                        </span>
                      )}
                    </div>
                  )}
                  <span className="font-mono text-[8px] uppercase tracking-wider text-nous-subtle">
                    {logoType === 'monogram' ? 'TYPOGRAPHIC SEAL' : 'VECTOR MARK'}
                  </span>
                </div>

                {/* Right: Controls */}
                <div className="flex-1 w-full space-y-3">
                  {logoType === 'monogram' ? (
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                          MONOGRAM INITIALS (1–3 GLYPHS)
                        </label>
                        <input
                          type="text"
                          maxLength={4}
                          value={monogramText}
                          onChange={(e) => setMonogramText(e.target.value.toUpperCase())}
                          placeholder="SN"
                          className="w-full px-3 py-2 rounded-xl bg-white dark:bg-zinc-800 border border-nous-border font-serif italic text-lg text-nous-text focus:outline-none focus:border-[#109E6C]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                          MONOGRAM SUBTEXT / CLASSIFICATION
                        </label>
                        <input
                          type="text"
                          value={monogramSubtext}
                          onChange={(e) => setMonogramSubtext(e.target.value.toUpperCase())}
                          placeholder="EDITIONS"
                          className="w-full px-3 py-2 rounded-xl bg-white dark:bg-zinc-800 border border-nous-border font-mono text-xs uppercase tracking-wider text-nous-text focus:outline-none focus:border-[#109E6C]"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => logoFileInputRef.current?.click()}
                          className="px-4 py-2 rounded-xl bg-white dark:bg-zinc-800 border border-nous-border hover:border-[#109E6C] font-mono text-[9.5px] uppercase tracking-wider text-nous-text flex items-center gap-1.5 cursor-pointer shadow-xs"
                        >
                          <Upload size={11} className="text-[#109E6C]" />
                          <span>{logoUrl ? 'Replace Vector / SVG Logo' : 'Upload SVG / Vector Mark'}</span>
                        </button>
                        {logoUrl && (
                          <button
                            type="button"
                            onClick={() => setLogoUrl('')}
                            className="px-3 py-2 rounded-xl border border-nous-border text-nous-subtle hover:text-red-600 font-mono text-[9px] uppercase cursor-pointer"
                          >
                            Clear Logo
                          </button>
                        )}
                      </div>
                      <p className="font-sans text-xs text-nous-subtle">
                        Accepts SVG vector emblems, transparent PNGs, or monochrome typography marks for foil stamping and folio covers.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 03. CHROMATIC SIGNATURE & BEHAVIORAL DIRECTIVES */}
            <div className="space-y-4 pt-4 border-t border-nous-border">
              <span className="block font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle font-semibold">
                03 // CHROMATIC SIGNATURE & BEHAVIORAL DIRECTIVES
              </span>
              <div className="grid sm:grid-cols-2 gap-4">
                {/* Brand Primary Swatch */}
                <div className="space-y-1.5">
                  <label className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                    PRIMARY BRAND SWATCH
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Primary Brand Color"
                      value={brandPrimaryHex}
                      onChange={(e) => setBrandPrimaryHex(e.target.value)}
                      className="w-10 h-10 rounded-lg border-0 bg-transparent cursor-pointer"
                    />
                    <input
                      type="text"
                      value={brandPrimaryHex}
                      onChange={(e) => setBrandPrimaryHex(e.target.value)}
                      className="w-28 px-3 py-2 rounded-lg bg-[#F7F4EE] dark:bg-zinc-800 border border-nous-border font-mono text-xs uppercase"
                    />
                    <div
                      className="w-12 h-10 rounded-lg border border-nous-border shadow-xs"
                      style={{ backgroundColor: brandPrimaryHex }}
                    />
                  </div>
                </div>

                {/* Brand Accent Swatch */}
                <div className="space-y-1.5">
                  <label className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                    ACCENT BRAND SWATCH
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Accent Brand Color"
                      value={brandAccentHex}
                      onChange={(e) => setBrandAccentHex(e.target.value)}
                      className="w-10 h-10 rounded-lg border-0 bg-transparent cursor-pointer"
                    />
                    <input
                      type="text"
                      value={brandAccentHex}
                      onChange={(e) => setBrandAccentHex(e.target.value)}
                      className="w-28 px-3 py-2 rounded-lg bg-[#F7F4EE] dark:bg-zinc-800 border border-nous-border font-mono text-xs uppercase"
                    />
                    <div
                      className="w-12 h-10 rounded-lg border border-nous-border shadow-xs"
                      style={{ backgroundColor: brandAccentHex }}
                    />
                  </div>
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                    BRAND HOUSE RULES & DIRECTIVES
                  </label>
                  <textarea
                    value={brandRules}
                    onChange={(e) => setBrandRules(e.target.value)}
                    rows={3}
                    placeholder="01. Prioritize negative space and 3:4 medium format..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F4EE] dark:bg-zinc-800 border border-nous-border font-serif italic text-sm text-nous-text focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* 03.5 EXPANDED BRAND LIKENESS CONDITIONING, BRAND KIT SEPARATION & HOUSE CHROMATIC THEME */}
            <BrandLikenessExpandedSection
              ownerId={uid}
              calibration={effectiveCalibration}
              brandThesis={brandTagline}
              onChangeBrandThesis={(val) => {
                setBrandTagline(val);
                setApprovalStatus('draft');
              }}
              applyBrandKitAssets={calibration.brandIdentity?.applyBrandKitAssets !== false}
              onToggleBrandKitAssets={(val) => {
                setCalibration((prev) => ({
                  ...prev,
                  brandIdentity: {
                    ...prev.brandIdentity,
                    brandName,
                    applyBrandKitAssets: val,
                  },
                }));
                setApprovalStatus('draft');
              }}
              chromaticThemeRef={calibration.brandIdentity?.chromaticThemeRef}
              onChangeChromaticThemeRef={(ref) => {
                setCalibration((prev) => ({
                  ...prev,
                  brandIdentity: {
                    ...prev.brandIdentity,
                    brandName,
                    chromaticThemeRef: ref,
                  },
                }));
                setApprovalStatus('draft');
              }}
              conditioning={calibration.brandIdentity?.likenessConditioning || {}}
              onChangeConditioning={(nextConditioning) => {
                setCalibration((prev) => ({
                  ...prev,
                  brandIdentity: {
                    ...prev.brandIdentity,
                    brandName,
                    likenessConditioning: nextConditioning,
                  },
                }));
                setApprovalStatus('draft');
              }}
            />

            <TailorStandAndOgPanel
              uid={uid}
              profile={profile}
              calibration={calibration}
            />

            {/* 04. OPTIONAL CONTEXTUAL MECHANICS: MATERIAL & SENSORY, VISUAL GRAMMAR & NARRATIVE INTELLIGENCE */}
            <div data-testid="tailor-specifications-section" className="space-y-4 pt-4 border-t border-nous-border">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="block font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle font-semibold">
                  04 // MATERIAL &amp; SENSORY, VISUAL GRAMMAR &amp; NARRATIVE INTELLIGENCE
                </span>
                <span className="font-mono text-[8.5px] uppercase tracking-wider text-[#0D7A53] font-semibold">
                  OPTIONAL CONTEXTUAL REFINEMENTS
                </span>
              </div>

              {/* Category Filters & Quick Presets */}
              <div className="p-3 sm:p-3.5 rounded-2xl bg-[#FBF9F5] dark:bg-zinc-900/70 border border-nous-border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    role="group"
                    aria-label="Filter specification categories"
                    data-testid="tailor-spec-category-filters"
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    {TAILOR_SPEC_CATEGORIES.map((cat) => {
                      const active = specCategoryFilter === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          aria-pressed={active}
                          data-testid={`tailor-spec-filter-${cat.id}`}
                          onClick={() => setSpecCategoryFilter(cat.id)}
                          className={`min-h-[32px] px-3 py-1 rounded-full font-mono text-[9px] uppercase tracking-[0.14em] border transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-[#0D7A53] text-white border-[#0D7A53] font-semibold'
                              : 'bg-white dark:bg-zinc-800 border-nous-border text-nous-subtle hover:text-nous-text hover:border-[#109E6C]/60'
                          }`}
                        >
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    data-testid="tailor-spec-reset-btn"
                    onClick={() => {
                      setCalibration((prev) => {
                        const current = prev.detailing || DEFAULT_TAILOR_DETAILING;
                        if (specCategoryFilter === 'material') {
                          return { ...prev, detailing: { ...current, printFinishing: { ...DEFAULT_TAILOR_DETAILING.printFinishing } } };
                        }
                        if (specCategoryFilter === 'optical') {
                          return { ...prev, detailing: { ...current, opticalSignature: { ...DEFAULT_TAILOR_DETAILING.opticalSignature } } };
                        }
                        if (specCategoryFilter === 'prose') {
                          return { ...prev, detailing: { ...current, proseMechanics: { ...DEFAULT_TAILOR_DETAILING.proseMechanics } } };
                        }
                        return { ...prev, detailing: { ...DEFAULT_TAILOR_DETAILING } };
                      });
                      setApprovalStatus('draft');
                      setStatusBanner(
                        specCategoryFilter === 'all'
                          ? 'Reset all specification categories to defaults.'
                          : `Reset ${TAILOR_SPEC_CATEGORIES.find((c) => c.id === specCategoryFilter)?.label} specs to defaults.`
                      );
                    }}
                    className="font-mono text-[9px] uppercase tracking-[0.12em] text-nous-subtle hover:text-nous-text underline underline-offset-2 cursor-pointer whitespace-nowrap"
                  >
                    {specCategoryFilter === 'all' ? 'Reset specs' : 'Reset category'}
                  </button>
                </div>

                <div className="pt-2.5 border-t border-nous-border/70 flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-nous-subtle mr-1 shrink-0">
                    {specCategoryFilter === 'all'
                      ? 'Presets (all 3):'
                      : `Presets (${TAILOR_SPEC_CATEGORIES.find((c) => c.id === specCategoryFilter)?.label}):`}
                  </span>
                  {TAILOR_SPEC_PRESETS.map((preset) => {
                    const currentDetailing = calibration.detailing || DEFAULT_TAILOR_DETAILING;
                    const isMatched = doesTailorSpecPresetMatch(
                      currentDetailing,
                      preset,
                      specCategoryFilter
                    );
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={isMatched}
                        title={preset.summary}
                        data-testid={`tailor-spec-preset-${preset.id}`}
                        onClick={() => {
                          setCalibration((prev) => ({
                            ...prev,
                            detailing: applyTailorSpecPreset(
                              prev.detailing || DEFAULT_TAILOR_DETAILING,
                              preset,
                              specCategoryFilter
                            ),
                          }));
                          setApprovalStatus('draft');
                          setStatusBanner(
                            specCategoryFilter === 'all'
                              ? `Applied “${preset.label}” specification preset across all 3 categories.`
                              : `Applied “${preset.label}” preset to ${TAILOR_SPEC_CATEGORIES.find((c) => c.id === specCategoryFilter)?.label}.`
                          );
                        }}
                        className={`min-h-[30px] px-2.5 py-1 rounded-lg border font-sans text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                          isMatched
                            ? 'bg-[#E6F7F0] dark:bg-emerald-950/60 border-[#0D7A53] text-[#0D7A53] dark:text-emerald-300 font-semibold'
                            : 'bg-white dark:bg-zinc-800 border-nous-border text-nous-text hover:border-[#109E6C]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className={`grid gap-4 ${specCategoryFilter === 'all' ? 'md:grid-cols-3' : 'grid-cols-1'}`}>
                {/* 03.5 Material & Print Finishing */}
                {(specCategoryFilter === 'all' || specCategoryFilter === 'material') && (
                <div className="p-4 rounded-2xl bg-[#F7F4EE] dark:bg-zinc-800/80 border border-nous-border space-y-3">
                  <div className="flex items-center justify-between border-b border-nous-border pb-2">
                    <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#0D7A53]">
                      03.5 // MATERIAL &amp; SENSORY FINISH
                    </span>
                    <Layers size={12} className="text-[#109E6C]" />
                  </div>

                  <div className="space-y-2.5">
                    <div>
                      <label className="block font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle mb-1">
                        PAPER SUBSTRATE STOCK
                      </label>
                      <select
                        aria-label="Paper Substrate Stock"
                        value={(calibration.detailing || DEFAULT_TAILOR_DETAILING).printFinishing.paperStock}
                        onChange={(e) => {
                          const val = e.target.value as TailorAestheticDetailing['printFinishing']['paperStock'];
                          setCalibration((prev) => {
                            const det = prev.detailing || DEFAULT_TAILOR_DETAILING;
                            return {
                              ...prev,
                              detailing: { ...det, printFinishing: { ...det.printFinishing, paperStock: val } },
                            };
                          });
                          setApprovalStatus('draft');
                        }}
                        className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-nous-border px-2.5 py-1.5 text-xs font-serif text-nous-text"
                      >
                        {[
                          '300gsm Uncoated Cotton Rag',
                          'Newsprint 55gsm Pulp',
                          'Silk-Coated Monograph',
                          'Japanese Washi Vellum',
                          'Raw Greyboard Folio',
                        ].map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle mb-1">
                        PLATE BORDER RULE
                      </label>
                      <select
                        aria-label="Plate Border Rule"
                        value={(calibration.detailing || DEFAULT_TAILOR_DETAILING).printFinishing.borderRule}
                        onChange={(e) => {
                          const val = e.target.value as TailorAestheticDetailing['printFinishing']['borderRule'];
                          setCalibration((prev) => {
                            const det = prev.detailing || DEFAULT_TAILOR_DETAILING;
                            return {
                              ...prev,
                              detailing: { ...det, printFinishing: { ...det.printFinishing, borderRule: val } },
                            };
                          });
                          setApprovalStatus('draft');
                        }}
                        className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-nous-border px-2.5 py-1.5 text-xs font-serif text-nous-text"
                      >
                        {[
                          'Hairline 0.5pt Rule',
                          'Double Archival Ledger',
                          'Raw Full-Bleed',
                          '12mm Museum Shadow Gap',
                          'Crop Marks & Registration',
                        ].map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle mb-1">
                        CORNER RADIUS
                      </label>
                      <select
                        aria-label="Corner Radius Style"
                        value={(calibration.detailing || DEFAULT_TAILOR_DETAILING).printFinishing.cornerStyle}
                        onChange={(e) => {
                          const val = e.target.value as TailorAestheticDetailing['printFinishing']['cornerStyle'];
                          setCalibration((prev) => {
                            const det = prev.detailing || DEFAULT_TAILOR_DETAILING;
                            return {
                              ...prev,
                              detailing: { ...det, printFinishing: { ...det.printFinishing, cornerStyle: val } },
                            };
                          });
                          setApprovalStatus('draft');
                        }}
                        className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-nous-border px-2.5 py-1.5 text-xs font-mono text-nous-text"
                      >
                        {['Razor Sharp 0px', 'Micro-Chamfer 4px', 'Soft Folio 12px'].map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <div className="flex justify-between font-mono text-[8.5px] uppercase text-nous-subtle mb-1">
                        <span>SURFACE GRAIN INTENSITY</span>
                        <span>{(calibration.detailing || DEFAULT_TAILOR_DETAILING).printFinishing.grainIntensity}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        aria-label="Surface Grain Intensity"
                        value={(calibration.detailing || DEFAULT_TAILOR_DETAILING).printFinishing.grainIntensity}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setCalibration((prev) => {
                            const det = prev.detailing || DEFAULT_TAILOR_DETAILING;
                            return {
                              ...prev,
                              detailing: { ...det, printFinishing: { ...det.printFinishing, grainIntensity: val } },
                            };
                          });
                          setApprovalStatus('draft');
                        }}
                        className="w-full accent-[#109E6C]"
                      />
                    </div>
                  </div>
                </div>
                )}

                {/* 04.2 Visual & Perceptual Grammar (with Optional Optical Refinements) */}
                {(specCategoryFilter === 'all' || specCategoryFilter === 'optical') && (
                <div className="p-4 rounded-2xl bg-[#F7F4EE] dark:bg-zinc-800/80 border border-nous-border space-y-3">
                  <div className="flex items-center justify-between border-b border-nous-border pb-2">
                    <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#0D7A53]">
                      04.2 // VISUAL &amp; PERCEPTUAL GRAMMAR
                    </span>
                    <Camera size={12} className="text-[#109E6C]" />
                  </div>

                  <div className="space-y-2.5">
                    <div>
                      <label className="block font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle mb-1">
                        LENS FOCAL CHARACTER
                      </label>
                      <select
                        aria-label="Lens Focal Character"
                        value={(calibration.detailing || DEFAULT_TAILOR_DETAILING).opticalSignature.lensCharacter}
                        onChange={(e) => {
                          const val = e.target.value as TailorAestheticDetailing['opticalSignature']['lensCharacter'];
                          setCalibration((prev) => {
                            const det = prev.detailing || DEFAULT_TAILOR_DETAILING;
                            return {
                              ...prev,
                              detailing: { ...det, opticalSignature: { ...det.opticalSignature, lensCharacter: val } },
                            };
                          });
                          setApprovalStatus('draft');
                        }}
                        className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-nous-border px-2.5 py-1.5 text-xs font-serif text-nous-text"
                      >
                        {[
                          '35mm Photojournalistic',
                          '50mm Standard Planar',
                          '85mm Portrait Compression',
                          'Medium Format 6x7',
                          'Anamorphic Wide',
                        ].map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle mb-1">
                        LIGHTING KEY
                      </label>
                      <select
                        aria-label="Lighting Key"
                        value={(calibration.detailing || DEFAULT_TAILOR_DETAILING).opticalSignature.lightingKey}
                        onChange={(e) => {
                          const val = e.target.value as TailorAestheticDetailing['opticalSignature']['lightingKey'];
                          setCalibration((prev) => {
                            const det = prev.detailing || DEFAULT_TAILOR_DETAILING;
                            return {
                              ...prev,
                              detailing: { ...det, opticalSignature: { ...det.opticalSignature, lightingKey: val } },
                            };
                          });
                          setApprovalStatus('draft');
                        }}
                        className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-nous-border px-2.5 py-1.5 text-xs font-serif text-nous-text"
                      >
                        {[
                          'Chiaroscuro Gallery',
                          'Overcast North-Light',
                          'Direct Flash Contact',
                          'Tungsten Nocturne',
                          'Golden Hour Rim',
                        ].map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle mb-1">
                        FILM EMULSION
                      </label>
                      <select
                        aria-label="Film Emulsion"
                        value={(calibration.detailing || DEFAULT_TAILOR_DETAILING).opticalSignature.filmEmulsion}
                        onChange={(e) => {
                          const val = e.target.value as TailorAestheticDetailing['opticalSignature']['filmEmulsion'];
                          setCalibration((prev) => {
                            const det = prev.detailing || DEFAULT_TAILOR_DETAILING;
                            return {
                              ...prev,
                              detailing: { ...det, opticalSignature: { ...det.opticalSignature, filmEmulsion: val } },
                            };
                          });
                          setApprovalStatus('draft');
                        }}
                        className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-nous-border px-2.5 py-1.5 text-xs font-mono text-nous-text"
                      >
                        {[
                          'Silver Gelatin Tri-X',
                          'Portra Warm Halide',
                          'Slide Chrome High-DMax',
                          'Archival Digital Neutral',
                          'Cyanotype / Wet Plate',
                        ].map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle mb-1">
                        APERTURE DEPTH
                      </label>
                      <select
                        aria-label="Aperture Depth"
                        value={(calibration.detailing || DEFAULT_TAILOR_DETAILING).opticalSignature.apertureDepth}
                        onChange={(e) => {
                          const val = e.target.value as TailorAestheticDetailing['opticalSignature']['apertureDepth'];
                          setCalibration((prev) => {
                            const det = prev.detailing || DEFAULT_TAILOR_DETAILING;
                            return {
                              ...prev,
                              detailing: { ...det, opticalSignature: { ...det.opticalSignature, apertureDepth: val } },
                            };
                          });
                          setApprovalStatus('draft');
                        }}
                        className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-nous-border px-2.5 py-1.5 text-xs font-mono text-nous-text"
                      >
                        {[
                          'f/1.4 Shallow Isolate',
                          'f/4 Balanced Editorial',
                          'f/11 Deep Architectural',
                        ].map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle mb-1">
                        PERCEPTUAL GRAMMAR NOTE (OPTIONAL)
                      </label>
                      <input
                        type="text"
                        value={normalizeExpressiveOntology(calibration.expressiveOntology).perceptualGrammarWriteIn || ''}
                        onChange={(e) => {
                          const note = e.target.value;
                          setCalibration((prev) => ({
                            ...prev,
                            expressiveOntology: {
                              ...normalizeExpressiveOntology(prev.expressiveOntology),
                              perceptualGrammarWriteIn: note,
                            },
                          }));
                          setApprovalStatus('draft');
                        }}
                        placeholder="Framing rhythm, spatial breathing, focal restraint..."
                        className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-nous-border px-2.5 py-1.5 text-xs text-nous-text"
                      />
                    </div>
                  </div>
                </div>
                )}

                {/* 05.2 Language & Narrative Intelligence (with Optional Prose Refinements) */}
                {(specCategoryFilter === 'all' || specCategoryFilter === 'prose') && (
                <div className="p-4 rounded-2xl bg-[#F7F4EE] dark:bg-zinc-800/80 border border-nous-border space-y-3">
                  <div className="flex items-center justify-between border-b border-nous-border pb-2">
                    <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#0D7A53]">
                      05.2 // LANGUAGE &amp; NARRATIVE INTELLIGENCE
                    </span>
                    <FileText size={12} className="text-[#109E6C]" />
                  </div>

                  <div className="space-y-2.5">
                    <div>
                      <label className="block font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle mb-1">
                        SENTENCE CADENCE
                      </label>
                      <select
                        aria-label="Sentence Cadence"
                        value={(calibration.detailing || DEFAULT_TAILOR_DETAILING).proseMechanics.sentenceCadence}
                        onChange={(e) => {
                          const val = e.target.value as TailorAestheticDetailing['proseMechanics']['sentenceCadence'];
                          setCalibration((prev) => {
                            const det = prev.detailing || DEFAULT_TAILOR_DETAILING;
                            return {
                              ...prev,
                              detailing: { ...det, proseMechanics: { ...det.proseMechanics, sentenceCadence: val } },
                            };
                          });
                          setApprovalStatus('draft');
                        }}
                        className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-nous-border px-2.5 py-1.5 text-xs font-serif text-nous-text"
                      >
                        {[
                          'Clipped Staccato',
                          'Measured Literary',
                          'Labyrinthine Periodic',
                          'Apothegmatic / Aphoristic',
                        ].map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle mb-1">
                        MARGINALIA STYLE
                      </label>
                      <select
                        aria-label="Marginalia Style"
                        value={(calibration.detailing || DEFAULT_TAILOR_DETAILING).proseMechanics.marginaliaStyle}
                        onChange={(e) => {
                          const val = e.target.value as TailorAestheticDetailing['proseMechanics']['marginaliaStyle'];
                          setCalibration((prev) => {
                            const det = prev.detailing || DEFAULT_TAILOR_DETAILING;
                            return {
                              ...prev,
                              detailing: { ...det, proseMechanics: { ...det.proseMechanics, marginaliaStyle: val } },
                            };
                          });
                          setApprovalStatus('draft');
                        }}
                        className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-nous-border px-2.5 py-1.5 text-xs font-serif text-nous-text"
                      >
                        {[
                          'Footnotes & Catalog Codes',
                          'Poetic Epigraphs',
                          'Clinical Timestamps',
                          'Whispered Asides',
                          'Unannotated Clean',
                        ].map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle mb-1">
                        CITATION & ARCHIVAL REGISTER
                      </label>
                      <select
                        aria-label="Citation Register"
                        value={(calibration.detailing || DEFAULT_TAILOR_DETAILING).proseMechanics.citationRegister}
                        onChange={(e) => {
                          const val = e.target.value as TailorAestheticDetailing['proseMechanics']['citationRegister'];
                          setCalibration((prev) => {
                            const det = prev.detailing || DEFAULT_TAILOR_DETAILING;
                            return {
                              ...prev,
                              detailing: { ...det, proseMechanics: { ...det.proseMechanics, citationRegister: val } },
                            };
                          });
                          setApprovalStatus('draft');
                        }}
                        className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-nous-border px-2.5 py-1.5 text-xs font-mono text-nous-text"
                      >
                        {[
                          'Curatorial Tombstone',
                          'Continental Theory',
                          'Field Notebook',
                          'Salon Letter',
                        ].map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <div className="flex justify-between font-mono text-[8.5px] uppercase text-nous-subtle mb-1">
                        <span>SYNTAX DENSITY (SPARSE → BAROQUE)</span>
                        <span>{(calibration.detailing || DEFAULT_TAILOR_DETAILING).proseMechanics.syntaxDensity}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        aria-label="Syntax Density"
                        value={(calibration.detailing || DEFAULT_TAILOR_DETAILING).proseMechanics.syntaxDensity}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setCalibration((prev) => {
                            const det = prev.detailing || DEFAULT_TAILOR_DETAILING;
                            return {
                              ...prev,
                              detailing: { ...det, proseMechanics: { ...det.proseMechanics, syntaxDensity: val } },
                            };
                          });
                          setApprovalStatus('draft');
                        }}
                        className="w-full accent-[#109E6C]"
                      />
                    </div>

                    <div>
                      <label className="block font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle mb-1">
                        NARRATIVE INTELLIGENCE NOTE (OPTIONAL)
                      </label>
                      <input
                        type="text"
                        value={normalizeExpressiveOntology(calibration.expressiveOntology).narrativeIntelligenceWriteIn || ''}
                        onChange={(e) => {
                          const note = e.target.value;
                          setCalibration((prev) => ({
                            ...prev,
                            expressiveOntology: {
                              ...normalizeExpressiveOntology(prev.expressiveOntology),
                              narrativeIntelligenceWriteIn: note,
                            },
                          }));
                          setApprovalStatus('draft');
                        }}
                        placeholder="Voice posture, rhetorical pacing, conceptual restraint..."
                        className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-nous-border px-2.5 py-1.5 text-xs text-nous-text"
                      />
                    </div>
                  </div>
                </div>
                )}
              </div>
            </div>

            {/* 05. DEDICATED BRAND SCRY ENGINE & DOSSIER COMPILER */}
            <div className="pt-6 border-t border-nous-border space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <span className="block font-mono text-[9px] uppercase tracking-[0.24em] text-[#109E6C] font-semibold">
                    DEDICATED BRAND SCRY ENGINE
                  </span>
                  <h4 className="font-serif italic text-2xl text-nous-text">
                    Compile Brand Dossier Receipt
                  </h4>
                  <p className="font-sans text-xs text-nous-subtle max-w-xl">
                    Synthesizes your Apparatus typography, chromatic coordinates, substrate rules, and camera signatures into an authoritative brand manifesto and governance dossier.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleCompileBrandDossier}
                  disabled={isCompilingBrandDossier}
                  className="px-5 py-2.5 rounded-full bg-[#141413] hover:bg-black text-white font-mono text-[10px] font-semibold uppercase tracking-[0.22em] flex items-center gap-2 cursor-pointer shadow-md transition-all active:scale-[0.99] disabled:opacity-50"
                >
                  {isCompilingBrandDossier ? (
                    <>
                      <Loader2 size={13} className="animate-spin text-[#109E6C]" />
                      <span>COMPILING BRAND DOSSIER...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={13} className="text-[#109E6C]" />
                      <span>COMPILE BRAND DOSSIER</span>
                    </>
                  )}
                </button>
              </div>

              {/* Structured Brand Dossier Result */}
              {brandDossierResult && (
                <div className="p-6 rounded-3xl bg-[#E6F7F0]/40 dark:bg-zinc-800/90 border border-[#109E6C]/50 shadow-xs space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#109E6C]/30 pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#109E6C] text-white font-mono text-[8.5px] uppercase tracking-widest font-bold">
                          DOSSIER SPECIFICATION
                        </span>
                        <span className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53]">
                          ARCHIVAL RECEIPT
                        </span>
                      </div>
                      <h3 className="font-serif italic text-3xl text-nous-text mt-1">
                        {brandDossierResult.houseName}
                      </h3>
                      <p className="font-serif italic text-sm text-nous-subtle">
                        “{brandDossierResult.curatorialSummary}”
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setCalibration((prev) => ({
                          ...prev,
                          editorialIntent: `${prev.editorialIntent}\n\nAPPARATUS DOSSIER (${brandDossierResult.houseName}):\n${brandDossierResult.manifestText}\n\nRULES:\n${brandDossierResult.brandBehaviors.map((r: string) => `• ${r}`).join('\n')}`,
                        }));
                        setStatusBanner(`Integrated ${brandDossierResult.houseName} Brand Dossier into active Editorial Intent.`);
                      }}
                      className="px-4 py-2 rounded-full bg-[#109E6C] text-white font-mono text-[9px] uppercase tracking-wider font-semibold hover:bg-[#0D7A53] transition-colors cursor-pointer shrink-0"
                    >
                      INTEGRATE INTO STYLE DNA
                    </button>
                  </div>

                  {/* Dossier Grid Details */}
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {/* Typography Guidance */}
                    <div className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-nous-border space-y-1.5">
                      <span className="block font-mono text-[8.5px] uppercase tracking-wider text-[#0D7A53] font-bold">
                        TYPOGRAPHIC GOVERNANCE
                      </span>
                      <div className="space-y-1">
                        {brandDossierResult.typographicDirectives.map((d: string, i: number) => (
                          <p key={i} className="font-serif italic text-xs text-nous-text leading-relaxed">
                            {d}
                          </p>
                        ))}
                      </div>
                    </div>

                    {/* Camera and Optical Directive */}
                    <div className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-nous-border space-y-1.5">
                      <span className="block font-mono text-[8.5px] uppercase tracking-wider text-[#0D7A53] font-bold">
                        OPTICAL & CAMERA DIRECTIVES
                      </span>
                      <div className="space-y-1">
                        {brandDossierResult.cameraAndOpticalDirectives.map((d: string, i: number) => (
                          <p key={i} className="font-serif italic text-xs text-nous-text leading-relaxed">
                            {d}
                          </p>
                        ))}
                      </div>
                    </div>

                    {/* Materiality Directive */}
                    <div className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-nous-border space-y-1.5 sm:col-span-2 lg:col-span-1">
                      <span className="block font-mono text-[8.5px] uppercase tracking-wider text-[#0D7A53] font-bold">
                        MATERIALITY & SUBSTRATE
                      </span>
                      <div className="space-y-1">
                        {brandDossierResult.materialAndSubstrateRules.map((d: string, i: number) => (
                          <p key={i} className="font-serif italic text-xs text-nous-text leading-relaxed">
                            {d}
                          </p>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Brand Behaviors */}
                  <div className="space-y-2">
                    <span className="block font-mono text-[8.5px] uppercase tracking-wider text-[#0D7A53] font-bold">
                      BRAND BEHAVIORS & HOUSE RULES ({brandDossierResult.brandBehaviors.length})
                    </span>
                    <div className="grid sm:grid-cols-2 gap-2">
                      {brandDossierResult.brandBehaviors.map((rule: string, idx: number) => (
                        <div
                          key={idx}
                          className="p-3 rounded-lg bg-white dark:bg-zinc-900 border border-nous-border font-serif italic text-xs text-nous-text flex items-start gap-2"
                        >
                          <span className="font-mono text-[9px] font-bold text-[#109E6C] shrink-0 mt-0.5">
                            0{idx + 1}
                          </span>
                          <span>{rule}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
          </div>
        </div>
        </div>

        {/* RIGHT COLUMN: Persistent Live Editorial Spread (Updates under the user's hand across Guided & Fine-tune) */}
        <aside
          data-testid="tailor-visualizer-column"
          className="lg:col-span-5 2xl:col-span-4 min-w-0 space-y-4 lg:sticky lg:top-20 lg:self-start"
        >
          <div
            data-testid="tailor-illustrative-preview"
            className="porcelain-card rounded-3xl p-5 xl:p-6 space-y-4 min-w-0"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="block font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle">
                  Live editorial spread
                </span>
                <p className="font-sans text-xs text-nous-subtle mt-0.5">
                  Updates instantly as you adjust type, palette, or ratio.
                </p>
              </div>
              {versions.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setHistoryInitialCompare(true);
                    setIsHistoryDrawerOpen(true);
                  }}
                  className="min-h-[34px] px-2.5 py-1.5 rounded-lg border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Columns2 size={13} aria-hidden="true" />
                  <span>Compare</span>
                </button>
              )}
            </div>

            <TailorLiveSpreadPreview
              calibration={effectiveCalibration}
              compiledDna={compiledDna}
              manifestationUrl={manifestationUrl}
              referencePreviewUrl={firstCommencerImageUrl}
              isGeneratingMood={isGenerating}
              onGenerateMoodRender={handleRegenerateManifestation}
              showMoodAction
              showSpecsFooter
            />

            {/* Plain Studio-vs-Draft Status Line */}
            <div
              data-testid="tailor-spread-status-line"
              className="pt-3 border-t border-nous-border/70 flex items-start gap-2.5"
            >
              <span
                aria-hidden="true"
                className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${
                  hasUnsavedDraftChanges
                    ? 'bg-amber-500'
                    : activeStudioProof
                    ? 'bg-[#109E6C]'
                    : 'bg-nous-border'
                }`}
              />
              <p className="font-sans text-xs text-nous-text leading-relaxed">
                {studioStatusLine}
              </p>
            </div>

            {/* Quiet Footer Utilities: Prompt Block Inspection & History Link */}
            <div className="pt-2 border-t border-nous-border/60 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                aria-expanded={showPromptPreview}
                onClick={() => setShowPromptPreview(!showPromptPreview)}
                className="min-h-[36px] text-xs font-medium text-nous-subtle hover:text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Eye size={12} aria-hidden="true" />
                <span>{showPromptPreview ? 'Hide prompt' : 'View prompt'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setHistoryInitialCompare(false);
                  setIsHistoryDrawerOpen(true);
                }}
                className="min-h-[36px] text-xs font-medium text-nous-subtle hover:text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <History size={12} aria-hidden="true" />
                <span>
                  {versions.length > 0
                    ? `Proof archive (${versions.length})`
                    : 'History & Reset'}
                </span>
              </button>
            </div>

            <AnimatePresence initial={false}>
              {showPromptPreview && (() => {
                const lanes = compileHouseStyleLanes(effectiveCalibration);
                const text =
                  promptLaneTab === 'writing'
                    ? lanes.writingPass
                    : promptLaneTab === 'image'
                    ? lanes.imagePass
                    : promptLaneTab === 'layout'
                    ? lanes.layoutPass
                    : lanes.fullPrompt;
                return (
                  <motion.div
                    key="tailor-prompt-preview"
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                    animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                    transition={{ duration: prefersReducedMotion ? 0.12 : 0.24, ease: ARCHIVAL_EASE }}
                    className="overflow-hidden space-y-2.5"
                  >
                    <div
                      role="tablist"
                      aria-label="Compiled prompt lane"
                      className="inline-flex rounded-lg bg-nous-surface p-0.5"
                    >
                      {(
                        [
                          { id: 'full', label: 'All' },
                          { id: 'writing', label: 'Writing' },
                          { id: 'image', label: 'Image' },
                          { id: 'layout', label: 'Layout' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          role="tab"
                          type="button"
                          aria-selected={promptLaneTab === tab.id}
                          onClick={() => setPromptLaneTab(tab.id)}
                          className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                            promptLaneTab === tab.id
                              ? 'bg-nous-base text-nous-text shadow-xs'
                              : 'text-nous-subtle hover:text-nous-text'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                    <pre className="whitespace-pre-wrap p-3.5 rounded-xl bg-nous-surface border border-nous-border font-sans text-xs text-nous-text leading-relaxed">
                      {text}
                    </pre>
                  </motion.div>
                );
              })()}
            </AnimatePresence>
          </div>
        </aside>
      </div>

      {/* Streamlined Bottom Apply Bar: Plain Studio Status + Single Apply to Studio Action */}
      <div className="fixed bottom-3 sm:bottom-5 left-1/2 -translate-x-1/2 z-30 w-[calc(100vw-1.5rem)] max-w-4xl pb-[env(safe-area-inset-bottom)]">
        <div
          data-testid="tailor-proof-status-bar"
          className="porcelain-card rounded-2xl px-4 sm:px-5 py-2.5 sm:py-3 bg-white/95 dark:bg-[#121110]/95 backdrop-blur-xl border border-nous-border/80 flex items-center justify-between gap-3 shadow-lg"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full shrink-0 ${
                hasUnsavedDraftChanges
                  ? 'bg-amber-500'
                  : activeStudioProof
                  ? 'bg-[#109E6C]'
                  : 'bg-nous-border'
              }`}
            />
            <p className="font-sans text-xs sm:text-sm text-nous-text truncate">
              {studioStatusLine}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {versions.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setHistoryInitialCompare(true);
                  setIsHistoryDrawerOpen(true);
                }}
                className="hidden sm:inline-flex min-h-[38px] px-3 py-2 rounded-lg border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text font-sans text-xs font-medium items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Columns2 size={13} aria-hidden="true" />
                <span>Compare</span>
              </button>
            )}

            <button
              type="button"
              data-testid="tailor-apply-studio-btn"
              onClick={handleApplyToStudio}
              className="min-h-[40px] px-4 sm:px-5 py-2 rounded-lg bg-[#141413] dark:bg-[#FAF8F5] text-white dark:text-[#141413] font-sans text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
            >
              <Sparkles size={13} className="shrink-0" aria-hidden="true" />
              <span>Apply to Studio</span>
            </button>
          </div>
        </div>
      </div>
      {isFontModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="tailor-font-registry-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsFontModalOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200"
        >
          <div className="bg-white dark:bg-[#121110] paper-card border border-nous-border/80 rounded-3xl max-w-lg w-full p-5 sm:p-8 space-y-6 shadow-xl overflow-y-auto max-h-[85vh] min-w-0">
            <div className="flex items-center justify-between gap-2 border-b border-nous-border pb-4">
              <div className="flex items-center gap-2 min-w-0">
                <Compass size={18} className="text-[#109E6C] shrink-0" />
                <span
                  id="tailor-font-registry-title"
                  className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] sm:tracking-[0.24em] text-[#0D7A53] break-words"
                >
                  FOUNDRY // CURATED FONT REGISTRY
                </span>
              </div>
              <button
                type="button"
                aria-label="Close curated font registry"
                onClick={() => setIsFontModalOpen(false)}
                className="min-h-[44px] min-w-[44px] shrink-0 rounded-full flex items-center justify-center text-nous-subtle hover:text-nous-text hover:bg-nous-surface transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3">
              <p className="font-serif italic text-sm text-nous-subtle">
                Select an editorial typeface to fetch and inject into your active Tailor style sheet.
              </p>

              <div className="grid gap-2.5">
                {CURATED_FONTS.map((font) => {
                  const isAlreadyLoaded = customFonts.some((f) => f.name === font.name);
                  return (
                    <button
                      key={font.name}
                      type="button"
                      onClick={() => handleFetchCuratedFont(font.name, font.url)}
                      className="w-full text-left p-4 rounded-2xl bg-nous-surface border border-nous-border hover:border-[#109E6C] flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer transition-all group shadow-2xs min-w-0"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4
                            style={{ fontFamily: `'${font.name}', serif` }}
                            className="text-xl text-nous-text font-bold group-hover:text-[#109E6C] transition-colors break-words"
                          >
                            {font.name}
                          </h4>
                          {isAlreadyLoaded && (
                            <span className="px-2 py-0.5 rounded-full bg-[#E6F7F0] text-[#0D7A53] font-mono text-[8px] uppercase tracking-wider font-bold">
                              ACTIVE
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle block">
                          {font.category}
                        </span>
                        <p
                          style={{ fontFamily: `'${font.name}', serif` }}
                          className="text-xs text-nous-text/80 opacity-90 pt-0.5 break-words"
                        >
                          The quick brown fox jumps over the lazy dog. 0123456789
                        </p>
                      </div>
                      <span className="font-mono text-[9px] uppercase tracking-widest text-[#0D7A53] font-bold shrink-0 sm:ml-3">
                        FETCH &amp; APPLY →
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setIsFontModalOpen(false)}
                className="min-h-[44px] px-5 py-2 rounded-full border border-nous-border font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                Close Registry
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Deep Aesthetic Attribute Modal: Commencer Film Proof Specimen */}
      {(() => {
        const slot =
          inspectedCommencerIndex !== null
            ? commencerSlots[inspectedCommencerIndex]
            : null;
        const spec =
          inspectedCommencerIndex !== null
            ? FILM_FRAME_SPECS[inspectedCommencerIndex] || {
                frameCode: `0${inspectedCommencerIndex + 1}A`,
                exposureNum: 13 + inspectedCommencerIndex,
              }
            : null;
        return (
          <TailorAttributeModal
            open={Boolean(slot && spec)}
            onClose={() => setInspectedCommencerIndex(null)}
            eyebrow={spec ? `COMMENCER SPECIMEN · FRAME ${spec.frameCode}` : 'COMMENCER SPECIMEN'}
            title={slot?.roleTag || 'Visual Reference Specimen'}
            subtitle={
              spec
                ? `EXP. ${spec.exposureNum}${slot?.fileName ? ` · ${slot.fileName}` : ''}`
                : undefined
            }
            badge={slot?.dominantHex || undefined}
            testId="tailor-specimen-modal"
            footer={
              slot && spec ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="tailor-edit-frame-swatch-btn"
                    onClick={() => {
                      if (inspectedCommencerIndex !== null) {
                        setColorPickerTargetSlotIndex(inspectedCommencerIndex);
                        slotColorPickerRef.current?.click();
                      }
                    }}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-nous-border bg-nous-base text-xs font-medium text-nous-text hover:border-[#0D7A53] cursor-pointer whitespace-nowrap"
                  >
                    Edit frame swatch
                  </button>
                  <button
                    type="button"
                    data-testid="tailor-add-frame-swatch-house-btn"
                    onClick={() => {
                      if (inspectedCommencerIndex !== null) {
                        handlePromoteFrameSwatchToHousePalette(inspectedCommencerIndex);
                      }
                    }}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-[#0D7A53] bg-nous-base text-xs font-medium text-[#0D7A53] hover:bg-[#E6F7F0]/60 cursor-pointer whitespace-nowrap"
                  >
                    Add to house palette
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInspectedCommencerIndex(null);
                    }}
                    className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#0D7A53] hover:bg-[#0A6343] text-white text-xs font-medium cursor-pointer whitespace-nowrap"
                  >
                    Done
                  </button>
                </div>
              ) : null
            }
          >
            {slot && spec && (
              <div className="space-y-4">
                {slot.imageUrl?.trim() && (
                  <div className="rounded-2xl overflow-hidden border border-nous-border bg-black/90 max-h-80 flex items-center justify-center">
                    <img
                      src={slot.imageUrl}
                      alt={slot.fileName || `Specimen ${spec.frameCode}`}
                      className="w-full max-h-80 object-contain"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-2xl border border-nous-border bg-white/80 dark:bg-zinc-900/70 p-3.5 space-y-1">
                    <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-nous-subtle">
                      Frame Code
                    </span>
                    <span className="font-mono text-sm font-semibold text-nous-text">
                      {spec.frameCode} · EXP {spec.exposureNum}
                    </span>
                  </div>
                  <div className="rounded-2xl border border-nous-border bg-white/80 dark:bg-zinc-900/70 p-3.5 space-y-1">
                    <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-nous-subtle">
                      Specimen Role
                    </span>
                    <span className="font-mono text-sm font-semibold text-nous-text">
                      {slot.roleTag || 'SPECIMEN'}
                    </span>
                  </div>
                  <div className="rounded-2xl border border-nous-border bg-white/80 dark:bg-zinc-900/70 p-3.5 space-y-1">
                    <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-nous-subtle">
                      Dominant Pigment
                    </span>
                    <div className="flex items-center gap-2">
                      <span
                        className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: slot.dominantHex || '#1C1917' }}
                      />
                      <span className="font-mono text-xs font-semibold text-nous-text tabular-nums">
                        {slot.dominantHex || 'Unassigned'}
                      </span>
                    </div>
                  </div>
                </div>

                {slot.visionNote?.trim() && (
                  <div className="rounded-2xl border border-nous-border bg-white/80 dark:bg-zinc-900/70 p-4 space-y-1.5">
                    <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
                      Vision Reading
                    </span>
                    <p className="font-serif italic text-sm text-nous-text leading-relaxed">
                      {slot.visionNote}
                    </p>
                  </div>
                )}

                {slot.justification?.trim() && (
                  <div className="rounded-2xl border border-nous-border bg-white/80 dark:bg-zinc-900/70 p-4 space-y-1.5">
                    <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
                      Curatorial Justification
                    </span>
                    <p className="font-sans text-xs text-nous-text leading-relaxed">
                      {slot.justification}
                    </p>
                  </div>
                )}
              </div>
            )}
          </TailorAttributeModal>
        );
      })()}

      {/* Deep Aesthetic Attribute Modal: Proof Archive Profile Version */}
      {(() => {
        const ver = inspectedProofId
          ? versions.find((v) => v.id === inspectedProofId) || null
          : null;
        const vCode = ver
          ? ver.proofCode || formatProofCode(ver.versionNumber) || 'P/01'
          : '';
        const vState = ver ? resolveVersionProofState(ver) : 'draft';
        const palette = Array.isArray(ver?.styleDna?.paletteHexes)
          ? ver!.styleDna.paletteHexes
          : [];
        const cal = ver?.calibration;
        const detail = cal?.detailing;
        const attributeGroups = cal
          ? [
              { label: 'Visual Vocabulary', items: cal.visualVocabulary },
              { label: 'Materiality', items: cal.materiality },
              { label: 'Cultural Lineage', items: cal.culturalLineage },
              { label: 'Narrative Register', items: cal.narrativeRegister },
              { label: 'Creative Boundaries', items: cal.creativeBoundaries },
            ].filter((g) => Array.isArray(g.items) && g.items.length > 0)
          : [];

        return (
          <TailorAttributeModal
            open={Boolean(ver)}
            onClose={() => setInspectedProofId(null)}
            eyebrow={`PROOF PROFILE DOSSIER · ${vCode}`}
            title={ver?.label || 'Tailor Proof'}
            subtitle={
              ver
                ? `Saved ${new Date(ver.createdAt).toLocaleString()} · Version ${ver.versionNumber}`
                : undefined
            }
            badge={
              vState === 'approved'
                ? 'Approved'
                : vState === 'anchored'
                ? 'Anchored'
                : 'Draft'
            }
            testId="tailor-proof-modal"
            footer={
              ver ? (
                <>
                  {vState !== 'approved' && (
                    <button
                      type="button"
                      onClick={() => {
                        handleApproveSpecificProof(ver.id);
                      }}
                      className="min-h-[38px] px-4 py-1.5 rounded-full border border-[#0D7A53]/40 bg-white dark:bg-zinc-900 text-[#0D7A53] dark:text-emerald-300 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] cursor-pointer"
                    >
                      Approve Proof
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      handleRollbackVersion(ver);
                      setInspectedProofId(null);
                    }}
                    className="min-h-[38px] px-4 py-1.5 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10px] font-semibold uppercase tracking-[0.12em] cursor-pointer"
                  >
                    {activeProofId === ver.id ? 'Already Active' : 'Load Into Chamber'}
                  </button>
                </>
              ) : null
            }
          >
            {ver && (
              <div className="space-y-5">
                {ver.manifestationImageUrl?.trim() && (
                  <div className="rounded-2xl overflow-hidden border border-nous-border bg-[#F7F4EE] max-h-64 flex items-center justify-center">
                    <img
                      src={ver.manifestationImageUrl.trim()}
                      alt={`Manifestation for ${ver.label}`}
                      className="w-full max-h-64 object-cover"
                    />
                  </div>
                )}

                {(() => {
                  const calibration = compileEditorialCalibration({
                    issueId: ver.id,
                    title: ver.label,
                    seedPrompt: cal?.editorialIntent || '',
                    summaryBrief: (cal?.visualVocabulary || []).join(', '),
                    coreThesis: cal?.editorialIntent || '',
                    register: (cal?.narrativeRegister || []).join(' · '),
                    recurringThemes: cal?.culturalLineage || [],
                    emotionalPalette: cal?.materiality || [],
                    visualPalette: palette,
                  });
                  const activeDir =
                    calibration.workingDirections[calibration.selectedDirectionId];
                  const primaryType = activeDir.typography.display;
                  const fourRegisters = PRIMARY_CHROMATIC_ROLES.map(
                    (role) => activeDir.colors[role]
                  );
                  const colorSource = getOntologySource(
                    activeDir.colors.accent.sourceIds[0] || ''
                  );
                  const typeSource = getOntologySource(
                    primaryType.sourceIds[0] || ''
                  );
                  return (
                    <div className="rounded-2xl border border-nous-border/75 bg-[#FAF8F4] dark:bg-stone-900/70 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] font-semibold text-nous-text">
                          Editorial Calibration · 1 Type · 4 Registers
                        </span>
                        <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-nous-subtle">
                          {activeDir.label}
                        </span>
                      </div>

                      {/* Exactly 4 zine-relevant chromatic registers */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {fourRegisters.map((swatch) => (
                          <div
                            key={swatch.role}
                            className="flex items-center gap-2 rounded-lg border border-nous-border/70 bg-nous-surface px-2.5 py-2"
                          >
                            <span
                              className="w-4 h-4 rounded-sm border border-black/15 dark:border-white/20 shrink-0"
                              style={{ backgroundColor: swatch.hex }}
                              aria-hidden="true"
                            />
                            <div className="min-w-0 leading-tight">
                              <span className="block font-mono text-[10px] text-nous-text tabular-nums truncate">
                                {swatch.hex}
                              </span>
                              <span className="block font-mono text-[8.5px] text-nous-subtle truncate">
                                {swatch.label}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Single primary typographic suggestion */}
                      <div
                        className="rounded-xl border px-3.5 py-2.5 flex flex-wrap items-baseline justify-between gap-2"
                        style={{
                          backgroundColor: activeDir.colors.ground.hex,
                          borderColor: activeDir.colors.rule.hex,
                          color: activeDir.colors.ink.hex,
                        }}
                      >
                        <span
                          className="text-lg leading-snug"
                          style={{
                            fontFamily: primaryType.cssStack,
                            fontWeight: primaryType.weight,
                            fontStyle: primaryType.italic ? 'italic' : 'normal',
                          }}
                        >
                          {ver.label}
                        </span>
                        <span
                          className="font-mono text-[9px] uppercase tracking-[0.08em]"
                          style={{ color: activeDir.colors.muted.hex }}
                        >
                          Primary Type: {primaryType.family} · w{primaryType.weight}
                        </span>
                      </div>

                      {/* Concise citations */}
                      {(colorSource || typeSource) && (
                        <div className="pt-1 border-t border-nous-border/50 space-y-0.5 text-[9.5px] text-nous-subtle leading-snug">
                          {colorSource && (
                            <div>
                              <span className="font-mono text-[8.5px] uppercase text-nous-text">Color</span>{' '}
                              · {colorSource.authors} ({colorSource.year}), <em>{colorSource.title}</em>{' '}
                              [{EPISTEMIC_LABELS[colorSource.epistemicBasis].short}]
                            </div>
                          )}
                          {typeSource && typeSource.id !== colorSource?.id && (
                            <div>
                              <span className="font-mono text-[8.5px] uppercase text-nous-text">Type</span>{' '}
                              · {typeSource.authors} ({typeSource.year}), <em>{typeSource.title}</em>{' '}
                              [{EPISTEMIC_LABELS[typeSource.epistemicBasis].short}]
                            </div>
                          )}
                        </div>
                      )}

                      <p className="text-[10.5px] text-nous-subtle leading-snug">
                        Available as an opt-in OpenGraph share card in Share &amp; Publish — choose whether issue cover art or this calibration branding leads first.
                      </p>
                    </div>
                  );
                })()}

                {cal?.editorialIntent?.trim() && (
                  <div className="rounded-2xl border border-nous-border bg-white/80 dark:bg-zinc-900/70 p-4 space-y-1.5">
                    <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
                      Editorial Intent
                    </span>
                    <p className="font-serif italic text-xs text-nous-text leading-relaxed whitespace-pre-line line-clamp-6">
                      {cal.editorialIntent}
                    </p>
                  </div>
                )}

                {attributeGroups.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {attributeGroups.map((group) => (
                      <div
                        key={group.label}
                        className="rounded-2xl border border-nous-border bg-white/80 dark:bg-zinc-900/70 p-3.5 space-y-2"
                      >
                        <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
                          {group.label} ({group.items.length})
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {group.items.map((item, i) => (
                            <span
                              key={`${String(item)}-${i}`}
                              className="px-2 py-0.5 rounded-full bg-[#F7F4EE] dark:bg-zinc-800 border border-nous-border font-sans text-[10.5px] text-nous-text"
                            >
                              {String(item)}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {detail && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 font-mono text-[10px]">
                    <div className="rounded-xl border border-nous-border bg-white/80 dark:bg-zinc-900/70 p-3 space-y-1">
                      <span className="block text-[8.5px] uppercase tracking-wider text-nous-subtle">
                        Optical Signature
                      </span>
                      <div className="text-nous-text">{detail.opticalSignature?.lensCharacter}</div>
                      <div className="text-nous-subtle">{detail.opticalSignature?.lightingKey}</div>
                    </div>
                    <div className="rounded-xl border border-nous-border bg-white/80 dark:bg-zinc-900/70 p-3 space-y-1">
                      <span className="block text-[8.5px] uppercase tracking-wider text-nous-subtle">
                        Print Finishing
                      </span>
                      <div className="text-nous-text">{detail.printFinishing?.paperStock}</div>
                      <div className="text-nous-subtle">{detail.printFinishing?.borderRule}</div>
                    </div>
                    <div className="rounded-xl border border-nous-border bg-white/80 dark:bg-zinc-900/70 p-3 space-y-1">
                      <span className="block text-[8.5px] uppercase tracking-wider text-nous-subtle">
                        Prose Mechanics
                      </span>
                      <div className="text-nous-text">{detail.proseMechanics?.sentenceCadence}</div>
                      <div className="text-nous-subtle">{detail.proseMechanics?.citationRegister}</div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </TailorAttributeModal>
        );
      })()}
      <TailorHistoryDrawer
        open={isHistoryDrawerOpen}
        onClose={() => setIsHistoryDrawerOpen(false)}
        versions={versions}
        activeStudioProof={activeStudioProof}
        currentCalibration={effectiveCalibration}
        currentStyleDna={compiledDna}
        currentManifestationUrl={manifestationUrl}
        hasUnsavedDraftChanges={hasUnsavedDraftChanges}
        isSignedIn={!uid.startsWith('ghost_')}
        initialCompareMode={historyInitialCompare}
        onLoadProofIntoDraft={handleRollbackVersion}
        onExportProofJson={handleExportProofDna}
        onLoadAccountVersion={persistTailor.loadAccountVersion}
        onDiscardDraftToActive={handleDiscardDraftToActive}
        onResetToDefaults={handleResetToDefaults}
      />
    </ChamberInterior>
  );
};

