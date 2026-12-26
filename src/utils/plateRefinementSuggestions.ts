import type {
  DollRecord,
  PlateReference,
  SpecimenRecord,
  ToneTag,
  TreatmentRecipe,
} from '../types';

export type RefinementSuggestionSource =
  | 'writeup'
  | 'prompt'
  | 'reference'
  | 'treatment';

export interface PlateRefinementSuggestion {
  id: string;
  label: string;
  directive: string;
  source: RefinementSuggestionSource;
  reason: string;
}

export interface BuildPlateRefinementInput {
  prompt: string;
  headline?: string;
  subhead?: string;
  bodyCopy?: string;
  zineTone?: ToneTag | string | null;
  references?: PlateReference[];
  activeTreatment?: TreatmentRecipe | null;
  maxSuggestions?: number;
}

interface CueRule {
  id: string;
  pattern: RegExp;
  label: string;
  directive: string;
  reason: string;
}

const WRITEUP_VISUAL_CUES: CueRule[] = [
  {
    id: 'wu-travertine',
    pattern: /\b(travertine|limestone|plaster|chalk|alabaster|marble)\b/i,
    label: 'Honed Stone Texture',
    directive: 'tactile honed travertine and lime plaster surface micro-texture',
    reason: 'Echoes mineral stone language in your plate write-up',
  },
  {
    id: 'wu-glass-water',
    pattern: /\b(glass|mirror|reflection|rain|wet|water|condensation|window)\b/i,
    label: 'Specular Reflections',
    directive: 'subtle refracted window reflections on glass and quiet wet sheen',
    reason: 'Draws reflective detail from your plate copy',
  },
  {
    id: 'wu-textile',
    pattern: /\b(linen|wool|silk|velvet|leather|suede|drape|fabric|stitch|garment|coat|cotton|raw)\b/i,
    label: 'Woven Tactility',
    directive: 'close weave textile texture with natural drape and soft creases',
    reason: 'Grounds the garment/material notes in tactile fiber detail',
  },
  {
    id: 'wu-botanical',
    pattern: /\b(moss|stone|garden|flower|stem|leaf|forest|botanical|branch|flora|dried|rose)\b/i,
    label: 'Organic Detail',
    directive: 'delicate botanical geometry with matte organic edges and natural asymmetry',
    reason: 'Mirrors botanical imagery referenced in your write-up',
  },
  {
    id: 'wu-nocturne',
    pattern: /\b(night|nocturn|midnight|dusk|twilight|shadow|dark|moon|evening|amber|candle)\b/i,
    label: 'Chiaroscuro Dusk',
    directive: 'low-key twilight lighting with rich shadow falloff and warm edge highlights',
    reason: 'Matches the nocturnal mood in your plate copy',
  },
  {
    id: 'wu-morning-sun',
    pattern: /\b(morning|dawn|noon|sunlight|skylight|golden|warm|afternoon|bright|daylight)\b/i,
    label: 'Directional Daylight',
    directive: 'directional raking daylight casting elongated soft-edged shadows',
    reason: 'Carries the daylight cue from your plate write-up',
  },
  {
    id: 'wu-fog',
    pattern: /\b(fog|mist|haze|overcast|winter|frost|cold|grey|gray|cloud|coastal|silence|quiet)\b/i,
    label: 'Atmospheric Haze',
    directive: 'soft overcast diffusion with muted atmospheric depth and quiet stillness',
    reason: 'Translates the hushed atmosphere described in your copy',
  },
  {
    id: 'wu-brass-metal',
    pattern: /\b(brass|bronze|steel|chrome|silver|iron|patina|hardware|ceramic|porcelain|espresso)\b/i,
    label: 'Patina & Metal',
    directive: 'restrained brushed metal and aged patina accents catching specular light',
    reason: 'Reflects hardware or vessel materials named in your write-up',
  },
  {
    id: 'wu-architecture',
    pattern: /\b(arch|corridor|courtyard|room|interior|hall|stair|lobby|threshold|brutalist|wall|ceiling)\b/i,
    label: 'Architectural Lines',
    directive: 'clean architectural framing with disciplined vertical lines and open negative space',
    reason: 'Supports the spatial setting described in your plate copy',
  },
  {
    id: 'wu-portrait',
    pattern: /\b(portrait|face|eyes|hands|figure|posture|silhouette|gaze|gesture|body)\b/i,
    label: 'Intimate Framing',
    directive: 'unposed editorial portrait framing with quiet natural posture and soft eye light',
    reason: 'Aligns with figurative presence in your write-up',
  },
  {
    id: 'wu-archive-paper',
    pattern: /\b(paper|page|letter|ink|archive|print|monograph|manuscript|note|book|magazine|film|analog)\b/i,
    label: 'Archival Print Grain',
    directive: 'subtle medium-format silver-halide grain and matte museum paper tonality',
    reason: 'Pairs with the archival print register in your copy',
  },
  {
    id: 'wu-crimson-oxblood',
    pattern: /\b(crimson|oxblood|vermilion|scarlet|wine|burgundy|terracotta|rust|ochre|red)\b/i,
    label: 'Warm Earth Accent',
    directive: 'restrained warm oxblood and terracotta color accent against muted neutral grounds',
    reason: 'Pulls warm pigment emphasis from your write-up',
  },
  {
    id: 'wu-green-cobalt',
    pattern: /\b(verdigris|emerald|sage|olive|cobalt|indigo|cerulean|lapis|blue|green)\b/i,
    label: 'Mineral Accent',
    directive: 'balanced cool mineral accent tones with low-saturation archival grading',
    reason: 'Pulls cool pigment accents referenced in your write-up',
  },
];

const HAS_LIGHTING_RE =
  /\b(light|lit|lighting|shadow|chiaroscuro|sunlight|daylight|skylight|glow|backlit|dusk|overcast|golden hour|flash|tungsten|window light)\b/i;
const HAS_FRAMING_RE =
  /\b(wide|close[- ]?up|macro|overhead|top[- ]?down|framing|composition|angle|medium shot|establishing|cropped|perspective|architectural|portrait|full[- ]?body)\b/i;
const HAS_LENS_RE =
  /\b(mm|lens|depth of field|bokeh|aperture|focus|sharp|grain|35mm|120mm|medium format|kodak|portra|ilford|film|analog|halide)\b/i;
const HAS_MATERIAL_RE =
  /\b(texture|tactile|matte|gloss|linen|wool|stone|travertine|concrete|ceramic|glass|metal|brass|paper|patina|velvet|leather|silk|wood)\b/i;

function normalizeHandle(raw?: string | null): string {
  return String(raw || '')
    .trim()
    .replace(/^[@*]+/, '')
    .toLowerCase();
}

function isDirectiveAlreadyIncluded(prompt: string, directive: string): boolean {
  const lowerPrompt = prompt.toLowerCase();
  const lowerDir = directive.toLowerCase();
  if (lowerPrompt.includes(lowerDir)) return true;
  const words = lowerDir
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 5);
  if (words.length >= 3) {
    const matches = words.filter((w) => lowerPrompt.includes(w)).length;
    return matches >= Math.ceil(words.length * 0.72);
  }
  return false;
}

function resolveToneCue(tone?: string | null): PlateRefinementSuggestion {
  const t = String(tone || '').toLowerCase();
  if (t.includes('noct') || t.includes('night') || t.includes('velvet')) {
    return {
      id: 'prompt-tone-noct',
      label: 'Nocturnal Depth',
      directive: 'deep obsidian shadows with gentle tungsten rim illumination',
      source: 'prompt',
      reason: 'Tuned to your edition’s nocturnal register',
    };
  }
  if (t.includes('brut') || t.includes('monolith') || t.includes('minimal')) {
    return {
      id: 'prompt-tone-brut',
      label: 'Stark Geometry',
      directive: 'disciplined geometric negative space and crisp tonal contrast',
      source: 'prompt',
      reason: 'Tuned to your edition’s minimal register',
    };
  }
  if (t.includes('poet') || t.includes('lyric') || t.includes('soft')) {
    return {
      id: 'prompt-tone-poet',
      label: 'Soft Diffusion',
      directive: 'soft halation around highlights with airy pastel shadow lift',
      source: 'prompt',
      reason: 'Tuned to your edition’s poetic register',
    };
  }
  return {
    id: 'prompt-tone-editorial',
    label: 'Archival Film Finish',
    directive: 'subtle analog 35mm film grain with restrained gallery color grading',
    source: 'prompt',
    reason: 'Balances digital flatness with editorial film warmth',
  };
}

/**
 * Generates contextual quick-refinement suggestions derived dynamically from
 * the current plate's image prompt, write-up copy, attached references, and
 * active image treatment.
 */
export function buildPlateRefinementSuggestions(
  input: BuildPlateRefinementInput
): PlateRefinementSuggestion[] {
  const prompt = (input.prompt || '').trim();
  const writeUpText = [input.headline || '', input.subhead || '', input.bodyCopy || '']
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
  const maxSuggestions = Math.max(4, Math.min(10, input.maxSuggestions ?? 7));

  const suggestions: PlateRefinementSuggestion[] = [];
  const seenIds = new Set<string>();
  const seenLabels = new Set<string>();

  const push = (item: PlateRefinementSuggestion) => {
    if (seenIds.has(item.id) || seenLabels.has(item.label.toLowerCase())) return;
    seenIds.add(item.id);
    seenLabels.add(item.label.toLowerCase());
    suggestions.push(item);
  };

  // 1. Prioritize concrete visual cues extracted from the plate write-up
  if (writeUpText) {
    for (const rule of WRITEUP_VISUAL_CUES) {
      if (suggestions.length >= maxSuggestions) break;
      if (!rule.pattern.test(writeUpText)) continue;
      if (isDirectiveAlreadyIncluded(prompt, rule.directive)) continue;
      push({
        id: rule.id,
        label: rule.label,
        directive: rule.directive,
        source: 'writeup',
        reason: rule.reason,
      });
    }
  }

  // 2. Add continuity refinements from bound Doll Passports & Specimen Cabinet items
  const activeRefs = (input.references || []).filter((r) => r.activeForGeneration !== false);
  for (const ref of activeRefs) {
    if (suggestions.length >= maxSuggestions) break;
    const display = ref.displayName || ref.handle.replace(/^[@*]+/, '');
    if (ref.kind === 'character' || ref.translationRole === 'character') {
      const directive = `preserve exact facial likeness and styling continuity for @${normalizeHandle(ref.handle)}`;
      if (!isDirectiveAlreadyIncluded(prompt, directive)) {
        push({
          id: `ref-doll-${ref.specimenId}`,
          label: `Keep @${normalizeHandle(ref.handle)}`,
          directive,
          source: 'reference',
          reason: `Anchors Doll Passport identity for ${display}`,
        });
      }
    } else {
      const directive = `integrate tactile visual character and material detail from ${display}`;
      if (!isDirectiveAlreadyIncluded(prompt, directive)) {
        push({
          id: `ref-spec-${ref.specimenId}`,
          label: `Anchor ${display.slice(0, 18)}`,
          directive,
          source: 'reference',
          reason: `References attached Specimen Cabinet item ${display}`,
        });
      }
    }
  }

  // 3. Suggest harmony cue for active image treatment
  if (input.activeTreatment && suggestions.length < maxSuggestions) {
    const tName = input.activeTreatment.name;
    const directive = `compose midtones and highlight roll-off to complement ${tName} emulsion`;
    if (!isDirectiveAlreadyIncluded(prompt, directive)) {
      push({
        id: `treat-${input.activeTreatment.id}`,
        label: `Tune for ${tName.slice(0, 16)}`,
        directive,
        source: 'treatment',
        reason: `Prepares lighting contrast for the active “${tName}” look`,
      });
    }
  }

  // 4. Fill missing technical craft dimensions based on what the prompt lacks
  if (suggestions.length < maxSuggestions && !HAS_LIGHTING_RE.test(prompt)) {
    push({
      id: 'prompt-gap-lighting',
      label: 'Soft Window Light',
      directive: 'soft diffused natural window light with gentle shadow modeling',
      source: 'prompt',
      reason: 'Your image prompt does not yet specify lighting',
    });
  }

  if (suggestions.length < maxSuggestions && !HAS_FRAMING_RE.test(prompt)) {
    push({
      id: 'prompt-gap-framing',
      label: 'Editorial Framing',
      directive: 'composed medium-wide editorial framing with generous breathing room',
      source: 'prompt',
      reason: 'Adds composition guidance missing from your prompt',
    });
  }

  if (suggestions.length < maxSuggestions && !HAS_LENS_RE.test(prompt)) {
    push({
      id: 'prompt-gap-lens',
      label: 'Shallow Depth',
      directive: 'medium-format shallow depth of field with crisp subject plane',
      source: 'prompt',
      reason: 'Adds optical focus and depth cues missing from your prompt',
    });
  }

  if (suggestions.length < maxSuggestions && !HAS_MATERIAL_RE.test(prompt)) {
    push({
      id: 'prompt-gap-material',
      label: 'Tactile Surfaces',
      directive: 'honest tactile surface grain with zero glossy CGI sheen',
      source: 'prompt',
      reason: 'Grounds objects in physical materiality',
    });
  }

  if (suggestions.length < maxSuggestions) {
    const toneCue = resolveToneCue(input.zineTone ? String(input.zineTone) : null);
    if (!isDirectiveAlreadyIncluded(prompt, toneCue.directive)) {
      push(toneCue);
    }
  }

  return suggestions.slice(0, maxSuggestions);
}

export function buildPlateReferenceFromSpecimen(specimen: SpecimenRecord): PlateReference {
  const cleanHandle = (specimen.starTag || specimen.title || specimen.id)
    .trim()
    .replace(/^[*@]+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || specimen.id;

  const thumbnailUrl =
    specimen.imageUrl ||
    specimen.assetDataUrl ||
    specimen.dataUrl ||
    specimen.previewSvgUrl ||
    undefined;

  const catLower = String(specimen.category || '').toLowerCase();
  const normalizedKind: PlateReference['kind'] =
    catLower.includes('garment') || catLower.includes('wardrobe')
      ? 'garment'
      : catLower.includes('place') || catLower.includes('arch')
      ? 'place'
      : catLower.includes('palette') || catLower.includes('color')
      ? 'palette'
      : catLower.includes('texture') || catLower.includes('material')
      ? 'texture'
      : 'object';

  const translationRole: NonNullable<PlateReference['translationRole']> =
    normalizedKind === 'texture'
      ? 'material'
      : normalizedKind === 'palette'
      ? 'palette'
      : normalizedKind === 'garment'
      ? 'garment'
      : 'object';

  return {
    specimenId: specimen.id,
    handle: `*${cleanHandle}`,
    displayName: specimen.title || cleanHandle,
    kind: normalizedKind,
    sourceChamber: 'cabinet',
    sourceCollection: 'specimens',
    thumbnailUrl,
    usage: ['image', 'style'],
    strength: 'balanced',
    translationRole,
    roleAssignmentOrigin: 'explicit',
    activeForGeneration: true,
    allowGeneration: true,
    allowPublication: specimen.visibility === 'public',
    visibility:
      specimen.visibility === 'public'
        ? 'public'
        : specimen.visibility === 'unlisted' || specimen.visibility === 'clique'
        ? 'unlisted'
        : 'private',
  };
}

export function buildPlateReferenceFromDoll(doll: DollRecord): PlateReference {
  const cleanHandle = (doll.starTag || doll.name || doll.id)
    .trim()
    .replace(/^[@*]+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '') || doll.id;

  const traits = Array.isArray(doll.appearanceTraits)
    ? doll.appearanceTraits.map((t) => t.trim()).filter(Boolean).slice(0, 4)
    : [];

  return {
    specimenId: doll.id,
    handle: `@${cleanHandle}`,
    displayName: doll.name || cleanHandle,
    kind: 'character',
    sourceChamber: 'cabinet',
    sourceCollection: 'dolls',
    thumbnailUrl: doll.canonicalPortraitUrl || doll.baseDollUrl || undefined,
    usage: ['image', 'style', 'text'],
    strength: 'strong',
    translationRole: 'character',
    roleAssignmentOrigin: 'explicit',
    activeForGeneration: true,
    preserveDirectives:
      traits.length > 0
        ? [`preserve facial likeness of ${doll.name}`, ...traits]
        : [`preserve facial likeness and signature styling of ${doll.name}`],
    allowGeneration: true,
    allowPublication: doll.visibility === 'public',
    visibility:
      doll.visibility === 'public'
        ? 'public'
        : doll.visibility === 'unlisted' || doll.visibility === 'clique'
        ? 'unlisted'
        : 'private',
  };
}
