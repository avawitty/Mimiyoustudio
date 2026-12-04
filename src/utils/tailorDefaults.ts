import type { TailorCalibrationInput } from '../types';
import { DEFAULT_TAILOR_DETAILING, DEFAULT_TAILOR_FREQUENCY } from './zineLogic';
import { DEFAULT_NARRATIVE_VOICE_CALIBRATION } from './narrativeVoiceCalibrator';

export const DEFAULT_CALIBRATION: TailorCalibrationInput = {
  visualVocabulary: [
    'Carlo Scarpa',
    '35mm silver halide',
    'Late-modern exhibition catalogues',
    'Chris Marker photo-roman',
  ],
  chromatics: {
    favoriteColors: [
      '#F9F7F2',
      '#FDFBF7',
      '#F4EEE6',
      '#1C1917',
      '#44403E',
      '#78716C',
      '#A8A29E',
      '#D8D3CA',
      '#109E6C',
    ],
    rejectedColors: ['#FF00FF', '#00FFFF'],
    contrast: 84,
    warmth: 62,
    saturation: 32,
    paletteAssociation: 'Cream Paper #F9F7F2, Studio Shell #FDFBF7, Warm Panel #F4EEE6 & Noir Ink #1C1917',
  },
  materiality: [
    'Honed travertine',
    'Frosted glass',
    'Uncoated cotton rag',
    '35mm silver gelatin grain',
  ],
  composition: {
    symmetry: 34,
    density: 36,
    spacing: 'Generous',
    typography: 'Editorial Serif',
    imageToTextRatio: 64,
    imageCadence: 'cinematic-alternating',
    layoutPreset: 'asymmetric-monograph',
    readingMode: 'scroll',
  },
  editorialPresentation: {
    schemaVersion: 1,
    preset: 'asymmetric-monograph',
    typography: 'editorial-serif',
    spacing: 'generous',
    symmetry: 34,
    imageCadence: 'cinematic-alternating',
    imageToTextRatio: 64,
    readingMode: 'scroll',
    source: 'tailor-default',
  },
  narrativeRegister: ['Chic', 'Cryptic', 'Academic'],
  narrativeVoice: DEFAULT_NARRATIVE_VOICE_CALIBRATION,
  culturalLineage: [
    'Italian Rationalism',
    'Left Bank Cinema',
    'Swiss Grid Typography',
  ],
  creativeBoundaries: [
    'No glossy cyberpunk neon',
    'No corporate stock Memphis illustrations',
    'No unmotivated decorative clutter',
  ],
  editorialIntent:
    'Compose museum-grade visual zines that communicate quiet architectural authority to an aesthetically literate reader.',
  celestialProfile: null,
  detailing: DEFAULT_TAILOR_DETAILING,
  editorialFrequency: DEFAULT_TAILOR_FREQUENCY,
};
