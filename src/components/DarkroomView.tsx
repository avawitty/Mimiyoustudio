import { ChamberInterior, ChamberContinuityTray } from './ChamberInterior';
import React, { useState, useRef, useEffect } from 'react';
import {
  MediaFile,
  performSonicDecoupling,
  performDarkroomImageReading,
  generateEditorialVideo,
} from '../services/geminiService';
import {
  AspectRatio,
  ChromaticCalibrationProfile,
  ImageSize,
  SonicDecouplingResult,
  ImageReadingReport,
  TreatmentArtDirectionSpec,
  TreatmentRecipe,
  PocketItem,
} from '../types';
import { FormatFluidPlate } from './FormatFluidPlate';
import { DarkroomDirectionAndChromaticEditor } from './DarkroomDirectionAndChromaticEditor';
import { StandaloneImageStudio } from './StandaloneImageStudio';
import { DestinationControls, DestinationGlyph } from './DestinationControls';
import {
  getLocalTreatmentRecipes,
  saveLocalTreatmentRecipe,
  saveLocalTreatmentRecipes,
  saveLocalAnchor,
  getAccountDefaultTreatmentId,
} from '../services/localArchive';
import {
  fetchCompleteTreatmentRecipes,
  saveAccountDefaultTreatment,
  saveCompletePocketItem,
  saveCompleteTreatmentRecipe,
  saveCompleteTreatmentRecipes,
} from '../services/workspaceRecords';
import { TreatmentExtractorPanel } from './TreatmentExtractorPanel';
import { TreatmentCabinetPanel } from './TreatmentCabinetPanel';
import { TreatmentBatchPanel } from './TreatmentBatchPanel';
import { useUser } from '../contexts/UserContext';
import { useTheme } from '../contexts/ThemeContext';
import {
  Sliders,
  Layers,
  Sparkles,
  FileAudio,
  Loader2,
  Check,
  Film,
  Eye,
  Trash2,
  Wand2,
  SplitSquareVertical,
  Play,
  Archive,
  Upload,
  BookmarkPlus,
  Smartphone,
  X,
} from 'lucide-react';
import {
  buildDarkroomSocialShareSpec,
  openSocialShareCard9x16,
} from '../utils/socialShareCard9x16';
import {
  describeDarkroomWorkbenchState,
  PocketObjectHandoff,
  isPocketHandoffValidForOwner,
} from '../utils/interiorContinuity';
import {
  analyzeImageSourceLocally,
  buildLocalOpticalReadingReport,
  LocalOpticalAnalysis,
  synthesizeLocalTreatmentFromAnalysis,
} from '../utils/darkroomOpticalEngine';
import {
  buildTreatmentRecipeFromExtraction,
  createNewTreatmentRevision,
  DEFAULT_HSL_CALIBRATION,
  deriveArtDirectionFromRecipe,
  deriveChromaticCalibrationFromRecipe,
  kelvinToTemperatureScore,
  normalizeChromaticCalibration,
  normalizeTreatmentCalibration,
} from '../utils/treatmentCompiler';

type DarkroomTab =
  | 'extraction'
  | 'cabinet'
  | 'batch'
  | 'synthesis'
  | 'sonic'
  | 'treatments'
  | 'reading'
  | 'format_fluid';

interface DarkroomViewProps {
  onUseTreatmentInStudio?: (recipe: TreatmentRecipe) => void;
  incomingPocketHandoff?: PocketObjectHandoff | null;
  onClearPocketHandoff?: () => void;
}

export const DarkroomView: React.FC<DarkroomViewProps> = ({
  onUseTreatmentInStudio,
  incomingPocketHandoff,
  onClearPocketHandoff,
}) => {
  const { user, login } = useUser();
  const { currentPalette } = useTheme();
  const uid = user?.uid || 'ghost_user';
  const isSignedInAccount = Boolean(user && !user.isAnonymous && !user.uid.startsWith('ghost_'));

  // Primary Tabs
  const [activeTab, setActiveTab] = useState<DarkroomTab>('extraction');
  const [analysisError] = useState<string | null>(null);

  // ---------------------------------------------------------------------------
  // SYNTHESIS PIPELINE STATE
  // ---------------------------------------------------------------------------
  const [synthFile, setSynthFile] = useState<MediaFile | null>({
    id: 'synth_specimen_01',
    url: '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg',
    name: 'Travertine Aperture Catalyst',
    type: 'image',
  });
  const [synthDirective, setSynthDirective] = useState<string>(
    'metadata positioned at extreme vertical margins.\n> Application Logic\nEnshroud the central subject in a high-key volumetric fog while maintaining a sharp silhouette through diffused backlighting.'
  );
  const [synthMode, setSynthMode] = useState<'video' | 'image' | 'anime'>('image');
  const [synthRatio, setSynthRatio] = useState<AspectRatio>('16:9');
  const [synthVideoRatio, setSynthVideoRatio] = useState<'16:9' | '9:16'>('16:9');
  const [isSynthVideoLoading, setIsSynthVideoLoading] = useState(false);
  const [synthVideoUrl, setSynthVideoUrl] = useState<string | null>(
    '/assets/aistudio/continuum2_dc10cdf3.mp4'
  );
  const [synthIsSample, setSynthIsSample] = useState(true);
  const [synthCatalystIsSample, setSynthCatalystIsSample] = useState(true);
  const [synthError, setSynthError] = useState<string | null>(null);
  const [synthNeedsSignIn, setSynthNeedsSignIn] = useState(false);
  const [consoleLogs, setConsoleLogs] = useState<string[]>([
    'Idle — displaying illustrative sample specimen until you dispatch synthesis.',
  ]);
  const synthInputRef = useRef<HTMLInputElement>(null);

  // ---------------------------------------------------------------------------
  // 4. SONIC DECOUPLING STATE
  // ---------------------------------------------------------------------------
  const [sonicFile, setSonicFile] = useState<MediaFile | null>({
    id: 'sonic_src_01',
    name: 'Illustrative Sample Clip (continuum2)',
    type: 'video',
    url: '/assets/aistudio/continuum2_dc10cdf3.mp4',
  });
  const [sonicIsSample, setSonicIsSample] = useState(true);
  const [sonicError, setSonicError] = useState<string | null>(null);
  const [isDecoupling, setIsDecoupling] = useState(false);
  const [sonicResult, setSonicResult] = useState<SonicDecouplingResult | null>({
    sourceName: 'Illustrative Sample Transcript',
    timestamp: Date.now(),
    transcript:
      'ILLUSTRATIVE SAMPLE TRANSCRIPT (UPLOAD AUDIO OR VIDEO AND RUN EXTRACTION FOR LIVE OUTPUT):\n\nMIMI.YOU FUNCTIONS AS A TACTICAL MANUAL FOR THE POST-DIGITAL ERA, DISTILLING CULTURAL NOISE INTO A HIGH-FIDELITY SIGNAL. IT IS NOT AN ARCHIVE OF TRENDS, BUT A SKELETAL FRAMEWORK FOR LONG-TERM AESTHETIC POSITIONING THROUGH THE CURATION OF SILENCE.\n\nCURATION IS NO LONGER AN ACT OF ADDITION; IT IS A DELIBERATE SUBTRACTION. BY STRIPPING AWAY REACTIVE LAYERS OF TREND-DRIVEN COMMENTARY, WE UNCOVER THE STRUCTURAL SKELETON OF CULTURAL RELEVANCE.',
    tacticalManual:
      '01. SIGNAL PURITY: Prioritize subtraction over accretion.\n02. AUDIT AXIS: Check all plates against the Signal vs Noise index.\n03. PASSEPARTOUT: Preserve generous margins around stark typography.\n04. SILENCE: Let negative space function as editorial argument.',
  });
  const [, setSavedSonic] = useState(false);
  const sonicInputRef = useRef<HTMLInputElement>(null);

  // ---------------------------------------------------------------------------
  // 5. TREATMENT CABINET & LAB STATE
  // ---------------------------------------------------------------------------
  const [recipes, setRecipes] = useState<TreatmentRecipe[]>([]);
  const [activeRecipe, setActiveRecipe] = useState<TreatmentRecipe | null>(null);
  const [editingRevisionRecipe, setEditingRevisionRecipe] = useState<TreatmentRecipe | null>(null);
  const [selectedBatchRecipeId, setSelectedBatchRecipeId] = useState<string | null>(null);
  const [accountDefaultId, setAccountDefaultId] = useState<string | null>(null);
  const [activeArtDirectionDraft, setActiveArtDirectionDraft] =
    useState<TreatmentArtDirectionSpec>(() => deriveArtDirectionFromRecipe(null));
  const [activeChromaticDraft, setActiveChromaticDraft] =
    useState<ChromaticCalibrationProfile>(() => deriveChromaticCalibrationFromRecipe(null));
  const [isSavingTreatmentEdit, setIsSavingTreatmentEdit] = useState(false);

  useEffect(() => {
    if (!activeRecipe) return;
    setActiveArtDirectionDraft(deriveArtDirectionFromRecipe(activeRecipe));
    setActiveChromaticDraft(deriveChromaticCalibrationFromRecipe(activeRecipe));
  }, [activeRecipe?.id, activeRecipe?.version]);

  useEffect(() => {
    if (isSignedInAccount && synthNeedsSignIn) {
      setSynthNeedsSignIn(false);
      setSynthError(null);
    }
  }, [isSignedInAccount, synthNeedsSignIn]);

  const handleSaveCompareLabTreatmentEdits = () => {
    if (!activeRecipe) return;
    setIsSavingTreatmentEdit(true);
    try {
      const normalizedChromatic = normalizeChromaticCalibration(activeChromaticDraft);
      const baseCal = normalizeTreatmentCalibration(
        activeRecipe.calibration || activeRecipe.parameters
      );
      const updatedCal = normalizeTreatmentCalibration({
        ...baseCal,
        temperature: kelvinToTemperatureScore(normalizedChromatic.kelvinEstimate),
        hsl: {
          ...(baseCal.hsl || DEFAULT_HSL_CALIBRATION),
          shadowTint: normalizedChromatic.shadowCastHex,
          highlightTint: normalizedChromatic.highlightCastHex,
        },
      });
      const revised = createNewTreatmentRevision(activeRecipe, {
        calibration: updatedCal,
        artDirectionSpec: activeArtDirectionDraft,
        chromaticCalibration: normalizedChromatic,
        palette: normalizedChromatic.swatches.map((s) => s.hex),
        note: 'Updated art direction & chromatic calibration in Darkroom Treatments',
      });
      handleSaveExtractedRecipe(revised);
    } finally {
      setIsSavingTreatmentEdit(false);
    }
  };
  const [studioHandoffNotice, setStudioHandoffNotice] = useState<string | null>(null);
  const [compareOriginal, setCompareOriginal] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const applyLoaded = (loaded: TreatmentRecipe[]) => {
      setRecipes(loaded);
      const defaultId = getAccountDefaultTreatmentId(uid);
      setAccountDefaultId(defaultId);
      setActiveRecipe((prev) => {
        if (prev && loaded.some((r) => r.id === prev.id)) {
          return loaded.find((r) => r.id === prev.id) || prev;
        }
        if (loaded.length > 0) {
          return (
            (defaultId && loaded.find((r) => r.id === defaultId)) ||
            loaded.find((r) => r.id === 'recipe_monolith_haze') ||
            loaded[0]
          );
        }
        return null;
      });
      setSelectedBatchRecipeId((prev) => {
        if (prev && loaded.some((r) => r.id === prev)) return prev;
        return loaded[0]?.id || null;
      });
    };

    applyLoaded(getLocalTreatmentRecipes(uid));
    void fetchCompleteTreatmentRecipes(uid)
      .then((hydrated) => {
        if (!cancelled) applyLoaded(hydrated);
      })
      .catch(() => {});

    const onChanged = (e: Event) => {
      const detail = (e as CustomEvent<{ uid?: string; recipes?: TreatmentRecipe[] }>).detail;
      if (!detail?.uid || detail.uid === uid) {
        applyLoaded(detail?.recipes || getLocalTreatmentRecipes(uid));
      }
    };
    window.addEventListener('mimi:treatments-changed', onChanged);
    return () => {
      cancelled = true;
      window.removeEventListener('mimi:treatments-changed', onChanged);
    };
  }, [uid]);

  const validPocketHandoff = isPocketHandoffValidForOwner(incomingPocketHandoff, uid)
    ? incomingPocketHandoff
    : null;

  useEffect(() => {
    if (!validPocketHandoff) return;
    if (validPocketHandoff.hasMedia && validPocketHandoff.imageUrl) {
      setSynthFile({
        id: validPocketHandoff.sourcePocketId,
        url: validPocketHandoff.imageUrl,
        name: validPocketHandoff.title,
        type: 'image',
      });
      setSynthCatalystIsSample(false);
      if (validPocketHandoff.excerpt) {
        setSynthDirective(validPocketHandoff.excerpt);
      }
      setActiveTab('treatments');
      setConsoleLogs((prev) => [
        ...prev,
        `Loaded Pocket specimen "${validPocketHandoff.title}" (${validPocketHandoff.sourcePocketId}) onto the active easel. Original record remains untouched.`,
      ]);
    } else {
      setConsoleLogs((prev) => [
        ...prev,
        `Pocket record "${validPocketHandoff.title}" (${validPocketHandoff.sourcePocketId}) has no attached image. No substitute artwork was generated.`,
      ]);
    }
  }, [validPocketHandoff?.handoffId, uid]);

  // ---------------------------------------------------------------------------
  // 6. IMAGE READING STATE
  // ---------------------------------------------------------------------------
  const [readingFile, setReadingFile] = useState<MediaFile | null>(null);
  const [readingPreviewUrl, setReadingPreviewUrl] = useState<string>(
    '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg'
  );
  const [isReadingImage, setIsReadingImage] = useState(false);
  const [imageReading, setImageReading] = useState<ImageReadingReport>({
    observedVisualFacts: {
      subjectMatter: 'Architectural threshold framed in medium-format monochrome with central optical aperture.',
      compositionAndFraming: 'Symmetrical 3:4 vertical framing with 20% peripheral passepartout negative space.',
      lightingAndContrast: 'Directional side-lighting producing crisp chiaroscuro shadows and luminous highlights.',
      dominantColors: ['#FBF9F5', '#141413', '#78716C', '#D6CEBE'],
      textureAndMedium: '35mm silver halide film grain over honed travertine and brushed metal.',
      typographyOrSymbols: 'Indexical serif captioning with circular target reticle motif.',
    },
    interpretiveHypotheses: {
      symbolicReading: 'Interpretive Hypothesis: The aperture functions as both witness and confessional screen.',
      historicalEchoes: 'Echoes Carlo Scarpa’s Brion Sanctuary oculi and Chris Marker’s optically printed stills.',
      curatorialTension: 'Balances institutional permanence against the fragility of recovered magnetic tape.',
      confidenceNote: 'Labeled as model hypothesis — requires curator approval before anchoring to Aesthetic Dossier.',
    },
  });
  const [anchoredReading, setAnchoredReading] = useState(false);
  const [readingIsSample, setReadingIsSample] = useState(true);
  const [readingError, setReadingError] = useState<string | null>(null);
  const [readingOptical, setReadingOptical] = useState<LocalOpticalAnalysis | null>(null);
  const readingInputRef = useRef<HTMLInputElement>(null);

  // Run instant pixel-level CIELAB optical reading whenever the Image Reading plate changes
  useEffect(() => {
    if (!readingPreviewUrl) return;
    let cancelled = false;
    void analyzeImageSourceLocally(readingPreviewUrl)
      .then((measured) => {
        if (cancelled) return;
        setReadingOptical(measured);
        if (!readingIsSample) {
          setImageReading(buildLocalOpticalReadingReport(measured, readingFile?.name));
        }
      })
      .catch(() => {
        // Non-fatal if cross-origin image blocks canvas read
      });
    return () => {
      cancelled = true;
    };
  }, [readingPreviewUrl, readingIsSample, readingFile?.name]);

  // Helper to read file to base64 MediaFile
  const readMediaFile = (file: File, cb: (media: MediaFile) => void) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const base64 = ev.target?.result as string;
      const isVid = file.type.startsWith('video');
      cb({
        id: `media_${Date.now()}`,
        name: file.name,
        type: isVid ? 'video' : 'image',
        url: base64,
      });
    };
    reader.readAsDataURL(file);
  };

  // Filter computation for live preview with cyan glow
  const computeTreatmentFilter = (recipe: TreatmentRecipe | null): string => {
    if (!recipe) return 'none';
    const c = recipe.parameters.contrast ?? 100;
    const s = recipe.parameters.saturation ?? 100;
    const warmth = recipe.parameters.warmth ?? 0;
    const sepia = warmth > 0 ? Math.min(60, warmth) : 0;
    const hue = warmth < 0 ? warmth * 0.6 : 0;
    const cyan = recipe.parameters.cyanToning ?? 0;
    const glow = recipe.parameters.atmosphericGlow ?? 0;

    let f = `contrast(${c}%) saturate(${s}%) sepia(${sepia}%) hue-rotate(${hue}deg)`;
    if (cyan > 0) {
      f += ` hue-rotate(-${Math.round(cyan * 0.35)}deg)`;
    }
    if (glow > 0) {
      const px = Math.round((glow / 100) * 16);
      const alpha = (glow / 100) * 0.45;
      f += ` drop-shadow(0 0 ${px}px rgba(56,189,248,${alpha}))`;
    }
    return f;
  };

  const handleSaveExtractedRecipe = (recipe: TreatmentRecipe) => {
    const optimistic = saveLocalTreatmentRecipe(uid, recipe);
    setRecipes(optimistic);
    setActiveRecipe(recipe);
    setSelectedBatchRecipeId(recipe.id);
    setEditingRevisionRecipe(null);
    setStudioHandoffNotice(
      `Saved "${recipe.name}" (v${recipe.version || 1}) to your account & Treatment Cabinet.`
    );
    setTimeout(() => setStudioHandoffNotice(null), 5000);
    void saveCompleteTreatmentRecipe(uid, recipe)
      .then((persisted) => {
        setRecipes(persisted);
        const saved = persisted.find((r) => r.id === recipe.id);
        if (saved) setActiveRecipe(saved);
      })
      .catch(() => {});
  };

  const handleUpdateAllRecipes = (nextRecipes: TreatmentRecipe[]) => {
    saveLocalTreatmentRecipes(nextRecipes, uid);
    setRecipes(nextRecipes);
    void saveCompleteTreatmentRecipes(uid, nextRecipes)
      .then((persisted) => setRecipes(persisted))
      .catch(() => {});
  };

  const handleToggleDefaultTreatment = (recipeId: string | null) => {
    setAccountDefaultId(recipeId);
    void saveAccountDefaultTreatment(uid, recipeId)
      .then((persisted) => setRecipes(persisted))
      .catch(() => setRecipes(getLocalTreatmentRecipes(uid)));
  };

  const handleSendTreatmentToStudio = (recipe: TreatmentRecipe) => {
    if (onUseTreatmentInStudio) {
      onUseTreatmentInStudio(recipe);
      return;
    }
    handleToggleDefaultTreatment(recipe.id);
    setStudioHandoffNotice(
      `"${recipe.name}" (v${recipe.version || 1}) set as Account Default — it is ready in Studio's Look drawer.`
    );
    setTimeout(() => setStudioHandoffNotice(null), 5000);
  };

  // Run Sonic Decoupling
  const handleRunSonicDecoupling = async () => {
    if (!sonicFile) return;
    setIsDecoupling(true);
    setSavedSonic(false);
    setSonicError(null);
    try {
      const res = await performSonicDecoupling(sonicFile);
      setSonicResult(res);
      setSonicIsSample(false);
    } catch (error) {
      setSonicError(
        error instanceof Error && error.message
          ? `Sonic transcription failed (${error.message}). Local treatment inspection remains available.`
          : 'Sonic transcription could not complete. Upload an audio/video file or retry when the provider is available.'
      );
    } finally {
      setIsDecoupling(false);
    }
  };

  // Run Instant Local Optical Reading (Zero AI, exact CIELAB palette)
  const handleRunLocalOpticalReading = async (media?: MediaFile | null) => {
    const targetUrl = media?.url || readingFile?.url || readingPreviewUrl;
    const targetName = media?.name || readingFile?.name || 'Darkroom Specimen';
    if (!targetUrl) return;
    setIsReadingImage(true);
    setAnchoredReading(false);
    setReadingError(null);
    try {
      const measured = await analyzeImageSourceLocally(targetUrl);
      setReadingOptical(measured);
      setImageReading(buildLocalOpticalReadingReport(measured, targetName));
      setReadingIsSample(false);
    } catch (error) {
      setReadingError(
        error instanceof Error && error.message
          ? `Optical pixel reading failed (${error.message}).`
          : 'Could not decode image pixels for optical reading.'
      );
    } finally {
      setIsReadingImage(false);
    }
  };

  // Run Optional AI Visual Reading (locks measured CIELAB palette onto AI report)
  const handleRunImageReading = async (media?: MediaFile | null) => {
    const target = media || readingFile || {
      id: 'reading_active',
      name: 'Darkroom Specimen',
      type: 'image' as const,
      url: readingPreviewUrl,
    };
    setIsReadingImage(true);
    setAnchoredReading(false);
    setReadingError(null);
    let measured = readingOptical;
    if (!measured && target.url) {
      measured = await analyzeImageSourceLocally(target.url).catch(() => null);
      if (measured) setReadingOptical(measured);
    }
    try {
      const res = await performDarkroomImageReading(target);
      const exactColors = measured?.palette?.length
        ? measured.palette.map((s) => s.hex)
        : res.observedVisualFacts.dominantColors;
      setImageReading({
        ...res,
        observedVisualFacts: {
          ...res.observedVisualFacts,
          dominantColors: exactColors,
        },
      });
      setReadingIsSample(false);
    } catch (error) {
      if (measured) {
        setImageReading(buildLocalOpticalReadingReport(measured, target.name));
        setReadingIsSample(false);
        setReadingError(
          `AI Critique unavailable (${error instanceof Error ? error.message : 'provider error'}) — displaying exact local optical pixel reading instead.`
        );
      } else {
        setReadingError(
          error instanceof Error && error.message
            ? `Visual reading failed (${error.message}). Local treatment inspection remains available.`
            : 'Visual reading could not complete. Your specimen stays loaded so you can retry.'
        );
      }
    } finally {
      setIsReadingImage(false);
    }
  };

  // Promote an Image Reading specimen directly into a saved Treatment Spec for Zines
  const handlePromoteReadingToZineSpec = () => {
    if (!readingOptical) return;
    const synth = synthesizeLocalTreatmentFromAnalysis(
      readingOptical,
      readingFile?.name || 'Darkroom Specimen'
    );
    const created = buildTreatmentRecipeFromExtraction({
      ownerId: uid,
      title: synth.suggestedTitle,
      catalogueSequence: recipes.length + 1,
      sourceImageId: readingFile?.id || `reading_${Date.now()}`,
      sourceImageLabel: readingFile?.name || 'Darkroom Reading Specimen',
      sourceAnalysis: synth.editorialCommentary,
      editInstructions: synth.extracted.machineEditSpec?.positiveInstructions || '',
      editorialCommentary: synth.editorialCommentary,
      calibration: synth.calibration,
      machineEditSpec: synth.extracted.machineEditSpec,
      referenceThumbnailUrl: readingPreviewUrl,
      palette: synth.fullSpec.chromaticPalette.orderedHexes,
      mode: 'photographic',
      applicationScope: 'this_zine',
    });
    handleSaveExtractedRecipe(created);
    handleSendTreatmentToStudio(created);
  };

  const darkroomTabs: Array<{
    id: DarkroomTab;
    label: string;
    stage: string;
    icon: typeof Sliders;
  }> = [
    { id: 'extraction', label: '01 · Extract & Calibrate', stage: 'Extract → Calibrate', icon: Sliders },
    { id: 'cabinet', label: 'Treatment Cabinet', stage: 'Preserve', icon: Archive },
    { id: 'batch', label: '03 · Batch Processor', stage: 'Develop', icon: Layers },
    { id: 'synthesis', label: 'Synthesis Pipeline', stage: 'Develop', icon: Sparkles },
    { id: 'sonic', label: 'Sonic Decoupling', stage: 'Transpose', icon: FileAudio },
    { id: 'treatments', label: 'Compare Lab', stage: 'Compare', icon: Wand2 },
    { id: 'reading', label: 'Image Reading', stage: 'Extract', icon: Eye },
    { id: 'format_fluid', label: 'Format-Fluid Plate & Motion', stage: 'Transpose', icon: Film },
  ];

  const isIllustrativeSpecimenActive =
    (activeTab === 'synthesis' && (synthIsSample || synthCatalystIsSample)) ||
    (activeTab === 'sonic' && sonicIsSample) ||
    (activeTab === 'treatments' && synthCatalystIsSample) ||
    (activeTab === 'reading' && readingIsSample);

  const atelierDescriptor = describeDarkroomWorkbenchState({
    activeTab,
    activeRecipeName: activeRecipe?.name || null,
    activeRecipeVersion: activeRecipe?.version || null,
    activeRecipeSource: activeRecipe?.source || activeRecipe?.mode || null,
    recipeCount: recipes.length,
    isIllustrativeSpecimenActive,
  });

  const [isSavingToPocket, setIsSavingToPocket] = useState(false);

  const handleSaveActiveToPocket = async () => {
    if (validPocketHandoff && !validPocketHandoff.hasMedia && synthCatalystIsSample) {
      setStudioHandoffNotice(
        'This Pocket record has no attached image yet. Upload a plate before saving a Darkroom derivative so no illustrative sample is mistaken for your asset.'
      );
      return;
    }

    setIsSavingToPocket(true);
    try {
      const now = Date.now();
      const specimenUrl =
        synthFile?.url ||
        '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg';
      const recipeLabel = activeRecipe
        ? `${activeRecipe.name} (v${activeRecipe.version || 1})`
        : 'Darkroom Optical Plate';
      const lineageNote = validPocketHandoff
        ? `Derived from Pocket record "${validPocketHandoff.title}" (${validPocketHandoff.sourcePocketId}). Original source remains untouched.`
        : 'Non-destructive optical study preserved privately from The Darkroom.';
      const pocketRecord: PocketItem = {
        id: `darkroom_plate_${now}`,
        userId: uid,
        type: 'image',
        source: 'darkroom_derivative',
        approvalState: 'approved',
        savedAt: now,
        anchorIds: validPocketHandoff?.anchorIds || [],
        content: {
          imageUrl: specimenUrl,
          prompt: `${recipeLabel} — ${lineageNote}`,
        },
      };
      await saveCompletePocketItem(uid, pocketRecord);
      setStudioHandoffNotice(
        validPocketHandoff
          ? `Saved "${recipeLabel}" as a linked derivative of "${validPocketHandoff.title}" to your private Pocket archive on this device. Original source remains untouched.`
          : `Saved "${recipeLabel}" to your private Pocket archive on this device. Original source remains untouched.`
      );
    } catch {
      setStudioHandoffNotice(
        'Could not save this plate to Pocket. Your local workbench state remains intact.'
      );
    } finally {
      setIsSavingToPocket(false);
    }
  };

  return (
    <ChamberInterior chamber="darkroom" className="min-h-screen w-full bg-nous-base text-nous-text py-8 px-4 sm:px-6 md:px-12 space-y-10 transition-colors duration-300">
      <div className="max-w-6xl mx-auto space-y-8">
        {analysisError && (
          <p role="alert" className="border border-nous-border rounded-xl p-4 text-sm bg-rose-500/10" style={{ color: currentPalette.accent }}>
            {analysisError}
          </p>
        )}

        {/* Darkroom Header */}
        <header className="flex flex-col md:flex-row md:items-end justify-between border-b border-nous-border pb-8 gap-6">
          <div className="space-y-2">
            <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-nous-subtle">
              CHAMBER 07 · ATELIER · AESTHETIC TREATMENT &amp; TRANSPOSITION
            </div>
            <h1 className="font-serif italic text-4xl sm:text-5xl md:text-6xl text-nous-text tracking-tight">
              The Darkroom
            </h1>
          </div>

          <div className="text-left md:text-right font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle space-y-1">
            <div>EXTRACT → CALIBRATE → DEVELOP → COMPARE → PRESERVE → TRANSPOSE</div>
            <div className="text-[#0D7A53] dark:text-emerald-400 font-semibold">
              NON-DESTRUCTIVE DERIVATIVES · LOCAL PRESERVATION EXPLICIT
            </div>
          </div>
        </header>

        {/* Atelier Lifecycle, Recipe Identity & Provenance Strip (DARKROOM / ACTIVE IMAGE) */}
        <div
          data-testid="darkroom-atelier-status"
          className="rounded-2xl border border-nous-border bg-nous-surface/90 px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
        >
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em]">
              <span className="text-nous-text font-semibold">DARKROOM / ACTIVE IMAGE</span>
              <span className="text-nous-subtle">·</span>
              <span className="text-[#0D7A53] dark:text-emerald-400 font-semibold">
                {atelierDescriptor.lifecycleStage}
              </span>
              <span className="text-nous-subtle">·</span>
              <span className="text-nous-text">{atelierDescriptor.recipeIdentityLabel}</span>
            </div>
            <p className="font-sans text-xs text-nous-subtle leading-relaxed">
              {atelierDescriptor.provenanceSummary}
            </p>
          </div>
          <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle shrink-0">
            Visible previews are not proof of durable archival
          </span>
        </div>

        {validPocketHandoff && (
          <div
            data-testid="darkroom-pocket-handoff-banner"
            className="rounded-2xl border border-[#109E6C]/35 bg-[#E6F7F0]/45 dark:bg-emerald-950/30 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3.5 min-w-0">
              {validPocketHandoff.hasMedia && validPocketHandoff.imageUrl && (
                <img
                  src={validPocketHandoff.imageUrl}
                  alt={validPocketHandoff.title}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-xl object-cover border border-nous-border shrink-0"
                />
              )}
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em]">
                  <span className="text-[#0D7A53] dark:text-emerald-300 font-semibold">
                    POCKET OBJECT HANDOFF
                  </span>
                  <span className="text-nous-subtle">·</span>
                  <span className="text-nous-subtle">{validPocketHandoff.sourcePocketId}</span>
                  <span className="text-nous-subtle">·</span>
                  <span className="text-nous-subtle">{validPocketHandoff.provenanceLabel}</span>
                </div>
                <p className="font-serif italic text-base text-nous-text truncate">
                  {validPocketHandoff.title}
                </p>
                <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                  {validPocketHandoff.hasMedia
                    ? 'Loaded directly onto your Darkroom easel for non-destructive development. Saving to Pocket creates a linked derivative and leaves the original Pocket record untouched.'
                    : 'This Pocket record has no attached image. No substitute artwork was invented — upload a plate or switch to Synthesis to work from its text note.'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {!validPocketHandoff.hasMedia && (
                <button
                  type="button"
                  onClick={() => synthInputRef.current?.click()}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-full border border-[#109E6C]/40 bg-nous-surface text-nous-text font-mono text-[10px] uppercase tracking-[0.14em] hover:border-[#109E6C] transition-colors cursor-pointer"
                >
                  Upload plate
                </button>
              )}
              <button
                type="button"
                aria-label="Clear Pocket handoff"
                onClick={() => onClearPocketHandoff?.()}
                className="min-h-[38px] px-3 py-1.5 rounded-full border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text font-mono text-[10px] uppercase tracking-[0.14em] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <X size={12} />
                <span>Clear</span>
              </button>
            </div>
          </div>
        )}

        {studioHandoffNotice && (
          <div
            role="status"
            className="rounded-xl border border-[#0D7A53]/40 bg-[#0D7A53]/12 p-3.5 font-mono text-xs text-[#0D7A53] flex items-center justify-between gap-3"
          >
            <span>{studioHandoffNotice}</span>
            <button
              type="button"
              onClick={() => setStudioHandoffNotice(null)}
              className="min-h-[36px] px-2 text-xs underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Mobile Explicit Instrument Selector (keeps mobile plate-first) */}
        <div className="sm:hidden space-y-1.5 border-b border-nous-border pb-4">
          <label
            htmlFor="darkroom-mobile-instrument"
            className="block font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle"
          >
            Darkroom Instrument ({darkroomTabs.length})
          </label>
          <select
            id="darkroom-mobile-instrument"
            value={activeTab}
            onChange={(e) => setActiveTab(e.target.value as DarkroomTab)}
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-nous-border bg-nous-surface text-nous-text font-mono text-xs uppercase tracking-wider"
          >
            {darkroomTabs.map((tab) => (
              <option key={tab.id} value={tab.id}>
                {tab.label} ({tab.stage})
              </option>
            ))}
          </select>
        </div>

        {/* Desktop Sub-Tabs (Preserves all 8 specialized instruments) */}
        <nav
          aria-label="Darkroom Workbenches"
          role="tablist"
          className="hidden sm:flex flex-wrap items-center gap-2 border-b border-nous-border pb-4"
        >
          {darkroomTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[44px] px-4 py-2.5 rounded-xl font-mono text-[10px] uppercase tracking-[0.18em] flex items-center gap-2 transition-all border cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-nous-text text-nous-base border-nous-text font-semibold shadow-sm'
                    : 'bg-nous-surface text-nous-subtle border-nous-border hover:text-nous-text hover:border-nous-text/30'
                }`}
              >
                <Icon size={13} className={active ? 'text-nous-base' : 'text-nous-subtle'} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* TAB 1: 01 · EXTRACT & 02 · CALIBRATE */}
        {activeTab === 'extraction' && (
          <TreatmentExtractorPanel
            uid={uid}
            editingRecipe={editingRevisionRecipe}
            onCancelEditRevision={() => setEditingRevisionRecipe(null)}
            onSaveRecipe={handleSaveExtractedRecipe}
            onSaveAndOpenBatch={(saved) => {
              setSelectedBatchRecipeId(saved.id);
              setActiveTab('batch');
            }}
            onUseInStudio={handleSendTreatmentToStudio}
          />
        )}

        {/* TAB 2: TREATMENT CABINET (SAVED PRESETS) */}
        {activeTab === 'cabinet' && (
          <TreatmentCabinetPanel
            uid={uid}
            recipes={recipes}
            accountDefaultId={accountDefaultId}
            onApplyToBatch={(recipe) => {
              setSelectedBatchRecipeId(recipe.id);
              setActiveTab('batch');
            }}
            onEditNewRevision={(recipe) => {
              setEditingRevisionRecipe(recipe);
              setActiveTab('extraction');
            }}
            onUseInStudio={handleSendTreatmentToStudio}
            onUpdateRecipes={handleUpdateAllRecipes}
            onToggleAccountDefault={handleToggleDefaultTreatment}
          />
        )}

        {/* TAB 3: 03 · APPLY BATCH PROCESSOR & CONTACT SHEET */}
        {activeTab === 'batch' && (
          <TreatmentBatchPanel
            uid={uid}
            recipes={recipes}
            selectedRecipeId={selectedBatchRecipeId}
            onSelectRecipe={(rec) => {
              setSelectedBatchRecipeId(rec.id);
              setActiveRecipe(rec);
            }}
            onUseInStudio={handleSendTreatmentToStudio}
            onOpenCabinet={() => setActiveTab('cabinet')}
          />
        )}

        {/* ===================================================================
            TAB 3: SYNTHESIS PIPELINE
            =================================================================== */}
        {/* ===================================================================
            TAB 3: SYNTHESIS PIPELINE (Standalone Image Plate + Video)
            =================================================================== */}
        {activeTab === 'synthesis' && (
          <div className="space-y-6">
            {/* Pipeline Mode Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-nous-border pb-4">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-nous-subtle block">
                  SYNTHESIS PIPELINE · SPECIMEN MATRIX, DOLL CORRELATION &amp; STANDALONE PLATES
                </span>
                <p className="font-serif italic text-sm text-nous-subtle mt-0.5">
                  Filter across the Specimen Matrix, correlate Dolls across 5 attribute axes, bind archive items into standalone plates — or dispatch Veo video.
                </p>
              </div>
              <div
                role="tablist"
                aria-label="Synthesis Pipeline mode"
                className="flex items-center gap-1 p-1 border border-nous-border bg-nous-surface"
              >
                {(
                  [
                    { id: 'image', label: 'Standalone Plate' },
                    { id: 'anime', label: 'Stylized Anime' },
                    { id: 'video', label: 'Volumetric Video' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={synthMode === m.id}
                    onClick={() => setSynthMode(m.id)}
                    className={`px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] whitespace-nowrap cursor-pointer transition-colors ${
                      synthMode === m.id
                        ? 'bg-nous-text text-nous-base font-semibold'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {synthMode === 'image' || synthMode === 'anime' ? (
              <StandaloneImageStudio
                uid={uid}
                variant="darkroom"
                initialStyleMode={synthMode === 'anime' ? 'anime' : 'editorial'}
                initialTreatmentId={activeRecipe?.id || null}
                onOpenInDarkroom={(imageUrl, title) => {
                  setSynthFile({
                    id: `standalone_${Date.now()}`,
                    url: imageUrl,
                    name: title,
                    type: 'image',
                  });
                  setSynthCatalystIsSample(false);
                  setActiveTab('treatments');
                }}
              />
            ) : (
            <div className="grid lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Stage 01 & Stage 02 (6 cols) */}
            <div className="lg:col-span-6 space-y-8">
              {/* Stage 01 // Catalyst Ingestion */}
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-serif italic text-2xl text-nous-text">
                    Stage 01 // Catalyst Ingestion
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => synthInputRef.current?.click()}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-nous-border bg-nous-surface font-mono text-[10px] uppercase tracking-wider text-nous-text hover:border-nous-text flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload size={12} />
                      <span>Upload Catalyst</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSynthFile(null);
                        setSynthCatalystIsSample(false);
                      }}
                      className="min-h-[40px] px-2 font-mono text-[10px] uppercase tracking-widest text-nous-subtle hover:text-nous-text cursor-pointer"
                    >
                      × Clear
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-nous-surface border border-nous-border flex items-center gap-6">
                  <button
                    type="button"
                    onClick={() => synthInputRef.current?.click()}
                    aria-label="Upload or replace catalyst image"
                    className="w-28 h-28 rounded-xl overflow-hidden bg-nous-base border border-nous-border cursor-pointer relative shrink-0 focus:outline-none focus:ring-2 focus:ring-[#109E6C]"
                  >
                    <img
                      src={
                        synthFile?.url ||
                        '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg'
                      }
                      alt={synthFile?.name || 'Illustrative Catalyst Specimen'}
                      className="w-full h-full object-cover"
                    />
                  </button>

                  <div className="space-y-2">
                    <span className="inline-block px-2.5 py-0.5 rounded-lg bg-nous-base border border-nous-border font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                      {synthCatalystIsSample
                        ? 'ILLUSTRATIVE SAMPLE SPECIMEN · NOT ARCHIVED'
                        : synthFile
                        ? `LOCAL SPECIMEN · ${synthFile.name}`
                        : 'NO CATALYST SELECTED'}
                    </span>
                    <p className="font-serif italic text-xs text-nous-subtle">
                      {synthCatalystIsSample
                        ? 'Illustrative travertine aperture specimen loaded for reference. Upload your own image to replace it.'
                        : 'User-selected catalyst image stays in browser memory only until saved.'}
                    </p>
                  </div>
                </div>

                <input
                  type="file"
                  ref={synthInputRef}
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      readMediaFile(f, (media) => {
                        setSynthFile(media);
                        setSynthCatalystIsSample(false);
                      });
                    }
                  }}
                  className="hidden"
                />
              </div>

              {/* Stage 02 // Synthesis Directives */}
              <div className="space-y-4">
                <h3 className="font-serif italic text-2xl text-nous-text">
                  Stage 02 // Synthesis Directives
                </h3>

                <div className="space-y-2">
                  <label className="block font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle">
                    NARRATIVE PARAMETERS
                  </label>
                  <textarea
                    rows={4}
                    value={synthDirective}
                    onChange={(e) => setSynthDirective(e.target.value)}
                    className="w-full rounded-2xl bg-nous-surface border border-nous-border p-4 font-mono text-xs text-nous-text focus:outline-none focus:border-nous-text leading-relaxed"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* MODE: VIDEO | IMAGE | ANIME */}
                  <div className="space-y-1.5">
                    <span className="block font-mono text-[9px] uppercase tracking-widest text-nous-subtle">
                      MODE
                    </span>
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-nous-surface border border-nous-border">
                      {(['video', 'image', 'anime'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setSynthMode(m)}
                          className={`py-1.5 rounded-lg font-mono text-[9px] uppercase tracking-wider transition-all cursor-pointer ${
                            synthMode === m
                              ? 'bg-nous-text text-nous-base font-semibold'
                              : 'text-nous-subtle hover:text-nous-text'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* FRAME BOUNDARIES: 16:9 | 9:16 | 1:1 */}
                  <div className="space-y-1.5">
                    <span className="block font-mono text-[9px] uppercase tracking-widest text-nous-subtle">
                      FRAME BOUNDARIES
                    </span>
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-nous-surface border border-nous-border">
                      {(['16:9', '9:16', '1:1'] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => {
                            setSynthRatio(r as AspectRatio);
                            if (r === '16:9' || r === '9:16') setSynthVideoRatio(r);
                          }}
                          className={`py-1.5 rounded-lg font-mono text-[9px] uppercase tracking-wider transition-all cursor-pointer ${
                            synthRatio === r
                              ? 'bg-nous-text text-nous-base font-semibold'
                              : 'text-nous-subtle hover:text-nous-text'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {synthError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 font-sans text-xs text-rose-700 dark:text-rose-300 flex flex-wrap items-center justify-between gap-2.5"
                  >
                    <span className="min-w-0 flex-1">{synthError}</span>
                    {synthNeedsSignIn && (
                      <button
                        type="button"
                        onClick={() => void login()}
                        className="px-3 py-1.5 rounded-lg bg-nous-text text-nous-base font-mono text-[10px] uppercase tracking-[0.16em] hover:opacity-90 whitespace-nowrap cursor-pointer shrink-0"
                      >
                        Sign in with Google
                      </button>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={async () => {
                    setIsSynthVideoLoading(true);
                    setSynthError(null);
                    setSynthNeedsSignIn(false);
                    setConsoleLogs((prev) => [
                      ...prev,
                      `[${new Date().toLocaleTimeString()}] Dispatching synthesis request (${synthVideoRatio})...`,
                    ]);
                    try {
                      const url = await generateEditorialVideo({
                        prompt: synthDirective,
                        aspectRatio: synthVideoRatio,
                      });
                      setSynthVideoUrl(url);
                      setSynthIsSample(false);
                      setConsoleLogs((prev) => [
                        ...prev,
                        `[${new Date().toLocaleTimeString()}] Session derivative ready (temporary preview; download to preserve).`,
                      ]);
                    } catch (error: any) {
                      const isAuthErr =
                        error?.code === 'AUTH_REQUIRED' ||
                        error?.status === 401 ||
                        /missing firebase id token|sign in with google/i.test(String(error?.message || ''));
                      setSynthNeedsSignIn(isAuthErr);
                      const reason = isAuthErr
                        ? 'Sign in with Google to synthesize Volumetric Video in Darkroom (your session token is missing or expired).'
                        : error instanceof Error && error.message
                        ? error.message
                        : 'Provider did not return a generated stream.';
                      setSynthError(
                        isAuthErr
                          ? reason
                          : `Video synthesis failed (${reason}). Your directive is preserved and local treatment inspection remains available.`
                      );
                      setConsoleLogs((prev) => [
                        ...prev,
                        `[${new Date().toLocaleTimeString()}] Synthesis failed: ${reason}`,
                      ]);
                    } finally {
                      setIsSynthVideoLoading(false);
                    }
                  }}
                  disabled={isSynthVideoLoading}
                  className="min-h-[44px] w-full py-3.5 rounded-xl bg-nous-text text-nous-base font-mono text-[10px] font-bold uppercase tracking-[0.2em] flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
                >
                  {isSynthVideoLoading ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Film size={14} />
                  )}
                  <span>SYNTHESIZE VOLUMETRIC STREAM (VEO-3.1-FAST)</span>
                </button>
              </div>
            </div>

            {/* Right Column: Stage 03 // The Output Vat */}
            <div className="lg:col-span-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-1">
                  <h3 className="font-serif italic text-2xl text-nous-text">
                    Stage 03 // The Output Vat
                  </h3>
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
                    {synthIsSample
                      ? 'ILLUSTRATIVE SAMPLE SPECIMEN · NOT GENERATED THIS SESSION'
                      : 'SESSION-TEMPORARY DERIVATIVE · NOT ARCHIVED'}
                  </p>
                </div>
              </div>

              {/* Video Player Display */}
              <div className="rounded-3xl overflow-hidden border border-nous-border/80 bg-nous-surface relative group shadow-md">
                <video
                  src={synthVideoUrl || '/assets/aistudio/continuum2_dc10cdf3.mp4'}
                  controls
                  autoPlay
                  loop
                  muted
                  className="w-full aspect-video object-cover"
                />
              </div>

              {/* Honest Synthesis Status Log */}
              <div className="rounded-2xl border border-nous-border bg-nous-surface p-4 font-mono text-[10px] text-nous-subtle space-y-1 max-h-40 overflow-y-auto">
                {consoleLogs.map((log, i) => (
                  <div key={i} className="leading-relaxed">
                    {log}
                  </div>
                ))}
              </div>
            </div>
            </div>
            )}
          </div>
        )}

        {/* ===================================================================
            TAB 4: SONIC DECOUPLING
            ================================================================== */}
        {activeTab === 'sonic' && (
          <div className="grid lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Source Media (5 cols) */}
            <div className="lg:col-span-5 space-y-6">
              <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.22em] text-nous-subtle">
                <FileAudio size={14} />
                <span>SONIC DECOUPLING · TRANSPOSE</span>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="block font-mono text-[10px] uppercase tracking-widest text-nous-subtle">
                    SOURCE MEDIA
                  </span>
                  <button
                    type="button"
                    data-testid="darkroom-sonic-upload-btn"
                    onClick={() => sonicInputRef.current?.click()}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-nous-border bg-nous-surface font-mono text-[10px] uppercase tracking-wider text-nous-text hover:border-nous-text flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload size={12} />
                    <span>Upload Audio / Video</span>
                  </button>
                </div>

                <div className="p-4 rounded-2xl bg-nous-surface border border-nous-border flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-nous-base border border-nous-border flex items-center justify-center text-nous-subtle shrink-0">
                      <FileAudio size={18} />
                    </div>
                    <div className="min-w-0">
                      <div className="font-mono text-xs text-nous-text truncate">
                        {sonicFile?.name || 'No audio or video file loaded'}
                      </div>
                      <div className="font-mono text-[9px] text-[#0D7A53] dark:text-emerald-400">
                        {!sonicFile
                          ? 'UPLOAD AUDIO OR VIDEO TO BEGIN'
                          : sonicIsSample
                          ? 'ILLUSTRATIVE SAMPLE SPECIMEN · NOT ARCHIVED'
                          : 'USER MEDIA READY FOR EXTRACTION'}
                      </div>
                    </div>
                  </div>

                  {sonicFile && (
                    <button
                      type="button"
                      aria-label="Clear source media"
                      onClick={() => {
                        setSonicFile(null);
                        setSonicIsSample(false);
                      }}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center text-nous-subtle hover:text-nous-text cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>

              {sonicError && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 font-sans text-xs text-rose-700 dark:text-rose-300"
                >
                  {sonicError}
                </p>
              )}

              <button
                type="button"
                onClick={handleRunSonicDecoupling}
                disabled={isDecoupling || !sonicFile}
                className="min-h-[44px] w-full py-3.5 px-6 rounded-xl bg-nous-text text-nous-base font-mono text-[11px] font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
              >
                {isDecoupling ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Sparkles size={14} />
                )}
                <span>{isDecoupling ? 'EXTRACTING TRANSCRIPT...' : 'EXTRACT TRANSCRIPT'}</span>
              </button>

              <input
                type="file"
                ref={sonicInputRef}
                accept="video/*,audio/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    readMediaFile(f, (media) => {
                      setSonicFile(media);
                      setSonicIsSample(false);
                      setSonicError(null);
                    });
                  }
                }}
                className="hidden"
              />
            </div>

            {/* Right Column: Transcription Output (7 cols) */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.22em] text-nous-subtle">
                <div className="flex items-center gap-2">
                  <Play size={12} className="fill-current" />
                  <span>TRANSCRIPTION OUTPUT</span>
                </div>
                <span>
                  {sonicIsSample ? 'ILLUSTRATIVE SAMPLE TEXT' : 'LIVE EXTRACTED TRANSCRIPT'}
                </span>
              </div>

              <div className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card shadow-xs p-6 sm:p-8 space-y-6">
                <h3 className="font-serif italic text-2xl sm:text-3xl text-nous-text">
                  Sonic Decoupling · Transcription Plate
                </h3>

                <div className="font-mono text-xs text-nous-text leading-relaxed whitespace-pre-line space-y-4">
                  {sonicResult?.transcript}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================
            TAB 5: TREATMENTS LAB (3-COLUMN DESKTOP WORKBENCH: FILMSTRIP + ACTIVE STAGE + TREATMENTS)
            =================================================================== */}
        {activeTab === 'treatments' && activeRecipe && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-nous-border pb-4">
              <div className="space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400 font-semibold block">
                  DARKROOM / ACTIVE IMAGE · COMPARE LAB
                </span>
                <h2 className="font-serif italic text-3xl sm:text-4xl text-nous-text">
                  Active Image &amp; Treatments Workbench
                </h2>
                <p className="font-sans text-xs text-nous-subtle">
                  Recipe: <span className="font-mono text-nous-text">{activeRecipe.name}</span> · v
                  {activeRecipe.version || 1} · {activeRecipe.source || activeRecipe.mode || 'local'} · Non-destructive optical preview.
                </p>
              </div>

              <button
                type="button"
                aria-pressed={compareOriginal}
                onClick={() => setCompareOriginal(!compareOriginal)}
                className={`min-h-[44px] px-4 py-2 rounded-xl border font-mono text-[10px] uppercase tracking-[0.18em] flex items-center gap-2 transition-colors cursor-pointer ${
                  compareOriginal
                    ? 'bg-nous-text text-nous-base border-nous-text'
                    : 'border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text'
                }`}
              >
                <SplitSquareVertical size={13} />
                <span>{compareOriginal ? 'SIDE-BY-SIDE ORIGINAL' : 'SINGLE TREATED STAGE'}</span>
              </button>
            </div>

            {/* 3-Column Desktop Workbench (Mobile: Image-first -> Horizontal Specimens -> Treatment Strip) */}
            <div
              data-testid="darkroom-3col-workbench"
              className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start"
            >
              {/* Left Narrow Specimen / Recipe Filmstrip Rail (Mobile: horizontal scroller beneath active plate) */}
              <aside
                aria-label="Darkroom specimen filmstrip"
                data-testid="darkroom-specimen-rail"
                className="order-2 lg:order-1 lg:col-span-2 rounded-3xl border border-nous-border bg-nous-surface paper-card p-3 space-y-2.5"
              >
                <span className="block font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle px-1">
                  SPECIMENS ({recipes.length})
                </span>
                <div className="flex lg:grid lg:grid-cols-1 overflow-x-auto no-scrollbar snap-x gap-2.5 pb-1 lg:pb-0">
                  {recipes.slice(0, 5).map((rec) => {
                    const isSelected = activeRecipe.id === rec.id;
                    return (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => {
                          setActiveRecipe(rec);
                          setSelectedBatchRecipeId(rec.id);
                        }}
                        aria-pressed={isSelected}
                        className={`w-24 shrink-0 snap-start lg:w-full group text-left rounded-2xl p-1.5 border transition-all cursor-pointer space-y-1.5 ${
                          isSelected
                            ? 'border-[#109E6C] bg-[#E6F7F0]/40 dark:bg-emerald-950/30 ring-1 ring-[#109E6C]/50'
                            : 'border-nous-border bg-nous-panel/60 hover:border-nous-text/40'
                        }`}
                      >
                        <div className="aspect-4/3 rounded-xl overflow-hidden bg-nous-base border border-nous-border/70">
                          <img
                            src={
                              synthFile?.url ||
                              '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg'
                            }
                            alt={rec.name}
                            style={{ filter: computeTreatmentFilter(rec) }}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <span className="block font-mono text-[9.5px] text-nous-text truncate px-0.5">
                          {rec.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </aside>

              {/* Center Dominant Active Image Stage (First on mobile viewport) */}
              <div className="order-1 lg:order-2 lg:col-span-7 rounded-3xl border border-nous-border bg-nous-surface paper-card p-4 sm:p-6 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.18em]">
                  <span className="text-[#0D7A53] dark:text-emerald-400 font-semibold">
                    ACTIVE STAGE · ‘{activeRecipe.name.toUpperCase()}’ (v{activeRecipe.version || 1})
                  </span>
                  <span className="text-nous-subtle">NON-DESTRUCTIVE LIVE PREVIEW</span>
                </div>

                <div
                  className={`grid gap-4 ${
                    compareOriginal ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  {compareOriginal && (
                    <div className="space-y-2">
                      <span className="block font-mono text-[10px] uppercase tracking-widest text-nous-subtle">
                        01 · ORIGINAL PLATE
                      </span>
                      <div className="rounded-2xl overflow-hidden border border-nous-border bg-nous-base aspect-square flex items-center justify-center">
                        <img
                          src={
                            synthFile?.url ||
                            '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg'
                          }
                          alt="Original Illustrative Specimen"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    {compareOriginal && (
                      <span className="block font-mono text-[10px] uppercase tracking-widest text-[#0D7A53] dark:text-emerald-400">
                        02 · TREATED PLATE
                      </span>
                    )}
                    <div
                      className={`group rounded-2xl overflow-hidden border border-[#0D7A53]/40 bg-nous-base ${
                        compareOriginal ? 'aspect-square' : 'aspect-4/3'
                      } flex items-center justify-center relative shadow-md`}
                    >
                      <img
                        src={
                          synthFile?.url ||
                          '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg'
                        }
                        alt="Treated Preview Specimen"
                        style={{ filter: computeTreatmentFilter(activeRecipe) }}
                        className="w-full h-full object-cover"
                      />
                      <div
                        className="pointer-events-none absolute inset-0 mix-blend-overlay opacity-30"
                        style={{
                          backgroundImage:
                            'radial-gradient(circle at 50% 50%, rgba(56,189,248,0.2) 0%, transparent 80%)',
                        }}
                      />
                      <DestinationControls
                        canonicalObjectId={activeRecipe.id}
                        sourceType="darkroom_treatment"
                        sourceChamber="darkroom"
                        title={activeRecipe.name}
                        subtitle={`Darkroom Treatment · v${activeRecipe.version || 1}`}
                        summary={activeRecipe.description || activeRecipe.modelTransformPrompt || ''}
                        imageUrl={
                          synthFile?.url ||
                          '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg'
                        }
                        tags={[activeRecipe.mode || 'treatment', 'darkroom']}
                        sourceVersion={activeRecipe.version || 1}
                        visibility="private"
                        publicationAuthorized={false}
                        variant="overlay"
                        position="top-right"
                        size="sm"
                        uid={uid}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Treatments Inspector Rail (Mobile: horizontal preset chips + Apply edit CTA) */}
              <aside
                aria-label="Darkroom treatments controls"
                data-testid="darkroom-treatments-rail"
                className="order-3 lg:col-span-3 lg:sticky lg:top-20 rounded-3xl border border-nous-border bg-nous-surface paper-card p-4 sm:p-5 space-y-4 lg:space-y-5 shadow-xs"
              >
                <div className="space-y-1 border-b border-nous-border pb-3">
                  <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-nous-text font-semibold block">
                    TREATMENTS
                  </span>
                  <p className="font-sans text-xs text-nous-subtle">
                    Select an optical recipe or apply it across your batch plates.
                  </p>
                </div>

                <div className="flex lg:flex-col overflow-x-auto no-scrollbar gap-2 pb-1 lg:pb-0">
                  {recipes.slice(0, 6).map((rec) => {
                    const active = activeRecipe.id === rec.id;
                    return (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => {
                          setActiveRecipe(rec);
                          setSelectedBatchRecipeId(rec.id);
                        }}
                        className={`shrink-0 lg:w-full px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? 'bg-[#109E6C]/15 border-[#109E6C] text-nous-text font-semibold'
                            : 'bg-nous-panel/70 border-nous-border text-nous-subtle hover:text-nous-text hover:border-nous-text/30'
                        }`}
                      >
                        <span className="font-sans text-xs whitespace-nowrap lg:truncate">{rec.name}</span>
                        <span className="font-mono text-[10px] opacity-75 shrink-0">
                          v{rec.version || 1}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-3 border-t border-nous-border flex flex-row lg:flex-col gap-2.5">
                  <button
                    type="button"
                    data-testid="darkroom-apply-edit-btn"
                    onClick={() => {
                      setSelectedBatchRecipeId(activeRecipe.id);
                      setActiveTab('batch');
                    }}
                    className="flex-1 lg:w-full min-h-[44px] px-4 py-2.5 rounded-full bg-nous-text text-nous-base font-sans text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer shadow-xs"
                  >
                    Apply edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSendTreatmentToStudio(activeRecipe)}
                    className="flex-1 lg:w-full min-h-[40px] px-4 py-2 rounded-full border border-nous-border bg-nous-panel text-nous-text font-sans text-xs font-medium hover:border-[#109E6C] transition-colors cursor-pointer"
                  >
                    Use in Studio →
                  </button>
                </div>
              </aside>
            </div>

            {/* Editable Art Direction · Composition · Materials · Lighting Analyzer & Editable Chromatic Calibration */}
            <div
              data-testid="darkroom-treatments-direction-chromatic"
              className="pt-2 space-y-4"
            >
              <DarkroomDirectionAndChromaticEditor
                sections={['artDirection', 'chromatic']}
                activeImageUrl={
                  synthFile?.url ||
                  '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg'
                }
                activeImageLabel={synthFile?.name || activeRecipe.name}
                artDirection={activeArtDirectionDraft}
                onArtDirectionChange={setActiveArtDirectionDraft}
                chromatic={activeChromaticDraft}
                onChromaticChange={(nextChromatic) => {
                  const normalized = normalizeChromaticCalibration(nextChromatic);
                  setActiveChromaticDraft(normalized);
                  setActiveRecipe((prev) => {
                    if (!prev) return prev;
                    const baseCal = normalizeTreatmentCalibration(prev.calibration || prev.parameters);
                    const nextTemp = kelvinToTemperatureScore(normalized.kelvinEstimate);
                    return {
                      ...prev,
                      palette: normalized.swatches.map((s) => s.hex),
                      chromaticCalibration: normalized,
                      calibration: {
                        ...baseCal,
                        temperature: nextTemp,
                        hsl: {
                          ...(baseCal.hsl || DEFAULT_HSL_CALIBRATION),
                          shadowTint: normalized.shadowCastHex,
                          highlightTint: normalized.highlightCastHex,
                        },
                      },
                      parameters: {
                        ...(prev.parameters || {}),
                        warmth: Math.round((nextTemp - 50) * 2),
                      },
                    };
                  });
                }}
                onCommitRevision={handleSaveCompareLabTreatmentEdits}
                commitLabel={`Save "${activeRecipe.name}" v${(activeRecipe.version || 1) + 1} to Cabinet`}
                isCommitting={isSavingTreatmentEdit}
              />
            </div>
          </div>
        )}

        {/* ===================================================================
            TAB 6: IMAGE READING (Observed Attributes vs Interpretive Hypotheses)
            =================================================================== */}
        {activeTab === 'reading' && (
          <div className="grid lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="block font-mono text-[10px] uppercase tracking-[0.22em] text-nous-subtle">
                  VISUAL SPECIMEN PLATE
                </span>
                <button
                  type="button"
                  onClick={() => readingInputRef.current?.click()}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-nous-border bg-nous-surface font-mono text-[10px] uppercase tracking-wider text-nous-text hover:border-nous-text flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload size={12} />
                  <span>Upload Specimen</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => readingInputRef.current?.click()}
                aria-label="Upload visual specimen for image reading"
                className="w-full cursor-pointer rounded-2xl overflow-hidden border border-nous-border bg-nous-surface aspect-square flex items-center justify-center relative group focus:outline-none focus:ring-2 focus:ring-[#109E6C]"
              >
                {readingPreviewUrl?.trim() && (
                  <img
                    src={readingPreviewUrl.trim()}
                    alt={readingFile?.name || 'Illustrative Darkroom Specimen'}
                    className="w-full h-full object-cover"
                  />
                )}
              </button>

              <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle">
                {readingIsSample
                  ? 'ILLUSTRATIVE SAMPLE SPECIMEN · UPLOAD AN IMAGE TO RUN LIVE READING'
                  : `LOCAL SPECIMEN LOADED · ${readingFile?.name || 'USER IMAGE'}`}
              </p>

              {readingError && (
                <div
                  role="alert"
                  className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2.5"
                >
                  <p className="font-sans text-xs text-amber-900 dark:text-amber-200 leading-relaxed flex-1 min-w-[200px]">
                    {readingError}
                  </p>
                  {/sign in|auth|token/i.test(readingError) && (
                    <button
                      type="button"
                      onClick={() => void login()}
                      className="shrink-0 px-3 py-1.5 rounded-full bg-nous-text text-nous-base font-mono text-[10px] font-semibold uppercase tracking-[0.14em] hover:opacity-90 transition-opacity cursor-pointer"
                    >
                      Sign in with Google
                    </button>
                  )}
                </div>
              )}

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => handleRunLocalOpticalReading(readingFile)}
                  disabled={isReadingImage}
                  className="min-h-[44px] w-full py-3 px-5 rounded-xl bg-nous-text text-nous-base font-mono text-[11px] font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
                >
                  {isReadingImage ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Eye size={14} />
                  )}
                  <span>
                    {isReadingImage ? 'Analyzing Pixels...' : 'Analyze Exact Optical Spec (Zero AI)'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRunImageReading(readingFile)}
                  disabled={isReadingImage}
                  className="min-h-[40px] w-full py-2.5 px-4 rounded-xl border border-nous-border bg-nous-surface text-nous-text font-mono text-[10px] uppercase tracking-[0.16em] flex items-center justify-center gap-2 hover:border-nous-text transition-colors cursor-pointer"
                >
                  <Sparkles size={13} />
                  <span>Optional: Deep AI Critique</span>
                </button>

                {readingOptical && (
                  <button
                    type="button"
                    onClick={handlePromoteReadingToZineSpec}
                    className="min-h-[44px] w-full py-3 px-4 rounded-xl text-white font-mono text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
                    style={{ backgroundColor: currentPalette.accent }}
                  >
                    <span>Apply Reading Spec to Zine Studio →</span>
                  </button>
                )}
              </div>

              <input
                type="file"
                ref={readingInputRef}
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    readMediaFile(f, (media) => {
                      setReadingFile(media);
                      setReadingPreviewUrl(media.url);
                      setReadingIsSample(false);
                      void handleRunLocalOpticalReading(media);
                    });
                  }
                }}
                className="hidden"
              />
            </div>

            <div className="lg:col-span-7 space-y-6">
              {/* Measured Chromatic Palette & Tonal Telemetry */}
              {readingOptical && (
                <div className="rounded-3xl border border-nous-border/80 bg-nous-surface p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-nous-border pb-3">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-nous-text">
                      Exact Chromatic Palette &amp; Optical Telemetry
                    </span>
                    <span className="font-mono text-[10px] text-nous-subtle tabular-nums">
                      {readingOptical.colorHarmony} · {readingOptical.kelvinEstimate}K ({readingOptical.kelvinLabel})
                    </span>
                  </div>

                  <div className="h-6 w-full rounded-lg overflow-hidden flex border border-nous-border">
                    {readingOptical.palette.map((sw, idx) => (
                      <div
                        key={`${sw.hex}_read_${idx}`}
                        title={`${sw.role} · ${sw.label} · ${sw.hex} (${sw.percentage}%)`}
                        style={{ backgroundColor: sw.hex, flexGrow: Math.max(4, sw.percentage) }}
                        className="h-full"
                      />
                    ))}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {readingOptical.palette.map((sw, idx) => (
                      <div
                        key={`${sw.hex}_card_${idx}`}
                        className="p-2 rounded-xl border border-nous-border bg-nous-base/60 flex items-center gap-2"
                      >
                        <span
                          className="w-7 h-7 rounded-md border border-black/15 shrink-0"
                          style={{ backgroundColor: sw.hex }}
                        />
                        <div className="min-w-0">
                          <div className="font-mono text-[10px] font-semibold text-nous-text tabular-nums">
                            {sw.hex} · {sw.percentage}%
                          </div>
                          <div className="font-mono text-[9px] text-nous-subtle truncate">
                            {sw.role} · {sw.label}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-nous-border text-[11px] font-mono text-nous-subtle tabular-nums">
                    <div>
                      <div className="h-9 flex items-end gap-[2px] mb-1.5">
                        {readingOptical.histogram16.map((val, idx) => (
                          <div
                            key={idx}
                            className="flex-1 rounded-t-xs bg-nous-text/70"
                            style={{ height: `${Math.max(6, val)}%` }}
                          />
                        ))}
                      </div>
                      <span>
                        {readingOptical.tonalKey} · Contrast {readingOptical.rmsContrast}/100 · {readingOptical.dynamicRangeStops} EV
                      </span>
                    </div>
                    <div className="space-y-1">
                      <div>Light Vector: <strong className="text-nous-text">{readingOptical.compositionalBalance.lightDirection}</strong></div>
                      <div>Shadow {readingOptical.shadowCastHex} · Highlight {readingOptical.highlightCastHex}</div>
                      <div>Grain {readingOptical.grainEstimate}/100 · Acutance {readingOptical.sharpnessIndex}/100</div>
                    </div>
                  </div>
                </div>
              )}

              {/* Box 1: OBSERVED VISUAL ATTRIBUTES */}
              <div className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card shadow-xs p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-nous-border pb-3">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-nous-text">
                    01 · Observed Visual Attributes
                  </span>
                  <span className="font-mono text-[10px] text-nous-subtle">
                    {readingIsSample ? 'Sample Specimen' : 'Verified Measurement'}
                  </span>
                </div>

                <div className="grid sm:grid-cols-2 gap-4 text-xs font-serif italic text-nous-text">
                  <div className="space-y-1">
                    <span className="font-mono not-italic text-[9px] uppercase tracking-widest text-nous-subtle">
                      SUBJECT MATTER
                    </span>
                    <p>{imageReading.observedVisualFacts.subjectMatter}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="font-mono not-italic text-[9px] uppercase tracking-widest text-nous-subtle">
                      COMPOSITION &amp; FRAMING
                    </span>
                    <p>{imageReading.observedVisualFacts.compositionAndFraming}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="font-mono not-italic text-[9px] uppercase tracking-widest text-nous-subtle">
                      LIGHTING &amp; CONTRAST
                    </span>
                    <p>{imageReading.observedVisualFacts.lightingAndContrast}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="font-mono not-italic text-[9px] uppercase tracking-widest text-nous-subtle">
                      TEXTURE &amp; MEDIUM
                    </span>
                    <p>{imageReading.observedVisualFacts.textureAndMedium}</p>
                  </div>
                </div>
              </div>

              {/* Box 2: INTERPRETIVE HYPOTHESES */}
              <div className="rounded-3xl border border-[#0D7A53]/40 bg-[#0D7A53]/10 shadow-xs p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-nous-border pb-3">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-[#0D7A53] dark:text-emerald-400">
                    02 · Interpretive Hypotheses
                  </span>
                  <span className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-400">
                    Unapproved until confirmed
                  </span>
                </div>

                <div className="grid sm:grid-cols-2 gap-4 font-serif italic text-nous-text">
                  <div className="space-y-1">
                    <span className="font-mono not-italic text-[9px] uppercase tracking-widest text-nous-subtle">
                      SYMBOLIC READING
                    </span>
                    <p>{imageReading.interpretiveHypotheses.symbolicReading}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="font-mono not-italic text-[9px] uppercase tracking-widest text-nous-subtle">
                      HISTORICAL ECHOES
                    </span>
                    <p>{imageReading.interpretiveHypotheses.historicalEchoes}</p>
                  </div>
                </div>

                <div className="pt-3 space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      const now = Date.now();
                      saveLocalAnchor(uid, {
                        id: `anchor_reading_${now}`,
                        ownerId: uid,
                        createdAt: now,
                        updatedAt: now,
                        schemaVersion: 1,
                        source: 'ai_inferred',
                        approvalState: 'approved',
                        visibility: 'private',
                        anchorType: 'material',
                        label: imageReading.observedVisualFacts.textureAndMedium.slice(0, 48),
                        description: `${imageReading.interpretiveHypotheses.symbolicReading}`,
                      });
                      setAnchoredReading(true);
                    }}
                    disabled={anchoredReading}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-nous-text text-nous-base font-mono text-[10px] font-semibold uppercase tracking-widest flex items-center gap-2 hover:opacity-90 cursor-pointer"
                  >
                    <Check size={13} />
                    <span>
                      {anchoredReading
                        ? 'APPROVED & ANCHORED (PRIVATE LOCAL)'
                        : 'APPROVE READING AS PRIVATE ANCHOR'}
                    </span>
                  </button>
                  <p className="font-sans text-[11px] text-nous-subtle">
                    Approval saves a private anchor on this device only and never publishes your specimen.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 7: FORMAT-FLUID PLATE & MOTION BRIEF */}
        {activeTab === 'format_fluid' && (
          <div className="animate-in fade-in duration-200">
            <FormatFluidPlate />
          </div>
        )}

        {/* Full-Width Darkroom Continuity Bar (Original · Variations · History · Save to Pocket) */}
        <ChamberContinuityTray
          data-testid="darkroom-continuity-bar"
          label="DARKROOM CONTINUITY"
          stickyMobile
          actions={
            <div className="flex items-center gap-2">
              {activeRecipe && (
                <DestinationControls
                  canonicalObjectId={activeRecipe.id}
                  sourceType="darkroom_treatment"
                  sourceChamber="darkroom"
                  title={activeRecipe.name}
                  subtitle={`Darkroom Treatment · v${activeRecipe.version || 1}`}
                  summary={activeRecipe.description || activeRecipe.modelTransformPrompt || ''}
                  imageUrl={
                    synthFile?.url ||
                    '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg'
                  }
                  tags={[activeRecipe.mode || 'treatment', 'darkroom']}
                  sourceVersion={activeRecipe.version || 1}
                  visibility="private"
                  publicationAuthorized={false}
                  variant="inline"
                  only="open_desk"
                  showLabels
                  size="md"
                  uid={uid}
                />
              )}
              <button
                type="button"
                data-testid="darkroom-share-9x16-btn"
                onClick={() =>
                  openSocialShareCard9x16(
                    buildDarkroomSocialShareSpec({
                      id: activeRecipe?.id || 'darkroom_study',
                      title: activeRecipe?.name || 'Darkroom Optical Study',
                      treatmentCode: activeRecipe?.catalogueCode || `TN-${String(activeRecipe?.version || 1).padStart(3, '0')}`,
                      treatmentName: activeRecipe?.mode || 'Archival Treatment',
                      prompt: activeRecipe?.description || activeRecipe?.modelTransformPrompt || '',
                      imageUrl:
                        synthFile?.url ||
                        '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg',
                      createdAt: activeRecipe?.updatedAt || Date.now(),
                    })
                  )
                }
                className="min-h-[40px] px-3.5 py-2 rounded-full border border-[#109E6C]/45 bg-[#FAF8F5] dark:bg-emerald-950/40 text-[#0D7A53] dark:text-emerald-300 hover:border-[#109E6C] font-mono text-[10px] font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                title="Generate 9:16 Social Share Card for this Darkroom study"
              >
                <Smartphone size={13} />
                <span>9:16 Card</span>
              </button>
              <button
                type="button"
                data-testid="darkroom-save-to-pocket-btn"
                onClick={handleSaveActiveToPocket}
                disabled={isSavingToPocket}
                className="min-h-[40px] px-4 py-2 rounded-full bg-nous-text text-nous-base font-sans text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                {isSavingToPocket ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <DestinationGlyph kind="pocket" active={false} className="text-sm" />
                )}
                <span>Save to Pocket</span>
              </button>
            </div>
          }
        >
          <div className="flex flex-wrap items-center gap-2 text-xs font-sans">
            <button
              type="button"
              onClick={() => {
                setActiveTab('treatments');
                setCompareOriginal((prev) => !prev);
              }}
              className={`px-3 py-1.5 rounded-full border transition-colors cursor-pointer ${
                activeTab === 'treatments' && compareOriginal
                  ? 'border-[#109E6C] bg-[#109E6C]/15 text-[#0D7A53] dark:text-emerald-300 font-semibold'
                  : 'border-nous-border bg-nous-panel text-nous-text hover:border-[#109E6C]'
              }`}
            >
              Original
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('batch')}
              className={`px-3 py-1.5 rounded-full border transition-colors cursor-pointer ${
                activeTab === 'batch'
                  ? 'border-[#109E6C] bg-[#109E6C]/15 text-[#0D7A53] dark:text-emerald-300 font-semibold'
                  : 'border-nous-border bg-nous-panel text-nous-text hover:border-[#109E6C]'
              }`}
            >
              Variations
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('cabinet')}
              className={`px-3 py-1.5 rounded-full border transition-colors cursor-pointer ${
                activeTab === 'cabinet'
                  ? 'border-[#109E6C] bg-[#109E6C]/15 text-[#0D7A53] dark:text-emerald-300 font-semibold'
                  : 'border-nous-border bg-nous-panel text-nous-text hover:border-[#109E6C]'
              }`}
            >
              History ({recipes.length})
            </button>
          </div>
        </ChamberContinuityTray>
      </div>
    </ChamberInterior>
  );
};
