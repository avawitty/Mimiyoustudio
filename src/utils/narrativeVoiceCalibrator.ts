export type NarrativeVoicePerspective =
  | 'first_person'
  | 'editorial_plural'
  | 'observational_third'
  | 'second_person';

export type NarrativeVoicePresetId =
  | 'archivist'
  | 'flaneur'
  | 'critic'
  | 'mystic'
  | 'essayist'
  | 'custom';

export interface NarrativeVoiceCalibration {
  perspective: NarrativeVoicePerspective;
  /** 0 = Sparse & Aphoristic, 100 = Lush & Literary */
  cadence: number;
  /** 0 = Warm & Devotional, 100 = Cool & Clinical */
  stance: number;
  /** 0 = Plainspoken & Direct, 100 = Archival & Allusive */
  lexicalDensity: number;
  /** 0 = Restrained & Quiet, 100 = Incisive & Polemic */
  rhetoricalHeat: number;
  archetypePreset?: NarrativeVoicePresetId;
}

export const DEFAULT_NARRATIVE_VOICE_CALIBRATION: NarrativeVoiceCalibration = {
  perspective: 'editorial_plural',
  cadence: 58,
  stance: 62,
  lexicalDensity: 66,
  rhetoricalHeat: 44,
  archetypePreset: 'archivist',
};

export interface NarrativeVoicePresetMeta {
  id: Exclude<NarrativeVoicePresetId, 'custom'>;
  label: string;
  subtitle: string;
  values: Omit<NarrativeVoiceCalibration, 'archetypePreset'>;
}

export const NARRATIVE_VOICE_PRESETS: NarrativeVoicePresetMeta[] = [
  {
    id: 'archivist',
    label: 'The Archivist',
    subtitle: 'Measured museum cadence, cool scrutiny, high provenance density.',
    values: {
      perspective: 'editorial_plural',
      cadence: 54,
      stance: 74,
      lexicalDensity: 78,
      rhetoricalHeat: 34,
    },
  },
  {
    id: 'flaneur',
    label: 'The Flâneur',
    subtitle: 'Unhurried first-person wandering, observant, sensory and literary.',
    values: {
      perspective: 'first_person',
      cadence: 78,
      stance: 38,
      lexicalDensity: 64,
      rhetoricalHeat: 32,
    },
  },
  {
    id: 'critic',
    label: 'The Critic',
    subtitle: 'Sharp declarative syntax, cool detachment, incisive argument.',
    values: {
      perspective: 'observational_third',
      cadence: 34,
      stance: 82,
      lexicalDensity: 72,
      rhetoricalHeat: 84,
    },
  },
  {
    id: 'mystic',
    label: 'The Mystic',
    subtitle: 'Intimate second-person address, warm devotion, resonant cadence.',
    values: {
      perspective: 'second_person',
      cadence: 84,
      stance: 20,
      lexicalDensity: 74,
      rhetoricalHeat: 48,
    },
  },
  {
    id: 'essayist',
    label: 'The Essayist',
    subtitle: 'Lucid first-person inquiry, plainspoken clarity, balanced conviction.',
    values: {
      perspective: 'first_person',
      cadence: 52,
      stance: 46,
      lexicalDensity: 42,
      rhetoricalHeat: 58,
    },
  },
];

export const NARRATIVE_PERSPECTIVE_OPTIONS: Array<{
  id: NarrativeVoicePerspective;
  label: string;
  pronoun: string;
  description: string;
}> = [
  {
    id: 'first_person',
    label: 'First-Person',
    pronoun: 'I',
    description: 'Intimate essayistic notebook',
  },
  {
    id: 'editorial_plural',
    label: 'Editorial Plural',
    pronoun: 'We',
    description: 'House monograph authority',
  },
  {
    id: 'observational_third',
    label: 'Observational',
    pronoun: 'The Eye',
    description: 'Detached documentary lens',
  },
  {
    id: 'second_person',
    label: 'Direct Address',
    pronoun: 'You',
    description: 'Invitational reader dialogue',
  },
];

function clampAxis(val: unknown, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
}

export function normalizeNarrativeVoice(
  input?: Partial<NarrativeVoiceCalibration> | null
): NarrativeVoiceCalibration {
  if (!input || typeof input !== 'object') {
    return { ...DEFAULT_NARRATIVE_VOICE_CALIBRATION };
  }
  const validPerspectives: NarrativeVoicePerspective[] = [
    'first_person',
    'editorial_plural',
    'observational_third',
    'second_person',
  ];
  const perspective = validPerspectives.includes(input.perspective as NarrativeVoicePerspective)
    ? (input.perspective as NarrativeVoicePerspective)
    : DEFAULT_NARRATIVE_VOICE_CALIBRATION.perspective;

  return {
    perspective,
    cadence: clampAxis(input.cadence, DEFAULT_NARRATIVE_VOICE_CALIBRATION.cadence),
    stance: clampAxis(input.stance, DEFAULT_NARRATIVE_VOICE_CALIBRATION.stance),
    lexicalDensity: clampAxis(
      input.lexicalDensity,
      DEFAULT_NARRATIVE_VOICE_CALIBRATION.lexicalDensity
    ),
    rhetoricalHeat: clampAxis(
      input.rhetoricalHeat,
      DEFAULT_NARRATIVE_VOICE_CALIBRATION.rhetoricalHeat
    ),
    archetypePreset: input.archetypePreset || 'custom',
  };
}

export function describeVoiceAxes(raw?: Partial<NarrativeVoiceCalibration> | null): {
  perspectiveLabel: string;
  cadenceLabel: string;
  stanceLabel: string;
  lexicalLabel: string;
  heatLabel: string;
} {
  const v = normalizeNarrativeVoice(raw);
  const perspectiveLabel =
    v.perspective === 'first_person'
      ? 'first-person essayist ("I")'
      : v.perspective === 'editorial_plural'
      ? 'editorial house plural ("We")'
      : v.perspective === 'second_person'
      ? 'direct second-person address ("You")'
      : 'detached observational third-person';

  const cadenceLabel =
    v.cadence <= 35
      ? 'sparse, aphoristic syntax'
      : v.cadence >= 68
      ? 'lush, literary long-arc clauses'
      : 'measured, rhythmic prose cadence';

  const stanceLabel =
    v.stance <= 35
      ? 'warm, devotional intimacy'
      : v.stance >= 68
      ? 'cool, clinical analytical distance'
      : 'composed curatorial poise';

  const lexicalLabel =
    v.lexicalDensity <= 35
      ? 'plainspoken, unadorned vocabulary'
      : v.lexicalDensity >= 68
      ? 'archival, allusive, and domain-specific vocabulary'
      : 'literate, tactile vocabulary';

  const heatLabel =
    v.rhetoricalHeat <= 35
      ? 'quiet, restrained understatement'
      : v.rhetoricalHeat >= 68
      ? 'incisive, polemical edge'
      : 'confident, dialectical conviction';

  return {
    perspectiveLabel,
    cadenceLabel,
    stanceLabel,
    lexicalLabel,
    heatLabel,
  };
}

export function compileNarrativeVoiceDirective(
  raw?: Partial<NarrativeVoiceCalibration> | null,
  activeToneTags: string[] = []
): string {
  const v = normalizeNarrativeVoice(raw);
  const desc = describeVoiceAxes(v);
  const tones =
    activeToneTags.length > 0 ? activeToneTags.slice(0, 6).join(' / ') : 'Chic / Cryptic';
  return `NARRATIVE VOICE CALIBRATION: Adopt ${desc.perspectiveLabel} voice within ${tones} tone registers. Use ${desc.cadenceLabel} (cadence ${v.cadence}/100), ${desc.stanceLabel} (stance ${v.stance}/100), ${desc.lexicalLabel} (lexical density ${v.lexicalDensity}/100), and ${desc.heatLabel} (rhetorical heat ${v.rhetoricalHeat}/100).`;
}

export function buildNarrativeVoicePreview(
  raw?: Partial<NarrativeVoiceCalibration> | null,
  activeToneTags: string[] = []
): string {
  const v = normalizeNarrativeVoice(raw);
  const leadTone = (activeToneTags[0] || 'Editorial').toLowerCase();

  const subject =
    v.perspective === 'first_person'
      ? 'I notice how'
      : v.perspective === 'editorial_plural'
      ? 'We observe how'
      : v.perspective === 'second_person'
      ? 'You linger where'
      : 'The record shows how';

  const objectPhrase =
    v.lexicalDensity >= 68
      ? 'the patina of an uncatalogued specimen outlasts its institutional frame'
      : v.lexicalDensity <= 35
      ? 'a single ordinary object holds more truth than the noise around it'
      : 'a quiet surface reveals the tension underneath a room';

  const ending =
    v.rhetoricalHeat >= 68
      ? '—refusing the polite consensus that nothing needs changing.'
      : v.stance <= 35
      ? '—held gently in a ' + leadTone + ' register that remembers why it mattered.'
      : v.cadence <= 35
      ? '. Nothing extra.'
      : `, calibrated to a ${leadTone} cadence without excess ornament.`;

  return `${subject} ${objectPhrase}${ending}`;
}
