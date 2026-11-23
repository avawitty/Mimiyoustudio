import { EditorialFrequencyProfile } from '../types';

export interface FrequencyPreset {
  id: string;
  name: string;
  subtitle: string;
  frequencies: {
    melancholy: number;
    irony: number;
    glamour: number;
    grit: number;
    esotericism: number;
  };
}

export const FREQUENCY_PRESETS: FrequencyPreset[] = [
  {
    id: 'balanced_atelier',
    name: 'Balanced Atelier',
    subtitle: 'Symbolic Depth & Theatrical Restraint',
    frequencies: {
      melancholy: 52,
      irony: 42,
      glamour: 68,
      grit: 55,
      esotericism: 86,
    },
  },
  {
    id: 'brutalist_travertine',
    name: 'Brutalist Travertine',
    subtitle: 'High Mineral Grit & Solitary Silence',
    frequencies: {
      melancholy: 84,
      irony: 18,
      glamour: 32,
      grit: 90,
      esotericism: 76,
    },
  },
  {
    id: 'theatrical_romantic',
    name: 'Theatrical Romantic',
    subtitle: 'Lustrous Specular Drama & Velvet Intermission',
    frequencies: {
      melancholy: 62,
      irony: 28,
      glamour: 94,
      grit: 38,
      esotericism: 82,
    },
  },
  {
    id: 'sardonic_dada',
    name: 'Sardonic Dadaist',
    subtitle: 'Subversive Juxtaposition & Sharp Wit',
    frequencies: {
      melancholy: 25,
      irony: 92,
      glamour: 45,
      grit: 78,
      esotericism: 64,
    },
  },
  {
    id: 'quiet_monograph',
    name: 'Quiet Monograph',
    subtitle: 'Parchment Warmth & Informational Austerity',
    frequencies: {
      melancholy: 72,
      irony: 15,
      glamour: 40,
      grit: 58,
      esotericism: 48,
    },
  },
];

export const DEFAULT_EDITORIAL_FREQUENCY: EditorialFrequencyProfile = {
  version: 2,
  melancholy: 52,
  irony: 42,
  glamour: 68,
  grit: 55,
  esotericism: 86,
  updatedAt: Date.now(),
  presetName: 'Balanced Atelier',
};

/**
 * Migrates legacy 4-property or undefined frequency into a valid versioned EditorialFrequencyProfile.
 */
export function migrateLegacyFrequency(raw?: any): EditorialFrequencyProfile {
  if (!raw) return { ...DEFAULT_EDITORIAL_FREQUENCY, updatedAt: Date.now() };

  // Already v2 full schema
  if (
    typeof raw.melancholy === 'number' &&
    typeof raw.irony === 'number' &&
    typeof raw.glamour === 'number' &&
    typeof raw.grit === 'number' &&
    typeof raw.esotericism === 'number'
  ) {
    return {
      version: raw.version || 2,
      melancholy: clamp(raw.melancholy, 0, 100),
      irony: clamp(raw.irony, 0, 100),
      glamour: clamp(raw.glamour, 0, 100),
      grit: clamp(raw.grit, 0, 100),
      esotericism: clamp(raw.esotericism, 0, 100),
      presetName: raw.presetName,
      updatedAt: raw.updatedAt || Date.now(),
      restraint: raw.restraint,
      granularity: raw.granularity,
      chiaroscuro: raw.chiaroscuro,
      temporalDrift: raw.temporalDrift,
    };
  }

  // Legacy 4-property migration:
  // restraint (0-100) -> affects esotericism inversely
  // granularity (0-100) -> grit
  // chiaroscuro (0-100) -> melancholy
  // temporalDrift (0-100) -> affects glamour & irony
  const grit = typeof raw.granularity === 'number' ? clamp(raw.granularity, 0, 100) : 55;
  const melancholy = typeof raw.chiaroscuro === 'number' ? clamp(raw.chiaroscuro, 0, 100) : 52;
  const esotericism = typeof raw.restraint === 'number' ? clamp(100 - raw.restraint * 0.4, 20, 95) : 86;
  const glamour = typeof raw.temporalDrift === 'number' ? clamp(100 - raw.temporalDrift * 0.5, 20, 90) : 68;
  const irony = 42;

  return {
    version: 2,
    melancholy,
    irony,
    glamour,
    grit,
    esotericism,
    presetName: 'Migrated Profile',
    updatedAt: Date.now(),
    restraint: raw.restraint,
    granularity: raw.granularity,
    chiaroscuro: raw.chiaroscuro,
    temporalDrift: raw.temporalDrift,
  };
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

export interface CompiledFrequencyDirectives {
  textDirective: string;
  imageDirective: string;
  interpretationSummary: string;
  effectiveFrequencies: {
    melancholy: number;
    irony: number;
    glamour: number;
    grit: number;
    esotericism: number;
  };
  provenanceTag: string;
}

/**
 * Deterministic generation-contract compiler for Aesthetic Frequency.
 * Maps creative frequencies into bounded textual and visual directives
 * while strictly honoring factual requests and user explicit prompts.
 */
export function compileEditorialFrequency(
  freqProfile: EditorialFrequencyProfile,
  options: {
    prompt?: string;
    isFactualOnly?: boolean;
    overrideMode?: 'subtle' | 'balanced' | 'expressive';
  } = {}
): CompiledFrequencyDirectives {
  const norm = migrateLegacyFrequency(freqProfile);
  const { prompt = '', isFactualOnly = false, overrideMode = 'balanced' } = options;

  // Weight scale based on override mode
  const scale = overrideMode === 'subtle' ? 0.5 : overrideMode === 'expressive' ? 1.25 : 1.0;

  const m = Math.round(norm.melancholy * scale);
  const i = Math.round(norm.irony * scale);
  const g = Math.round(norm.glamour * scale);
  const gr = Math.round(norm.grit * scale);
  const e = Math.round(norm.esotericism * scale);

  // 1. Editorial text directives
  const textRules: string[] = [];
  if (!isFactualOnly) {
    if (m >= 65) {
      textRules.push('Reflective, contemplative cadence with wistful negative space and withheld confessions.');
    } else if (m <= 35) {
      textRules.push('Lucid, unburdened momentum without prolonged mourning.');
    }

    if (i >= 65) {
      textRules.push('Sharp editorial wit, dry critical irony, and subversive juxtaposition.');
    } else if (i <= 35) {
      textRules.push('Sincere cultural respect; avoid cynical detachment or parodic tones.');
    }

    if (g >= 65) {
      textRules.push('Elevated vocabulary, couture poise, and theatrical descriptions of materials.');
    } else if (g <= 35) {
      textRules.push('Understated, minimal prose; avoid ornate flourishes.');
    }

    if (gr >= 65) {
      textRules.push('Raw material realism, physical tactile descriptions (selvage, grain, dust, scars).');
    }

    if (e >= 65) {
      textRules.push('Symbolic and speculative cultural lineages, ritual references, and semiotic subtext.');
    } else if (e <= 35) {
      textRules.push('Direct, grounded historical facts without occult or speculative detours.');
    }
  }

  // If user requested a strictly factual garment review or evidence dossier, protect factual fidelity
  const isGarmentOrDossier = /garment|provenance|receipt|cost\s+per\s+wear|fiber|wash\s+care/i.test(prompt);
  if (isGarmentOrDossier || isFactualOnly) {
    textRules.unshift('PRIORITY: Strictly preserve verified fiber specs, maker provenance, and factual ledger data.');
  }

  // 2. Image directives
  const imageRules: string[] = [];
  if (m >= 60) {
    imageRules.push('Deep chiaroscuro shadows, contemplative directional window light, solitary framing.');
  }
  if (i >= 60) {
    imageRules.push('Playful juxtaposition, unexpected spatial counterpoint, deconstructed framing.');
  }
  if (g >= 60) {
    imageRules.push('Lustrous specular reflections, polished travertine, dramatic editorial spotlighting.');
  }
  if (gr >= 60) {
    imageRules.push('Visible 35mm silver halide crystal grain, tactile unfinished plaster, unvarnished stone.');
  }
  if (e >= 60) {
    imageRules.push('Circular optical apertures, enigmatic architectural oculi, ritual geometry.');
  }

  // 3. Human-readable interpretation summary
  const summaryParts: string[] = [];
  if (e >= 70) summaryParts.push('Strong symbolic and esoteric references.');
  else if (e <= 40) summaryParts.push('Grounded empirical focus.');

  if (g >= 65) summaryParts.push('Elevated, theatrical visual direction.');
  else if (g <= 40) summaryParts.push('Restrained minimal staging.');

  if (i <= 45) summaryParts.push('Sincere editorial language.');
  else summaryParts.push('Sharp analytical wit.');

  if (gr >= 60) summaryParts.push('Raw material treatments with tactile grain.');
  else summaryParts.push('Refined, polished surfaces.');

  if (m >= 65) summaryParts.push('Contemplative, wistful atmosphere.');
  else summaryParts.push('Clear, composed tone.');

  const interpretationSummary = summaryParts.join(' ');
  const provenanceTag = `*freq-v2-m${norm.melancholy}-i${norm.irony}-g${norm.glamour}-gr${norm.grit}-e${norm.esotericism}`;

  return {
    textDirective: textRules.join(' '),
    imageDirective: imageRules.join(' '),
    interpretationSummary,
    effectiveFrequencies: {
      melancholy: norm.melancholy,
      irony: norm.irony,
      glamour: norm.glamour,
      grit: norm.grit,
      esotericism: norm.esotericism,
    },
    provenanceTag,
  };
}
