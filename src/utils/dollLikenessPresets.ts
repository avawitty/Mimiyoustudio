import type {
  DollClothingTone,
  DollFinish,
  DollRecord,
  MimiCharacter,
  SimulationIntensity,
} from '../types';
import { normalizeDollRecordForPassport } from './dollPassport';
import { normalizeLikenessUsagePolicy } from './likenessUsage';

export type DollPresetCategory =
  | 'All'
  | 'New Wave 60s'
  | '35mm Archival'
  | 'Neo-Noir 90s'
  | 'Contemporary'
  | 'Porcelain Classical'
  | 'Ethereal Muse'
  | 'High Couture'
  | 'Sculptural BJD';

export const PRESET_CATEGORIES: DollPresetCategory[] = [
  'All',
  'New Wave 60s',
  '35mm Archival',
  'Neo-Noir 90s',
  'Contemporary',
  'Porcelain Classical',
  'Ethereal Muse',
  'High Couture',
  'Sculptural BJD',
];

export interface DollLikenessPreset {
  id: string;
  label: string;
  summary: string;
  categories: Exclude<DollPresetCategory, 'All'>[];
  likenessDescription: string;
  appearanceTraits: string[];
  finish: DollFinish;
  clothingTone: DollClothingTone;
  simulationIntensity: SimulationIntensity;
  consistencyStrength: number;
  negativeConstraints: string[];
  personalityNotes: string;
}

export const LIKENESS_PRESETS: DollLikenessPreset[] = [
  {
    id: 'porcelain_swan',
    label: 'Porcelain Swan',
    summary: 'Matte bisque editorial poise · 92% anchor · ivory palette',
    categories: ['Porcelain Classical', 'Contemporary'],
    likenessDescription:
      'Delicate sculptural facial proportions, luminous matte porcelain skin texture, expressive almond eyes, softly defined brows, and poised graceful posture lit with quiet museum daylight.',
    appearanceTraits: [
      'oval jawline',
      'soft high cheekbones',
      'almond eyes',
      'defined brow arch',
      'graceful elongated neck',
      'poised calm gaze',
    ],
    finish: 'porcelain',
    clothingTone: 'ivory',
    simulationIntensity: 'balanced',
    consistencyStrength: 92,
    negativeConstraints: [
      'no pasted head or face swap',
      'no heavy airbrushing or plastic skin',
      'no altered eye color',
      'no harsh flash',
    ],
    personalityNotes: 'Serene, assured, museum-still presence with a quiet direct gaze.',
  },
  {
    id: 'natural_film_likeness',
    label: 'Natural Film Likeness',
    summary: 'Exact 96% photographic anchor · unretouched subtle finish',
    categories: ['35mm Archival', 'Contemporary'],
    likenessDescription:
      'Faithful medium-format film likeness preserving authentic facial geometry, natural skin grain, subtle imperfections, exact eye shape and hair texture, seamlessly integrated into natural ambient lighting.',
    appearanceTraits: [
      'luminous skin texture',
      'natural freckles',
      'almond eyes',
      'full natural lips',
      'poised calm gaze',
    ],
    finish: 'porcelain',
    clothingTone: 'ivory',
    simulationIntensity: 'subtle',
    consistencyStrength: 96,
    negativeConstraints: [
      'no pasted head or face swap',
      'no heavy airbrushing or plastic skin',
      'no altered eye color',
      'no changed hair length',
    ],
    personalityNotes: 'Unforced, candid, authentic photographic warmth.',
  },
  {
    id: 'opalescent_muse',
    label: 'Opalescent Muse',
    summary: 'Pearlescent sheen · soft blush · 88% balanced fidelity',
    categories: ['Ethereal Muse', 'New Wave 60s'],
    likenessDescription:
      'Luminous opalescent complexion with dewy cheekbone highlights, natural rose blush, soft facial contours, and effortless hair framing rendered in diffused pastel editorial light.',
    appearanceTraits: [
      'dewy cheekbone highlight',
      'subtle rose blush',
      'full natural lips',
      'soft wispy bangs',
      'luminous skin texture',
      'soft parted-lip poise',
    ],
    finish: 'opalescent',
    clothingTone: 'ballet_blush',
    simulationIntensity: 'balanced',
    consistencyStrength: 88,
    negativeConstraints: [
      'no pasted head or face swap',
      'no mismatched lighting',
      'no harsh flash',
      'no text or watermarks',
    ],
    personalityNotes: 'Dreamlike, tender, luminous editorial presence.',
  },
  {
    id: 'high_fashion_monolith',
    label: 'High-Fashion Monolith',
    summary: 'Sculpted resin couture · taupe tone · 90% high fidelity',
    categories: ['High Couture', 'Neo-Noir 90s'],
    likenessDescription:
      'Architectural bone structure with crisp cheekbones, refined nose bridge, sleek center-part silhouette, and satin-matte resin light falloff tailored for avant-garde studio fashion plates.',
    appearanceTraits: [
      'soft high cheekbones',
      'delicate nose bridge',
      'defined brow arch',
      'sleek center part',
      'graceful elongated neck',
      'poised calm gaze',
    ],
    finish: 'resin',
    clothingTone: 'taupe',
    simulationIntensity: 'intense',
    consistencyStrength: 90,
    negativeConstraints: [
      'no pasted head or face swap',
      'no extra jewelry',
      'no changed hair length',
      'no mismatched lighting',
    ],
    personalityNotes: 'Composed, monumental, runway-quiet stillness.',
  },
  {
    id: 'silver_gelatin_ingenue',
    label: 'Silver Gelatin Ingénue',
    summary: 'Archival melancholic poise · subtle blush · 91% anchor',
    categories: ['35mm Archival', 'New Wave 60s', 'Ethereal Muse'],
    likenessDescription:
      'Timeless archival portrait presence with gentle oval contours, soft sculptural waves, delicately tilted chin, and poetic chiaroscuro highlights reminiscent of classic 35mm fashion monographs.',
    appearanceTraits: [
      'oval jawline',
      'loose sculptural waves',
      'tilted serene chin',
      'quiet melancholic expression',
      'subtle rose blush',
    ],
    finish: 'porcelain',
    clothingTone: 'ballet_blush',
    simulationIntensity: 'subtle',
    consistencyStrength: 91,
    negativeConstraints: [
      'no pasted head or face swap',
      'no harsh flash',
      'no extra jewelry',
      'no text or watermarks',
    ],
    personalityNotes: 'Reflective, poetic, unhurried 35mm monograph calm.',
  },
  {
    id: 'avant_garde_bjd',
    label: 'Avant-Garde Ball-Jointed',
    summary: 'Heightened sculptural aura · taupe · 82% interpretive',
    categories: ['Sculptural BJD', 'High Couture', 'Neo-Noir 90s'],
    likenessDescription:
      'Heightened fine-art sculptural redepiction blending recognizable facial likeness with opalescent ceramic highlights, poised elongated anatomy, and surreal gallery-lit atmosphere.',
    appearanceTraits: [
      'cool porcelain undertone',
      'dewy cheekbone highlight',
      'graceful elongated neck',
      'tilted serene chin',
      'swept-up editorial chignon',
      'quiet melancholic expression',
    ],
    finish: 'opalescent',
    clothingTone: 'taupe',
    simulationIntensity: 'intense',
    consistencyStrength: 82,
    negativeConstraints: [
      'no pasted head or face swap',
      'no mismatched lighting',
      'no harsh flash',
      'no text or watermarks',
    ],
    personalityNotes: 'Otherworldly, sculptural, museum-installation stillness.',
  },
];

export function getLikenessPresetById(presetId?: string | null): DollLikenessPreset {
  return LIKENESS_PRESETS.find((p) => p.id === presetId) || LIKENESS_PRESETS[0];
}

/**
 * Applies a Quick-Apply Likeness Preset to a DollRecord while preserving the user's
 * uploaded base portrait, handle, and existing permissions.
 */
export function applyLikenessPresetToDoll(
  doll: DollRecord,
  preset: DollLikenessPreset,
  uid: string
): DollRecord {
  const existingMeta = doll.characterMeta;
  const fallbackPortrait =
    existingMeta?.userPhotoUrl ||
    doll.canonicalPortraitUrl ||
    existingMeta?.profileImageUrl ||
    doll.baseDollUrl ||
    '';
  const nextHandle =
    existingMeta?.handle ||
    (doll.starTag || doll.name || 'doll')
      .replace(/^[*@#]+/, '')
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_')
      .slice(0, 36) ||
    'doll';

  const nextMeta: MimiCharacter = existingMeta
    ? {
        ...existingMeta,
        style: {
          finish: preset.finish,
          clothingTone: preset.clothingTone,
          simulationIntensity: preset.simulationIntensity,
        },
        likenessDescription: preset.likenessDescription,
        likenessUsage: normalizeLikenessUsagePolicy(existingMeta.likenessUsage),
        characterVersion: (existingMeta.characterVersion || 1) + 1,
      }
    : {
        id: doll.id,
        userId: uid,
        displayName: doll.name || 'My Doll Passport',
        handle: nextHandle,
        profileImageUrl: fallbackPortrait,
        baseImageUrl: fallbackPortrait,
        codeImageUrl: fallbackPortrait,
        userPhotoUrl: fallbackPortrait || undefined,
        style: {
          finish: preset.finish,
          clothingTone: preset.clothingTone,
          simulationIntensity: preset.simulationIntensity,
        },
        likenessDescription: preset.likenessDescription,
        likenessUsage: normalizeLikenessUsagePolicy(undefined),
        tier: 'swan',
        characterVersion: 1,
        promptVersion: 'doll_passport_preset_v1',
        createdAt: new Date().toISOString(),
      };

  return normalizeDollRecordForPassport(
    {
      ...doll,
      ownerId: doll.ownerId || uid,
      appearanceTraits: [...preset.appearanceTraits],
      negativeConstraints: [...preset.negativeConstraints],
      identityConsistencyStrength: preset.consistencyStrength,
      personalityAndVoiceNotes: preset.personalityNotes,
      characterMeta: nextMeta,
      updatedAt: Date.now(),
    },
    uid
  );
}
