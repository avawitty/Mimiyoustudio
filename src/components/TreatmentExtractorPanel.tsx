import React, { useState, useRef, useMemo } from 'react';
import {
  ChromaticCalibrationProfile,
  ExtractedAesthetic,
  TreatmentArtDirectionSpec,
  TreatmentCalibrationParams,
  TreatmentMachineSpec,
  TreatmentRecipe,
} from '../types';
import {
  MediaFile,
  extractAestheticFromImage,
  editImageWithTreatmentSpec,
} from '../services/geminiService';
import {
  applyTreatmentNegativeToTargetImage,
  calibrationFromExtractedAesthetic,
  compileTreatmentSpecFromCalibration,
  computeCalibrationCssPreview,
  buildTreatmentRecipeFromExtraction,
  createNewTreatmentRevision,
  deriveArtDirectionFromRecipe,
  deriveChromaticCalibrationFromRecipe,
  formatTreatmentNegativeCode,
  kelvinToTemperatureScore,
  normalizeChromaticCalibration,
  normalizeTreatmentCalibration,
  DEFAULT_HSL_CALIBRATION,
} from '../utils/treatmentCompiler';
import { DarkroomDirectionAndChromaticEditor } from './DarkroomDirectionAndChromaticEditor';
import {
  getLocalTreatmentRecipes,
  saveLocalTreatmentDerivative,
} from '../services/localArchive';
import {
  analyzeImageSourceLocally,
  buildFullArtDirectionSpec,
  FullArtDirectionSpec,
  LocalOpticalAnalysis,
  renderTreatedImageLocally,
  synthesizeLocalTreatmentFromAnalysis,
} from '../utils/darkroomOpticalEngine';
import { useTheme } from '../contexts/ThemeContext';
import { useUser } from '../contexts/UserContext';
import { createFirestoreSafeImageDataUrl } from '../utils/imageNormalization';
import {
  Upload,
  Eye,
  Loader2,
  Sliders,
  Sparkles,
  Check,
  Plus,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Copy,
  Layers,
  ShieldCheck,
  ArrowRight,
  Aperture,
} from 'lucide-react';

interface TreatmentExtractorPanelProps {
  uid: string;
  editingRecipe?: TreatmentRecipe | null;
  onCancelEditRevision?: () => void;
  onSaveRecipe: (recipe: TreatmentRecipe, isNewRevision: boolean) => void;
  onSaveAndOpenBatch?: (recipe: TreatmentRecipe) => void;
  onUseInStudio?: (recipe: TreatmentRecipe) => void;
}

const REFERENCE_SPECIMENS: Array<{ id: string; label: string; url: string; name: string }> = [
  {
    id: 'specimen_default_oculi',
    label: 'Travertine Oculi',
    url: '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg',
    name: 'Travertine Oculi Specimen.jpeg',
  },
  {
    id: 'specimen_silver_mineral_ring_02',
    label: 'Silver Mineral Ring',
    url: '/assets/aistudio/239A82D9-7A63-4F79-AEDD-1A5E3818C7DA_763a7fa0.jpeg',
    name: 'Silver Ring Mineral Form.jpeg',
  },
];

const NEUTRAL_CREATOR_PALETTE = ['#141413', '#52525B', '#A1A1AA', '#FAF8F5'];

const NEUTRAL_CREATOR_CALIBRATION: TreatmentCalibrationParams = normalizeTreatmentCalibration({
  grain: 0,
  contrast: 50,
  brightness: 50,
  saturation: 50,
  temperature: 50,
  highlightSoftness: 50,
  glow: 0,
  cyanToning: 0,
  halftone: 0,
  duotoneTint: '#141413',
  blendMode: 'normal',
  hsl: { ...DEFAULT_HSL_CALIBRATION },
});

const DEFAULT_PRESERVATION_CONSTRAINTS = [
  'Preserve target image subject, pose, likeness, and spatial framing completely',
  'Transfer only lighting, tonal curve, palette, and grain — never copy literal reference subjects or rooms',
];

const DEFAULT_NEGATIVE_CONSTRAINTS = [
  'Avoid plastic HDR oversharpening, blown-out highlight clipping, or neon oversaturation',
];

export const TreatmentExtractorPanel: React.FC<TreatmentExtractorPanelProps> = ({
  uid,
  editingRecipe,
  onCancelEditRevision,
  onSaveRecipe,
  onSaveAndOpenBatch,
  onUseInStudio,
}) => {
  const { currentPalette } = useTheme();
  const { login } = useUser();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [referenceFile, setReferenceFile] = useState<MediaFile | null>(() =>
    editingRecipe?.referenceThumbnailUrl
      ? {
          id: editingRecipe.sourceImageId || `ref_${editingRecipe.id}`,
          url: editingRecipe.referenceThumbnailUrl,
          type: 'image',
          name: editingRecipe.sourceImageLabel || `${editingRecipe.name} Reference`,
        }
      : null
  );

  const [extractionPrompt, setExtractionPrompt] = useState(
    'Extract transferable lighting, tonal curve, exact chromatic palette, saturation, and film surface without copying literal subjects.'
  );
  const [isExtracting, setIsExtracting] = useState(false);
  const [isAnalyzingLocally, setIsAnalyzingLocally] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [extractSourceNote, setExtractSourceNote] = useState<string | null>(null);
  const [opticalAnalysis, setOpticalAnalysis] = useState<LocalOpticalAnalysis | null>(null);
  const [fullArtSpec, setFullArtSpec] = useState<FullArtDirectionSpec | null>(null);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [copiedSpecFormat, setCopiedSpecFormat] = useState<'md' | 'json' | null>(null);

  const [title, setTitle] = useState<string>(editingRecipe?.name || '');
  const [mode, setMode] = useState<'hybrid' | 'photographic' | 'generative'>(
    editingRecipe?.mode || 'hybrid'
  );
  const [scope, setScope] = useState<'this_image' | 'this_zine' | 'visual_signature'>(
    editingRecipe?.applicationScope || 'this_zine'
  );
  const [palette, setPalette] = useState<string[]>(
    editingRecipe?.palette?.length ? editingRecipe.palette : NEUTRAL_CREATOR_PALETTE
  );

  const [extractedAesthetic, setExtractedAesthetic] = useState<ExtractedAesthetic | null>(null);

  const [editorialCommentary, setEditorialCommentary] = useState<string>(
    editingRecipe?.editorialCommentary || editingRecipe?.description || ''
  );

  const [calibration, setCalibration] = useState<TreatmentCalibrationParams>(() =>
    editingRecipe?.calibration
      ? normalizeTreatmentCalibration(editingRecipe.calibration)
      : { ...NEUTRAL_CREATOR_CALIBRATION, hsl: { ...DEFAULT_HSL_CALIBRATION } }
  );

  const [artDirectionSpec, setArtDirectionSpec] = useState<TreatmentArtDirectionSpec>(() =>
    deriveArtDirectionFromRecipe(editingRecipe)
  );
  const [chromaticCalibration, setChromaticCalibration] = useState<ChromaticCalibrationProfile>(() =>
    deriveChromaticCalibrationFromRecipe(
      editingRecipe || {
        palette: NEUTRAL_CREATOR_PALETTE,
        calibration: NEUTRAL_CREATOR_CALIBRATION,
      }
    )
  );
  const [measuredChromaticBaseline, setMeasuredChromaticBaseline] =
    useState<ChromaticCalibrationProfile | null>(null);

  const handleEditableChromaticChange = (next: ChromaticCalibrationProfile) => {
    const normalized = normalizeChromaticCalibration(next);
    setChromaticCalibration(normalized);
    setPalette(normalized.swatches.map((s) => s.hex));
    setCalibration((prev) =>
      normalizeTreatmentCalibration({
        ...prev,
        temperature: kelvinToTemperatureScore(normalized.kelvinEstimate),
        hsl: {
          ...(prev.hsl || DEFAULT_HSL_CALIBRATION),
          shadowTint: normalized.shadowCastHex,
          highlightTint: normalized.highlightCastHex,
        },
      })
    );
  };

  const [positiveInstructions, setPositiveInstructions] = useState<string>(
    editingRecipe?.machineEditSpec?.positiveInstructions ||
      editingRecipe?.generativePrompt ||
      ''
  );
  const [preservationText, setPreservationText] = useState<string>(
    (
      editingRecipe?.machineEditSpec?.preservationConstraints ||
      DEFAULT_PRESERVATION_CONSTRAINTS
    ).join('\n')
  );
  const [negativeText, setNegativeText] = useState<string>(
    (
      editingRecipe?.machineEditSpec?.negativeConstraints ||
      DEFAULT_NEGATIVE_CONSTRAINTS
    ).join('\n')
  );

  const [revisionNote, setRevisionNote] = useState<string>('');
  const [showAdvancedHsl, setShowAdvancedHsl] = useState<boolean>(false);
  const [previewSampleUrl, setPreviewSampleUrl] = useState<string>(REFERENCE_SPECIMENS[1].url);
  const [previewMode, setPreviewMode] = useState<'css' | 'local_render' | 'nano_banana'>('css');
  const [localRenderResult, setLocalRenderResult] = useState<{
    imageUrl: string;
    latencyMs: number;
    width: number;
    height: number;
  } | null>(null);
  const [isRenderingLocal, setIsRenderingLocal] = useState(false);
  const [nanoTestResult, setNanoTestResult] = useState<{
    imageUrl: string;
    model: string;
    latencyMs: number;
  } | null>(null);
  const [isTestingNano, setIsTestingNano] = useState(false);
  const [nanoTestError, setNanoTestError] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [derivativeReceipt, setDerivativeReceipt] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const draftCatalogueCode = useMemo(() => {
    if (editingRecipe?.catalogueCode) return editingRecipe.catalogueCode;
    const existingCount = getLocalTreatmentRecipes(uid).length;
    return formatTreatmentNegativeCode(existingCount + 1);
  }, [editingRecipe?.catalogueCode, uid, savedBanner]);

  // Sync or reset state when editingRecipe changes
  React.useEffect(() => {
    if (!editingRecipe) {
      setTitle('');
      setMode('hybrid');
      setScope('this_zine');
      setPalette(NEUTRAL_CREATOR_PALETTE);
      setEditorialCommentary('');
      setCalibration({ ...NEUTRAL_CREATOR_CALIBRATION, hsl: { ...DEFAULT_HSL_CALIBRATION } });
      setPositiveInstructions('');
      setPreservationText(DEFAULT_PRESERVATION_CONSTRAINTS.join('\n'));
      setNegativeText(DEFAULT_NEGATIVE_CONSTRAINTS.join('\n'));
      setReferenceFile(null);
      setExtractedAesthetic(null);
      setOpticalAnalysis(null);
      setFullArtSpec(null);
      setMeasuredChromaticBaseline(null);
      setArtDirectionSpec(deriveArtDirectionFromRecipe(null));
      setChromaticCalibration(
        deriveChromaticCalibrationFromRecipe({
          palette: NEUTRAL_CREATOR_PALETTE,
          calibration: NEUTRAL_CREATOR_CALIBRATION,
        })
      );
      setRevisionNote('');
      setExtractSourceNote(null);
      setExtractError(null);
      setLocalRenderResult(null);
      setNanoTestResult(null);
      setDerivativeReceipt(null);
      return;
    }
    setTitle(editingRecipe.name);
    setMode(editingRecipe.mode || 'hybrid');
    setScope(editingRecipe.applicationScope || 'this_zine');
    setPalette(editingRecipe.palette?.length ? editingRecipe.palette : NEUTRAL_CREATOR_PALETTE);
    setEditorialCommentary(editingRecipe.editorialCommentary || editingRecipe.description || '');
    const cal = editingRecipe.calibration
      ? normalizeTreatmentCalibration(editingRecipe.calibration)
      : normalizeTreatmentCalibration(editingRecipe.parameters);
    setCalibration(cal);
    setPositiveInstructions(
      editingRecipe.machineEditSpec?.positiveInstructions ||
        editingRecipe.generativePrompt ||
        editingRecipe.modelTransformPrompt ||
        ''
    );
    if (editingRecipe.machineEditSpec?.preservationConstraints) {
      setPreservationText(editingRecipe.machineEditSpec.preservationConstraints.join('\n'));
    }
    if (editingRecipe.machineEditSpec?.negativeConstraints) {
      setNegativeText(editingRecipe.machineEditSpec.negativeConstraints.join('\n'));
    }
    if (editingRecipe.referenceThumbnailUrl) {
      setReferenceFile({
        id: editingRecipe.sourceImageId || `ref_${editingRecipe.id}`,
        url: editingRecipe.referenceThumbnailUrl,
        name: editingRecipe.sourceImageLabel || `${editingRecipe.name} Reference`,
        type: 'image',
      });
    } else {
      setReferenceFile(null);
    }
    setRevisionNote('');
    setArtDirectionSpec(deriveArtDirectionFromRecipe(editingRecipe));
    setChromaticCalibration(deriveChromaticCalibrationFromRecipe(editingRecipe));
    setNanoTestResult(null);
    setDerivativeReceipt(null);
  }, [editingRecipe]);

  const compiledSpec: TreatmentMachineSpec = useMemo(() => {
    return compileTreatmentSpecFromCalibration({
      title: title || 'Untitled Treatment',
      editorialCommentary,
      calibration,
      positiveInstructions,
      preservationConstraints: preservationText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
      negativeConstraints: negativeText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
      artDirectionSpec,
      chromaticCalibration,
    });
  }, [
    title,
    editorialCommentary,
    calibration,
    positiveInstructions,
    preservationText,
    negativeText,
    artDirectionSpec,
    chromaticCalibration,
  ]);

  const cssPreview = useMemo(
    () => computeCalibrationCssPreview(calibration, chromaticCalibration),
    [calibration, chromaticCalibration]
  );

  // Run deterministic pixel-level CIELAB optical & chromatic analysis (zero AI, instant)
  const runLocalOpticalSpecExtraction = React.useCallback(
    async (
      target: MediaFile,
      options?: { preserveExistingCopy?: boolean; silentStatus?: boolean }
    ): Promise<LocalOpticalAnalysis | null> => {
      if (!target?.url) return null;
      setIsAnalyzingLocally(true);
      setExtractError(null);
      try {
        const measured = await analyzeImageSourceLocally(target.url);
        const synthesized = synthesizeLocalTreatmentFromAnalysis(measured, target.name);
        setOpticalAnalysis(measured);
        setFullArtSpec(synthesized.fullSpec);
        setPalette(synthesized.fullSpec.chromaticPalette.orderedHexes);

        const measuredProfile = normalizeChromaticCalibration({
          swatches: synthesized.fullSpec.chromaticPalette.swatches.map((sw, idx) => ({
            id: `meas_${idx}_${sw.hex.slice(1)}`,
            hex: sw.hex,
            label: sw.label,
            role: sw.role,
            percentage: sw.percentage,
          })),
          shadowCastHex: synthesized.fullSpec.chromaticPalette.shadowCastHex,
          highlightCastHex: synthesized.fullSpec.chromaticPalette.highlightCastHex,
          kelvinEstimate: synthesized.fullSpec.chromaticPalette.kelvinEstimate,
          harmonyLabel: synthesized.fullSpec.chromaticPalette.harmony,
          saturationBias: synthesized.fullSpec.chromaticPalette.saturationIndex,
          isCustomEdited: false,
        });
        setMeasuredChromaticBaseline(measuredProfile);

        if (!options?.preserveExistingCopy) {
          setExtractedAesthetic(synthesized.extracted);
          setCalibration(synthesized.calibration);
          setChromaticCalibration(measuredProfile);
          setArtDirectionSpec({
            artDirectionSummary: synthesized.editorialCommentary,
            compositionDirection: `${synthesized.fullSpec.compositionAndEditorial.layoutPacing}. ${synthesized.fullSpec.compositionAndEditorial.dimensionsLabel} (${synthesized.fullSpec.compositionAndEditorial.aspectRatioLabel}).`,
            materialsAndTexture: `${synthesized.fullSpec.opticsAndSurface.filmStockAnalogue} · ${synthesized.fullSpec.opticsAndSurface.paperFinish}`,
            lightingDirection: `${synthesized.fullSpec.lightingAndExposure.lightingCharacter} — ${synthesized.fullSpec.lightingAndExposure.lightDirection} (${synthesized.fullSpec.lightingAndExposure.dynamicRangeStops} EV)`,
            cameraAndFraming: synthesized.fullSpec.compositionAndEditorial.typographyDirection,
            moodAndAtmosphere: synthesized.fullSpec.chromaticPalette.harmony,
            analyzedSourceLabel: target.name,
            analysisOrigin: 'optical',
            updatedAt: Date.now(),
          });
          if (!editingRecipe) {
            setTitle(synthesized.suggestedTitle);
          }
          setEditorialCommentary(synthesized.editorialCommentary);
          if (synthesized.extracted.machineEditSpec) {
            setPositiveInstructions(synthesized.extracted.machineEditSpec.positiveInstructions);
            setPreservationText(
              synthesized.extracted.machineEditSpec.preservationConstraints.join('\n')
            );
            setNegativeText(synthesized.extracted.machineEditSpec.negativeConstraints.join('\n'));
          }
        }
        if (!options?.silentStatus) {
          setExtractSourceNote(
            `CIELAB pixel telemetry verified (${measured.width}×${measured.height}px · ${measured.palette.length} chromatic tokens · ${measured.kelvinEstimate}K ${measured.kelvinLabel}) — ready to apply to Zines.`
          );
        }
        return measured;
      } catch (err: any) {
        if (!options?.silentStatus) {
          setExtractError(
            err?.message || 'Could not decode image pixels for local chromatic analysis.'
          );
        }
        return null;
      } finally {
        setIsAnalyzingLocally(false);
      }
    },
    [editingRecipe]
  );

  // Automatically measure exact pixel palette & optical spec whenever reference image changes
  React.useEffect(() => {
    if (!referenceFile?.url) return;
    void runLocalOpticalSpecExtraction(referenceFile, {
      preserveExistingCopy: Boolean(editingRecipe),
      silentStatus: true,
    });
  }, [referenceFile?.url, referenceFile?.id]);

  // Keep live FullArtDirectionSpec synchronized when the user tweaks title/commentary/calibration
  const liveFullSpec: FullArtDirectionSpec | null = useMemo(() => {
    if (!opticalAnalysis) return fullArtSpec;
    return buildFullArtDirectionSpec(opticalAnalysis, {
      title: title || 'Untitled Treatment',
      sourceLabel: referenceFile?.name || 'Specimen Plate',
      calibration,
      editorialCommentary,
      positiveInstructions,
      preservationConstraints: preservationText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
      negativeConstraints: negativeText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
    });
  }, [
    opticalAnalysis,
    fullArtSpec,
    title,
    referenceFile?.name,
    calibration,
    editorialCommentary,
    positiveInstructions,
    preservationText,
    negativeText,
  ]);

  const handleUploadReference = async (file: File) => {
    setExtractError(null);
    try {
      const safe = await createFirestoreSafeImageDataUrl(file, {
        maxEdge: 1200,
        maxDataUrlChars: 350_000,
      });
      const nextMedia: MediaFile = {
        id: `ref_${Date.now()}`,
        name: file.name,
        type: 'image',
        url: safe.dataUrl,
        data: safe.dataUrl,
        mimeType: safe.mimeType || file.type || 'image/jpeg',
      };
      setReferenceFile(nextMedia);
      setLocalRenderResult(null);
      setNanoTestResult(null);
    } catch (err: any) {
      setExtractError(err?.message || 'Could not process the uploaded reference image.');
    }
  };

  const handleExtractExactLocalSpec = async () => {
    if (!referenceFile) return;
    await runLocalOpticalSpecExtraction(referenceFile, {
      preserveExistingCopy: false,
      silentStatus: false,
    });
  };

  const handleExtractSpec = async () => {
    if (!referenceFile) return;
    setIsExtracting(true);
    setExtractError(null);
    setExtractSourceNote(null);
    // Always capture pixel-exact CIELAB palette first so AI never hallucinates wrong hex values
    const verifiedOptical =
      opticalAnalysis ||
      (await runLocalOpticalSpecExtraction(referenceFile, {
        preserveExistingCopy: true,
        silentStatus: true,
      }));
    try {
      const ext = await extractAestheticFromImage(referenceFile, extractionPrompt);
      const exactPalette = verifiedOptical?.palette?.length
        ? verifiedOptical.palette.map((s) => s.hex)
        : ext.observed?.palette || palette;
      const mergedExtracted: ExtractedAesthetic = {
        ...ext,
        observed: {
          palette: exactPalette,
          contrast: ext.observed?.contrast ?? verifiedOptical?.rmsContrast ?? 50,
          grain: ext.observed?.grain ?? verifiedOptical?.grainEstimate ?? 30,
          exposureBias:
            ext.observed?.exposureBias ??
            (verifiedOptical ? Math.round(((verifiedOptical.meanLuminance - 128) / 128) * 100) : 0),
          colorTemperature: ext.observed?.colorTemperature ?? verifiedOptical?.colorTemperature ?? 0,
          composition:
            ext.observed?.composition ??
            verifiedOptical?.compositionalBalance.framingNote ??
            'Balanced editorial frame',
          lighting:
            ext.observed?.lighting ??
            verifiedOptical?.compositionalBalance.lightDirection ??
            'Diffused directional gallery light',
          texture: ext.observed?.texture ?? [],
        },
      };
      setExtractedAesthetic(mergedExtracted);
      const nextCal = calibrationFromExtractedAesthetic(mergedExtracted);
      setCalibration(nextCal);
      if (exactPalette.length) {
        setPalette(exactPalette);
      }
      if (ext.editableRecipe?.suggestedName && !editingRecipe) {
        setTitle(ext.editableRecipe.suggestedName);
      }
      if (ext.editableRecipe?.suggestedMode) {
        setMode(ext.editableRecipe.suggestedMode);
      }
      if (ext.editorialCommentary) {
        setEditorialCommentary(ext.editorialCommentary);
      }
      setArtDirectionSpec((prev) => ({
        ...prev,
        artDirectionSummary: ext.editorialCommentary || prev.artDirectionSummary,
        compositionDirection: mergedExtracted.observed?.composition || prev.compositionDirection,
        materialsAndTexture:
          mergedExtracted.observed?.texture?.length
            ? mergedExtracted.observed.texture.join(' · ')
            : prev.materialsAndTexture,
        lightingDirection: mergedExtracted.observed?.lighting || prev.lightingDirection,
        moodAndAtmosphere:
          ext.inferred?.atmosphere?.length ? ext.inferred.atmosphere.join(' · ') : prev.moodAndAtmosphere,
        analyzedSourceLabel: referenceFile.name,
        analysisOrigin: 'ai_vision',
        updatedAt: Date.now(),
      }));
      if (ext.machineEditSpec) {
        setPositiveInstructions(ext.machineEditSpec.positiveInstructions);
        setPreservationText(ext.machineEditSpec.preservationConstraints.join('\n'));
        setNegativeText(ext.machineEditSpec.negativeConstraints.join('\n'));
      }
      setExtractSourceNote(
        verifiedOptical
          ? 'AI art-direction enriched and locked to CIELAB pixel-verified chromatic palette.'
          : 'AI art-direction extraction complete — review and calibrate below.'
      );
    } catch (err: any) {
      if (verifiedOptical) {
        await runLocalOpticalSpecExtraction(referenceFile, {
          preserveExistingCopy: false,
          silentStatus: true,
        });
        setExtractSourceNote(
          `AI Vision unavailable (${err?.message || 'quota/network'}) — full chromatic spec synthesized locally from pixel telemetry instead.`
        );
      } else {
        setExtractError(err?.message || 'Unable to extract treatment specification.');
      }
    } finally {
      setIsExtracting(false);
    }
  };

  const handleResetCalibration = () => {
    setCalibration({ ...NEUTRAL_CREATOR_CALIBRATION, hsl: { ...DEFAULT_HSL_CALIBRATION } });
  };

  const buildCurrentDraftRecipe = (): { recipe: TreatmentRecipe; isRevision: boolean } => {
    const activePalette = chromaticCalibration.swatches.map((s) => s.hex);
    const cleanTitle = title.trim() || 'Untitled Treatment';
    if (editingRecipe) {
      const revised = createNewTreatmentRevision(editingRecipe, {
        title: cleanTitle,
        editorialCommentary,
        sourceAnalysis: editorialCommentary,
        editInstructions: positiveInstructions,
        calibration,
        artDirectionSpec,
        chromaticCalibration,
        palette: activePalette,
        machineEditSpec: compiledSpec,
        mode,
        note: revisionNote.trim() || `Updated calibration, art direction & chromatic spec`,
      });
      return { recipe: { ...revised, applicationScope: scope, palette: activePalette }, isRevision: true };
    }
    const existingCount = getLocalTreatmentRecipes(uid).length;
    const created = buildTreatmentRecipeFromExtraction({
      ownerId: uid,
      title: cleanTitle,
      catalogueSequence: existingCount + 1,
      sourceImageId: referenceFile?.id || `custom_${Date.now()}`,
      sourceImageLabel: referenceFile?.name || 'Custom treatment',
      sourceAnalysis: editorialCommentary,
      editInstructions: positiveInstructions,
      editorialCommentary,
      calibration,
      artDirectionSpec,
      chromaticCalibration,
      machineEditSpec: compiledSpec,
      referenceThumbnailUrl: referenceFile?.url,
      palette: activePalette,
      mode,
      applicationScope: scope,
    });
    return { recipe: created, isRevision: false };
  };

  const handleSave = (nextAction: 'cabinet' | 'batch' | 'studio' = 'cabinet') => {
    const { recipe, isRevision } = buildCurrentDraftRecipe();
    onSaveRecipe(recipe, isRevision);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('mimi:meaningful-creation'));
    }
    setSavedBanner(
      isRevision
        ? `Saved Treatment Negative ${recipe.catalogueCode} · "${recipe.name}" v${recipe.version}`
        : `Saved Treatment Negative ${recipe.catalogueCode} · "${recipe.name}" (v1) to Treatment Cabinet`
    );
    setTimeout(() => setSavedBanner(null), 4500);
    if (nextAction === 'batch' && onSaveAndOpenBatch) {
      onSaveAndOpenBatch(recipe);
    } else if (nextAction === 'studio' && onUseInStudio) {
      onUseInStudio(recipe);
    }
  };

  const handleRenderLocalOpticalPreview = async () => {
    setIsRenderingLocal(true);
    setNanoTestError(null);
    try {
      const rendered = await renderTreatedImageLocally({
        imageUrl: previewSampleUrl,
        calibration,
        intensity: 85,
        maxDimension: 1200,
        outputMime: 'image/jpeg',
        quality: 0.9,
      });
      setLocalRenderResult({
        imageUrl: rendered.imageUrl,
        latencyMs: rendered.latencyMs,
        width: rendered.width,
        height: rendered.height,
      });
      setPreviewMode('local_render');
    } catch (err: any) {
      setNanoTestError(err?.message || 'Local optical render failed.');
    } finally {
      setIsRenderingLocal(false);
    }
  };

  const handleApplyNegativeToSecondImage = () => {
    const existingList = getLocalTreatmentRecipes(uid);
    const savedMatch = editingRecipe
      ? existingList.find((r) => r.id === editingRecipe.id)
      : existingList.find(
          (r) => r.name.trim().toLowerCase() === title.trim().toLowerCase()
        );

    let activeNegative: TreatmentRecipe;
    if (savedMatch) {
      activeNegative = savedMatch;
    } else {
      const built = buildCurrentDraftRecipe();
      onSaveRecipe(built.recipe, built.isRevision);
      activeNegative = built.recipe;
    }

    const sourceId = activeNegative.sourceImageId || referenceFile?.id || 'custom_treatment';
    const selectedTarget = REFERENCE_SPECIMENS.find((sp) => sp.url === previewSampleUrl);
    const distinctSpecimen =
      selectedTarget && selectedTarget.id !== sourceId
        ? selectedTarget
        : REFERENCE_SPECIMENS.find((sp) => sp.id !== sourceId) || REFERENCE_SPECIMENS[1];

    if (previewSampleUrl !== distinctSpecimen.url) {
      setPreviewSampleUrl(distinctSpecimen.url);
    }

    const derivative = applyTreatmentNegativeToTargetImage({
      negative: activeNegative,
      ownerId: uid,
      targetImageId: distinctSpecimen.id,
      targetImageLabel: distinctSpecimen.name,
      targetImageUrl: distinctSpecimen.url,
      outputImageUrl:
        previewMode === 'local_render' && localRenderResult && previewSampleUrl === distinctSpecimen.url
          ? localRenderResult.imageUrl
          : nanoTestResult && previewSampleUrl === distinctSpecimen.url
          ? nanoTestResult.imageUrl
          : distinctSpecimen.url,
      intensity: 85,
      modelUsed:
        previewMode === 'local_render' && localRenderResult
          ? 'local-optical-engine'
          : nanoTestResult?.model || 'treatment-negative-calibration',
    });
    saveLocalTreatmentDerivative(uid, derivative);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('mimi:meaningful-creation'));
    }
    setDerivativeReceipt(
      `Recorded derivative ${derivative.catalogueCode} · v${derivative.treatmentVersion} · Source ${derivative.sourceImageId} → Target ${derivative.targetImageId} (${distinctSpecimen.label}) without mutating negative.`
    );
  };

  const handleTestNanoBanana = async () => {
    setIsTestingNano(true);
    setNanoTestError(null);
    try {
      const { recipe } = buildCurrentDraftRecipe();
      const result = await editImageWithTreatmentSpec({
        imageUrl: previewSampleUrl,
        treatment: recipe,
        intensity: 85,
      });
      setNanoTestResult({
        imageUrl: result.imageUrl,
        model: result.model,
        latencyMs: result.latencyMs,
      });
      setPreviewMode('nano_banana');
    } catch (err: any) {
      setNanoTestError(err?.message || 'Nano Banana test edit failed. Try Local Optical Render instead.');
    } finally {
      setIsTestingNano(false);
    }
  };

  const updateCoreSlider = (key: keyof TreatmentCalibrationParams, val: number) => {
    setCalibration((prev) => normalizeTreatmentCalibration({ ...prev, [key]: val }));
  };

  const updateHsl = (key: keyof NonNullable<TreatmentCalibrationParams['hsl']>, val: number | string) => {
    setCalibration((prev) =>
      normalizeTreatmentCalibration({
        ...prev,
        hsl: {
          ...(prev.hsl || DEFAULT_HSL_CALIBRATION),
          [key]: val,
        },
      })
    );
  };

  return (
    <div className="space-y-8">
      {editingRecipe && (
        <div className="rounded-2xl border border-[#0D7A53]/40 bg-[#0D7A53]/10 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#0D7A53]">
              EDITING REVISION · CREATES IMMUTABLE v{(editingRecipe.version || 1) + 1}
            </span>
            <p className="font-serif italic text-sm text-nous-text">
              Prior revisions (v1–v{editingRecipe.version || 1}) remain intact so previously published work keeps its original specification.
            </p>
          </div>
          {onCancelEditRevision && (
            <button
              type="button"
              onClick={onCancelEditRevision}
              className="px-3.5 py-1.5 rounded-xl border border-nous-border bg-nous-surface font-mono text-[10px] uppercase tracking-wider text-nous-text hover:border-nous-text cursor-pointer whitespace-nowrap shrink-0"
            >
              Start Fresh Extraction
            </button>
          )}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN (5 cols): 01 / EXTRACT — Reference Upload & Live Preview */}
        <div className="lg:col-span-5 space-y-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-nous-subtle">
              01 / EXTRACT · REFERENCE IMAGE
            </span>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="font-mono text-[10px] uppercase tracking-wider text-nous-text hover:underline cursor-pointer whitespace-nowrap"
            >
              UPLOAD REFERENCE
            </button>
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Upload visual reference image for treatment extraction"
            className="w-full cursor-pointer rounded-3xl border border-nous-border bg-nous-surface aspect-square flex flex-col items-center justify-center relative overflow-hidden group hover:border-nous-text/50 transition-colors"
          >
            {referenceFile ? (
              <img
                src={referenceFile.url}
                alt={referenceFile.name || 'Visual Treatment Reference'}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="p-6 text-center space-y-3">
                <Upload size={28} className="mx-auto text-nous-subtle" />
                <p className="font-serif italic text-lg text-nous-text">
                  Upload a visual reference that expresses the vibe you want
                </p>
                <p className="font-mono text-[9px] uppercase tracking-widest text-nous-subtle">
                  EXTRACTS LIGHTING, PALETTE, GRAIN &amp; CURVE ONLY
                </p>
              </div>
            )}
            {referenceFile && (
              <span className="absolute bottom-3 right-3 px-3 py-1.5 rounded-full bg-black/75 text-white font-mono text-[9px] uppercase tracking-widest backdrop-blur-sm">
                Replace Reference
              </span>
            )}
          </button>

          {/* Quick built-in specimen switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
              SPECIMENS:
            </span>
            {REFERENCE_SPECIMENS.map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() =>
                  setReferenceFile({
                    id: sp.id,
                    url: sp.url,
                    name: sp.name,
                    type: 'image',
                  })
                }
                className="px-2.5 py-1 rounded-lg border border-nous-border bg-nous-surface font-mono text-[9px] text-nous-text hover:border-nous-text cursor-pointer whitespace-nowrap"
              >
                {sp.label}
              </button>
            ))}
          </div>

          <input
            type="file"
            ref={fileInputRef}
            accept="image/*,.heic,.heif"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleUploadReference(f);
              e.target.value = '';
            }}
            className="hidden"
          />

          <div className="space-y-1.5">
            <label
              htmlFor="extraction-lens-input"
              className="block font-mono text-[10px] uppercase tracking-widest text-nous-subtle"
            >
              Extraction Focus / Art-Direction Lens
            </label>
            <input
              id="extraction-lens-input"
              type="text"
              value={extractionPrompt}
              onChange={(e) => setExtractionPrompt(e.target.value)}
              className="w-full rounded-xl bg-nous-surface border border-nous-border px-3.5 py-2.5 font-serif text-sm text-nous-text focus:outline-none focus:border-nous-text"
            />
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              data-testid="darkroom-extract-local-spec-btn"
              onClick={handleExtractExactLocalSpec}
              disabled={isAnalyzingLocally || !referenceFile}
              className="w-full min-h-[44px] py-3 px-5 rounded-xl text-white font-mono text-[11px] font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-2 hover:opacity-90 transition-opacity disabled:opacity-40 cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: currentPalette.accent }}
            >
              {isAnalyzingLocally ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Aperture size={14} />
              )}
              <span>
                {isAnalyzingLocally
                  ? 'Measuring CIELAB Palette...'
                  : 'Analyze Image Spec (Exact Palette)'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleExtractSpec}
              disabled={isExtracting || !referenceFile}
              className="w-full min-h-[40px] py-2.5 px-4 rounded-xl border border-nous-border bg-nous-surface text-nous-text font-mono text-[10px] font-medium uppercase tracking-[0.16em] flex items-center justify-center gap-2 hover:border-nous-text transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              {isExtracting ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
              <span>
                {isExtracting
                  ? 'Enriching Art Direction...'
                  : 'Optional: Enrich Art Direction with AI'}
              </span>
            </button>
          </div>

          {extractError && (
            <div
              role="alert"
              className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
            >
              <p className="text-xs font-sans text-amber-900 dark:text-amber-200 flex-1 min-w-[180px]">
                {extractError}
              </p>
              {/sign in|auth|token/i.test(extractError) && (
                <button
                  type="button"
                  onClick={() => void login()}
                  className="shrink-0 px-3 py-1.5 rounded-full bg-nous-text text-nous-base font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] hover:opacity-90 transition-opacity cursor-pointer"
                >
                  Sign in with Google
                </button>
              )}
            </div>
          )}
          {extractSourceNote && (
            <p role="status" className="text-xs font-mono text-[#0D7A53]">
              {extractSourceNote}
            </p>
          )}

          {/* Live Preview & Local Optical / Nano Banana Single-Image Test Card */}
          <div className="rounded-3xl border border-nous-border bg-nous-surface p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-nous-border pb-3">
              <div>
                <span className="block font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-nous-text">
                  Treatment Preview &amp; Optical Render
                </span>
                <span className="block font-mono text-[9px] text-nous-subtle">
                  {previewMode === 'local_render' && localRenderResult
                    ? `Local Optical Pixel Render (${localRenderResult.width}×${localRenderResult.height} · ${localRenderResult.latencyMs}ms · Zero AI)`
                    : previewMode === 'nano_banana'
                    ? `Nano Banana Render (${nanoTestResult?.model || 'gemini-nano-banana-2.1'})`
                    : 'Live CSS Calibration Preview'}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPreviewMode('css')}
                  className={`px-2.5 py-1 rounded-lg font-mono text-[9px] uppercase cursor-pointer whitespace-nowrap ${
                    previewMode === 'css'
                      ? 'bg-nous-text text-nous-base font-semibold'
                      : 'border border-nous-border text-nous-subtle'
                  }`}
                >
                  Live CSS
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('local_render')}
                  disabled={!localRenderResult}
                  className={`px-2.5 py-1 rounded-lg font-mono text-[9px] uppercase cursor-pointer whitespace-nowrap disabled:opacity-40 ${
                    previewMode === 'local_render'
                      ? 'bg-[#0D7A53] text-white font-semibold'
                      : 'border border-nous-border text-nous-subtle'
                  }`}
                >
                  Local Plate
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('nano_banana')}
                  disabled={!nanoTestResult}
                  className={`px-2.5 py-1 rounded-lg font-mono text-[9px] uppercase cursor-pointer whitespace-nowrap disabled:opacity-40 ${
                    previewMode === 'nano_banana'
                      ? 'bg-[#0D7A53] text-white font-semibold'
                      : 'border border-nous-border text-nous-subtle'
                  }`}
                >
                  AI Render
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <span className="font-mono text-[9px] uppercase text-nous-subtle block">
                  Original Target
                </span>
                <div className="aspect-square rounded-2xl overflow-hidden border border-nous-border bg-nous-base">
                  <img
                    src={previewSampleUrl}
                    alt="Original target sample"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <span className="font-mono text-[9px] uppercase text-[#0D7A53] block">
                  {previewMode === 'local_render' && localRenderResult
                    ? 'Local Optical Grade'
                    : previewMode === 'nano_banana' && nanoTestResult
                    ? 'AI Rendered Output'
                    : 'Live Calibration'}
                </span>
                <div className="aspect-square rounded-2xl overflow-hidden border border-[#0D7A53]/40 bg-nous-base relative">
                  {previewMode === 'local_render' && localRenderResult ? (
                    <img
                      src={localRenderResult.imageUrl}
                      alt="Locally graded optical test sample"
                      className="w-full h-full object-cover"
                    />
                  ) : previewMode === 'nano_banana' && nanoTestResult ? (
                    <img
                      src={nanoTestResult.imageUrl}
                      alt="Nano Banana treated test sample"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <>
                      <img
                        src={previewSampleUrl}
                        alt="CSS preview approximation"
                        style={{ filter: cssPreview.filter }}
                        className="w-full h-full object-cover transition-all duration-150"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0"
                        style={{
                          opacity: cssPreview.grainOpacity,
                          backgroundImage:
                            'radial-gradient(rgba(255,255,255,0.22) 1px, transparent 0)',
                          backgroundSize: '3px 3px',
                        }}
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-transparent via-white/10 to-white/25"
                        style={{ opacity: cssPreview.highlightOverlayOpacity }}
                      />
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {REFERENCE_SPECIMENS.map((sp) => (
                  <button
                    key={sp.url}
                    type="button"
                    onClick={() => {
                      setPreviewSampleUrl(sp.url);
                      setLocalRenderResult(null);
                      setNanoTestResult(null);
                      setPreviewMode('css');
                    }}
                    className={`px-2 py-1 rounded-lg font-mono text-[9px] border cursor-pointer whitespace-nowrap ${
                      previewSampleUrl === sp.url
                        ? 'border-nous-text text-nous-text font-semibold'
                        : 'border-nous-border text-nous-subtle'
                    }`}
                  >
                    Test on {sp.label.split(' ')[0]}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleRenderLocalOpticalPreview}
                  disabled={isRenderingLocal}
                  className="px-3.5 py-2 rounded-xl bg-nous-text text-nous-base font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  {isRenderingLocal ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <Aperture size={12} />
                  )}
                  <span>{isRenderingLocal ? 'Grading...' : 'Render Local Plate'}</span>
                </button>
                <button
                  type="button"
                  data-testid="apply-negative-second-image-btn"
                  onClick={handleApplyNegativeToSecondImage}
                  className="px-3.5 py-2 rounded-xl border border-[#0D7A53] text-[#0D7A53] hover:bg-[#0D7A53]/10 font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Layers size={12} />
                  <span>Record Derivative</span>
                </button>
                <button
                  type="button"
                  onClick={handleTestNanoBanana}
                  disabled={isTestingNano}
                  className="px-3 py-2 rounded-xl border border-nous-border text-nous-text hover:border-nous-text font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  {isTestingNano ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <Sparkles size={12} />
                  )}
                  <span>{isTestingNano ? 'Testing...' : 'AI Test'}</span>
                </button>
              </div>
            </div>

            {derivativeReceipt && (
              <p
                role="status"
                data-testid="treatment-negative-derivative-receipt"
                className="font-mono text-[10px] tabular-nums text-[#0D7A53] pt-2 border-t border-nous-border"
              >
                {derivativeReceipt}
              </p>
            )}

            {nanoTestError && (
              <div
                role="alert"
                className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
              >
                <p className="text-[11px] font-sans text-amber-900 dark:text-amber-200 flex-1 min-w-[180px]">
                  {nanoTestError}
                </p>
                {/sign in|auth|token/i.test(nanoTestError) && (
                  <button
                    type="button"
                    onClick={() => void login()}
                    className="shrink-0 px-3 py-1.5 rounded-full bg-nous-text text-nous-base font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    Sign in with Google
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (7 cols): Extracted Spec + 02 / REFINE Calibration + Save */}
        <div className="lg:col-span-7 space-y-6">
          {/* Card 1: Extracted Visual Language + Two Outputs */}
          <div className="rounded-3xl border border-nous-border bg-nous-surface p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-nous-border pb-4">
              <div>
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-nous-text block">
                  01. Treatment Negative &amp; Nano Banana Spec
                </span>
                <span className="font-mono text-[10px] tabular-nums text-nous-subtle">
                  {draftCatalogueCode} · v{editingRecipe ? (editingRecipe.version || 1) + 1 : 1} · Source: {referenceFile?.name || 'Custom treatment'} · No Subject Copy
                </span>
              </div>
            </div>

            {/* Full Chromatic Palette & Art-Direction Spec Sheet (CIELAB Verified) */}
            <div data-testid="darkroom-chromatic-spec-sheet" className="space-y-5">
              {liveFullSpec && liveFullSpec.chromaticPalette.swatches.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-nous-subtle">
                    <span className="text-nous-text font-semibold uppercase tracking-[0.16em]">
                      Measured Telemetry
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{chromaticCalibration.harmonyLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {chromaticCalibration.kelvinEstimate}K
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(liveFullSpec.zineReplicationSpec.formattedMarkdown);
                        setCopiedSpecFormat('md');
                        setTimeout(() => setCopiedSpecFormat(null), 2000);
                      }}
                      className="font-mono text-[10px] text-nous-subtle hover:text-nous-text inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      {copiedSpecFormat === 'md' ? <Check size={11} /> : <Copy size={11} />}
                      <span>{copiedSpecFormat === 'md' ? 'Copied Spec' : 'Copy Spec'}</span>
                    </button>
                    <span className="text-nous-border" aria-hidden="true">/</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(liveFullSpec.zineReplicationSpec.jsonSpec);
                        setCopiedSpecFormat('json');
                        setTimeout(() => setCopiedSpecFormat(null), 2000);
                      }}
                      className="font-mono text-[10px] text-nous-subtle hover:text-nous-text inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      {copiedSpecFormat === 'json' ? <Check size={11} /> : <Copy size={11} />}
                      <span>{copiedSpecFormat === 'json' ? 'Copied JSON' : 'JSON'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Always-editable Chromatic Calibration Workbench */}
              <DarkroomDirectionAndChromaticEditor
                sections={['chromatic']}
                activeImageUrl={referenceFile?.url}
                activeImageLabel={referenceFile?.name}
                artDirection={artDirectionSpec}
                onArtDirectionChange={setArtDirectionSpec}
                chromatic={chromaticCalibration}
                onChromaticChange={handleEditableChromaticChange}
                measuredChromaticBaseline={measuredChromaticBaseline}
              />

              {/* Editable Art Direction · Composition · Materials · Lighting Analyzer & Input Area */}
              <DarkroomDirectionAndChromaticEditor
                sections={['artDirection']}
                activeImageUrl={referenceFile?.url}
                activeImageLabel={referenceFile?.name}
                artDirection={artDirectionSpec}
                onArtDirectionChange={setArtDirectionSpec}
                chromatic={chromaticCalibration}
                onChromaticChange={handleEditableChromaticChange}
                onApplySuggestedPalette={(hexes) => {
                  const next = normalizeChromaticCalibration(
                    {
                      ...chromaticCalibration,
                      swatches: hexes.slice(0, 6).map((hex, i) => ({
                        id: `ai_sw_${i}_${Date.now().toString(36)}`,
                        hex,
                        label: `AI Tone ${i + 1}`,
                        role: i === 0 ? 'shadow' : i === hexes.length - 1 ? 'highlight' : 'midtone',
                        percentage: Math.max(10, Math.round(100 / Math.min(6, hexes.length))),
                      })),
                      isCustomEdited: true,
                    },
                    hexes,
                    calibration.temperature
                  );
                  handleEditableChromaticChange(next);
                }}
              />

              {/* Measured Optical Telemetry Reference (Histogram & Stock Readout) */}
              {liveFullSpec && opticalAnalysis && (
                <div className="grid sm:grid-cols-3 gap-4 pt-3 border-t border-nous-border text-xs">
                  {/* Column 1: Lighting & Histogram */}
                  <div className="space-y-2">
                    <span className="font-mono text-[10px] font-semibold text-nous-text block">
                      Measured Luminance Histogram
                    </span>
                    <div
                      className="h-10 flex items-end gap-[2px] pt-1"
                      aria-label="16-bin luminance histogram"
                    >
                      {opticalAnalysis.histogram16.map((val, idx) => (
                        <div
                          key={idx}
                          className="flex-1 rounded-t-xs bg-nous-text/70"
                          style={{ height: `${Math.max(6, val)}%` }}
                        />
                      ))}
                    </div>
                    <p className="font-mono text-[10px] text-nous-subtle tabular-nums">
                      {liveFullSpec.lightingAndExposure.lightDirection} · {liveFullSpec.lightingAndExposure.dynamicRangeStops} EV · S {liveFullSpec.lightingAndExposure.zones.shadowsPct}% / M {liveFullSpec.lightingAndExposure.zones.midtonesPct}% / H {liveFullSpec.lightingAndExposure.zones.highlightsPct}%
                    </p>
                  </div>

                  {/* Column 2: Optics & Emulsion */}
                  <div className="space-y-2">
                    <span className="font-mono text-[10px] font-semibold text-nous-text block">
                      Measured Optics &amp; Emulsion
                    </span>
                    <p className="font-serif italic text-nous-text leading-snug">
                      {liveFullSpec.opticsAndSurface.filmStockAnalogue}
                    </p>
                    <p className="font-mono text-[10px] text-nous-subtle tabular-nums">
                      Grain {liveFullSpec.opticsAndSurface.grainEstimate} · Acutance {liveFullSpec.opticsAndSurface.sharpnessIndex} · Vignette {liveFullSpec.opticsAndSurface.vignetteEstimate}
                    </p>
                  </div>

                  {/* Column 3: Measured Geometry */}
                  <div className="space-y-2">
                    <span className="font-mono text-[10px] font-semibold text-nous-text block">
                      Measured Plate Geometry
                    </span>
                    <p className="font-serif italic text-nous-text leading-snug">
                      {liveFullSpec.compositionAndEditorial.layoutPacing}
                    </p>
                    <p className="font-mono text-[10px] text-nous-subtle tabular-nums">
                      {liveFullSpec.compositionAndEditorial.dimensionsLabel} · {liveFullSpec.compositionAndEditorial.aspectRatioLabel}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Editable Title + Mode + Scope */}
            <div className="grid sm:grid-cols-12 gap-4">
              <div className="sm:col-span-6 space-y-1.5">
                <label
                  htmlFor="treatment-title-input"
                  className="block font-mono text-[10px] uppercase tracking-widest text-nous-subtle"
                >
                  Treatment Title
                </label>
                <input
                  id="treatment-title-input"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Soft Silver Print"
                  className="w-full rounded-xl bg-nous-base border border-nous-border px-3.5 py-2.5 font-serif italic text-lg text-nous-text focus:outline-none focus:border-nous-text"
                />
              </div>

              <div className="sm:col-span-3 space-y-1.5">
                <label
                  htmlFor="treatment-mode-select"
                  className="block font-mono text-[10px] uppercase tracking-widest text-nous-subtle"
                >
                  Mode
                </label>
                <select
                  id="treatment-mode-select"
                  value={mode}
                  onChange={(e) => setMode(e.target.value as any)}
                  className="w-full rounded-xl bg-nous-base border border-nous-border px-3 py-2.5 font-mono text-xs text-nous-text"
                >
                  <option value="hybrid">Hybrid</option>
                  <option value="photographic">Photographic</option>
                  <option value="generative">Generative</option>
                </select>
              </div>

              <div className="sm:col-span-3 space-y-1.5">
                <label
                  htmlFor="treatment-scope-select"
                  className="block font-mono text-[10px] uppercase tracking-widest text-nous-subtle"
                >
                  Default Scope
                </label>
                <select
                  id="treatment-scope-select"
                  value={scope}
                  onChange={(e) => setScope(e.target.value as any)}
                  className="w-full rounded-xl bg-nous-base border border-nous-border px-3 py-2.5 font-mono text-xs text-nous-text"
                >
                  <option value="this_zine">This Zine</option>
                  <option value="this_image">Single Image</option>
                  <option value="visual_signature">All Zines</option>
                </select>
              </div>
            </div>

            {/* Output A: Human-Readable Editorial Commentary */}
            <div className="space-y-1.5">
              <label
                htmlFor="editorial-commentary-textarea"
                className="block font-mono text-[10px] uppercase tracking-widest text-nous-text font-semibold"
              >
                A. Human-Readable Editorial Commentary (Art-Director Description)
              </label>
              <textarea
                id="editorial-commentary-textarea"
                rows={3}
                value={editorialCommentary}
                onChange={(e) => setEditorialCommentary(e.target.value)}
                className="w-full rounded-2xl bg-nous-base border border-nous-border p-3.5 font-serif italic text-sm text-nous-text focus:outline-none focus:border-nous-text leading-relaxed"
              />
            </div>

            {/* Output B: Machine-Readable Editing Specification */}
            <div className="space-y-4 pt-2 border-t border-nous-border">
              <span className="block font-mono text-[10px] uppercase tracking-widest text-nous-text font-semibold">
                B. Machine-Readable Nano Banana Editing Specification
              </span>

              <div className="space-y-1.5">
                <label
                  htmlFor="machine-positive-textarea"
                  className="block font-mono text-[9px] uppercase tracking-widest text-nous-subtle"
                >
                  Positive Editing Instructions
                </label>
                <textarea
                  id="machine-positive-textarea"
                  rows={2}
                  value={positiveInstructions}
                  onChange={(e) => setPositiveInstructions(e.target.value)}
                  className="w-full rounded-xl bg-nous-base border border-nous-border p-3 font-mono text-xs text-nous-text focus:outline-none focus:border-nous-text"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="machine-preservation-textarea"
                    className="block font-mono text-[9px] uppercase tracking-widest text-nous-subtle"
                  >
                    Preservation Constraints (one per line)
                  </label>
                  <textarea
                    id="machine-preservation-textarea"
                    rows={3}
                    value={preservationText}
                    onChange={(e) => setPreservationText(e.target.value)}
                    className="w-full rounded-xl bg-nous-base border border-nous-border p-3 font-mono text-[11px] text-nous-text focus:outline-none focus:border-nous-text"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="machine-negative-textarea"
                    className="block font-mono text-[9px] uppercase tracking-widest text-nous-subtle"
                  >
                    Negative Constraints (one per line)
                  </label>
                  <textarea
                    id="machine-negative-textarea"
                    rows={3}
                    value={negativeText}
                    onChange={(e) => setNegativeText(e.target.value)}
                    className="w-full rounded-xl bg-nous-base border border-nous-border p-3 font-mono text-[11px] text-nous-text focus:outline-none focus:border-nous-text"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: 02 / REFINE — Calibration Panel (Sliders recompile Nano Banana Prompt) */}
          <div className="rounded-3xl border border-nous-border bg-nous-surface p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-nous-border pb-4">
              <div className="flex items-center gap-2">
                <Sliders size={15} className="text-[#0D7A53]" />
                <div>
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-nous-text block">
                    02 / REFINE · TREATMENT CALIBRATION
                  </span>
                  <span className="font-mono text-[9px] text-nous-subtle">
                    Sliders dynamically recompile the Nano Banana prompt specification
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleResetCalibration}
                className="px-3 py-1.5 rounded-xl border border-nous-border font-mono text-[9px] uppercase tracking-wider text-nous-subtle hover:text-nous-text flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw size={11} />
                <span>Reset Calibration</span>
              </button>
            </div>

            {/* 6 Core Calibration Sliders */}
            <div className="grid sm:grid-cols-2 gap-5">
              {[
                { key: 'grain' as const, label: 'Grain', value: calibration.grain },
                { key: 'contrast' as const, label: 'Contrast', value: calibration.contrast },
                { key: 'brightness' as const, label: 'Brightness', value: calibration.brightness },
                { key: 'saturation' as const, label: 'Saturation', value: calibration.saturation },
                { key: 'temperature' as const, label: 'Temperature (Cool ↔ Warm)', value: calibration.temperature },
                { key: 'highlightSoftness' as const, label: 'Highlight Softness', value: calibration.highlightSoftness },
              ].map((slider) => (
                <div key={slider.key} className="space-y-1.5">
                  <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider">
                    <label htmlFor={`calib-${slider.key}`} className="text-nous-subtle">
                      {slider.label}
                    </label>
                    <span className="text-nous-text font-semibold tabular-nums">
                      {slider.value} / 100
                    </span>
                  </div>
                  <input
                    id={`calib-${slider.key}`}
                    type="range"
                    min={0}
                    max={100}
                    value={slider.value}
                    onChange={(e) => updateCoreSlider(slider.key, Number(e.target.value))}
                    className="w-full cursor-pointer"
                    style={{ accentColor: currentPalette.accent }}
                  />
                </div>
              ))}
            </div>

            {/* Progressive Disclosure: Advanced HSL & Split-Tone Controls */}
            <div className="rounded-2xl border border-nous-border bg-nous-base/50 p-4 space-y-4">
              <button
                type="button"
                aria-expanded={showAdvancedHsl}
                onClick={() => setShowAdvancedHsl((prev) => !prev)}
                className="w-full flex items-center justify-between font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-nous-text cursor-pointer"
              >
                <span>Advanced HSL &amp; Split-Tone Calibration</span>
                {showAdvancedHsl ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>

              {showAdvancedHsl && (
                <div className="space-y-4 pt-2 border-t border-nous-border">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <div className="flex justify-between font-mono text-[9px] uppercase text-nous-subtle">
                        <label htmlFor="hsl-hue">Hue Shift (-180°..+180°)</label>
                        <span className="text-nous-text">{calibration.hsl?.hueShift ?? 0}°</span>
                      </div>
                      <input
                        id="hsl-hue"
                        type="range"
                        min={-180}
                        max={180}
                        value={calibration.hsl?.hueShift ?? 0}
                        onChange={(e) => updateHsl('hueShift', Number(e.target.value))}
                        className="w-full cursor-pointer"
                        style={{ accentColor: currentPalette.accent }}
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between font-mono text-[9px] uppercase text-nous-subtle">
                        <label htmlFor="hsl-sat">HSL Saturation Target</label>
                        <span className="text-nous-text">{calibration.hsl?.saturationShift ?? 50}/100</span>
                      </div>
                      <input
                        id="hsl-sat"
                        type="range"
                        min={0}
                        max={100}
                        value={calibration.hsl?.saturationShift ?? 50}
                        onChange={(e) => updateHsl('saturationShift', Number(e.target.value))}
                        className="w-full cursor-pointer"
                        style={{ accentColor: currentPalette.accent }}
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between font-mono text-[9px] uppercase text-nous-subtle">
                        <label htmlFor="hsl-lum">HSL Luminance Target</label>
                        <span className="text-nous-text">{calibration.hsl?.luminanceShift ?? 50}/100</span>
                      </div>
                      <input
                        id="hsl-lum"
                        type="range"
                        min={0}
                        max={100}
                        value={calibration.hsl?.luminanceShift ?? 50}
                        onChange={(e) => updateHsl('luminanceShift', Number(e.target.value))}
                        className="w-full cursor-pointer"
                        style={{ accentColor: currentPalette.accent }}
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between font-mono text-[9px] uppercase text-nous-subtle">
                        <label htmlFor="hsl-shadow">Shadow Compression Depth</label>
                        <span className="text-nous-text">{calibration.hsl?.shadowDepth ?? 50}/100</span>
                      </div>
                      <input
                        id="hsl-shadow"
                        type="range"
                        min={0}
                        max={100}
                        value={calibration.hsl?.shadowDepth ?? 50}
                        onChange={(e) => updateHsl('shadowDepth', Number(e.target.value))}
                        className="w-full cursor-pointer"
                        style={{ accentColor: currentPalette.accent }}
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="hsl-shadow-tint"
                        className="block font-mono text-[9px] uppercase text-nous-subtle mb-1"
                      >
                        Shadow Tint Directive
                      </label>
                      <input
                        id="hsl-shadow-tint"
                        type="text"
                        value={calibration.hsl?.shadowTint || ''}
                        onChange={(e) => updateHsl('shadowTint', e.target.value)}
                        className="w-full rounded-lg bg-nous-surface border border-nous-border px-3 py-1.5 font-mono text-xs text-nous-text"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="hsl-highlight-tint"
                        className="block font-mono text-[9px] uppercase text-nous-subtle mb-1"
                      >
                        Highlight Tint Directive
                      </label>
                      <input
                        id="hsl-highlight-tint"
                        type="text"
                        value={calibration.hsl?.highlightTint || ''}
                        onChange={(e) => updateHsl('highlightTint', e.target.value)}
                        className="w-full rounded-lg bg-nous-surface border border-nous-border px-3 py-1.5 font-mono text-xs text-nous-text"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Live Compiled Nano Banana Specification Preview */}
            <div className="rounded-2xl border border-nous-border bg-nous-base p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.2em] text-[#0D7A53] flex items-center gap-1.5">
                  <ShieldCheck size={12} />
                  <span>COMPILED NANO BANANA PROMPT SPECIFICATION (LIVE)</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(compiledSpec.compiledPrompt);
                    setCopiedPrompt(true);
                    setTimeout(() => setCopiedPrompt(false), 2000);
                  }}
                  className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle hover:text-nous-text flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  {copiedPrompt ? <Check size={11} /> : <Copy size={11} />}
                  <span>{copiedPrompt ? 'Copied' : 'Copy Spec'}</span>
                </button>
              </div>
              <pre
                data-testid="compiled-nano-banana-spec"
                className="font-mono text-[10px] text-nous-text whitespace-pre-wrap leading-relaxed max-h-44 overflow-y-auto"
              >
                {compiledSpec.compiledPrompt}
              </pre>
            </div>

            {editingRecipe && (
              <div className="space-y-1">
                <label
                  htmlFor="revision-note-input"
                  className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle"
                >
                  Revision Note (optional)
                </label>
                <input
                  id="revision-note-input"
                  type="text"
                  value={revisionNote}
                  onChange={(e) => setRevisionNote(e.target.value)}
                  placeholder="e.g. Increased grain for nocturnal grain consistency"
                  className="w-full rounded-xl bg-nous-base border border-nous-border px-3 py-2 font-mono text-xs text-nous-text"
                />
              </div>
            )}

            {/* Save & Apply Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              {onUseInStudio && (
                <button
                  type="button"
                  data-testid="darkroom-apply-spec-to-zine-btn"
                  onClick={() => handleSave('studio')}
                  className="flex-1 min-w-[220px] min-h-[44px] py-3 px-5 rounded-xl text-white font-mono text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                  style={{ backgroundColor: currentPalette.accent }}
                >
                  <span>Apply Spec to Zine Studio</span>
                  <ArrowRight size={14} />
                </button>
              )}

              <button
                type="button"
                onClick={() => handleSave('cabinet')}
                className={`${
                  onUseInStudio
                    ? 'py-3 px-5 rounded-xl border border-nous-border bg-nous-base text-nous-text hover:border-nous-text'
                    : 'flex-1 min-w-[200px] py-3.5 px-5 rounded-xl text-white'
                } min-h-[44px] font-mono text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap`}
                style={!onUseInStudio ? { backgroundColor: currentPalette.accent } : undefined}
              >
                <Plus size={14} />
                <span>
                  {editingRecipe
                    ? `Save Revision (v${(editingRecipe.version || 1) + 1})`
                    : 'Save to Cabinet'}
                </span>
              </button>

              {onSaveAndOpenBatch && (
                <button
                  type="button"
                  onClick={() => handleSave('batch')}
                  className="min-h-[44px] py-3 px-5 rounded-xl bg-nous-text text-nous-base font-mono text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                >
                  <Layers size={14} />
                  <span>Apply in Batch</span>
                </button>
              )}
            </div>

            {savedBanner && (
              <div
                role="status"
                className="p-3 rounded-xl bg-[#0D7A53]/12 border border-[#0D7A53]/40 font-mono text-xs text-[#0D7A53] flex items-center gap-2"
              >
                <Check size={14} />
                <span>{savedBanner}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
