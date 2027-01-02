import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  ChevronDown,
  Download,
  Eye,
  FileJson,
  Grid,
  ImagePlus,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Smartphone,
  Sparkles,
  SplitSquareVertical,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  ChromaticCalibrationProfile,
  TreatmentCalibrationParams,
  TreatmentRecipe,
} from '../types';
import {
  editImageWithTreatmentSpec,
  extractAestheticFromImage,
} from '../services/geminiService';
import {
  analyzeImageSourceLocally,
  synthesizeLocalTreatmentFromAnalysis,
} from '../utils/darkroomOpticalEngine';
import {
  downloadTreatmentJson,
  parseTreatmentsFromJson,
  serializeTreatmentToJson,
} from '../utils/treatmentJson';
import {
  buildTreatmentRecipeFromExtraction,
  calibrationFromExtractedAesthetic,
  compileTreatmentSpecFromCalibration,
  computeCalibrationCssPreview,
  createNewTreatmentRevision,
  DEFAULT_HSL_CALIBRATION,
  DEFAULT_TREATMENT_CALIBRATION,
  deriveChromaticCalibrationFromRecipe,
  kelvinToTemperatureScore,
  normalizeChromaticCalibration,
  normalizeTreatmentCalibration,
  temperatureScoreToKelvin,
} from '../utils/treatmentCompiler';
import {
  buildDarkroomSocialShareSpec,
  openSocialShareCard9x16,
} from '../utils/socialShareCard9x16';
import {
  OMNI_LOOP_SAMPLE,
  renderOpticalGradeDataUrl,
  saveGradedPhotoToPocket,
  saveLookToPocket,
} from '../utils/darkroomOmniLoopSample';
import {
  DarkroomReadImageDrawer,
  ReadableImageSubject,
} from './DarkroomReadImageDrawer';

export interface DarkroomImageSlot {
  url: string;
  name: string;
}

interface DarkroomDevelopBenchProps {
  uid: string;
  recipes: TreatmentRecipe[];
  activeRecipe: TreatmentRecipe | null;
  showFirstVisitEmpty: boolean;
  referenceImage: DarkroomImageSlot | null;
  testImage: DarkroomImageSlot | null;
  onChangeReferenceImage: (img: DarkroomImageSlot | null) => void;
  onChangeTestImage: (img: DarkroomImageSlot | null) => void;
  onSelectRecipe: (recipe: TreatmentRecipe) => void;
  onStartNewLook: () => void;
  onOpenCreator?: () => void;
  onLoadOmniLoopSample: () => void;
  onSaveRecipe: (recipe: TreatmentRecipe, isNewRevision: boolean) => Promise<void> | void;
  onGradeBatch: (recipe: TreatmentRecipe) => void;
  onUseInStudio?: (recipe: TreatmentRecipe) => void;
  onShootPlateInStudio?: (recipe: TreatmentRecipe) => void;
}

async function fileToImageSlot(file: File): Promise<DarkroomImageSlot> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
  return {
    url: dataUrl,
    name: file.name || 'Uploaded Photo.jpg',
  };
}

async function urlToBase64Mime(url: string): Promise<{ data: string; mimeType: string }> {
  if (url.startsWith('data:')) {
    const [header, body] = url.split(',');
    const mimeMatch = /data:([^;]+);/.exec(header || '');
    return {
      data: body || '',
      mimeType: mimeMatch?.[1] || 'image/jpeg',
    };
  }
  const resp = await fetch(url);
  const blob = await resp.blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(blob);
  });
  const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
  return {
    data: base64,
    mimeType: blob.type || 'image/jpeg',
  };
}

export const DarkroomDevelopBench: React.FC<DarkroomDevelopBenchProps> = ({
  uid,
  recipes,
  activeRecipe,
  showFirstVisitEmpty,
  referenceImage,
  testImage,
  onChangeReferenceImage,
  onChangeTestImage,
  onSelectRecipe,
  onStartNewLook,
  onOpenCreator,
  onLoadOmniLoopSample,
  onSaveRecipe,
  onGradeBatch,
  onUseInStudio,
  onShootPlateInStudio,
}) => {
  const refUploadInputRef = useRef<HTMLInputElement>(null);
  const testUploadInputRef = useRef<HTMLInputElement>(null);

  const activeRecipes = useMemo(
    () => recipes.filter((r) => r.status !== 'archived'),
    [recipes]
  );

  // Editable draft state for the active treatment
  const [title, setTitle] = useState<string>(activeRecipe?.name || 'Untitled Look');
  const [note, setNote] = useState<string>(
    activeRecipe?.editorialCommentary || activeRecipe?.description || ''
  );
  const [calibration, setCalibration] = useState<TreatmentCalibrationParams>(() =>
    normalizeTreatmentCalibration(activeRecipe?.calibration || activeRecipe?.parameters)
  );
  const [chromatic, setChromatic] = useState<ChromaticCalibrationProfile>(() =>
    activeRecipe
      ? deriveChromaticCalibrationFromRecipe(activeRecipe)
      : normalizeChromaticCalibration(null, undefined, DEFAULT_TREATMENT_CALIBRATION.temperature)
  );
  const [aiInstructions, setAiInstructions] = useState<string>(
    activeRecipe?.machineEditSpec?.positiveInstructions ||
      activeRecipe?.editInstructions ||
      ''
  );
  const [isDirty, setIsDirty] = useState(false);

  // Stage viewing state
  const [stageMode, setStageMode] = useState<'after' | 'before' | 'split'>('after');
  const [resultSource, setResultSource] = useState<'optical' | 'ai'>('optical');
  const [aiGradeResultUrl, setAiGradeResultUrl] = useState<string | null>(null);
  const [aiGradeForTestUrl, setAiGradeForTestUrl] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [isReadDrawerOpen, setIsReadDrawerOpen] = useState(false);

  // Async action states
  const [isExtracting, setIsExtracting] = useState(false);
  const [isTestingAiGrade, setIsTestingAiGrade] = useState(false);
  const [isSavingRecipe, setIsSavingRecipe] = useState(false);
  const [isDownloadingPhoto, setIsDownloadingPhoto] = useState(false);
  const [isSavingPhotoToPocket, setIsSavingPhotoToPocket] = useState(false);
  const [isSavingLookToPocket, setIsSavingLookToPocket] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRefDragOver, setIsRefDragOver] = useState(false);
  const [isStageDragOver, setIsStageDragOver] = useState(false);
  const benchJsonInputRef = useRef<HTMLInputElement | null>(null);

  // Sync draft fields whenever activeRecipe changes
  useEffect(() => {
    if (!activeRecipe) {
      setTitle('Untitled Look');
      setNote('');
      setCalibration(normalizeTreatmentCalibration(DEFAULT_TREATMENT_CALIBRATION));
      setChromatic(
        normalizeChromaticCalibration(null, undefined, DEFAULT_TREATMENT_CALIBRATION.temperature)
      );
      setAiInstructions('');
      setIsDirty(false);
      return;
    }
    const nextCal = normalizeTreatmentCalibration(
      activeRecipe.calibration || activeRecipe.parameters
    );
    const nextChromatic = deriveChromaticCalibrationFromRecipe(activeRecipe);
    // Keep Kelvin locked to calibration.temperature so Temperature has one underlying value
    nextChromatic.kelvinEstimate = temperatureScoreToKelvin(nextCal.temperature);

    setTitle(activeRecipe.name || 'Untitled Look');
    setNote(activeRecipe.editorialCommentary || activeRecipe.description || '');
    setCalibration(nextCal);
    setChromatic(nextChromatic);
    setAiInstructions(
      activeRecipe.machineEditSpec?.positiveInstructions ||
        activeRecipe.editInstructions ||
        ''
    );
    setIsDirty(false);
  }, [activeRecipe?.id, activeRecipe?.version, activeRecipe?.updatedAt]);

  // Clear stale AI grade if the user swaps the Test photo
  useEffect(() => {
    if (aiGradeForTestUrl && testImage?.url !== aiGradeForTestUrl) {
      setAiGradeResultUrl(null);
      setAiGradeForTestUrl(null);
      setResultSource('optical');
    }
  }, [testImage?.url, aiGradeForTestUrl]);

  const showNotice = (msg: string) => {
    setStatusMessage(msg);
    setErrorMessage(null);
    window.setTimeout(() => {
      setStatusMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  // Shared optical CSS preview (exact same path used in Batch & Cabinet)
  const cssPreview = useMemo(
    () =>
      computeCalibrationCssPreview(calibration, {
        ...chromatic,
        kelvinEstimate: temperatureScoreToKelvin(calibration.temperature),
      }),
    [calibration, chromatic]
  );

  const currentKelvin = useMemo(
    () => temperatureScoreToKelvin(calibration.temperature),
    [calibration.temperature]
  );

  const updateCalibrationField = <K extends keyof TreatmentCalibrationParams>(
    key: K,
    value: TreatmentCalibrationParams[K]
  ) => {
    setCalibration((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'temperature' && typeof value === 'number') {
        setChromatic((c) => ({
          ...c,
          kelvinEstimate: temperatureScoreToKelvin(value),
          isCustomEdited: true,
        }));
      }
      return next;
    });
    setIsDirty(true);
  };

  const updateKelvinValue = (rawKelvin: number) => {
    const safeKelvin = Math.max(2600, Math.min(9200, Math.round(rawKelvin || 5500)));
    const mappedTemp = kelvinToTemperatureScore(safeKelvin);
    setCalibration((prev) => ({ ...prev, temperature: mappedTemp }));
    setChromatic((prev) => ({
      ...prev,
      kelvinEstimate: safeKelvin,
      isCustomEdited: true,
    }));
    setIsDirty(true);
  };

  const updateHslField = <K extends keyof NonNullable<TreatmentCalibrationParams['hsl']>>(
    key: K,
    value: NonNullable<TreatmentCalibrationParams['hsl']>[K]
  ) => {
    setCalibration((prev) => ({
      ...prev,
      hsl: {
        ...DEFAULT_HSL_CALIBRATION,
        ...(prev.hsl || {}),
        [key]: value,
      },
    }));
    setIsDirty(true);
  };

  const updateSwatchHex = (swatchId: string, nextHex: string) => {
    setChromatic((prev) => {
      const nextSwatches = prev.swatches.map((sw) =>
        sw.id === swatchId ? { ...sw, hex: nextHex.toUpperCase() } : sw
      );
      return {
        ...prev,
        swatches: nextSwatches,
        isCustomEdited: true,
      };
    });
    setIsDirty(true);
  };

  // Build an in-memory TreatmentRecipe reflecting the exact bench sliders right now
  const buildCurrentRecipeSnapshot = (): TreatmentRecipe => {
    const cleanTitle = title.trim() || 'Untitled Look';
    const syncedChromatic: ChromaticCalibrationProfile = {
      ...chromatic,
      kelvinEstimate: temperatureScoreToKelvin(calibration.temperature),
    };
    const paletteHexes = syncedChromatic.swatches.map((s) => s.hex);

    if (activeRecipe && !activeRecipe.id.startsWith('sample_omni_loop_')) {
      return createNewTreatmentRevision(activeRecipe, {
        title: cleanTitle,
        editorialCommentary: note.trim(),
        editInstructions: aiInstructions.trim() || undefined,
        calibration,
        chromaticCalibration: syncedChromatic,
        palette: paletteHexes,
        note: 'Calibrated on Develop bench',
      });
    }

    const compiledSpec = compileTreatmentSpecFromCalibration({
      title: cleanTitle,
      editorialCommentary: note.trim(),
      calibration,
      positiveInstructions: aiInstructions.trim() || note.trim(),
      chromaticCalibration: syncedChromatic,
    });

    const now = Date.now();
    return {
      id: `recipe_${now}`,
      negativeId: `neg_${now}`,
      catalogueCode: `TN-${String((activeRecipes.length + 1) * 10 + 1).padStart(3, '0')}`,
      ownerId: uid,
      name: cleanTitle,
      title: cleanTitle,
      starTag: `*${cleanTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'look'}`,
      mode: 'hybrid',
      version: 1,
      treatmentVersion: 1,
      status: 'approved',
      createdAt: now,
      updatedAt: now,
      description: note.trim() || 'Extracted photographic look.',
      editorialCommentary: note.trim() || 'Extracted photographic look.',
      sourceAnalysis: note.trim(),
      editInstructions: compiledSpec.positiveInstructions,
      referenceThumbnailUrl: referenceImage?.url || activeRecipe?.referenceThumbnailUrl,
      palette: paletteHexes,
      calibration,
      chromaticCalibration: syncedChromatic,
      machineEditSpec: compiledSpec,
      parameters: {
        contrast: calibration.contrast,
        saturation: calibration.saturation,
        brightness: calibration.brightness,
        highlightSoftness: calibration.highlightSoftness,
        warmth: Math.round((calibration.temperature - 50) * 2),
        grain: calibration.grain,
        glow: calibration.glow || 0,
        cyanToning: calibration.cyanToning || 0,
        hsl: calibration.hsl,
        preserveSubject: true,
        preserveComposition: true,
      },
      generativePrompt: compiledSpec.positiveInstructions,
      negativePrompt: compiledSpec.negativeConstraints.join('; '),
      modelTransformPrompt: compiledSpec.compiledPrompt,
      preserveSubject: true,
      preserveComposition: true,
    };
  };

  // Extract look from a reference image (local instant extraction + optional AI enrichment)
  const runExtractionFromSlot = async (
    slot: DarkroomImageSlot,
    alsoSeedTestIfEmpty: boolean
  ) => {
    setIsExtracting(true);
    setErrorMessage(null);
    onChangeReferenceImage(slot);
    if (alsoSeedTestIfEmpty && !testImage) {
      onChangeTestImage(slot);
    }

    try {
      const localAnalysis = await analyzeImageSourceLocally(slot.url);
      const localSynth = synthesizeLocalTreatmentFromAnalysis(
        localAnalysis,
        slot.name
      );
      const localCal = normalizeTreatmentCalibration(
        localSynth.calibration || calibrationFromExtractedAesthetic(localSynth.extracted)
      );
      const localChromatic = normalizeChromaticCalibration(
        {
          swatches: localAnalysis.palette.slice(0, 5).map((sw, idx) => ({
            id: `ext_sw_${idx}`,
            hex: sw.hex,
            label: sw.label,
            role: sw.role,
            percentage: sw.percentage,
          })),
          shadowCastHex: localAnalysis.shadowCastHex,
          highlightCastHex: localAnalysis.highlightCastHex,
          kelvinEstimate: temperatureScoreToKelvin(localCal.temperature),
          harmonyLabel: localAnalysis.colorHarmony,
          saturationBias: localAnalysis.saturationIndex,
        },
        localAnalysis.palette.map((p) => p.hex),
        localCal.temperature
      );

      const cleanBaseTitle =
        localSynth.suggestedTitle ||
        slot.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');

      setTitle(cleanBaseTitle);
      setNote(
        localSynth.editorialCommentary ||
          `${localAnalysis.lightingCharacter} · ${localAnalysis.colorHarmony}.`
      );
      setCalibration(localCal);
      setChromatic(localChromatic);
      setAiInstructions(
        localSynth.fullSpec?.zineReplicationSpec?.imagePromptDirective ||
          `Transfer the ${localAnalysis.tonalKey} exposure, ${localAnalysis.colorHarmony.toLowerCase()} palette, and ${localAnalysis.lightingCharacter.toLowerCase()} surface while preserving the subject.`
      );
      setIsDirty(true);
      setStageMode('after');
      setResultSource('optical');

      // Best-effort AI refinement for editorial commentary & naming without blocking optical results
      try {
        const { data, mimeType } = await urlToBase64Mime(slot.url);
        if (data) {
          const aiExtracted = await extractAestheticFromImage(
            {
              id: `ref_${Date.now()}`,
              url: slot.url,
              name: slot.name,
              type: 'image',
              data,
              mimeType,
            },
            'Extract transferable lighting, tonal curve, palette, and film surface in concise photographic language without copying literal subjects.'
          );
          if (aiExtracted) {
            const aiCal = calibrationFromExtractedAesthetic(aiExtracted);
            const built = buildTreatmentRecipeFromExtraction({
              ownerId: uid,
              title: cleanBaseTitle,
              editorialCommentary:
                aiExtracted.editorialCommentary ||
                aiExtracted.lightingStyle ||
                localSynth.editorialCommentary ||
                '',
              calibration: aiCal,
              referenceThumbnailUrl: slot.url,
              palette: aiExtracted.palette || aiExtracted.observed?.palette,
              editInstructions: aiExtracted.recommendedGenerativeDirective,
            });
            const refinedCal = normalizeTreatmentCalibration(
              built.calibration || localCal
            );
            setTitle(built.name || cleanBaseTitle);
            setNote(built.editorialCommentary || built.description || '');
            setCalibration(refinedCal);
            setChromatic((prev) => ({
              ...prev,
              kelvinEstimate: temperatureScoreToKelvin(refinedCal.temperature),
            }));
            if (built.machineEditSpec?.positiveInstructions) {
              setAiInstructions(built.machineEditSpec.positiveInstructions);
            }
          }
        }
      } catch {
        // Local optical extraction already succeeded cleanly
      }

      showNotice('Look extracted from reference.');
    } catch (err: any) {
      setErrorMessage(
        err?.message || 'Could not extract a look from that photo. Try another image.'
      );
    } finally {
      setIsExtracting(false);
    }
  };

  const handleReferenceFileSelected = async (file: File) => {
    try {
      const slot = await fileToImageSlot(file);
      await runExtractionFromSlot(slot, !testImage);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not open that reference image.');
    }
  };

  const handleTestFileSelected = async (file: File) => {
    try {
      const slot = await fileToImageSlot(file);
      onChangeTestImage(slot);
      setResultSource('optical');
      setStageMode('after');
      showNotice(`Loaded ${slot.name} onto the test stage.`);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not load that test photo.');
    }
  };

  const handleSaveTreatment = async () => {
    setIsSavingRecipe(true);
    setErrorMessage(null);
    try {
      const isRevision = Boolean(
        activeRecipe && !activeRecipe.id.startsWith('sample_omni_loop_')
      );
      const nextRecipe = buildCurrentRecipeSnapshot();
      await onSaveRecipe(nextRecipe, isRevision);
      setIsDirty(false);
      showNotice(`Saved ${nextRecipe.name}.`);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not save this treatment.');
    } finally {
      setIsSavingRecipe(false);
    }
  };

  const handleOpenBatch = async () => {
    let targetRecipe = activeRecipe;
    if (!targetRecipe || isDirty || targetRecipe.id.startsWith('sample_omni_loop_')) {
      const snapshot = buildCurrentRecipeSnapshot();
      // If user already edited an existing recipe or created a new one, save it so Batch has the exact look
      if (!activeRecipe || isDirty) {
        await onSaveRecipe(
          snapshot,
          Boolean(activeRecipe && !activeRecipe.id.startsWith('sample_omni_loop_'))
        );
        setIsDirty(false);
      }
      targetRecipe = snapshot;
    }
    onGradeBatch(targetRecipe);
  };

  const handleTestAiGrade = async () => {
    if (!testImage?.url) return;
    setIsTestingAiGrade(true);
    setErrorMessage(null);
    try {
      const snapshot = buildCurrentRecipeSnapshot();
      const edited = await editImageWithTreatmentSpec({
        imageUrl: testImage.url,
        treatment: snapshot,
        intensity: 100,
      });
      if (!edited?.imageUrl) {
        throw new Error('AI grade did not return an image.');
      }
      setAiGradeResultUrl(edited.imageUrl);
      setAiGradeForTestUrl(testImage.url);
      setResultSource('ai');
      setStageMode('after');
      showNotice('AI grade ready to inspect beside your local optical preview.');
    } catch (err: any) {
      setErrorMessage(
        err?.message || 'Could not generate AI grade right now. Your local optical preview is still active.'
      );
    } finally {
      setIsTestingAiGrade(false);
    }
  };

  // Resolve the exact image currently being viewed on stage for download / Pocket / 9:16 card
  const resolveCurrentlyViewedGradedUrl = async (): Promise<string | null> => {
    if (!testImage?.url) return null;
    if (resultSource === 'ai' && aiGradeResultUrl && aiGradeForTestUrl === testImage.url) {
      return aiGradeResultUrl;
    }
    return renderOpticalGradeDataUrl({
      imageUrl: testImage.url,
      calibration,
      intensity: 100,
      outputMime: 'image/png',
    });
  };

  const handleSaveGradedPhoto = async () => {
    if (!testImage?.url) return;
    setIsDownloadingPhoto(true);
    setErrorMessage(null);
    try {
      const dataUrl = await resolveCurrentlyViewedGradedUrl();
      if (!dataUrl) return;
      const a = document.createElement('a');
      const safePhoto = testImage.name.replace(/\.[^.]+$/, '').replace(/[^a-z0-9-_]+/gi, '-');
      const safeLook = (title.trim() || 'look').replace(/[^a-z0-9-_]+/gi, '-');
      a.href = dataUrl;
      a.download = `${safePhoto}-${safeLook}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showNotice('Downloaded graded photo.');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not export graded photo.');
    } finally {
      setIsDownloadingPhoto(false);
    }
  };

  const handleSavePhotoToPocket = async () => {
    if (!testImage?.url) return;
    setIsSavingPhotoToPocket(true);
    setErrorMessage(null);
    try {
      const gradedUrl = await resolveCurrentlyViewedGradedUrl();
      if (!gradedUrl) return;
      await saveGradedPhotoToPocket({
        uid,
        imageUrl: gradedUrl,
        photoName: testImage.name,
        treatmentName: title.trim() || 'Untitled Look',
        catalogueCode: activeRecipe?.catalogueCode,
        note: note.trim() || undefined,
        palette: chromatic.swatches.map((s) => s.hex),
        method: resultSource,
      });
      showNotice('Saved graded photo to Pocket.');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not save graded photo to Pocket.');
    } finally {
      setIsSavingPhotoToPocket(false);
    }
  };

  const handleSaveLookToPocket = async () => {
    setIsSavingLookToPocket(true);
    setErrorMessage(null);
    try {
      const snapshot = buildCurrentRecipeSnapshot();
      let previewUrl = referenceImage?.url || snapshot.referenceThumbnailUrl || null;
      if (testImage?.url) {
        try {
          previewUrl = await resolveCurrentlyViewedGradedUrl();
        } catch {
          // fallback to reference thumbnail
        }
      }
      await saveLookToPocket({
        uid,
        recipe: snapshot,
        previewImageUrl: previewUrl,
      });
      showNotice(`Saved look "${snapshot.name}" to Pocket.`);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not save look to Pocket.');
    } finally {
      setIsSavingLookToPocket(false);
    }
  };

  const handleMake9x16Card = async () => {
    if (!testImage?.url) return;
    try {
      const gradedUrl = await resolveCurrentlyViewedGradedUrl();
      if (!gradedUrl) return;
      const spec = buildDarkroomSocialShareSpec({
        title: testImage.name.replace(/\.[^.]+$/, ''),
        treatmentName: title.trim() || 'Untitled Look',
        treatmentCode: activeRecipe?.catalogueCode,
        imageUrl: gradedUrl,
        palette: chromatic.swatches.map((s) => s.hex),
      });
      await openSocialShareCard9x16(spec);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not open 9:16 card.');
    }
  };

  const readableSubjects: ReadableImageSubject[] = useMemo(() => {
    const list: ReadableImageSubject[] = [];
    if (testImage?.url) {
      list.push({
        id: 'test',
        roleLabel: 'Test photo',
        name: testImage.name,
        url: testImage.url,
      });
    }
    if (referenceImage?.url && referenceImage.url !== testImage?.url) {
      list.push({
        id: 'reference',
        roleLabel: 'Look reference',
        name: referenceImage.name,
        url: referenceImage.url,
      });
    }
    return list;
  }, [testImage, referenceImage]);

  const canSaveGradedResult = Boolean(testImage?.url);
  const showingAiResult =
    resultSource === 'ai' && Boolean(aiGradeResultUrl) && aiGradeForTestUrl === testImage?.url;

  // FIRST-VISIT / NEW LOOK EMPTY STATE
  if (showFirstVisitEmpty && !referenceImage && !activeRecipe) {
    return (
      <div className="py-2 sm:py-4 space-y-7">
        {/* Saved looks strip if user tapped "New look" while already having saved looks */}
        {activeRecipes.length > 0 && (
          <div className="flex items-center gap-2.5 overflow-x-auto pb-3 border-b border-nous-border">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle shrink-0">
              Saved looks
            </span>
            {activeRecipes.map((rec) => (
              <button
                key={rec.id}
                type="button"
                onClick={() => onSelectRecipe(rec)}
                className="inline-flex items-center gap-2 pl-1.5 pr-3.5 py-1.5 min-h-[38px] rounded-xl border border-nous-border bg-nous-surface text-nous-text hover:border-[#0D7A53] transition-colors cursor-pointer shrink-0 shadow-xs"
              >
                {rec.referenceThumbnailUrl && (
                  <img
                    src={rec.referenceThumbnailUrl}
                    alt={rec.name}
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-lg object-cover"
                    style={{
                      filter: computeCalibrationCssPreview(
                        rec.calibration || rec.parameters,
                        rec.chromaticCalibration
                      ).filter,
                    }}
                  />
                )}
                <span className="text-xs font-sans font-medium whitespace-nowrap">
                  {rec.name}
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 items-stretch">
          {/* Primary Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsRefDragOver(true);
            }}
            onDragLeave={() => setIsRefDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsRefDragOver(false);
              const file = e.dataTransfer.files?.[0];
              if (file && file.type.startsWith('image/')) {
                handleReferenceFileSelected(file);
              }
            }}
            className={`lg:col-span-7 paper-container paper-card rounded-3xl border border-dashed p-8 sm:p-11 flex flex-col justify-between min-h-[360px] shadow-md transition-colors ${
              isRefDragOver
                ? 'border-[#0D7A53] ring-2 ring-[#0D7A53]/20'
                : 'border-nous-border hover:border-[#0D7A53]/60'
            }`}
          >
            <div className="space-y-3.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-400">
                Darkroom · Develop
              </p>
              <h2 className="font-serif italic text-3xl sm:text-4xl leading-[1.1] tracking-[-0.015em] text-nous-text">
                Drop a reference to extract its look
              </h2>
              <p className="text-sm font-sans text-nous-subtle max-w-md leading-relaxed">
                Start with any photograph whose shadows, highlights, or color balance you want to borrow. You can test the recipe on different photos all afternoon.
              </p>
            </div>

            <div className="pt-8 flex flex-wrap items-center gap-3.5">
              <input
                ref={refUploadInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleReferenceFileSelected(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                disabled={isExtracting}
                onClick={() => refUploadInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[40px] rounded-xl bg-nous-text text-nous-base text-sm font-sans font-medium hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50 whitespace-nowrap shadow-xs"
              >
                {isExtracting ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Upload size={15} />
                )}
                <span>{isExtracting ? 'Extracting look…' : 'Choose reference photo'}</span>
              </button>
              {onOpenCreator && (
                <button
                  type="button"
                  onClick={onOpenCreator}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[40px] rounded-xl border border-nous-border bg-white dark:bg-zinc-900 text-sm font-sans font-medium text-nous-text hover:border-[#0D7A53] hover:text-[#0D7A53] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Wand2 size={14} />
                  <span>Open Treatments Creator</span>
                </button>
              )}
              <span className="text-xs font-sans text-nous-subtle">
                or drop a JPG / PNG here
              </span>
            </div>
          </div>

          {/* Quiet Sample Card with Pale Pink Toile Detail Crop + Ivory Loop Gown Thumbnail */}
          <div className="lg:col-span-5 paper-container paper-card rounded-3xl border border-nous-border/80 overflow-hidden flex flex-col justify-between shadow-md">
            {/* Tightly cropped pale pink toile showing the eye and loose thread */}
            <div className="relative h-44 sm:h-48 overflow-hidden bg-nous-panel border-b border-nous-border/80">
              <img
                src={OMNI_LOOP_SAMPLE.emptyStateToile.url}
                alt={OMNI_LOOP_SAMPLE.emptyStateToile.caption}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-[93%_56%] scale-[2.45] origin-[93%_56%]"
              />
            </div>

            <div className="p-6 flex-1 flex flex-col justify-between gap-5">
              <div className="flex items-start gap-4">
                <div className="w-16 h-20 rounded-xl overflow-hidden border border-nous-border/80 bg-nous-panel shrink-0">
                  <img
                    src={OMNI_LOOP_SAMPLE.leadGown.url}
                    alt={OMNI_LOOP_SAMPLE.leadGown.caption}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
                    {OMNI_LOOP_SAMPLE.collectionTitle}
                  </p>
                  <p className="text-sm font-sans text-nous-subtle leading-relaxed">
                    Try grading the ivory loop gown with the violet cathedral look before dropping your own archive.
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-nous-border/80 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={onLoadOmniLoopSample}
                  className="text-sm font-sans font-medium text-[#0D7A53] dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
                >
                  Try an Omni Loop sample →
                </button>
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-nous-subtle">
                  Optional sample
                </span>
              </div>
            </div>
          </div>
        </div>

        {errorMessage && (
          <p className="text-sm font-sans text-rose-600 dark:text-rose-400">{errorMessage}</p>
        )}
      </div>
    );
  }

  // ACTIVE DEVELOPING TABLE
  return (
    <div className="space-y-6">
      {/* Hidden File Inputs */}
      <input
        ref={refUploadInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleReferenceFileSelected(file);
          e.target.value = '';
        }}
      />
      <input
        ref={testUploadInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleTestFileSelected(file);
          e.target.value = '';
        }}
      />

      {/* Single Treatment Filmstrip */}
      <div className="flex items-center gap-2.5 overflow-x-auto pb-3 border-b border-nous-border/80">
        <button
          type="button"
          onClick={onStartNewLook}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[38px] rounded-xl border border-dashed border-nous-border bg-nous-surface text-xs font-sans font-medium text-nous-subtle hover:border-[#0D7A53] hover:text-[#0D7A53] dark:hover:text-emerald-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus size={13} />
          <span>New look</span>
        </button>

        {activeRecipes.map((rec) => {
          const isSelected = activeRecipe?.id === rec.id;
          const previewFilter = computeCalibrationCssPreview(
            rec.calibration || rec.parameters,
            rec.chromaticCalibration
          ).filter;
          return (
            <button
              key={rec.id}
              type="button"
              onClick={() => onSelectRecipe(rec)}
              className={`inline-flex items-center gap-2 pl-1.5 pr-3.5 py-1.5 min-h-[38px] rounded-xl border transition-colors cursor-pointer shrink-0 ${
                isSelected
                  ? 'border-nous-text bg-nous-text text-nous-base shadow-xs'
                  : 'border-nous-border bg-nous-surface text-nous-text hover:border-[#0D7A53]'
              }`}
            >
              {rec.referenceThumbnailUrl ? (
                <img
                  src={rec.referenceThumbnailUrl}
                  alt={rec.name}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-lg object-cover shrink-0"
                  style={{ filter: previewFilter }}
                />
              ) : (
                <span
                  className="w-6 h-6 rounded-lg shrink-0 border border-black/10 dark:border-white/10"
                  style={{
                    background: rec.palette?.[0] || '#2D2A26',
                  }}
                />
              )}
              <span className="text-xs font-sans font-medium whitespace-nowrap max-w-[160px] truncate">
                {rec.name}
              </span>
            </button>
          );
        })}

        {activeRecipe?.id.startsWith('sample_omni_loop_') && (
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0D7A53] dark:text-emerald-400 px-2 shrink-0">
            Sample session · Unsaved
          </span>
        )}
      </div>

      {/* Feedback Banner (only when needed) */}
      {(statusMessage || errorMessage) && (
        <div
          className={`px-4 py-3 rounded-2xl text-xs font-sans flex items-center justify-between gap-3 border ${
            errorMessage
              ? 'bg-rose-50/90 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-900'
              : 'bg-[#E6F7F0]/80 dark:bg-emerald-950/40 text-[#0D7A53] dark:text-emerald-300 border-[#0D7A53]/25'
          }`}
        >
          <span>{errorMessage || statusMessage}</span>
          <button
            type="button"
            onClick={() => {
              setErrorMessage(null);
              setStatusMessage(null);
            }}
            className="text-[11px] font-medium opacity-75 hover:opacity-100 cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main 3-Object Developing Table: Left/Center Stage (Test Photo) + Right Bench (Look Reference + Treatment Controls) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 items-start">
        {/* DOMINANT TEST PHOTO STAGE (8 cols on xl) */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          {/* Main Stage Card (matches Tailor live spread framing) */}
          <div className="paper-container paper-card rounded-3xl border border-nous-border/80 p-3 sm:p-4 space-y-3.5 shadow-md">
            {/* Stage Top Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 px-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle shrink-0">
                  Test photo
                </span>
                {testImage && (
                  <span className="text-xs font-sans font-medium text-nous-text truncate max-w-[240px]">
                    {testImage.name}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {testImage && (
                  <>
                    {/* Flip Before / After without losing crop + Split view */}
                    <div className="inline-flex items-center rounded-xl border border-nous-border bg-nous-base p-0.5">
                      <button
                        type="button"
                        onClick={() => setStageMode((m) => (m === 'before' ? 'after' : 'before'))}
                        className={`px-3 py-1.5 rounded-lg text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          stageMode !== 'split'
                            ? 'bg-nous-text text-nous-base'
                            : 'text-nous-subtle hover:text-nous-text'
                        }`}
                      >
                        {stageMode === 'before' ? 'Showing Before · Flip' : 'Before / After'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setStageMode((m) => (m === 'split' ? 'after' : 'split'))}
                        title="Side-by-side comparison at matching crop"
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-sans font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                          stageMode === 'split'
                            ? 'bg-nous-text text-nous-base'
                            : 'text-nous-subtle hover:text-nous-text'
                        }`}
                      >
                        <SplitSquareVertical size={12} />
                        <span>Split</span>
                      </button>
                    </div>

                    {/* Separate AI grade inspector toggle when an AI grade exists */}
                    {aiGradeResultUrl && aiGradeForTestUrl === testImage.url && (
                      <div className="inline-flex items-center rounded-xl border border-[#0D7A53]/35 bg-[#E6F7F0]/50 dark:bg-emerald-950/30 p-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setResultSource('optical');
                            setStageMode('after');
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-sans font-medium cursor-pointer whitespace-nowrap ${
                            resultSource === 'optical'
                              ? 'bg-[#0D7A53] text-white'
                              : 'text-[#0D7A53] dark:text-emerald-300'
                          }`}
                        >
                          Local optical
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResultSource('ai');
                            setStageMode('after');
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-sans font-medium cursor-pointer whitespace-nowrap ${
                            resultSource === 'ai'
                              ? 'bg-[#0D7A53] text-white'
                              : 'text-[#0D7A53] dark:text-emerald-300'
                          }`}
                        >
                          AI grade
                        </button>
                      </div>
                    )}
                  </>
                )}

                <button
                  type="button"
                  onClick={() => testUploadInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xl border border-nous-border bg-nous-surface text-xs font-sans font-medium text-nous-text hover:border-[#0D7A53] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ImagePlus size={13} />
                  <span>{testImage ? 'Replace test photo' : 'Drop test photo'}</span>
                </button>
              </div>
            </div>

            {/* Main Stage Viewport */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsStageDragOver(true);
              }}
              onDragLeave={() => setIsStageDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsStageDragOver(false);
                const file = e.dataTransfer.files?.[0];
                if (file && file.type.startsWith('image/')) {
                  handleTestFileSelected(file);
                }
              }}
              className={`relative rounded-2xl border overflow-hidden bg-nous-base/80 dark:bg-black/45 transition-colors ${
                isStageDragOver
                  ? 'border-[#0D7A53] ring-2 ring-[#0D7A53]/25'
                  : 'border-nous-border/70'
              }`}
            >
              {!testImage ? (
                <div className="min-h-[420px] sm:min-h-[520px] flex flex-col items-center justify-center text-center p-8 space-y-4">
                  <p className="font-serif italic text-2xl sm:text-3xl text-nous-text">
                    Drop a photo to test {title.trim() || 'this look'}
                  </p>
                  <p className="text-sm font-sans text-nous-subtle max-w-sm leading-relaxed">
                    Your treatment stays loaded. Drop any photograph here to see how the look holds up, and swap test photos whenever you like.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => testUploadInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-4 py-2 min-h-[38px] rounded-xl bg-nous-text text-nous-base text-xs font-sans font-medium hover:opacity-90 cursor-pointer whitespace-nowrap"
                    >
                      <Upload size={13} />
                      <span>Choose test photo</span>
                    </button>
                    {referenceImage && (
                      <button
                        type="button"
                        onClick={() => onChangeTestImage(referenceImage)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl border border-nous-border bg-nous-surface text-xs font-sans font-medium text-nous-text hover:border-[#0D7A53] cursor-pointer whitespace-nowrap"
                      >
                        <span>Test on reference photo</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : stageMode === 'split' ? (
                <div className="grid grid-cols-2 divide-x divide-nous-border/80 min-h-[420px] sm:min-h-[540px]">
                  {/* Left: Before (exact same aspect & object-contain crop) */}
                  <div className="relative flex items-center justify-center bg-nous-base/80 dark:bg-black/45 p-3">
                    <img
                      src={testImage.url}
                      alt={`${testImage.name} before`}
                      referrerPolicy="no-referrer"
                      className="max-h-[540px] w-full object-contain"
                    />
                    <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/65 text-white font-mono text-[10px] uppercase tracking-[0.14em]">
                      Before
                    </span>
                  </div>
                  {/* Right: After (exact same aspect & object-contain crop) */}
                  <div className="relative flex items-center justify-center bg-nous-base/80 dark:bg-black/45 p-3">
                    <div className="relative flex items-center justify-center w-full h-full">
                      <img
                        src={showingAiResult && aiGradeResultUrl ? aiGradeResultUrl : testImage.url}
                        alt={`${testImage.name} after`}
                        referrerPolicy="no-referrer"
                        className="max-h-[540px] w-full object-contain transition-[filter] duration-100"
                        style={showingAiResult ? undefined : { filter: cssPreview.filter }}
                      />
                    </div>
                    <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/65 text-white font-mono text-[10px] uppercase tracking-[0.14em]">
                      {showingAiResult ? 'After · AI grade' : 'After'}
                    </span>
                  </div>
                </div>
              ) : (
                /* Flip-in-place Before / After at the exact same crop */
                <div className="relative min-h-[420px] sm:min-h-[560px] flex items-center justify-center p-4">
                  <img
                    src={
                      stageMode === 'after' && showingAiResult && aiGradeResultUrl
                        ? aiGradeResultUrl
                        : testImage.url
                    }
                    alt={testImage.name}
                    referrerPolicy="no-referrer"
                    className="max-h-[600px] w-full object-contain transition-[filter] duration-100"
                    style={
                      stageMode === 'before' || showingAiResult
                        ? undefined
                        : { filter: cssPreview.filter }
                    }
                  />
                  {/* Subtle grain texture veil matching shared optical engine when viewing local optical After */}
                  {stageMode === 'after' && !showingAiResult && cssPreview.grainOpacity > 0.03 && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 mix-blend-overlay"
                      style={{
                        opacity: cssPreview.grainOpacity * 0.55,
                        backgroundImage:
                          'radial-gradient(rgba(255,255,255,0.22) 1px, transparent 0), radial-gradient(rgba(0,0,0,0.24) 1px, transparent 0)',
                        backgroundSize: '4px 4px',
                        backgroundPosition: '0 0, 2px 2px',
                      }}
                    />
                  )}
                  <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/65 text-white font-mono text-[10px] uppercase tracking-[0.14em]">
                    {stageMode === 'before'
                      ? 'Before · Original'
                      : showingAiResult
                      ? `After · AI grade (${title.trim() || 'Look'})`
                      : `After · ${title.trim() || 'Look'}`}
                  </span>
                </div>
              )}
            </div>

            {/* Explicit Image-Result Action Row (belongs directly to the Test Photo result) */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 px-1 pt-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!canSaveGradedResult || isTestingAiGrade}
                  onClick={handleTestAiGrade}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl border border-nous-border bg-nous-surface text-xs font-sans font-medium text-nous-text hover:border-[#0D7A53] transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
                >
                  {isTestingAiGrade ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Sparkles size={13} className="text-[#0D7A53]" />
                  )}
                  <span>{isTestingAiGrade ? 'Running AI grade…' : 'Test AI grade'}</span>
                </button>

                <button
                  type="button"
                  disabled={readableSubjects.length === 0}
                  onClick={() => setIsReadDrawerOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl border border-nous-border bg-nous-surface text-xs font-sans font-medium text-nous-text hover:border-[#0D7A53] transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
                >
                  <Eye size={13} />
                  <span>Read image</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!canSaveGradedResult || isSavingPhotoToPocket}
                  onClick={handleSavePhotoToPocket}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl border border-nous-border bg-nous-surface text-xs font-sans font-medium text-nous-text hover:border-[#0D7A53] transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
                >
                  {isSavingPhotoToPocket ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <BookmarkPlus size={13} />
                  )}
                  <span>Save photo to Pocket</span>
                </button>

                <button
                  type="button"
                  disabled={!canSaveGradedResult}
                  onClick={handleMake9x16Card}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl border border-nous-border bg-nous-surface text-xs font-sans font-medium text-nous-text hover:border-[#0D7A53] transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
                >
                  <Smartphone size={13} />
                  <span>Make 9:16 card</span>
                </button>

                <button
                  type="button"
                  disabled={!canSaveGradedResult || isDownloadingPhoto}
                  onClick={handleSaveGradedPhoto}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-xl bg-nous-text text-nous-base text-xs font-sans font-medium hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-35 whitespace-nowrap shadow-xs"
                >
                  {isDownloadingPhoto ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Download size={13} />
                  )}
                  <span>Save graded photo</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT BENCH: LOOK REFERENCE + TREATMENT CARD & PHOTOGRAPHIC CONTROLS (4 cols on xl) */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-5">
          {/* 1. LOOK REFERENCE (Small, Labeled Thumbnail — preserves full portrait arch & train) */}
          <section className="paper-card rounded-2xl border border-nous-border/80 p-5 space-y-3.5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
                Look reference
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => refUploadInputRef.current?.click()}
                  className="text-xs font-sans font-medium text-nous-subtle hover:text-[#0D7A53] dark:hover:text-emerald-400 cursor-pointer whitespace-nowrap"
                >
                  {referenceImage ? 'Replace' : 'Add photo'}
                </button>
                {referenceImage && (
                  <button
                    type="button"
                    disabled={isExtracting}
                    onClick={() => runExtractionFromSlot(referenceImage, false)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-nous-border bg-nous-surface text-xs font-sans font-medium text-nous-text hover:border-[#0D7A53] cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {isExtracting ? (
                      <Loader2 size={11} className="animate-spin" />
                    ) : (
                      <Wand2 size={11} className="text-[#0D7A53]" />
                    )}
                    <span>Extract look</span>
                  </button>
                )}
              </div>
            </div>

            {referenceImage ? (
              <div className="flex items-center gap-4">
                {/* Portrait frame with object-contain so pointed arches & full trains never clip */}
                <div className="w-20 aspect-[3/4] rounded-xl border border-nous-border/80 bg-nous-base/80 dark:bg-black/45 overflow-hidden shrink-0 flex items-center justify-center">
                  <img
                    src={referenceImage.url}
                    alt={referenceImage.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-xs font-sans font-semibold text-nous-text truncate">
                    {referenceImage.name}
                  </p>
                  <p className="text-xs font-sans text-nous-subtle leading-relaxed">
                    Source image you are learning from. Swapping the test photo on the stage leaves this reference untouched.
                  </p>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => refUploadInputRef.current?.click()}
                className="w-full py-5 px-4 rounded-xl border border-dashed border-nous-border bg-nous-base/40 text-xs font-sans text-nous-subtle hover:border-[#0D7A53] hover:text-nous-text transition-colors cursor-pointer"
              >
                Drop or choose a reference photo to extract its look
              </button>
            )}
          </section>

          {/* 2. TREATMENT CARD & PHOTOGRAPHIC CONTROLS */}
          <section className="paper-card rounded-2xl border border-nous-border/80 p-5 space-y-5 shadow-sm">
            {/* Title & Explicit Treatment Actions */}
            <div className="space-y-3.5 pb-4 border-b border-nous-border/80">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
                  Treatment
                </span>
                {activeRecipe && !activeRecipe.id.startsWith('sample_omni_loop_') && (
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-nous-subtle tabular-nums">
                    v{activeRecipe.version || 1}
                    {isDirty ? ' · Unsaved edits' : ''}
                  </span>
                )}
              </div>

              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setIsDirty(true);
                }}
                aria-label="Treatment name"
                placeholder="Name this look (e.g. Orchid Silver)"
                className="w-full bg-transparent border-b border-nous-border pb-1.5 font-serif italic text-2xl text-nous-text focus:outline-none focus:border-[#0D7A53]"
              />

              {/* Primary Treatment Buttons */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={isSavingRecipe}
                  onClick={handleSaveTreatment}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-xl bg-nous-text text-nous-base text-xs font-sans font-medium hover:opacity-90 cursor-pointer disabled:opacity-50 whitespace-nowrap shadow-xs"
                >
                  {isSavingRecipe ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Save size={13} />
                  )}
                  <span>Save treatment</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenBatch}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl border border-nous-border bg-nous-surface text-xs font-sans font-medium text-nous-text hover:border-[#0D7A53] cursor-pointer whitespace-nowrap"
                >
                  <Grid size={13} />
                  <span>Grade a batch</span>
                </button>
              </div>

              {/* Explicit Treatment Destination Actions */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs font-sans">
                {onUseInStudio && (
                  <button
                    type="button"
                    onClick={async () => {
                      const snapshot = buildCurrentRecipeSnapshot();
                      if (isDirty || !activeRecipe || activeRecipe.id.startsWith('sample_omni_loop_')) {
                        await onSaveRecipe(
                          snapshot,
                          Boolean(activeRecipe && !activeRecipe.id.startsWith('sample_omni_loop_'))
                        );
                        setIsDirty(false);
                      }
                      onUseInStudio(snapshot);
                    }}
                    className="text-[#0D7A53] dark:text-emerald-400 font-medium hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Use look in Studio
                  </button>
                )}
                {onShootPlateInStudio && (
                  <button
                    type="button"
                    onClick={() => onShootPlateInStudio(buildCurrentRecipeSnapshot())}
                    className="text-nous-subtle hover:text-[#0D7A53] dark:hover:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Shoot a plate
                  </button>
                )}
                <button
                  type="button"
                  disabled={isSavingLookToPocket}
                  onClick={handleSaveLookToPocket}
                  className="text-nous-subtle hover:text-[#0D7A53] dark:hover:text-emerald-400 hover:underline cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {isSavingLookToPocket ? 'Saving look…' : 'Save look to Pocket'}
                </button>
                <input
                  ref={benchJsonInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    try {
                      const text = await file.text();
                      const { recipes: parsed } = parseTreatmentsFromJson(text, uid);
                      const loaded = parsed[0];
                      const nextCal = normalizeTreatmentCalibration(
                        loaded.calibration || loaded.parameters
                      );
                      const nextChromatic = deriveChromaticCalibrationFromRecipe(loaded);
                      nextChromatic.kelvinEstimate = temperatureScoreToKelvin(nextCal.temperature);
                      setTitle(loaded.name || 'Imported Look');
                      setNote(loaded.editorialCommentary || loaded.description || '');
                      setCalibration(nextCal);
                      setChromatic(nextChromatic);
                      setAiInstructions(loaded.machineEditSpec?.positiveInstructions || '');
                      setIsDirty(true);
                      showNotice(`Loaded JSON look "${loaded.name}". Click Save to keep it.`);
                    } catch (err: any) {
                      setErrorMessage(err?.message || 'Could not load treatment JSON.');
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    downloadTreatmentJson(buildCurrentRecipeSnapshot());
                    showNotice('Exported treatment JSON.');
                  }}
                  className="inline-flex items-center gap-1 text-nous-subtle hover:text-[#0D7A53] dark:hover:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
                >
                  <FileJson size={11} />
                  <span>Export JSON</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        serializeTreatmentToJson(buildCurrentRecipeSnapshot())
                      );
                      showNotice('Copied treatment JSON.');
                    } catch {
                      downloadTreatmentJson(buildCurrentRecipeSnapshot());
                      showNotice('Downloaded treatment JSON.');
                    }
                  }}
                  className="text-nous-subtle hover:text-[#0D7A53] dark:hover:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
                >
                  Copy JSON
                </button>
                <button
                  type="button"
                  onClick={() => benchJsonInputRef.current?.click()}
                  className="text-nous-subtle hover:text-[#0D7A53] dark:hover:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
                >
                  Load JSON
                </button>
              </div>
            </div>

            {/* Palette & Casts */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
                  Palette & casts
                </span>
                <span className="text-[11px] font-sans text-nous-subtle">
                  {chromatic.harmonyLabel}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {chromatic.swatches.slice(0, 5).map((sw) => (
                  <label
                    key={sw.id}
                    className="space-y-1 cursor-pointer group"
                    title={`${sw.label} (${sw.hex}) — click to adjust`}
                  >
                    <div
                      className="h-9 rounded-xl border border-black/10 dark:border-white/15 relative overflow-hidden shadow-xs"
                      style={{ backgroundColor: sw.hex }}
                    >
                      <input
                        type="color"
                        value={sw.hex}
                        onChange={(e) => updateSwatchHex(sw.id, e.target.value)}
                        className="opacity-0 inset-0 absolute w-full h-full cursor-pointer"
                      />
                    </div>
                    <p className="font-mono text-[9.5px] text-nous-subtle truncate tabular-nums">
                      {sw.hex}
                    </p>
                  </label>
                ))}
              </div>
              <div className="flex items-center gap-4 pt-1 text-[11px] font-sans text-nous-subtle">
                <label className="inline-flex items-center gap-1.5 cursor-pointer hover:text-nous-text transition-colors">
                  <span
                    className="w-3.5 h-3.5 rounded-md border border-black/15 dark:border-white/20 inline-block relative overflow-hidden"
                    style={{ backgroundColor: chromatic.shadowCastHex }}
                  >
                    <input
                      type="color"
                      value={chromatic.shadowCastHex}
                      onChange={(e) => {
                        setChromatic((prev) => ({
                          ...prev,
                          shadowCastHex: e.target.value.toUpperCase(),
                          isCustomEdited: true,
                        }));
                        setIsDirty(true);
                      }}
                      className="opacity-0 inset-0 absolute w-full h-full cursor-pointer"
                    />
                  </span>
                  <span>Shadow cast</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer hover:text-nous-text transition-colors">
                  <span
                    className="w-3.5 h-3.5 rounded-md border border-black/15 dark:border-white/20 inline-block relative overflow-hidden"
                    style={{ backgroundColor: chromatic.highlightCastHex }}
                  >
                    <input
                      type="color"
                      value={chromatic.highlightCastHex}
                      onChange={(e) => {
                        setChromatic((prev) => ({
                          ...prev,
                          highlightCastHex: e.target.value.toUpperCase(),
                          isCustomEdited: true,
                        }));
                        setIsDirty(true);
                      }}
                      className="opacity-0 inset-0 absolute w-full h-full cursor-pointer"
                    />
                  </span>
                  <span>Highlight cast</span>
                </label>
              </div>
            </div>

            {/* Core Photographic Adjustments */}
            <div className="space-y-3.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
                  Core adjustments
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const base = activeRecipe
                      ? normalizeTreatmentCalibration(
                          activeRecipe.calibration || activeRecipe.parameters
                        )
                      : normalizeTreatmentCalibration(DEFAULT_TREATMENT_CALIBRATION);
                    setCalibration(base);
                    setChromatic((prev) => ({
                      ...prev,
                      kelvinEstimate: temperatureScoreToKelvin(base.temperature),
                    }));
                    setIsDirty(false);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-sans text-nous-subtle hover:text-nous-text cursor-pointer"
                >
                  <RotateCcw size={11} />
                  <span>Reset</span>
                </button>
              </div>

              {[
                {
                  key: 'brightness' as const,
                  label: 'Exposure',
                  value: calibration.brightness,
                  readout: `${calibration.brightness}`,
                },
                {
                  key: 'contrast' as const,
                  label: 'Contrast',
                  value: calibration.contrast,
                  readout: `${calibration.contrast}`,
                },
                {
                  key: 'saturation' as const,
                  label: 'Saturation',
                  value: calibration.saturation,
                  readout: `${calibration.saturation}`,
                },
                {
                  key: 'temperature' as const,
                  label: 'Temperature',
                  value: calibration.temperature,
                  readout: `${currentKelvin}K`,
                },
                {
                  key: 'highlightSoftness' as const,
                  label: 'Highlight softness',
                  value: calibration.highlightSoftness,
                  readout: `${calibration.highlightSoftness}`,
                },
                {
                  key: 'grain' as const,
                  label: 'Grain',
                  value: calibration.grain,
                  readout: `${calibration.grain}`,
                },
              ].map((slider) => (
                <div key={slider.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor={`darkroom-slider-${slider.key}`}
                      className="font-sans text-nous-text"
                    >
                      {slider.label}
                    </label>
                    <span className="font-mono text-[11px] text-nous-subtle tabular-nums">
                      {slider.readout}
                    </span>
                  </div>
                  <input
                    id={`darkroom-slider-${slider.key}`}
                    type="range"
                    min={0}
                    max={100}
                    value={slider.value}
                    onChange={(e) =>
                      updateCalibrationField(slider.key, Number(e.target.value))
                    }
                    className="w-full accent-[#109E6C] h-1.5 bg-nous-border rounded-lg cursor-pointer"
                  />
                </div>
              ))}
            </div>

            {/* One Short Art-Direction Note */}
            <div className="space-y-1.5 pt-1">
              <label
                htmlFor="darkroom-art-direction-note"
                className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle block"
              >
                Art-direction note
              </label>
              <textarea
                id="darkroom-art-direction-note"
                rows={2}
                value={note}
                onChange={(e) => {
                  setNote(e.target.value);
                  setIsDirty(true);
                }}
                placeholder="One short note on how shadows, highlights, and skin or fabric should feel."
                className="w-full rounded-xl border border-nous-border bg-nous-base px-3 py-2.5 text-xs font-sans leading-relaxed text-nous-text placeholder:text-nous-subtle/70 focus:outline-none focus:border-[#0D7A53] resize-none"
              />
            </div>

            {/* Collapsed Advanced Controls (Selective HSL, Kelvin Input, Editable AI Instructions) */}
            <div className="border-t border-nous-border pt-3.5">
              <button
                type="button"
                aria-expanded={showAdvanced}
                onClick={() => setShowAdvanced((v) => !v)}
                className="w-full flex items-center justify-between text-xs font-sans font-medium text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                <span>Advanced</span>
                <ChevronDown
                  size={14}
                  className={`transition-transform duration-150 ${
                    showAdvanced ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {showAdvanced && (
                <div className="mt-4 space-y-4">
                  {/* Direct Kelvin input synced 1:1 with Temperature */}
                  <div className="flex items-center justify-between gap-3">
                    <label
                      htmlFor="darkroom-kelvin-input"
                      className="text-xs font-sans text-nous-text"
                    >
                      White balance (Kelvin)
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        id="darkroom-kelvin-input"
                        type="number"
                        min={2600}
                        max={9200}
                        step={50}
                        value={currentKelvin}
                        onChange={(e) => updateKelvinValue(Number(e.target.value))}
                        className="w-24 rounded-xl border border-nous-border bg-nous-base px-2.5 py-1.5 font-mono text-xs text-right text-nous-text tabular-nums focus:outline-none focus:border-[#0D7A53]"
                      />
                      <span className="font-mono text-xs text-nous-subtle">
                        K
                      </span>
                    </div>
                  </div>

                  {/* Selective HSL */}
                  <div className="space-y-2.5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-nous-subtle">
                      Selective HSL
                    </p>
                    <div className="space-y-2.5">
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-sans text-nous-text">Hue shift</span>
                          <span className="font-mono text-[11px] text-nous-subtle tabular-nums">
                            {calibration.hsl?.hueShift ?? 0}°
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-45}
                          max={45}
                          value={calibration.hsl?.hueShift ?? 0}
                          onChange={(e) => updateHslField('hueShift', Number(e.target.value))}
                          className="w-full accent-[#109E6C] h-1.5 bg-nous-border rounded-lg cursor-pointer"
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-sans text-nous-text">Shadow depth</span>
                          <span className="font-mono text-[11px] text-nous-subtle tabular-nums">
                            {calibration.hsl?.shadowDepth ?? 50}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={calibration.hsl?.shadowDepth ?? 50}
                          onChange={(e) => updateHslField('shadowDepth', Number(e.target.value))}
                          className="w-full accent-[#109E6C] h-1.5 bg-nous-border rounded-lg cursor-pointer"
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-sans text-nous-text">
                            Highlight roll-off
                          </span>
                          <span className="font-mono text-[11px] text-nous-subtle tabular-nums">
                            {calibration.hsl?.highlightRollOff ?? 60}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={calibration.hsl?.highlightRollOff ?? 60}
                          onChange={(e) =>
                            updateHslField('highlightRollOff', Number(e.target.value))
                          }
                          className="w-full accent-[#109E6C] h-1.5 bg-nous-border rounded-lg cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                      <div>
                        <label className="text-[11px] font-sans text-nous-subtle block mb-1">
                          Shadow tint
                        </label>
                        <input
                          type="text"
                          value={calibration.hsl?.shadowTint || ''}
                          onChange={(e) => updateHslField('shadowTint', e.target.value)}
                          placeholder="cool slate"
                          className="w-full rounded-xl border border-nous-border bg-nous-base px-2.5 py-1.5 text-xs font-sans text-nous-text focus:outline-none focus:border-[#0D7A53]"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-sans text-nous-subtle block mb-1">
                          Highlight tint
                        </label>
                        <input
                          type="text"
                          value={calibration.hsl?.highlightTint || ''}
                          onChange={(e) => updateHslField('highlightTint', e.target.value)}
                          placeholder="soft ivory"
                          className="w-full rounded-xl border border-nous-border bg-nous-base px-2.5 py-1.5 text-xs font-sans text-nous-text focus:outline-none focus:border-[#0D7A53]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Editable AI Grading Instructions (plain-language, no raw compiled dump) */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="darkroom-ai-instructions"
                      className="font-mono text-[10px] uppercase tracking-[0.14em] text-nous-subtle block"
                    >
                      AI grading instructions
                    </label>
                    <textarea
                      id="darkroom-ai-instructions"
                      rows={3}
                      value={aiInstructions}
                      onChange={(e) => {
                        setAiInstructions(e.target.value);
                        setIsDirty(true);
                      }}
                      placeholder="Optional written guidance used when you run Test AI grade or Batch AI grade."
                      className="w-full rounded-xl border border-nous-border bg-nous-base px-3 py-2 text-xs font-sans leading-relaxed text-nous-text placeholder:text-nous-subtle/70 focus:outline-none focus:border-[#0D7A53] resize-none"
                    />
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Read Image Drawer */}
      <DarkroomReadImageDrawer
        isOpen={isReadDrawerOpen}
        onClose={() => setIsReadDrawerOpen(false)}
        uid={uid}
        subjects={readableSubjects}
        initialSubjectId={testImage ? 'test' : 'reference'}
      />
    </div>
  );
};
