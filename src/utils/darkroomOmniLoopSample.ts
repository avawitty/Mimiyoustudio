import {
  PocketItem,
  TreatmentCalibrationParams,
  TreatmentRecipe,
} from '../types';
import { saveCompletePocketItem } from '../services/workspaceRecords';
import { renderTreatedImageLocally } from './darkroomOpticalEngine';
import {
  compileTreatmentSpecFromCalibration,
  normalizeChromaticCalibration,
  normalizeTreatmentCalibration,
} from './treatmentCompiler';

export const OMNI_LOOP_SAMPLE = {
  collectionTitle: 'Omni Loop · First Fitting',
  collectionSubtitle: 'Violet cathedral look tested across architectural couture, chrome studio, and porcelain portrait.',
  leadGown: {
    url: '/assets/aistudio/IMG_8399_2f0b1963.png',
    name: 'Omni Loop Ivory Gown.png',
    caption: 'Ivory loop gown in sunlit concrete hall',
  },
  cathedralReference: {
    url: '/assets/aistudio/IMG_8121_ae4ff737.png',
    name: 'Violet Cathedral Silhouette.png',
    caption: 'Violet cathedral backlight and deep stone shadows',
  },
  batchFrame2ChromeChair: {
    url: '/assets/aistudio/IMG_8404_bb816d6c.png',
    name: 'Seated Chrome Chair.png',
    caption: 'Seated model in chrome chair against white field',
  },
  batchFrame3DollPortrait: {
    url: '/assets/aistudio/IMG_1857_42cc1508.jpeg',
    name: 'Porcelain Portrait Study.jpeg',
    caption: 'Warm porcelain portrait study',
  },
  cabinetCollectionCover: {
    url: '/assets/aistudio/Neutral_Modern_Quotes_Your_Story__1080_x_1080_px__-_9_65e0e2f2.png',
    name: 'Omni Loop Collection Sleeve.png',
    caption: 'Exploded garment and joint diagram',
  },
  emptyStateToile: {
    url: '/assets/aistudio/Neutral_Modern_Quotes_Your_Story__1080_x_1080_px__-_12_0ed8849d.png',
    name: 'Pale Pink Toile Detail.png',
    caption: 'Eye and loose thread detail on pale pink toile',
  },
} as const;

export interface DarkroomSampleBatchSeed {
  id: string;
  name: string;
  originalUrl: string;
}

export function createOmniLoopSampleBatchSeeds(): DarkroomSampleBatchSeed[] {
  return [
    {
      id: 'omni_loop_frame_1',
      name: OMNI_LOOP_SAMPLE.leadGown.name,
      originalUrl: OMNI_LOOP_SAMPLE.leadGown.url,
    },
    {
      id: 'omni_loop_frame_2',
      name: OMNI_LOOP_SAMPLE.batchFrame2ChromeChair.name,
      originalUrl: OMNI_LOOP_SAMPLE.batchFrame2ChromeChair.url,
    },
    {
      id: 'omni_loop_frame_3',
      name: OMNI_LOOP_SAMPLE.batchFrame3DollPortrait.name,
      originalUrl: OMNI_LOOP_SAMPLE.batchFrame3DollPortrait.url,
    },
  ];
}

export function buildOmniLoopSampleCalibration(): TreatmentCalibrationParams {
  return normalizeTreatmentCalibration({
    grain: 26,
    contrast: 56,
    brightness: 49,
    saturation: 38,
    temperature: 34,
    highlightSoftness: 74,
    glow: 36,
    cyanToning: 28,
    hsl: {
      hueShift: -4,
      saturationShift: 44,
      luminanceShift: 49,
      shadowDepth: 64,
      highlightRollOff: 76,
      shadowTint: 'deep plum-slate',
      highlightTint: 'pale lavender mist',
    },
  });
}

export function buildOmniLoopSampleChromatic() {
  return normalizeChromaticCalibration(
    {
      swatches: [
        { id: 'omni_sw_1', hex: '#18141E', label: 'Cathedral Stone', role: 'shadow', percentage: 30 },
        { id: 'omni_sw_2', hex: '#3D314B', label: 'Violet Vault', role: 'ground', percentage: 22 },
        { id: 'omni_sw_3', hex: '#7A688A', label: 'Dusty Lilac', role: 'midtone', percentage: 18 },
        { id: 'omni_sw_4', hex: '#C6BCD0', label: 'Silvered Mist', role: 'surface', percentage: 16 },
        { id: 'omni_sw_5', hex: '#EFEBF4', label: 'Backlit Veil', role: 'highlight', percentage: 14 },
      ],
      shadowCastHex: '#18141E',
      highlightCastHex: '#EFEBF4',
      kelvinEstimate: 6750,
      harmonyLabel: 'Cool Violet Chiaroscuro',
      saturationBias: 38,
    },
    ['#18141E', '#3D314B', '#7A688A', '#C6BCD0', '#EFEBF4'],
    34
  );
}

export function buildOmniLoopSampleDraftRecipe(ownerId: string): TreatmentRecipe {
  const now = Date.now();
  const calibration = buildOmniLoopSampleCalibration();
  const chromatic = buildOmniLoopSampleChromatic();
  const title = 'Omni Loop · Cathedral Veil';
  const note =
    'Cool lavender-slate shadows with lifted, soft-rolled highlights and fine silver grain. Holds pale ivory fabric detail while anchoring dark stone architecture.';
  const spec = compileTreatmentSpecFromCalibration({
    title,
    editorialCommentary: note,
    calibration,
    positiveInstructions:
      'Apply cool violet-slate shadow toning, gentle highlight roll-off, restrained saturation, and fine matte film grain while preserving exact subject identity and garment geometry.',
    chromaticCalibration: chromatic,
  });

  return {
    id: `sample_omni_loop_${now}`,
    negativeId: `neg_omni_loop_${now}`,
    catalogueCode: 'TN-101',
    ownerId,
    name: title,
    title,
    starTag: '*omni-loop-cathedral-veil',
    mode: 'hybrid',
    version: 1,
    treatmentVersion: 1,
    status: 'approved',
    createdAt: now,
    updatedAt: now,
    description: note,
    editorialCommentary: note,
    sourceAnalysis: note,
    editInstructions: spec.positiveInstructions,
    referenceThumbnailUrl: OMNI_LOOP_SAMPLE.cathedralReference.url,
    palette: chromatic.swatches.map((s) => s.hex),
    calibration,
    chromaticCalibration: chromatic,
    machineEditSpec: spec,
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
    generativePrompt: spec.positiveInstructions,
    negativePrompt: spec.negativeConstraints.join('; '),
    modelTransformPrompt: spec.compiledPrompt,
    preserveSubject: true,
    preserveComposition: true,
  };
}

const LAST_ACTIVE_TREATMENT_PREFIX = 'mimi_darkroom_last_active_treatment_';

export function getLastActiveDarkroomTreatmentId(uid: string): string | null {
  if (typeof window === 'undefined' || !uid) return null;
  try {
    return localStorage.getItem(`${LAST_ACTIVE_TREATMENT_PREFIX}${uid}`);
  } catch {
    return null;
  }
}

export function setLastActiveDarkroomTreatmentId(uid: string, recipeId: string | null): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    const key = `${LAST_ACTIVE_TREATMENT_PREFIX}${uid}`;
    if (!recipeId) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, recipeId);
    }
  } catch {
    // ignore quota errors
  }
}

export async function renderOpticalGradeDataUrl(params: {
  imageUrl: string;
  calibration: Partial<TreatmentCalibrationParams>;
  intensity?: number;
  maxDimension?: number;
  outputMime?: 'image/png' | 'image/jpeg' | 'image/webp';
}): Promise<string> {
  const rendered = await renderTreatedImageLocally({
    imageUrl: params.imageUrl,
    calibration: params.calibration,
    intensity: params.intensity ?? 100,
    maxDimension: params.maxDimension ?? 1600,
    outputMime: params.outputMime ?? 'image/png',
    quality: 0.92,
  });
  return rendered.imageUrl;
}

export async function saveGradedPhotoToPocket(params: {
  uid: string;
  imageUrl: string;
  photoName: string;
  treatmentName: string;
  catalogueCode?: string;
  note?: string;
  palette?: string[];
  method?: 'optical' | 'ai';
}): Promise<PocketItem> {
  const now = Date.now();
  const cleanPhotoName = params.photoName.replace(/\.[^.]+$/, '');
  const item: PocketItem = {
    id: `pocket_darkroom_photo_${now}_${Math.random().toString(36).slice(2, 6)}`,
    userId: params.uid,
    source: 'darkroom_graded_photo',
    type: 'image',
    savedAt: now,
    content: {
      imageUrl: params.imageUrl,
      fileName: `${cleanPhotoName} · ${params.treatmentName}`,
      textExcerpt:
        params.note ||
        `Graded with ${params.treatmentName}${params.catalogueCode ? ` (${params.catalogueCode})` : ''} via ${
          params.method === 'ai' ? 'AI grade' : 'Optical grade'
        }.`,
      prompt: `${cleanPhotoName} — ${params.treatmentName}`,
      colors: params.palette || [],
      sourceChamber: 'darkroom',
      tags: [
        'darkroom',
        'graded-photo',
        params.treatmentName.toLowerCase().replace(/\s+/g, '-'),
        ...(params.catalogueCode ? [params.catalogueCode.toLowerCase()] : []),
      ],
    },
  };

  await saveCompletePocketItem(params.uid, item);
  return item;
}

export async function saveLookToPocket(params: {
  uid: string;
  recipe: TreatmentRecipe;
  previewImageUrl?: string | null;
}): Promise<PocketItem> {
  const now = Date.now();
  const preview = params.previewImageUrl || params.recipe.referenceThumbnailUrl || '';
  const summaryNote =
    params.recipe.editorialCommentary ||
    params.recipe.description ||
    'Saved Darkroom look recipe.';

  const item: PocketItem = {
    id: `pocket_darkroom_look_${params.recipe.id}_${now}`,
    userId: params.uid,
    source: 'darkroom_look_recipe',
    type: 'palette',
    savedAt: now,
    content: {
      imageUrl: preview || undefined,
      fileName: `Look · ${params.recipe.name}`,
      textExcerpt: summaryNote,
      colorTheory: summaryNote,
      colors: params.recipe.palette || [],
      sourceChamber: 'darkroom',
      tags: [
        'darkroom',
        'look-recipe',
        params.recipe.name.toLowerCase().replace(/\s+/g, '-'),
        ...(params.recipe.catalogueCode ? [params.recipe.catalogueCode.toLowerCase()] : []),
      ],
    },
  };

  await saveCompletePocketItem(params.uid, item);
  return item;
}
