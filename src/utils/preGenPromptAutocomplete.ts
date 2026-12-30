import type {
  StudioPlateBinding,
  StudioPlateSlotKey,
  TailorCalibrationInput,
  TailorCompositionSubject,
  TreatmentRecipe,
  VerifiedDollConditioningBinding,
} from '../types';

export interface CompositionSubjectPreset {
  id: string;
  label: string;
  summary: string;
  promptPhrase: string;
}

export const COMPOSITION_SUBJECT_PRESETS: readonly CompositionSubjectPreset[] = [
  {
    id: 'architectural',
    label: 'Architectural & Spatial',
    summary: 'Monolithic surfaces, thresholds, shadows, and proportion.',
    promptPhrase: 'architectural spatial composition with quiet thresholds and structural shadow',
  },
  {
    id: 'still_life',
    label: 'Still Life & Objects',
    summary: 'Tactile artifacts, vessels, paper goods, and considered tabletop arrangements.',
    promptPhrase: 'tactile editorial still life of sculptural objects on natural stone or linen',
  },
  {
    id: 'portrait',
    label: 'Portrait & Figure',
    summary: 'Intimate character studies, posture, gesture, and quiet human presence.',
    promptPhrase: 'contemplative editorial portrait focused on gesture and natural window light',
  },
  {
    id: 'botanical',
    label: 'Botanical & Organic',
    summary: 'Pressed flora, stems, soil texture, seasonal growth, and mineral forms.',
    promptPhrase: 'organic botanical study highlighting delicate stems, grain, and muted earth tones',
  },
  {
    id: 'fashion',
    label: 'Fashion & Textile',
    summary: 'Drape, tailoring seams, woven fibers, silhouette, and wardrobe detail.',
    promptPhrase: 'fashion lookbook framing emphasizing fabric drape, seam construction, and silhouette',
  },
  {
    id: 'landscape',
    label: 'Landscape & Atmosphere',
    summary: 'Horizon lines, weather, water, mist, and expansive quiet terrain.',
    promptPhrase: 'atmospheric wide landscape with diffused horizon light and restrained palette',
  },
  {
    id: 'documentary',
    label: 'Documentary & Street',
    summary: 'Candid lived-in corners, transit, ephemera, and unpolished moments.',
    promptPhrase: 'candid 35mm documentary frame capturing lived-in texture and ambient daylight',
  },
  {
    id: 'interior',
    label: 'Interior & Domestic',
    summary: 'Lived rooms, sunlit shelves, wood grain, ceramics, and calm sanctuaries.',
    promptPhrase: 'quiet sunlit interior tableau with natural wood, ceramic vessels, and soft shadow',
  },
  {
    id: 'graphic',
    label: 'Graphic & Typographic',
    summary: 'Print proofs, poster geometry, contact sheets, and crisp paper margins.',
    promptPhrase: 'editorial print-study composition with crisp negative space and graphic geometry',
  },
  {
    id: 'abstract',
    label: 'Abstract & Light Study',
    summary: 'Refraction, glass gradients, shadow play, grain, and tonal atmosphere.',
    promptPhrase: 'abstract optical light study with refracted glass shadows and tactile emulsion grain',
  },
];

export const COMPOSITION_FRAMING_OPTIONS: readonly {
  id: string;
  label: string;
  promptPhrase: string;
}[] = [
  {
    id: 'mixed-cadence',
    label: 'Mixed Cadence',
    promptPhrase: 'alternating wide establishing views and intimate detail frames',
  },
  {
    id: 'editorial-wide',
    label: 'Editorial Wide',
    promptPhrase: 'wide architectural framing with generous negative space',
  },
  {
    id: 'medium-tableau',
    label: 'Medium Tableau',
    promptPhrase: 'composed medium tableau balanced along clean horizontal lines',
  },
  {
    id: 'intimate-close',
    label: 'Intimate Close-Up',
    promptPhrase: 'close tactile framing revealing surface grain and subtle depth of field',
  },
  {
    id: 'overhead-flatlay',
    label: 'Overhead Flatlay',
    promptPhrase: 'overhead archival flatlay arranged on matte paper or stone',
  },
  {
    id: 'silhouette-negative',
    label: 'Silhouette & Void',
    promptPhrase: 'minimalist silhouette framed against expansive luminous negative space',
  },
];

export const MAX_PRIMARY_SUBJECT_TYPES = 3;

export function normalizeCompositionSubject(
  raw?: Partial<TailorCompositionSubject> | null
): TailorCompositionSubject {
  const validIds = new Set(COMPOSITION_SUBJECT_PRESETS.map((p) => p.id));
  const rawTypes = Array.isArray(raw?.primaryTypes) ? raw.primaryTypes : [];
  const primaryTypes = Array.from(
    new Set(
      rawTypes
        .map((t) => String(t || '').trim())
        .filter((t) => validIds.has(t) || t.length > 0)
    )
  ).slice(0, MAX_PRIMARY_SUBJECT_TYPES);

  return {
    primaryTypes,
    subjectFocus: typeof raw?.subjectFocus === 'string' ? raw.subjectFocus : '',
    subjectAvoid: typeof raw?.subjectAvoid === 'string' ? raw.subjectAvoid : '',
    framingBias:
      typeof raw?.framingBias === 'string' && raw.framingBias.trim()
        ? raw.framingBias.trim()
        : 'mixed-cadence',
  };
}

export function resolveSubjectPresetLabels(ids?: readonly string[]): string[] {
  if (!Array.isArray(ids) || ids.length === 0) return [];
  const byId = new Map(COMPOSITION_SUBJECT_PRESETS.map((p) => [p.id, p]));
  return ids.map((id) => byId.get(id)?.label || id).filter(Boolean);
}

export function compileCompositionSubjectDirective(
  subject?: Partial<TailorCompositionSubject> | null
): string {
  if (!subject) return '';
  const normalized = normalizeCompositionSubject(subject);
  const byId = new Map(COMPOSITION_SUBJECT_PRESETS.map((p) => [p.id, p]));
  const labels = normalized.primaryTypes.map((id) => byId.get(id)?.label || id);
  const framing = COMPOSITION_FRAMING_OPTIONS.find((f) => f.id === normalized.framingBias);

  const parts: string[] = [];
  if (labels.length > 0) {
    parts.push(`Primary subject/type: ${labels.join(' · ')}`);
  }
  if (normalized.subjectFocus?.trim()) {
    parts.push(`Recurring motifs & focus: ${normalized.subjectFocus.trim()}`);
  }
  if (framing && normalized.framingBias !== 'mixed-cadence') {
    parts.push(`Framing bias: ${framing.label} (${framing.promptPhrase})`);
  }
  if (normalized.subjectAvoid?.trim()) {
    parts.push(`Avoid in imagery: ${normalized.subjectAvoid.trim()}`);
  }
  return parts.join('. ');
}

function extractDraftFocusPhrase(rawDraft?: string, maxWords = 16): string {
  const cleaned = String(rawDraft || '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[#@*][a-zA-Z0-9_.-]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  // Take first meaningful clause/sentence fragment
  const firstClause = cleaned.split(/[.!?\n]+/).map((s) => s.trim()).find(Boolean) || cleaned;
  const words = firstClause.split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return firstClause;
  return `${words.slice(0, maxWords).join(' ')}…`;
}

export interface PreGenPromptSuggestion {
  id: string;
  label: string;
  source: 'subject' | 'framing' | 'binding' | 'tailor' | 'slot';
  snippet: string;
}

export interface PreGenOraclePromptContext {
  slot: StudioPlateSlotKey;
  binding: StudioPlateBinding;
  draftText?: string;
  draftTitle?: string;
  selectedTone?: string;
  activeTreatment?: TreatmentRecipe | null;
  dollBinding?: VerifiedDollConditioningBinding | null;
  tailorCalibration?: TailorCalibrationInput | null;
}

const SLOT_DRAMATURGY: Record<
  'cover' | 'act_1' | 'act_2' | 'conclusion',
  { role: string; framingHint: string }
> = {
  cover: {
    role: 'iconic cover plate',
    framingHint: 'striking focal silhouette with generous masthead breathing room',
  },
  act_1: {
    role: 'opening editorial spread',
    framingHint: 'atmospheric establishing scene introducing setting and material tone',
  },
  act_2: {
    role: 'mid-issue tactile study',
    framingHint: 'intimate close-range composition revealing texture, gesture, and light',
  },
  conclusion: {
    role: 'closing coda plate',
    framingHint: 'quiet lingering still frame with calm negative space and resolved dusk light',
  },
};

export const PLATE_FRAMING_QUICK_CUES: Array<{ id: string; label: string; snippet: string }> = [
  { id: 'cue_wide_shot', label: 'Wide shot', snippet: 'wide shot with architectural breathing room' },
  { id: 'cue_cropped_portrait', label: 'Cropped portrait', snippet: 'tightly cropped editorial portrait' },
  { id: 'cue_close_detail', label: 'Close-up detail', snippet: 'tactile close-up detail, shallow depth of field' },
  { id: 'cue_overhead', label: 'Overhead still', snippet: 'overhead tabletop still life in soft directional light' },
  { id: 'cue_35mm', label: '35mm candid', snippet: 'natural 35mm documentary candid frame' },
];

function getSlotDramaturgy(slot: StudioPlateSlotKey, sceneLabel?: string) {
  if (slot === 'cover' || slot === 'act_1' || slot === 'act_2' || slot === 'conclusion') {
    return SLOT_DRAMATURGY[slot];
  }
  return {
    role: sceneLabel?.trim() ? `editorial scene plate for ${sceneLabel.trim()}` : 'key editorial scene plate',
    framingHint: 'composed medium-wide frame grounded in tactile light and atmosphere',
  };
}

/**
 * Synthesizes a transparent, editable "suggested starting point" visual direction
 * for a single pre-generation plate slot so users can preview and tailor it before Compose.
 */
export function buildPreGenOraclePrompt(ctx: PreGenOraclePromptContext): string {
  const {
    slot,
    binding,
    draftText,
    draftTitle,
    selectedTone,
    activeTreatment,
    dollBinding,
    tailorCalibration,
  } = ctx;

  const dramaturgy = getSlotDramaturgy(slot, binding.sceneLabel);
  const compSubject = normalizeCompositionSubject(tailorCalibration?.composition?.subject);
  const presetById = new Map(COMPOSITION_SUBJECT_PRESETS.map((p) => [p.id, p]));
  const primaryPreset = compSubject.primaryTypes[0]
    ? presetById.get(compSubject.primaryTypes[0])
    : undefined;
  const framingOption = COMPOSITION_FRAMING_OPTIONS.find(
    (f) => f.id === compSubject.framingBias
  );

  const clauses: string[] = [];

  // 1. Opening framing + subject type (prefer user's named sceneLabel first)
  const subjectAnchor =
    binding.sceneLabel?.trim() ||
    binding.sceneNote?.trim() ||
    draftTitle?.trim() ||
    extractDraftFocusPhrase(draftText, 12);

  if (binding.includeSubject && (binding.subjectLabel || dollBinding?.dollName)) {
    const castName = binding.subjectLabel || dollBinding?.dollName;
    clauses.push(
      `Editorial ${dramaturgy.role} featuring ${castName}${
        subjectAnchor ? ` in “${subjectAnchor}”` : ''
      }`
    );
  } else if (subjectAnchor) {
    clauses.push(
      `Editorial ${dramaturgy.role} evoking “${subjectAnchor}”`
    );
  } else if (primaryPreset) {
    clauses.push(`Editorial ${dramaturgy.role}: ${primaryPreset.promptPhrase}`);
  } else {
    clauses.push(`Editorial ${dramaturgy.role} with quiet architectural balance`);
  }

  // 2. Tailor baseline composition subject/type & focus motifs
  if (primaryPreset && subjectAnchor) {
    clauses.push(primaryPreset.promptPhrase);
  }
  if (compSubject.subjectFocus?.trim()) {
    clauses.push(`featuring ${compSubject.subjectFocus.trim()}`);
  }

  // 3. Slot-level uploaded reference & wardrobe bindings
  if (binding.referenceImageUrl) {
    const refName = binding.referenceImageName?.replace(/\.[^/.]+$/, '').trim();
    clauses.push(
      refName
        ? `grounded visually in reference “${refName}”`
        : 'grounded visually in the attached plate reference image'
    );
  }
  if (binding.wardrobeLabel?.trim()) {
    clauses.push(`styled with ${binding.wardrobeLabel.trim()}`);
  }

  // 4. Framing guidance (slot cadence or Tailor framing bias)
  if (framingOption && compSubject.framingBias !== 'mixed-cadence') {
    clauses.push(framingOption.promptPhrase);
  } else {
    clauses.push(dramaturgy.framingHint);
  }

  // 5. Materiality / Optical / Treatment look
  const treatmentName =
    binding.treatmentMode === 'none'
      ? ''
      : binding.treatmentMode === 'override'
      ? binding.treatmentLabel?.trim() || ''
      : activeTreatment?.name || binding.treatmentLabel?.trim() || '';

  const materials = (tailorCalibration?.materiality || []).filter(Boolean).slice(0, 2);
  if (treatmentName) {
    clauses.push(`rendered in ${treatmentName} look`);
  } else if (materials.length > 0) {
    clauses.push(`tactile textures of ${materials.join(' and ').toLowerCase()}`);
  }

  const vocabCue = (tailorCalibration?.visualVocabulary || []).filter(Boolean)[0];
  if (vocabCue) {
    clauses.push(`subtle nod to ${vocabCue}`);
  }

  if (selectedTone?.trim()) {
    clauses.push(`${selectedTone.toLowerCase()} mood`);
  }

  // 6. Optional negative cue
  const avoidNote = compSubject.subjectAvoid?.trim();
  const basePrompt = `${clauses.filter(Boolean).join(', ')}.`;
  return avoidNote ? `${basePrompt} Avoid ${avoidNote}.` : basePrompt;
}

/**
 * Generates contextual one-click autocomplete chips for a plate's pre-generation prompt.
 */
export function buildPreGenAutocompleteSuggestions(
  ctx: PreGenOraclePromptContext,
  currentInput: string
): PreGenPromptSuggestion[] {
  const lowerInput = currentInput.toLowerCase();
  const suggestions: PreGenPromptSuggestion[] = [];
  const seen = new Set<string>();

  const push = (item: PreGenPromptSuggestion) => {
    const key = item.snippet.toLowerCase().trim();
    if (!key || seen.has(key) || lowerInput.includes(key)) return;
    seen.add(key);
    suggestions.push(item);
  };

  // Tailor Composition Subject/Type presets
  const compSubject = normalizeCompositionSubject(ctx.tailorCalibration?.composition?.subject);
  const presetById = new Map(COMPOSITION_SUBJECT_PRESETS.map((p) => [p.id, p]));
  for (const id of compSubject.primaryTypes) {
    const preset = presetById.get(id);
    if (preset) {
      push({
        id: `subj_${preset.id}`,
        label: preset.label,
        source: 'subject',
        snippet: preset.promptPhrase,
      });
    }
  }
  if (compSubject.subjectFocus?.trim()) {
    push({
      id: 'subj_focus',
      label: 'Tailor focus motif',
      source: 'subject',
      snippet: compSubject.subjectFocus.trim(),
    });
  }

  // Slot bindings
  if (ctx.binding.wardrobeLabel?.trim()) {
    push({
      id: 'bind_wardrobe',
      label: ctx.binding.wardrobeLabel.trim(),
      source: 'binding',
      snippet: `wearing ${ctx.binding.wardrobeLabel.trim()}`,
    });
  }
  if (ctx.binding.includeSubject && (ctx.binding.subjectLabel || ctx.dollBinding?.dollName)) {
    const name = ctx.binding.subjectLabel || ctx.dollBinding?.dollName || '';
    const starTag = ctx.dollBinding?.starTag;
    push({
      id: 'bind_subject',
      label: starTag || name,
      source: 'binding',
      snippet: starTag ? `${starTag} (${name})` : name,
    });
  }

  // Crisp framing quick-cues (wide shot, cropped portrait, etc.)
  for (const cue of PLATE_FRAMING_QUICK_CUES.slice(0, 3)) {
    push({
      id: cue.id,
      label: cue.label,
      source: 'framing',
      snippet: cue.snippet,
    });
  }

  // Framing bias from Tailor
  const framingOpt = COMPOSITION_FRAMING_OPTIONS.find((f) => f.id === compSubject.framingBias);
  if (framingOpt) {
    push({
      id: `framing_${framingOpt.id}`,
      label: framingOpt.label,
      source: 'framing',
      snippet: framingOpt.promptPhrase,
    });
  }

  // Tailor materiality & vocabulary cues
  for (const mat of (ctx.tailorCalibration?.materiality || []).slice(0, 2)) {
    push({
      id: `mat_${mat}`,
      label: mat,
      source: 'tailor',
      snippet: mat.toLowerCase(),
    });
  }
  for (const v of (ctx.tailorCalibration?.visualVocabulary || []).slice(0, 2)) {
    push({
      id: `vocab_${v}`,
      label: v,
      source: 'tailor',
      snippet: v,
    });
  }

  // Remaining framing cues if room
  for (const cue of PLATE_FRAMING_QUICK_CUES.slice(3)) {
    push({
      id: cue.id,
      label: cue.label,
      source: 'framing',
      snippet: cue.snippet,
    });
  }

  return suggestions.slice(0, 6);
}
