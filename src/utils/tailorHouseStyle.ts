import type {
  CommencerGridSlot,
  TailorCalibrationInput,
  TailorObservation,
  TailorReferenceNote,
} from '../types';

export interface HouseStyleLanes {
  editorialAim: string;
  writingPass: string;
  imagePass: string;
  layoutPass: string;
  fullPrompt: string;
}

export const POINT_OF_VIEW_OPTIONS: Array<{
  id: NonNullable<NonNullable<TailorCalibrationInput['editorialStyle']>['pointOfView']>;
  label: string;
  sampleLine: string;
  promptPhrase: string;
}> = [
  {
    id: 'editorial-we',
    label: 'Editorial “we”',
    sampleLine: 'We notice how the afternoon light settles across the stone sill before the room warms.',
    promptPhrase: 'Use editorial “we.”',
  },
  {
    id: 'first-person',
    label: 'First-person',
    sampleLine: 'I kept returning to the same corner of the courtyard until the shadows straightened.',
    promptPhrase: 'Write in first-person (“I”).',
  },
  {
    id: 'detached-archivist',
    label: 'Detached archivist',
    sampleLine: 'Plate 02 documents a west-facing concrete joint photographed at low oblique light.',
    promptPhrase: 'Write in a calm, detached archivist register without personal pronouns.',
  },
  {
    id: 'second-person',
    label: 'Second-person',
    sampleLine: 'Pause at the doorway and let your eyes adjust to the matte plaster.',
    promptPhrase: 'Address the reader gently in second-person (“you”).',
  },
];

export const FLEXIBILITY_OPTIONS: Array<{
  id: NonNullable<NonNullable<TailorCalibrationInput['editorialStyle']>['flexibility']>;
  label: string;
  description: string;
  promptNote: string;
}> = [
  {
    id: 'strict',
    label: 'Close house feel',
    description: 'Keep palette, layout, and tone consistent unless an issue explicitly asks otherwise.',
    promptNote: 'Follow this house style closely, yielding only when the issue brief explicitly diverges.',
  },
  {
    id: 'balanced',
    label: 'Balanced default',
    description: 'Use as a default lens; let the issue brief bend color, mood, or pacing naturally.',
    promptNote: 'Apply this aesthetic to the issue’s subject; don’t turn every issue into a museum catalogue.',
  },
  {
    id: 'loose',
    label: 'Loose inspiration',
    description: 'Treat as a quiet starting point; let each issue invent its own atmosphere freely.',
    promptNote: 'Treat these choices as loose inspiration—prioritize the active issue brief whenever they differ.',
  },
];

const HEX_COLOR_NAMES: Array<{ rgb: [number, number, number]; name: string }> = [
  { rgb: [255, 0, 255], name: 'fluorescent magenta' },
  { rgb: [255, 0, 128], name: 'fluorescent pink' },
  { rgb: [255, 0, 85], name: 'neon crimson' },
  { rgb: [0, 255, 255], name: 'electric cyan' },
  { rgb: [0, 255, 0], name: 'neon green' },
  { rgb: [255, 255, 0], name: 'fluorescent yellow' },
  { rgb: [255, 102, 0], name: 'fluorescent orange' },
  { rgb: [250, 248, 244], name: 'warm off-white' },
  { rgb: [244, 238, 230], name: 'pale sand' },
  { rgb: [216, 211, 202], name: 'light stone' },
  { rgb: [168, 162, 158], name: 'warm gray' },
  { rgb: [120, 113, 108], name: 'muted taupe' },
  { rgb: [68, 64, 62], name: 'charcoal umber' },
  { rgb: [28, 25, 23], name: 'deep charcoal' },
  { rgb: [16, 158, 108], name: 'muted emerald' },
  { rgb: [110, 30, 36], name: 'deep oxblood' },
  { rgb: [28, 52, 92], name: 'deep slate blue' },
  { rgb: [180, 120, 72], name: 'ochre bronze' },
  { rgb: [192, 104, 88], name: 'terracotta clay' },
  { rgb: [148, 130, 180], name: 'muted lavender' },
  { rgb: [0, 0, 0], name: 'pure black' },
  { rgb: [255, 255, 255], name: 'pure white' },
];

function parseHexToRgb(hex: string): [number, number, number] | null {
  const clean = String(hex || '').trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

/**
 * Translates a raw hex code into a plain editorial color description so compiled prompts
 * stay readable and avoid meaningless hex noise when strict hex matching isn't enforced.
 */
export function describeHexAsPlainColor(input: string): string {
  const trimmed = String(input || '').trim();
  if (!trimmed) return '';
  if (!/^#?[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(trimmed)) return trimmed;
  const rgb = parseHexToRgb(trimmed);
  if (!rgb) return trimmed;
  let best = HEX_COLOR_NAMES[0];
  let bestDist = Infinity;
  for (const candidate of HEX_COLOR_NAMES) {
    const dr = rgb[0] - candidate.rgb[0];
    const dg = rgb[1] - candidate.rgb[1];
    const db = rgb[2] - candidate.rgb[2];
    const dist = dr * dr + dg * dg + db * db;
    if (dist < bestDist) {
      bestDist = dist;
      best = candidate;
    }
  }
  return best.name;
}

/**
 * Distinguishes sample contact-sheet frames from a user's personal uploaded images.
 */
export function isSampleCommencerSlot(slot?: CommencerGridSlot | null): boolean {
  if (!slot || !slot.imageUrl?.trim()) return false;
  if (slot.source === 'user') return false;
  if (slot.source === 'sample') return true;
  const url = slot.imageUrl.toLowerCase();
  const fileName = (slot.fileName || '').toLowerCase();
  return (
    url.includes('/assets/aistudio/') ||
    url.includes('specimen_') ||
    fileName.startsWith('sample_') ||
    fileName.startsWith('specimen_')
  );
}

/**
 * Computes destination slot indices for incoming uploads so bulk uploads fill empty
 * frames first, then replace sample frames, and never silently overwrite user uploads.
 */
export function computeUploadTargetIndices(
  slots: CommencerGridSlot[],
  uploadCount: number,
  explicitTargetSlotIndex: number | null = null
): number[] {
  if (uploadCount <= 0 || slots.length === 0) return [];
  if (explicitTargetSlotIndex !== null && uploadCount === 1) {
    return [explicitTargetSlotIndex];
  }

  const ordered: number[] = [];
  const used = new Set<number>();

  if (explicitTargetSlotIndex !== null) {
    ordered.push(explicitTargetSlotIndex);
    used.add(explicitTargetSlotIndex);
  }

  // 1. Empty slots first
  for (let i = 0; i < slots.length && ordered.length < uploadCount; i++) {
    if (!used.has(i) && !slots[i].imageUrl?.trim()) {
      ordered.push(i);
      used.add(i);
    }
  }

  // 2. Sample slots second (never overwrite user frames unless explicitly targeted)
  for (let i = 0; i < slots.length && ordered.length < uploadCount; i++) {
    if (!used.has(i) && isSampleCommencerSlot(slots[i])) {
      ordered.push(i);
      used.add(i);
    }
  }

  return ordered.slice(0, uploadCount);
}

function rgbBrightness(hex?: string): number | null {
  const rgb = parseHexToRgb(hex || '');
  if (!rgb) return null;
  return 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
}

function rgbWarmth(hex?: string): number | null {
  const rgb = parseHexToRgb(hex || '');
  if (!rgb) return null;
  return rgb[0] - rgb[2];
}

function frameCodeForIndex(idx: number): string {
  return `0${idx + 1}A`;
}

/**
 * Generates 3–4 concise, evidence-backed observations directly from populated contact-sheet
 * frames, preserving clear provenance (`user` vs `sample`).
 */
export function deriveEvidenceObservations(
  slots: CommencerGridSlot[],
  calibration?: TailorCalibrationInput | null
): TailorObservation[] {
  const populated = slots
    .map((s, idx) => ({ slot: s, idx, code: frameCodeForIndex(idx), isSample: isSampleCommencerSlot(s) }))
    .filter((entry) => Boolean(entry.slot.imageUrl?.trim()));

  if (populated.length === 0) return [];

  const observations: TailorObservation[] = [];
  const allSample = populated.every((p) => p.isSample);
  const userEntries = populated.filter((p) => !p.isSample);
  const primaryPool = userEntries.length > 0 ? userEntries : populated;
  const poolSource: 'user' | 'sample' = userEntries.length > 0 ? 'user' : 'sample';

  // 1. Tonal / luminance observation
  const darkFrames = primaryPool.filter((p) => {
    const b = rgbBrightness(p.slot.dominantHex);
    return b !== null && b < 110;
  });
  const lightFrames = primaryPool.filter((p) => {
    const b = rgbBrightness(p.slot.dominantHex);
    return b !== null && b > 175;
  });
  if (darkFrames.length > 0 && lightFrames.length > 0) {
    const refs = [darkFrames[0].code, lightFrames[0].code];
    observations.push({
      id: 'obs-tonal-contrast',
      text: `Frames ${refs.join(' and ')} balance deep shadow values against bright negative space.`,
      evidenceFrames: refs,
      source: poolSource,
      status: 'pending',
    });
  } else if (darkFrames.length > 0) {
    const refs = darkFrames.slice(0, 2).map((p) => p.code);
    observations.push({
      id: 'obs-low-key',
      text: `Frame${refs.length > 1 ? 's' : ''} ${refs.join(' and ')} lean toward low-key light and dense shadow.`,
      evidenceFrames: refs,
      source: poolSource,
      status: 'pending',
    });
  } else if (lightFrames.length > 0) {
    const refs = lightFrames.slice(0, 2).map((p) => p.code);
    observations.push({
      id: 'obs-high-key',
      text: `Frame${refs.length > 1 ? 's' : ''} ${refs.join(' and ')} favor open, high-key light and pale surfaces.`,
      evidenceFrames: refs,
      source: poolSource,
      status: 'pending',
    });
  }

  // 2. Color temperature observation
  const warmFrames = primaryPool.filter((p) => {
    const w = rgbWarmth(p.slot.dominantHex);
    return w !== null && w > 18;
  });
  const coolFrames = primaryPool.filter((p) => {
    const w = rgbWarmth(p.slot.dominantHex);
    return w !== null && w < -12;
  });
  if (warmFrames.length > 0 && coolFrames.length === 0) {
    const refs = warmFrames.slice(0, 2).map((p) => p.code);
    observations.push({
      id: 'obs-warmth',
      text: `Frame${refs.length > 1 ? 's' : ''} ${refs.join(' and ')} carry warm earth, paper, or ochre undertones.`,
      evidenceFrames: refs,
      source: poolSource,
      status: 'pending',
    });
  } else if (coolFrames.length > 0 && warmFrames.length === 0) {
    const refs = coolFrames.slice(0, 2).map((p) => p.code);
    observations.push({
      id: 'obs-cool',
      text: `Frame${refs.length > 1 ? 's' : ''} ${refs.join(' and ')} tilt toward cool stone, silver, or slate tones.`,
      evidenceFrames: refs,
      source: poolSource,
      status: 'pending',
    });
  } else if (warmFrames.length > 0 && coolFrames.length > 0) {
    const refs = [warmFrames[0].code, coolFrames[0].code];
    observations.push({
      id: 'obs-temp-tension',
      text: `Warm notes in ${warmFrames[0].code} play against cooler tones in ${coolFrames[0].code}.`,
      evidenceFrames: refs,
      source: poolSource,
      status: 'pending',
    });
  }

  // 3. Vision note / role observation if present
  const annotated = primaryPool.find((p) => p.slot.visionNote?.trim());
  if (annotated) {
    observations.push({
      id: `obs-note-${annotated.code}`,
      text: `${annotated.code}: ${annotated.slot.visionNote!.trim().replace(/\.+$/, '')}.`,
      evidenceFrames: [annotated.code],
      source: poolSource,
      status: 'pending',
    });
  } else if (primaryPool[0]) {
    const roleLabel = primaryPool[0].slot.roleTag?.trim();
    const materialCue = calibration?.materiality?.[0];
    observations.push({
      id: 'obs-surface',
      text: roleLabel
        ? `Frame ${primaryPool[0].code} sets a ${roleLabel.toLowerCase()} anchor${materialCue ? ` suited to ${materialCue.toLowerCase()}` : ''}.`
        : `Frame ${primaryPool[0].code} reads best with restrained framing and natural texture.`,
      evidenceFrames: [primaryPool[0].code],
      source: poolSource,
      status: 'pending',
    });
  }

  // 4. Separate provenance note if both sample & user frames coexist
  if (!allSample && userEntries.length > 0 && populated.some((p) => p.isSample)) {
    const sampleCodes = populated.filter((p) => p.isSample).slice(0, 2).map((p) => p.code);
    observations.push({
      id: 'obs-sample-context',
      text: `Remaining sample frames (${sampleCodes.join(', ')}) add placeholder texture until you replace them.`,
      evidenceFrames: sampleCodes,
      source: 'sample',
      status: 'pending',
    });
  } else if (observations.length < 3 && calibration?.detailing?.opticalSignature?.lightingKey) {
    const refs = primaryPool.slice(0, 2).map((p) => p.code);
    observations.push({
      id: 'obs-lighting',
      text: `Overall mood pairs ${calibration.detailing.opticalSignature.lightingKey.toLowerCase()} lighting with matte surfaces.`,
      evidenceFrames: refs,
      source: poolSource,
      status: 'pending',
    });
  }

  return observations.slice(0, 4);
}

/**
 * Normalizes legacy visual vocabulary items into editable "what to borrow" reference notes.
 */
export function buildDefaultReferenceNotes(calibration?: TailorCalibrationInput | null): TailorReferenceNote[] {
  const existing = calibration?.editorialStyle?.referenceNotes;
  if (Array.isArray(existing) && existing.length > 0) return existing;
  return (calibration?.visualVocabulary || []).slice(0, 8).map((item, idx) => ({
    id: `ref-${idx}`,
    reference: item,
    borrowNote: '',
  }));
}

/**
 * Formats a reference note with explicit "what to borrow" phrasing when present.
 */
export function formatReferenceNotePhrase(note: TailorReferenceNote): string {
  const ref = note.reference.trim();
  const borrow = note.borrowNote.trim();
  if (!ref && !borrow) return '';
  if (borrow && ref) {
    const cleanBorrow = borrow.replace(/^borrow\s+/i, '').replace(/\.+$/, '');
    return `Borrow ${cleanBorrow} from ${ref}`;
  }
  return borrow || ref;
}

/**
 * Explicitly migrates legacy strict `rejectedColors` into soft `usuallyAvoidColors`.
 * Never called automatically — invoked only from an explicit user action.
 */
export function moveRejectedColorsToUsuallyAvoid(
  calibration: TailorCalibrationInput
): TailorCalibrationInput {
  const existingSoft = calibration.chromatics?.usuallyAvoidColors || [];
  const legacyStrict = calibration.chromatics?.rejectedColors || [];
  const merged = Array.from(new Set([...existingSoft, ...legacyStrict]));
  return {
    ...calibration,
    chromatics: {
      ...calibration.chromatics,
      usuallyAvoidColors: merged,
      rejectedColors: [],
    },
  };
}

function describeSymmetryPhrase(symmetry: number | string | undefined): string {
  const num = typeof symmetry === 'number' ? symmetry : Number(symmetry);
  if (!Number.isFinite(num)) return 'an asymmetric grid';
  if (num < 45) return 'an asymmetric grid';
  if (num < 70) return 'a balanced editorial grid';
  return 'a calm, symmetric grid';
}

function describeSpacingPhrase(spacing: string | undefined): string {
  const clean = String(spacing || 'generous').trim().toLowerCase();
  if (clean.includes('tight') || clean.includes('compact')) return 'compact margins';
  if (clean.includes('monastic')) return 'generous, open margins';
  if (clean.includes('balanced')) return 'balanced margins';
  return 'generous margins';
}

function describeLightingPhrase(lightingKey?: string): string {
  const clean = String(lightingKey || '').trim().toLowerCase();
  if (!clean) return 'natural directional light';
  if (clean.includes('chiaroscuro') || clean.includes('gallery')) return 'directional gallery light';
  if (clean.includes('north')) return 'soft overcast north light';
  if (clean.includes('flash')) return 'crisp direct flash';
  if (clean.includes('tungsten') || clean.includes('nocturne')) return 'warm tungsten evening light';
  if (clean.includes('golden')) return 'low golden-hour rim light';
  return `${clean} light`;
}

function describeEmulsionPhrase(emulsion?: string): string {
  const clean = String(emulsion || '').trim().toLowerCase();
  if (!clean) return 'subtle film grain';
  if (clean.includes('silver')) return 'fine silver-gelatin grain';
  if (clean.includes('portra')) return 'soft, warm halide color';
  if (clean.includes('chrome')) return 'crisp slide-film contrast';
  if (clean.includes('cyanotype') || clean.includes('wet')) return 'tactile wet-plate texture';
  return 'clean, natural grain';
}

function describeBorderPhrase(borderRule?: string): string {
  const clean = String(borderRule || '').trim().toLowerCase();
  if (clean.includes('hairline')) return 'Use hairline rules only where they clarify structure.';
  if (clean.includes('shadow gap')) return 'Frame plates with generous museum-style whitespace.';
  if (clean.includes('full-bleed')) return 'Run key plates full-bleed where the image earns it.';
  if (clean.includes('crop')) return 'Use subtle registration ticks only as quiet structural accents.';
  return 'Use thin rules only where they clarify structure.';
}

function describeCadencePhrase(cadence?: string): string {
  const clean = String(cadence || '').trim().toLowerCase();
  if (clean.includes('apothegmatic') || clean.includes('aphoristic')) {
    return 'Write spare, aphoristic sentences with specific nouns.';
  }
  if (clean.includes('essay')) return 'Write flowing, observant prose with specific nouns.';
  if (clean.includes('lyrical')) return 'Write measured, tactile prose with sensory restraint.';
  return 'Write measured, tactile prose with specific nouns.';
}

/**
 * Selective Editorial House Style prompt compiler.
 * Produces clean, deduplicated, number-free lane prompts:
 * - Writing pass: Editorial aim + Voice + optional prose sample + usually-avoid writing items (NO lenses/f-stops)
 * - Image pass: Visual language + lighting/material + palette + usually-avoid colors (NO rhetoric scores / prose sample)
 * - Layout pass: Spacing, grid balance, typography, image-to-text ratio, rule guidance
 * - Full prompt: Matches the human-readable target reference format
 */
export function compileHouseStyleLanes(
  calibration?: TailorCalibrationInput | null,
  options?: { issueBriefOverrides?: boolean }
): HouseStyleLanes {
  if (!calibration) {
    return {
      editorialAim: '',
      writingPass: '',
      imagePass: '',
      layoutPass: '',
      fullPrompt: '',
    };
  }

  const editorial = calibration.editorialStyle;
  const flexOpt =
    FLEXIBILITY_OPTIONS.find((f) => f.id === (editorial?.flexibility || 'balanced')) ||
    FLEXIBILITY_OPTIONS[1];
  const baseIntent = (calibration.editorialIntent || '').trim().replace(/\.+$/, '');
  const aimLead = baseIntent
    ? `${baseIntent}.`
    : 'Give this zine quiet architectural authority.';
  const flexibilityTail = options?.issueBriefOverrides
    ? 'Where the current issue brief differs from this house style, follow the issue brief.'
    : editorial?.flexibilityNotes?.trim()
    ? `${flexOpt.promptNote} ${editorial.flexibilityNotes.trim().replace(/\.+$/, '')}.`
    : flexOpt.promptNote;
  const editorialAim = `${aimLead} ${flexibilityTail}`.trim();

  // --- Visual Language (Image pass only — NO prose cadence or rhetoric scores) ---
  const refNotes = (editorial?.referenceNotes || [])
    .map(formatReferenceNotePhrase)
    .filter(Boolean);
  const rawVocab = (calibration.visualVocabulary || []).map((v) => v.trim()).filter(Boolean);
  const borrowedPhrases =
    refNotes.length > 0 ? refNotes : rawVocab.slice(0, 5);
  const keptObs = (editorial?.observations || [])
    .filter((o) => o.status === 'kept' && o.text.trim())
    .map((o) => o.text.trim().replace(/\.+$/, ''));

  const lightPhrase = describeLightingPhrase(calibration.detailing?.opticalSignature?.lightingKey);
  const emulsionPhrase = describeEmulsionPhrase(calibration.detailing?.opticalSignature?.filmEmulsion);
  const materials = (calibration.materiality || []).map((m) => m.trim().toLowerCase()).filter(Boolean);
  const favColors = (calibration.chromatics?.favoriteColors || [])
    .map(describeHexAsPlainColor)
    .filter(Boolean);
  const uniqueFavColorNames = Array.from(new Set(favColors)).slice(0, 5);

  const visualParts: string[] = [];
  if (borrowedPhrases.length > 0) {
    visualParts.push(`${borrowedPhrases.join('; ')}.`);
  }
  visualParts.push(`Use ${lightPhrase} and ${emulsionPhrase}.`);
  if (materials.length > 0) {
    visualParts.push(`Favor ${materials.slice(0, 4).join(', ')} where they fit the subject.`);
  }
  if (uniqueFavColorNames.length > 0) {
    visualParts.push(`Lean toward a palette of ${uniqueFavColorNames.join(', ')}.`);
  }
  if (keptObs.length > 0) {
    visualParts.push(`Confirmed visual cues: ${keptObs.slice(0, 3).join('. ')}.`);
  }
  const visualLanguageBody = visualParts.join(' ');

  // --- Layout (Layout pass) ---
  const spacingPhrase = describeSpacingPhrase(calibration.composition?.spacing);
  const gridPhrase = describeSymmetryPhrase(calibration.composition?.symmetry);
  const typeLabel = (calibration.composition?.typography || 'editorial serif').toLowerCase();
  const ratioRaw = Number(calibration.composition?.imageToTextRatio);
  const ratioNote =
    Number.isFinite(ratioRaw) && ratioRaw > 0 && ratioRaw < 100
      ? ` Aim for roughly ${Math.round(ratioRaw)}% visual space across spreads.`
      : '';
  const borderNote = describeBorderPhrase(calibration.detailing?.printFinishing?.borderRule);
  const layoutBody = `Use ${spacingPhrase}, ${gridPhrase}, and ${typeLabel} typography. Alternate image-led spreads with quieter text-led pages. ${borderNote}${ratioNote}`;

  // --- Voice (Writing pass only — NO lens presets, NO f-stops, NO print finishing) ---
  const povOpt =
    POINT_OF_VIEW_OPTIONS.find((p) => p.id === (editorial?.pointOfView || 'editorial-we')) ||
    POINT_OF_VIEW_OPTIONS[0];
  const cadenceNote = describeCadencePhrase(calibration.detailing?.proseMechanics?.sentenceCadence);
  const proseSample = editorial?.proseSample?.trim();
  const voiceParts: string[] = [
    povOpt.promptPhrase,
    cadenceNote,
    'Let captions and footnotes carry factual detail; use ambiguity deliberately, not at the expense of clarity.',
  ];
  if (proseSample) {
    voiceParts.push(`Prose cadence reference (match rhythm and diction only, not topic): “${proseSample.replace(/[“”"]/g, "'")}”`);
  }
  const voiceBody = voiceParts.join(' ');

  // --- Single merged exclusion block ("Usually avoid" — yields to issue brief) ---
  const textAvoidItems = Array.from(
    new Set([
      ...(editorial?.usuallyAvoid || []),
      ...(calibration.creativeBoundaries || []),
    ].map((s) => s.trim()).filter(Boolean))
  );
  const softColorAvoid = (calibration.chromatics?.usuallyAvoidColors || [])
    .map(describeHexAsPlainColor)
    .filter(Boolean);
  const legacyStrictColors = (calibration.chromatics?.rejectedColors || [])
    .map(describeHexAsPlainColor)
    .filter(Boolean);

  const imageAvoidItems = Array.from(
    new Set([
      ...textAvoidItems,
      ...softColorAvoid,
      ...legacyStrictColors,
    ])
  );
  const fullAvoidItems = Array.from(
    new Set([
      ...textAvoidItems,
      ...softColorAvoid,
      ...legacyStrictColors,
    ])
  );

  const writingAvoidLine =
    textAvoidItems.length > 0
      ? `Usually avoid (issue brief may override): ${textAvoidItems.join(', ')}.`
      : '';
  const imageAvoidLine =
    imageAvoidItems.length > 0
      ? `Usually avoid (issue brief may override): ${imageAvoidItems.join(', ')}.`
      : '';
  const fullAvoidLine =
    fullAvoidItems.length > 0
      ? `Usually avoid (issue brief may override): ${fullAvoidItems.join(', ')}.`
      : '';

  const writingPass = [
    `Editorial aim: ${editorialAim}`,
    `Voice: ${voiceBody}`,
    writingAvoidLine,
  ]
    .filter(Boolean)
    .join('\n\n');

  const imagePass = [
    `Editorial aim: ${editorialAim}`,
    `Visual language: ${visualLanguageBody}`,
    imageAvoidLine,
  ]
    .filter(Boolean)
    .join('\n\n');

  const layoutPass = [
    `Editorial aim: ${editorialAim}`,
    `Layout: ${layoutBody}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const fullPrompt = [
    `Editorial aim: ${editorialAim}`,
    `Visual language: ${visualLanguageBody}`,
    `Layout: ${layoutBody}`,
    `Voice: ${voiceBody}`,
    fullAvoidLine,
  ]
    .filter(Boolean)
    .join('\n\n');

  return {
    editorialAim,
    writingPass,
    imagePass,
    layoutPass,
    fullPrompt,
  };
}
