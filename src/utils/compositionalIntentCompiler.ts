import type {
  CompositionalAxisInfluence,
  CompositionalDescriptorId,
  CompositionalEpistemicPosture,
  CompositionalGatewayPacket,
  CompositionalIntentInput,
  CompositionalStructureFreedom,
  CompositionalStructuralLogic,
  CreativeDirectionMode,
  GatewayDirectiveConflict,
  StudioEffortMode,
  ToneTag,
  ZineContent,
} from '../types';

export interface SuggestedIntentDescriptorMeta {
  id: CompositionalDescriptorId;
  label: string;
  shortLabel: string;
  category: 'foundational' | 'analytical' | 'imaginative' | 'formal';
  description: string;
  promptCue: string;
}

export const SUGGESTED_INTENT_DESCRIPTORS: readonly SuggestedIntentDescriptorMeta[] = [
  {
    id: 'editorial',
    label: 'Editorial',
    shortLabel: 'Editorial',
    category: 'foundational',
    description: 'Curatorial reporting, cultural framing, and grounded publication craft.',
    promptCue:
      'Editorial curation & cultural reporting: anchor observations in concrete material detail, clear argument progression, and discerning magazine-grade framing.',
  },
  {
    id: 'fiction',
    label: 'Fiction',
    shortLabel: 'Fiction',
    category: 'imaginative',
    description: 'Original narrative scenes, characters, dialogue, and invented worlds.',
    promptCue:
      'Fictional storytelling & worldbuilding: stage inhabited scenes, original characters, lived sensory blocking, and narrative momentum faithful to the inquiry.',
  },
  {
    id: 'concept',
    label: 'Concept',
    shortLabel: 'Concept',
    category: 'imaginative',
    description: 'Conceptual art direction, formal propositions, and symbolic staging.',
    promptCue:
      'Conceptual proposition & art direction: treat the edition as a cohesive conceptual work with deliberate formal rules, symbolic tableaux, and high-specificity visual staging.',
  },
  {
    id: 'critical_essay',
    label: 'Critical Essay',
    shortLabel: 'Essay',
    category: 'analytical',
    description: 'Thesis-driven cultural criticism, close reading, and intellectual rigor.',
    promptCue:
      'Critical essayism: sustain an incisive analytical thesis, close formal reading, and nuanced counter-arguments without generic academic filler.',
  },
  {
    id: 'speculative',
    label: 'Speculative',
    shortLabel: 'Speculative',
    category: 'imaginative',
    description: 'Counterfactual histories, near-future artifacts, and thought experiments.',
    promptCue:
      'Speculative inquiry: extrapolate counterfactual futures, imagined archival artifacts, or alternate institutional histories with rigorous internal logic.',
  },
  {
    id: 'archival',
    label: 'Archival',
    shortLabel: 'Archival',
    category: 'analytical',
    description: 'Provenance notes, catalog indexing, and material documentation.',
    promptCue:
      'Archival monograph & cataloguing: attend to provenance, material substrates, specimen indices, and documentary precision.',
  },
  {
    id: 'manifesto',
    label: 'Manifesto',
    shortLabel: 'Manifesto',
    category: 'formal',
    description: 'Declarative propositions, creative doctrine, and sharp polemical clarity.',
    promptCue:
      'Manifesto register: articulate load-bearing creative convictions, crisp axioms, and unmistakable directional stakes.',
  },
  {
    id: 'dramatic_scene',
    label: 'Scene / Dialogue',
    shortLabel: 'Scene',
    category: 'formal',
    description: 'Cinematic blocking, dramatic exchanges, and chamber-play tension.',
    promptCue:
      'Dramatic & scene-led form: foreground spatial blocking, spoken subtext, atmospheric room tone, and dramatic turning points.',
  },
  {
    id: 'field_study',
    label: 'Field Study',
    shortLabel: 'Field Study',
    category: 'analytical',
    description: 'First-hand spatial observation, lived texture, and ethnographic detail.',
    promptCue:
      'Observational field study: record concrete environmental details, gestures, thresholds, and lived material traces as witnessed in situ.',
  },
  {
    id: 'poetic',
    label: 'Poetic',
    shortLabel: 'Poetic',
    category: 'formal',
    description: 'Lyrical compression, associative imagery, and resonant cadence.',
    promptCue:
      'Poetic & lyrical cadence: favor image-dense compression, rhythmic precision, and resonant silence over exhaustive exposition.',
  },
] as const;

export interface EpistemicPostureOptionMeta {
  id: CompositionalEpistemicPosture;
  label: string;
  shortLabel: string;
  description: string;
  factualEvidenceRule: string;
  interpretationRule: string;
  fictionalInventionRule: string;
}

export const EPISTEMIC_POSTURE_OPTIONS: readonly EpistemicPostureOptionMeta[] = [
  {
    id: 'adaptive',
    label: 'Adaptive (Inferred from Inquiry & Intent)',
    shortLabel: 'Adaptive',
    description:
      'Infers epistemic boundaries from your inquiry, active descriptors, and grounding settings while keeping fact, interpretation, and invention distinct.',
    factualEvidenceRule: '',
    interpretationRule: '',
    fictionalInventionRule: '',
  },
  {
    id: 'evidentiary',
    label: 'Evidentiary & Verifiable',
    shortLabel: 'Evidentiary',
    description:
      'Grounds claims strictly in supplied materials, verified sources, and observable fact; prohibits fabricated citations or unmarked invention.',
    factualEvidenceRule:
      'Anchor factual claims strictly in supplied references, verified grounding sources, or established historical/material record. Never fabricate dates, quotes, institutions, or URLs.',
    interpretationRule:
      'Frame analytical synthesis transparently as critical reading or hypothesis rather than undocumented fact.',
    fictionalInventionRule:
      'Do not introduce fictional events, invented characters, or fabricated archival documents as factual evidence.',
  },
  {
    id: 'interpretive',
    label: 'Interpretive & Essayistic',
    shortLabel: 'Interpretive',
    description:
      'Balances verifiable cultural/material evidence with critical thesis, close reading, and analytical perspective.',
    factualEvidenceRule:
      'Keep all named works, historical references, and cited sources accurate and verifiable; never invent citations.',
    interpretationRule:
      'Develop bold, discerning cultural and aesthetic interpretation, clearly distinguishing critical argument from raw empirical record.',
    fictionalInventionRule:
      'Reserve imaginative staging for explicitly rhetorical analogies or clearly framed dramatizations (such as the Screenwrite plate), never conflating them with factual reporting.',
  },
  {
    id: 'hybrid_explicit',
    label: 'Hybrid · Grounded Evidence + Explicit Invention',
    shortLabel: 'Hybrid',
    description:
      'Combines real cultural/material grounding with intentional fictional or speculative framing while keeping the seam between fact and invention legible.',
    factualEvidenceRule:
      'Preserve the accuracy of all real-world references, bound specimens, and verified grounding sources; never attach fabricated URLs or false citations to invented elements.',
    interpretationRule:
      'Use analytical passages to bridge real material context and conceptual/speculative propositions without blurring epistemic provenance.',
    fictionalInventionRule:
      'Deploy fictional scenes, speculative artifacts, or counterfactual framing openly and deliberately so the reader experiences both grounded truth and imaginative invention without deception.',
  },
  {
    id: 'fictional_invention',
    label: 'Fictional & Speculative Worldbuilding',
    shortLabel: 'Worldbuilding',
    description:
      'Prioritizes original narrative invention, imagined archives, characters, and conceptual worlds inspired by your inquiry.',
    factualEvidenceRule:
      'Where real-world locations, physics, or historical touchpoints appear, handle them coherently without fabricating fake academic URLs or claiming literal documentary verification.',
    interpretationRule:
      'Channel thematic and semiotic commentary from inside the conceptual/narrative logic of the work.',
    fictionalInventionRule:
      'Embrace full imaginative license across characters, settings, speculative objects, mythic lineages, and cinematic plate staging faithful to the user inquiry.',
  },
] as const;

export interface StructuralLogicOptionMeta {
  id: CompositionalStructuralLogic;
  label: string;
  shortLabel: string;
  description: string;
  progressionGuidance: string;
}

export const STRUCTURAL_LOGIC_OPTIONS: readonly StructuralLogicOptionMeta[] = [
  {
    id: 'adaptive',
    label: 'Adaptive Progression',
    shortLabel: 'Adaptive',
    description: 'Selects the structural arc best suited to your inquiry and chosen descriptors.',
    progressionGuidance: '',
  },
  {
    id: 'query_native',
    label: 'Query-Native · Organic Form',
    shortLabel: 'Query-Native',
    description:
      'Invents a bespoke Act & Plate rhythm directly from your query and Intent — no pre-baked essay formula.',
    progressionGuidance:
      'Invent the Act titles, movement pacing, plate visual grammar, and transitions organically from the user’s query and Intent & Form. Do NOT force a stock academic "Premise → Codification → Counter-Evidence → Synthesis" sequence; let the subject determine whether the Acts behave like chapters, catalog plates, manifesto axioms, field dispatches, scenes, intimate notes, or conceptual shifts.',
  },
  {
    id: 'thesis_evidence_synthesis',
    label: 'Thesis · Evidence · Synthesis',
    shortLabel: 'Thesis → Synthesis',
    description: 'Opens with a sharp proposition, tests it against material evidence, and resolves into a synthesis.',
    progressionGuidance:
      'Structure the Acts as a disciplined progression: establish the governing thesis in Act I, test and complicate it through concrete material/cultural evidence across middle Acts, and arrive at a load-bearing synthesis.',
  },
  {
    id: 'episodic_narrative',
    label: 'Episodic / Narrative Arc',
    shortLabel: 'Narrative Arc',
    description: 'Unfolds chronologically or through linked narrative episodes with rising stakes and aftermath.',
    progressionGuidance:
      'Unfold the edition across sequential narrative chapters—inciting threshold, lived escalation, pivotal encounter, and lingering aftermath—preserving temporal and spatial continuity.',
  },
  {
    id: 'dialectical_counterpoint',
    label: 'Dialectical Counterpoint',
    shortLabel: 'Dialectical',
    description: 'Alternates between opposing forces, perspectives, or registers (e.g. archive vs. speculation).',
    progressionGuidance:
      'Organize the Acts in deliberate counterpoint, alternating contrasting poles or registers (e.g. documented fact vs. speculative refraction, intimacy vs. institution) so friction generates insight.',
  },
  {
    id: 'constellation_fragments',
    label: 'Constellation / Fragments',
    shortLabel: 'Constellation',
    description: 'Arranges autonomous vignettes, field notes, and specimen readings around a shared gravitational center.',
    progressionGuidance:
      'Compose the edition as a curated constellation of crisp, autonomous fragments, specimen notes, and oblique angles orbiting the central inquiry without forced linear transitions.',
  },
  {
    id: 'dramatic_scene_led',
    label: 'Dramatic / Scene-Led',
    shortLabel: 'Scene-Led',
    description: 'Leads each movement with an inhabited spatial scene or dialogue before widening into reflection.',
    progressionGuidance:
      'Open each movement inside a concrete, sensory scene, gesture, or spoken exchange before widening the lens into structural reflection.',
  },
] as const;

export interface StructureFreedomOptionMeta {
  id: CompositionalStructureFreedom;
  label: string;
  shortLabel: string;
  description: string;
  directive: string;
}

export const STRUCTURE_FREEDOM_OPTIONS: readonly StructureFreedomOptionMeta[] = [
  {
    id: 'query_led',
    label: 'Query-Led · Open Form',
    shortLabel: 'Query-Led',
    description:
      'Your query and Intent & Form freely dictate how Acts, Plates, headlines, and layouts unfold without rigid academic templates.',
    directive:
      'QUERY-LED OPEN FORM: Give the user’s query and Intent & Form sovereign command over Act architecture, section cadence, plate layouts, and voice. Break out of formulaic "Premise → Institutional Codification → Counter-Evidence → Synthesis" blueprints—shape every Act and Plate natively around what this specific query wants to be (e.g., manifesto, catalog, diary, worldbuilding dossier, visual report, dialogue, meditation, or hybrid).',
  },
  {
    id: 'balanced',
    label: 'Balanced · Guided Arc',
    shortLabel: 'Balanced Arc',
    description:
      'Keeps Acts and Plates responsive to your query while maintaining a clear curatorial progression.',
    directive:
      'BALANCED GUIDED ARC: Let the user’s query and Intent & Form define each Act’s voice, subject angles, and plate visuals while preserving a coherent editorial arc from opening threshold to closing resonance.',
  },
  {
    id: 'structured_arc',
    label: 'Structured Monograph',
    shortLabel: 'Monograph',
    description:
      'Applies Mimi’s classic disciplined multi-act editorial & analytical architecture.',
    directive:
      'STRUCTURED MONOGRAPH: Follow a disciplined multi-act editorial architecture with crisp thematic progression, analytical tension, and formal curatorial rigor tailored to the user’s inquiry.',
  },
] as const;

export interface AxisInfluenceOptionMeta {
  id: CompositionalAxisInfluence;
  label: string;
  shortLabel: string;
  description: string;
  directive: string;
}

export const AXIS_INFLUENCE_OPTIONS: readonly AxisInfluenceOptionMeta[] = [
  {
    id: 'off',
    label: 'Off · Pure Query',
    shortLabel: 'Axis Off',
    description:
      'Bypass Axis & Tailor calibration completely so 100% of structure, taste, and imagery comes from this query and Intent.',
    directive:
      'AXIS & TAILOR BYPASSED (0%): Ignore background Axis calibration and profile taste heuristics. Derive 100% of the structural architecture, prose voice, visual vocabulary, and plate staging directly from the user’s query, uploaded media, and Intent & Form.',
  },
  {
    id: 'whisper',
    label: 'Subtle Accent',
    shortLabel: 'Axis Subtle',
    description:
      'Query and Intent lead ~90% of Acts & Plates; Axis & Tailor act only as a faint atmospheric undertone.',
    directive:
      'AXIS & TAILOR SUBTLE ACCENT (~15%): Let the user’s query and Intent & Form own Act structure, subject framing, and plate concepts completely. Treat Axis/Tailor cues strictly as a light atmospheric finishing glaze—never let Axis override format, vocabulary, or creative freshness.',
  },
  {
    id: 'balanced',
    label: 'Balanced Lens',
    shortLabel: 'Axis Balanced',
    description:
      'Query and Intent lead the structure while Axis & Tailor filter editorial taste and visual palette smoothly.',
    directive:
      'AXIS & TAILOR BALANCED LENS (~45%): Keep the user’s query and Intent & Form in command of subject and Act structure, while filtering cadence, curatorial taste, and visual palette smoothly through the user’s Axis & Tailor calibration.',
  },
  {
    id: 'anchored',
    label: 'Anchored Signature',
    shortLabel: 'Axis Anchored',
    description:
      'Apply strong Axis & Tailor calibration across editorial voice, palette, and curatorial framing.',
    directive:
      'AXIS & TAILOR ANCHORED SIGNATURE (~80%): Honor the user’s literal query and Intent & Form while strongly inflecting prose cadence, palette, materiality, and curatorial perspective through the user’s Axis & Tailor calibration.',
  },
] as const;

export const COMPOSITIONAL_INTENT_UI_COPY = {
  heading: 'Intent & Form',
  description:
    'Articulate the purpose, narrative logic and expressive direction of your composition. Combine editorial, fictional, conceptual and other creative approaches, or define your own.',
  subDescription:
    'Mimi translates your intent into an adaptive compositional specification while preserving the integrity of your original inquiry.',
} as const;

export function createDefaultCompositionalIntent(): CompositionalIntentInput {
  return {
    verbatimDirective: '',
    descriptors: [],
    epistemicPosture: 'adaptive',
    structuralLogic: 'adaptive',
    structureFreedom: 'query_led',
    axisInfluence: 'whisper',
    explicitConstraints: '',
    migratedFromLegacyMode: null,
  };
}

export function normalizeDescriptorId(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function getDescriptorLabel(id: string): string {
  const normalized = normalizeDescriptorId(id);
  const found = SUGGESTED_INTENT_DESCRIPTORS.find((d) => d.id === normalized);
  if (found) return found.label;
  return normalized
    .split('_')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function normalizeCompositionalIntent(
  raw?: Partial<CompositionalIntentInput> | null
): CompositionalIntentInput {
  if (!raw || typeof raw !== 'object') {
    return createDefaultCompositionalIntent();
  }
  const verbatimDirective =
    typeof raw.verbatimDirective === 'string' ? raw.verbatimDirective : '';
  const seen = new Set<string>();
  const descriptors: string[] = [];
  if (Array.isArray(raw.descriptors)) {
    for (const item of raw.descriptors) {
      const clean = normalizeDescriptorId(item);
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        descriptors.push(clean);
      }
    }
  }
  const validPostures: CompositionalEpistemicPosture[] = [
    'adaptive',
    'evidentiary',
    'interpretive',
    'hybrid_explicit',
    'fictional_invention',
  ];
  const epistemicPosture: CompositionalEpistemicPosture = validPostures.includes(
    raw.epistemicPosture as CompositionalEpistemicPosture
  )
    ? (raw.epistemicPosture as CompositionalEpistemicPosture)
    : 'adaptive';

  const validStructures: CompositionalStructuralLogic[] = [
    'adaptive',
    'query_native',
    'thesis_evidence_synthesis',
    'episodic_narrative',
    'dialectical_counterpoint',
    'constellation_fragments',
    'dramatic_scene_led',
  ];
  const structuralLogic: CompositionalStructuralLogic = validStructures.includes(
    raw.structuralLogic as CompositionalStructuralLogic
  )
    ? (raw.structuralLogic as CompositionalStructuralLogic)
    : 'adaptive';

  const validFreedoms: CompositionalStructureFreedom[] = [
    'query_led',
    'balanced',
    'structured_arc',
  ];
  const structureFreedom: CompositionalStructureFreedom = validFreedoms.includes(
    raw.structureFreedom as CompositionalStructureFreedom
  )
    ? (raw.structureFreedom as CompositionalStructureFreedom)
    : 'query_led';

  const validAxisInfluences: CompositionalAxisInfluence[] = [
    'off',
    'whisper',
    'balanced',
    'anchored',
  ];
  const axisInfluence: CompositionalAxisInfluence = validAxisInfluences.includes(
    raw.axisInfluence as CompositionalAxisInfluence
  )
    ? (raw.axisInfluence as CompositionalAxisInfluence)
    : 'whisper';

  const explicitConstraints =
    typeof raw.explicitConstraints === 'string' ? raw.explicitConstraints : '';

  return {
    verbatimDirective,
    descriptors,
    epistemicPosture,
    structuralLogic,
    structureFreedom,
    axisInfluence,
    explicitConstraints,
    migratedFromLegacyMode: raw.migratedFromLegacyMode ?? null,
  };
}

export function isCompositionalIntentAdaptiveEmpty(
  intent?: Partial<CompositionalIntentInput> | null
): boolean {
  const norm = normalizeCompositionalIntent(intent);
  return (
    norm.verbatimDirective.trim().length === 0 &&
    norm.descriptors.length === 0 &&
    (norm.epistemicPosture || 'adaptive') === 'adaptive' &&
    (norm.structuralLogic || 'adaptive') === 'adaptive' &&
    (norm.structureFreedom || 'query_led') === 'query_led' &&
    (norm.axisInfluence || 'whisper') === 'whisper' &&
    (norm.explicitConstraints || '').trim().length === 0
  );
}

/**
 * Losslessly migrates legacy binary CreativeDirectionMode ('editorial' | 'fictional_conceptual')
 * into composable CompositionalIntentInput descriptors without overwriting any explicit
 * CompositionalIntentInput already configured on a draft or session.
 */
export function migrateLegacyCreativeModeToIntent(
  legacyMode?: CreativeDirectionMode | string | null,
  existingIntent?: Partial<CompositionalIntentInput> | null
): CompositionalIntentInput {
  if (existingIntent && !isCompositionalIntentAdaptiveEmpty(existingIntent)) {
    return normalizeCompositionalIntent(existingIntent);
  }
  if (!legacyMode) {
    return existingIntent
      ? normalizeCompositionalIntent(existingIntent)
      : createDefaultCompositionalIntent();
  }
  const clean = String(legacyMode).trim().toLowerCase();
  if (clean === 'fictional_conceptual' || clean === 'fictional' || clean === 'conceptual') {
    const descriptors =
      clean === 'fictional'
        ? ['fiction']
        : clean === 'conceptual'
        ? ['concept']
        : ['fiction', 'concept'];
    return {
      verbatimDirective: '',
      descriptors,
      epistemicPosture: 'adaptive',
      structuralLogic: 'adaptive',
      explicitConstraints: '',
      migratedFromLegacyMode: 'fictional_conceptual',
    };
  }
  if (clean === 'editorial') {
    return {
      verbatimDirective: '',
      descriptors: ['editorial'],
      epistemicPosture: 'adaptive',
      structuralLogic: 'adaptive',
      explicitConstraints: '',
      migratedFromLegacyMode: 'editorial',
    };
  }
  return createDefaultCompositionalIntent();
}

const IMAGINATIVE_DESCRIPTOR_SET = new Set([
  'fiction',
  'concept',
  'speculative',
  'dramatic_scene',
  'poetic',
]);

const DOCUMENTARY_DESCRIPTOR_SET = new Set([
  'editorial',
  'critical_essay',
  'archival',
  'field_study',
]);

/**
 * Derives a backward-compatible CreativeDirectionMode for legacy readers/fields while keeping
 * CompositionalIntentInput & CompositionalGatewayPacket as the canonical multi-descriptor model.
 */
export function deriveLegacyCreativeModeFromIntent(
  intent?: Partial<CompositionalIntentInput> | null,
  fallbackMode?: CreativeDirectionMode | string | null
): CreativeDirectionMode {
  if (!intent || isCompositionalIntentAdaptiveEmpty(intent)) {
    if (
      fallbackMode === 'fictional_conceptual' ||
      fallbackMode === 'fictional' ||
      fallbackMode === 'conceptual'
    ) {
      return 'fictional_conceptual';
    }
    return 'editorial';
  }
  const norm = normalizeCompositionalIntent(intent);
  if (norm.epistemicPosture === 'fictional_invention') {
    return 'fictional_conceptual';
  }
  if (norm.epistemicPosture === 'evidentiary') {
    return 'editorial';
  }
  const hasFictionOrConcept = norm.descriptors.some(
    (d) => d === 'fiction' || d === 'concept' || d === 'speculative'
  );
  const directiveMentionsFiction =
    /\b(fiction|fictional|novel|short story|speculative|surreal|mythic|invented world|fable|screenplay)\b/i.test(
      norm.verbatimDirective
    );
  if (hasFictionOrConcept || directiveMentionsFiction) {
    return 'fictional_conceptual';
  }
  return 'editorial';
}

/**
 * Returns true when an edition's Compositional Intent or legacy mode calls for conceptual,
 * speculative, or fictional visual staging on plates.
 */
export function hasConceptualOrFictionalStaging(
  content?: Partial<ZineContent> | null
): boolean {
  if (!content) return false;
  if (content.gatewayPacket) {
    const posture = content.gatewayPacket.epistemicPosture.value.mode;
    if (posture === 'fictional_invention' || posture === 'hybrid_explicit') {
      return true;
    }
    const allDesc = [
      ...content.gatewayPacket.explicitDescriptors,
      ...content.gatewayPacket.inferredDescriptors,
    ];
    if (allDesc.some((d) => IMAGINATIVE_DESCRIPTOR_SET.has(d))) {
      return true;
    }
  }
  if (content.compositionalIntent && !isCompositionalIntentAdaptiveEmpty(content.compositionalIntent)) {
    const norm = normalizeCompositionalIntent(content.compositionalIntent);
    if (
      norm.epistemicPosture === 'fictional_invention' ||
      norm.epistemicPosture === 'hybrid_explicit'
    ) {
      return true;
    }
    if (norm.descriptors.some((d) => IMAGINATIVE_DESCRIPTOR_SET.has(d))) {
      return true;
    }
  }
  return content.creativeDirectionMode === 'fictional_conceptual';
}

/**
 * Formats a concise, unboxed inline label for Studio trigger buttons and Edition headers.
 */
export function formatCompositionalIntentShortSummary(
  intent?: Partial<CompositionalIntentInput> | null,
  legacyMode?: CreativeDirectionMode | string | null
): string {
  const resolved =
    intent && !isCompositionalIntentAdaptiveEmpty(intent)
      ? normalizeCompositionalIntent(intent)
      : legacyMode === 'fictional_conceptual'
      ? migrateLegacyCreativeModeToIntent(legacyMode)
      : normalizeCompositionalIntent(intent);

  if (isCompositionalIntentAdaptiveEmpty(resolved)) {
    return 'Adaptive';
  }

  const parts: string[] = [];
  if (resolved.descriptors.length > 0) {
    const labels = resolved.descriptors.slice(0, 2).map(getDescriptorLabel);
    const extra = resolved.descriptors.length > 2 ? ` +${resolved.descriptors.length - 2}` : '';
    parts.push(`${labels.join(' · ')}${extra}`);
  } else if (resolved.verbatimDirective.trim()) {
    parts.push('Custom Intent');
  }

  if (resolved.epistemicPosture && resolved.epistemicPosture !== 'adaptive') {
    const p = EPISTEMIC_POSTURE_OPTIONS.find((o) => o.id === resolved.epistemicPosture);
    if (p && parts.length < 2) parts.push(p.shortLabel);
  } else if (resolved.structuralLogic && resolved.structuralLogic !== 'adaptive' && parts.length === 0) {
    const s = STRUCTURAL_LOGIC_OPTIONS.find((o) => o.id === resolved.structuralLogic);
    if (s) parts.push(s.shortLabel);
  }

  if (resolved.structureFreedom && resolved.structureFreedom !== 'query_led' && parts.length < 2) {
    const f = STRUCTURE_FREEDOM_OPTIONS.find((o) => o.id === resolved.structureFreedom);
    if (f) parts.push(f.shortLabel);
  }
  if (resolved.axisInfluence && resolved.axisInfluence !== 'whisper' && parts.length < 2) {
    const a = AXIS_INFLUENCE_OPTIONS.find((o) => o.id === resolved.axisInfluence);
    if (a) parts.push(a.shortLabel);
  }

  if (parts.length === 0 && resolved.explicitConstraints?.trim()) {
    return 'Constrained';
  }

  return parts.join(' · ') || 'Configured';
}

export interface CompileGatewayPacketInput {
  inquiryText: string;
  intent?: Partial<CompositionalIntentInput> | null;
  legacyCreativeMode?: CreativeDirectionMode | string | null;
  tone: ToneTag;
  effortMode?: StudioEffortMode;
  groundingEnabled?: boolean;
  requireCitations?: boolean;
  rawMode?: boolean;
  aestheticCalibrationMode?: string;
  personalTailorApplied?: boolean;
  brandLikenessApplied?: boolean;
  brandHouseName?: string | null;
  darkroomTreatmentId?: string | null;
  darkroomTreatmentName?: string | null;
  editorialLayoutSummary?: string | null;
  sonicDirectionSummary?: string | null;
}

function inferAdaptiveDescriptors(
  inquiry: string,
  groundingEnabled: boolean,
  requireCitations: boolean
): string[] {
  const text = inquiry.trim();
  if (!text) {
    return groundingEnabled ? ['editorial', 'archival'] : ['editorial'];
  }
  const inferred: string[] = [];
  if (
    /\b(story|fable|novel|character|protagonist|dialogue|imaginary|fiction|fictional|myth|once upon)\b/i.test(
      text
    )
  ) {
    inferred.push('fiction');
  }
  if (/\b(20[3-9]\d|21\d\d|future|speculative|counterfactual|alternate history|utopia|dystopia)\b/i.test(text)) {
    inferred.push('speculative');
  }
  if (/\b(concept|conceptual|installation|proposition|taxonomy of|manifest)\b/i.test(text)) {
    inferred.push('concept');
  }
  if (/\b(manifesto|we declare|against|axioms|doctrine)\b/i.test(text)) {
    inferred.push('manifesto');
  }
  if (/\b(archive|provenance|catalog|catalogue|specimen|index|collection)\b/i.test(text)) {
    inferred.push('archival');
  }
  if (/\b(scene|act i|dialogue|script|screenplay|interior|exterior)\b/i.test(text)) {
    inferred.push('dramatic_scene');
  }
  if (/\b(poem|poetic|ode|elegy|lyric|verse)\b/i.test(text)) {
    inferred.push('poetic');
  }
  if (
    groundingEnabled ||
    requireCitations ||
    /\b(history|essay|critique|analysis|report|journalism|study|survey|architecture|design)\b/i.test(text)
  ) {
    if (!inferred.includes('editorial')) inferred.unshift('editorial');
  }
  if (inferred.length === 0) {
    inferred.push('editorial');
  }
  return Array.from(new Set(inferred)).slice(0, 3);
}

/**
 * Detects tensions and contradictions across explicit user directives, intent descriptors,
 * epistemic posture, effort tier, citation enforcement, and governance controls so they can
 * be surfaced transparently during Lift rather than silently resolved.
 */
export function detectCompositionalIntentConflicts(
  params: CompileGatewayPacketInput & { normalizedIntent: CompositionalIntentInput }
): GatewayDirectiveConflict[] {
  const conflicts: GatewayDirectiveConflict[] = [];
  const { normalizedIntent } = params;
  const combinedDirectiveText = `${normalizedIntent.verbatimDirective}\n${
    normalizedIntent.explicitConstraints || ''
  }`.trim();

  const hasFictionTag = normalizedIntent.descriptors.some(
    (d) => d === 'fiction' || d === 'speculative'
  );
  const directiveRequestsFiction =
    /\b(fictional|invented world|invent a|fabricate|imaginary character|short story|fairy tale|mythic fiction|pure fiction|surrealist fiction)\b/i.test(
      combinedDirectiveText
    );
  const directiveDemandsStrictFact =
    /\b(strictly factual|non-fiction only|no fiction|zero invention|do not invent|documentary fact only|verified facts only|purely evidentiary)\b/i.test(
      combinedDirectiveText
    );

  // 1. Require Citations + Fictional / Invented premise
  if (
    params.requireCitations &&
    (hasFictionTag ||
      normalizedIntent.epistemicPosture === 'fictional_invention' ||
      directiveRequestsFiction)
  ) {
    conflicts.push({
      id: 'conflict_citations_vs_fiction',
      severity: 'warning',
      title: 'Citations Required vs. Fictional / Speculative Intent',
      summary:
        'Strict citation grounding is active alongside Fictional or Speculative intent. Invented worlds cannot carry fabricated citations—real-world passages will be cited while fictional invention will be kept explicitly distinct unless you adjust Grounding or Intent & Form.',
      involvedControls: ['Research Grounding (Require Citations)', 'Intent & Form'],
    });
  }

  // 2. Evidentiary Posture vs. Fictional / Speculative Tag or Write-In
  if (
    normalizedIntent.epistemicPosture === 'evidentiary' &&
    (hasFictionTag || directiveRequestsFiction)
  ) {
    conflicts.push({
      id: 'conflict_evidentiary_vs_fiction',
      severity: 'warning',
      title: 'Evidentiary Posture vs. Fictional / Speculative Direction',
      summary:
        'Epistemic Posture is set to Evidentiary & Verifiable, which prohibits fictional invention, while Fiction/Speculative direction is also requested. Consider switching Epistemic Posture to Hybrid or removing the conflicting directive before composing.',
      involvedControls: ['Epistemic Posture (Evidentiary)', 'Intent & Form'],
    });
  }

  // 3. Fictional Worldbuilding Posture vs. Strict Non-Fiction Write-In Constraint
  if (
    normalizedIntent.epistemicPosture === 'fictional_invention' &&
    directiveDemandsStrictFact
  ) {
    conflicts.push({
      id: 'conflict_worldbuilding_vs_strict_fact',
      severity: 'warning',
      title: 'Fictional Worldbuilding Posture vs. Non-Fiction Constraint',
      summary:
        'Epistemic Posture is set to Fictional Worldbuilding, but your written directive demands strictly factual / zero-invention reporting. Explicit written constraints take precedence, creating a directive conflict to review.',
      involvedControls: ['Epistemic Posture (Worldbuilding)', 'Intent & Form Write-In'],
    });
  }

  // 4. Strict Non-Fiction Write-In vs. Selected Fiction / Speculative Tag
  if (
    directiveDemandsStrictFact &&
    hasFictionTag &&
    normalizedIntent.epistemicPosture !== 'fictional_invention'
  ) {
    conflicts.push({
      id: 'conflict_nonfiction_constraint_vs_fiction_tag',
      severity: 'tension',
      title: 'Written Non-Fiction Constraint vs. Fiction / Speculative Tag',
      summary:
        'Your written directive specifies zero invention / strictly factual reporting while the Fiction or Speculative intent tag is also selected.',
      involvedControls: ['Intent & Form Write-In', 'Suggested Intent Tags'],
    });
  }

  // 5. Lite Effort Mode vs. Exhaustive Multi-Chapter Monograph Directive
  if (
    params.effortMode === 'lite' &&
    /\b(exhaustive|comprehensive monograph|multi-chapter|five[-\s]?act|5[-\s]?act|7[-\s]?act|long[-\s]?form treatise|unabridged)\b/i.test(
      combinedDirectiveText
    )
  ) {
    conflicts.push({
      id: 'conflict_lite_effort_vs_exhaustive_directive',
      severity: 'tension',
      title: 'Lite Effort Mode vs. Exhaustive Long-Form Directive',
      summary:
        'Effort Mode is set to Lite (concise 3-act synthesis), while Intent & Form requests an exhaustive or multi-chapter monograph. Switch Effort Mode to Deep or Normal if full structural breadth is desired.',
      involvedControls: ['Effort Mode (Lite)', 'Intent & Form'],
    });
  }

  // 6. Raw Mode Active vs. Explicit Tailor / Brand Likeness Reference in Intent
  if (
    params.rawMode &&
    /\b(personal tailor|taste dna|style dna|brand likeness|house identity|brand doctrine)\b/i.test(
      combinedDirectiveText
    )
  ) {
    conflicts.push({
      id: 'conflict_raw_mode_vs_calibration_intent',
      severity: 'warning',
      title: 'Raw Mode Bypass vs. Aesthetic Calibration Directive',
      summary:
        'Raw Mode is enabled (bypassing Personal Tailor and Brand Likeness), while Intent & Form explicitly references Tailor or Brand Likeness conditioning.',
      involvedControls: ['Governance (Raw Mode)', 'Intent & Form'],
    });
  }

  // 7. Structural Contradiction (Constellation Fragments vs. Strict Linear Chronology)
  if (
    normalizedIntent.structuralLogic === 'constellation_fragments' &&
    /\b(strictly linear|chronological timeline only|unbroken single narrative|step-by-step chronology)\b/i.test(
      combinedDirectiveText
    )
  ) {
    conflicts.push({
      id: 'conflict_structure_fragments_vs_linear',
      severity: 'tension',
      title: 'Constellation Structure vs. Strictly Linear Directive',
      summary:
        'Structural Logic is set to Constellation / Fragments while your written directive requests a strictly linear chronological sequence.',
      involvedControls: ['Structural Logic', 'Intent & Form Write-In'],
    });
  } else if (
    normalizedIntent.structuralLogic === 'episodic_narrative' &&
    /\b(non-linear fragments only|anti-narrative|atemporal fragments|no narrative arc)\b/i.test(
      combinedDirectiveText
    )
  ) {
    conflicts.push({
      id: 'conflict_structure_narrative_vs_antinarrative',
      severity: 'tension',
      title: 'Episodic Narrative Structure vs. Anti-Narrative Directive',
      summary:
        'Structural Logic is set to Episodic / Narrative Arc while your written directive specifies non-linear or anti-narrative fragments.',
      involvedControls: ['Structural Logic', 'Intent & Form Write-In'],
    });
  }

  return conflicts;
}

/**
 * Compiles the user's authoritative Studio inquiry and optional Compositional Intent into a
 * provider-independent CompositionalGatewayPacket. Preserves the verbatim directive, separates
 * explicit instructions from adaptive inferences, enforces explicit-over-inferred precedence,
 * and preserves the epistemic distinction between factual evidence, interpretation, and invention.
 */
export function compileCompositionalGatewayPacket(
  input: CompileGatewayPacketInput
): CompositionalGatewayPacket {
  const authoritativeInquiry = (input.inquiryText || '').trim();
  const normalizedIntent =
    input.intent && !isCompositionalIntentAdaptiveEmpty(input.intent)
      ? normalizeCompositionalIntent(input.intent)
      : input.legacyCreativeMode
      ? migrateLegacyCreativeModeToIntent(input.legacyCreativeMode, input.intent)
      : normalizeCompositionalIntent(input.intent);

  const verbatimDirective = normalizedIntent.verbatimDirective;
  const trimmedDirective = verbatimDirective.trim();
  const trimmedExplicitConstraints = (normalizedIntent.explicitConstraints || '').trim();

  const isAdaptive =
    isCompositionalIntentAdaptiveEmpty(normalizedIntent) &&
    !normalizedIntent.migratedFromLegacyMode;

  const explicitDescriptors = [...normalizedIntent.descriptors];
  const inferredDescriptors =
    explicitDescriptors.length === 0
      ? inferAdaptiveDescriptors(
          `${authoritativeInquiry} ${trimmedDirective}`.trim(),
          Boolean(input.groundingEnabled),
          Boolean(input.requireCitations)
        )
      : [];

  const activeDescriptors =
    explicitDescriptors.length > 0 ? explicitDescriptors : inferredDescriptors;

  // 1. Purpose (explicit when user wrote Intent & Form, inferred when left empty)
  const purposeField: CompositionalGatewayPacket['purpose'] = trimmedDirective
    ? {
        value: trimmedDirective,
        source: 'explicit_user',
        rationale: 'Preserved verbatim from the author’s Intent & Form directive.',
      }
    : {
        value: authoritativeInquiry
          ? `Fulfill the authoritative Studio inquiry ("${authoritativeInquiry.slice(0, 180)}${
              authoritativeInquiry.length > 180 ? '…' : ''
            }") through an adaptive composition calibrated to its subject and material stakes.`
          : 'Develop a cohesive multi-plate Studio composition grounded in the staged media and references.',
        source: 'inferred_adaptive',
        rationale: 'Adaptively synthesized because Intent & Form write-in was left open.',
      };

  // 2. Narrative Approach (composable, non-exclusive descriptors)
  const approachCues = activeDescriptors.map((id) => {
    const meta = SUGGESTED_INTENT_DESCRIPTORS.find((d) => d.id === id);
    return meta ? meta.promptCue : `${getDescriptorLabel(id)} approach.`;
  });
  const approachLabels = activeDescriptors.map(getDescriptorLabel);

  const narrativeApproachField: CompositionalGatewayPacket['narrativeApproach'] =
    explicitDescriptors.length > 0 || Boolean(trimmedDirective)
      ? {
          value: {
            summary:
              explicitDescriptors.length > 0
                ? `Composable synthesis combining ${approachLabels.join(' + ')}${
                    trimmedDirective ? ' guided by explicit Intent & Form direction' : ''
                  }. ${approachCues.join(' ')}`.trim()
                : `Custom author-directed approach: ${trimmedDirective}`,
            composableApproaches:
              explicitDescriptors.length > 0 ? explicitDescriptors : inferredDescriptors,
          },
          source: 'explicit_user',
          rationale:
            normalizedIntent.migratedFromLegacyMode
              ? `Translated compatibly from legacy "${normalizedIntent.migratedFromLegacyMode}" setting into composable descriptors.`
              : 'Explicitly selected by the author in Intent & Form.',
        }
      : {
          value: {
            summary: `Adaptive compositional approach (${approachLabels.join(
              ' + '
            )}): ${approachCues.join(' ')}`,
            composableApproaches: inferredDescriptors,
          },
          source: 'inferred_adaptive',
          rationale: 'Adaptively inferred from the Studio inquiry and grounding posture.',
        };

  // 3. Epistemic Posture (preserving strict distinction between factual evidence, interpretation, and invention)
  const hasImaginative = activeDescriptors.some((d) => IMAGINATIVE_DESCRIPTOR_SET.has(d));
  const hasDocumentary = activeDescriptors.some((d) => DOCUMENTARY_DESCRIPTOR_SET.has(d));

  let resolvedPostureMode: Exclude<CompositionalEpistemicPosture, 'adaptive'>;
  let postureSource: 'explicit_user' | 'inferred_adaptive';

  if (normalizedIntent.epistemicPosture && normalizedIntent.epistemicPosture !== 'adaptive') {
    resolvedPostureMode = normalizedIntent.epistemicPosture;
    postureSource = 'explicit_user';
  } else {
    postureSource = 'inferred_adaptive';
    if (hasImaginative && (hasDocumentary || input.groundingEnabled || input.requireCitations)) {
      resolvedPostureMode = 'hybrid_explicit';
    } else if (hasImaginative && !hasDocumentary) {
      resolvedPostureMode = 'fictional_invention';
    } else if (input.requireCitations) {
      resolvedPostureMode = 'evidentiary';
    } else {
      resolvedPostureMode = 'interpretive';
    }
  }

  const postureMeta =
    EPISTEMIC_POSTURE_OPTIONS.find((o) => o.id === resolvedPostureMode) ||
    EPISTEMIC_POSTURE_OPTIONS[2];

  const epistemicPostureField: CompositionalGatewayPacket['epistemicPosture'] = {
    value: {
      mode: resolvedPostureMode,
      label: postureMeta.label,
      factualEvidenceRule: postureMeta.factualEvidenceRule,
      interpretationRule: postureMeta.interpretationRule,
      fictionalInventionRule: postureMeta.fictionalInventionRule,
    },
    source: postureSource,
    rationale:
      postureSource === 'explicit_user'
        ? 'Explicitly configured in Structural & Epistemic Controls.'
        : 'Adaptively calibrated to preserve the boundary between factual evidence, interpretation, and fictional invention.',
  };

  // 4. Structural Logic + Structure Freedom + Axis Influence
  const hasExplicitStructureFreedom = Boolean(
    input.intent &&
      typeof input.intent === 'object' &&
      input.intent.structureFreedom &&
      input.intent.structureFreedom !== 'query_led'
  );
  const resolvedFreedomMode: CompositionalStructureFreedom =
    normalizedIntent.structureFreedom || 'query_led';
  const freedomMeta =
    STRUCTURE_FREEDOM_OPTIONS.find((o) => o.id === resolvedFreedomMode) ||
    STRUCTURE_FREEDOM_OPTIONS[0];
  const structureFreedomField: NonNullable<CompositionalGatewayPacket['structureFreedom']> = {
    value: {
      mode: resolvedFreedomMode,
      label: freedomMeta.label,
      directive: freedomMeta.directive,
    },
    source: hasExplicitStructureFreedom ? 'explicit_user' : 'inferred_adaptive',
    rationale: hasExplicitStructureFreedom
      ? 'Explicitly configured in Intent & Form Structure & Pacing.'
      : 'Defaults to Query-Led Open Form so Acts & Plates emerge directly from your inquiry and intent.',
  };

  const hasExplicitAxisInfluence = Boolean(
    input.intent &&
      typeof input.intent === 'object' &&
      input.intent.axisInfluence &&
      input.intent.axisInfluence !== 'whisper'
  );
  const resolvedAxisMode: CompositionalAxisInfluence = input.rawMode
    ? 'off'
    : normalizedIntent.axisInfluence || 'whisper';
  const axisMeta =
    AXIS_INFLUENCE_OPTIONS.find((o) => o.id === resolvedAxisMode) ||
    AXIS_INFLUENCE_OPTIONS[1];
  const axisInfluenceField: NonNullable<CompositionalGatewayPacket['axisInfluence']> = {
    value: {
      mode: resolvedAxisMode,
      label: axisMeta.label,
      directive: axisMeta.directive,
    },
    source: hasExplicitAxisInfluence || input.rawMode ? 'explicit_user' : 'inferred_adaptive',
    rationale: input.rawMode
      ? 'Raw Mode active: Axis & Tailor bypassed.'
      : hasExplicitAxisInfluence
      ? 'Explicitly configured in Intent & Form Axis & Tailor Weight.'
      : 'Defaults to Subtle Accent so your query and Intent & Form stay in command.',
  };

  let resolvedStructureMode: Exclude<CompositionalStructuralLogic, 'adaptive'>;
  let structureSource: 'explicit_user' | 'inferred_adaptive';

  if (normalizedIntent.structuralLogic && normalizedIntent.structuralLogic !== 'adaptive') {
    resolvedStructureMode = normalizedIntent.structuralLogic;
    structureSource = 'explicit_user';
  } else {
    structureSource = 'inferred_adaptive';
    if (activeDescriptors.includes('dramatic_scene')) {
      resolvedStructureMode = 'dramatic_scene_led';
    } else if (activeDescriptors.includes('fiction') && !activeDescriptors.includes('editorial')) {
      resolvedStructureMode = 'episodic_narrative';
    } else if (hasImaginative && hasDocumentary) {
      resolvedStructureMode = 'dialectical_counterpoint';
    } else if (activeDescriptors.includes('poetic') || activeDescriptors.includes('archival')) {
      resolvedStructureMode = 'constellation_fragments';
    } else if (resolvedFreedomMode === 'structured_arc' || activeDescriptors.includes('critical_essay')) {
      resolvedStructureMode = 'thesis_evidence_synthesis';
    } else {
      resolvedStructureMode = 'query_native';
    }
  }

  const structureMeta =
    STRUCTURAL_LOGIC_OPTIONS.find((o) => o.id === resolvedStructureMode) ||
    STRUCTURAL_LOGIC_OPTIONS[1];

  const structureField: CompositionalGatewayPacket['structure'] = {
    value: {
      mode: resolvedStructureMode,
      label: structureMeta.label,
      progressionGuidance: structureMeta.progressionGuidance,
    },
    source: structureSource,
  };

  // 5. Explicit Constraints vs. Inferred Preferences (Explicit ALWAYS takes precedence)
  const explicitConstraintsList: string[] = [];
  if (trimmedExplicitConstraints) {
    explicitConstraintsList.push(trimmedExplicitConstraints);
  }
  if (input.requireCitations) {
    explicitConstraintsList.push(
      'Require verifiable citations for all factual claims; never fabricate URLs or source attributions.'
    );
  }
  if (input.rawMode) {
    explicitConstraintsList.push(
      'Raw Mode active: bypass Personal Tailor and Brand Likeness profile overlays.'
    );
  }

  const inferredPreferencesList: string[] = [
    `Maintain "${authoritativeInquiry || 'the staged Studio premise'}" as the authoritative subject anchor.`,
    `Apply "${input.tone}" strictly as prose cadence and visual atmosphere without overriding subject or explicit constraints.`,
  ];
  if (input.effortMode === 'lite') {
    inferredPreferencesList.push('Target concise structural economy appropriate to Lite effort.');
  } else if (input.effortMode === 'deep') {
    inferredPreferencesList.push('Develop extended multi-movement analytical and visual depth appropriate to Deep effort.');
  }

  const conflicts = detectCompositionalIntentConflicts({
    ...input,
    normalizedIntent,
  });

  return {
    schemaVersion: '1.0',
    providerIndependent: true,
    isAdaptive,
    authoritativeInquiry,
    verbatimDirective,
    explicitDescriptors,
    inferredDescriptors,
    purpose: purposeField,
    narrativeApproach: narrativeApproachField,
    epistemicPosture: epistemicPostureField,
    structure: structureField,
    structureFreedom: structureFreedomField,
    axisInfluence: axisInfluenceField,
    tone: {
      selectedTone: input.tone,
      conditioningRole: 'mood_cadence_and_atmosphere_only',
    },
    treatment: {
      aestheticCalibrationMode: input.aestheticCalibrationMode || 'neutral',
      personalTailorApplied: Boolean(input.personalTailorApplied),
      brandLikenessApplied: Boolean(input.brandLikenessApplied),
      brandHouseName: input.brandHouseName || null,
      darkroomTreatmentId: input.darkroomTreatmentId || null,
      darkroomTreatmentName: input.darkroomTreatmentName || null,
      editorialLayoutSummary: input.editorialLayoutSummary || null,
      sonicDirectionSummary: input.sonicDirectionSummary || null,
    },
    constraints: {
      explicit: explicitConstraintsList,
      inferred: inferredPreferencesList,
      precedenceRule: 'explicit_overrides_inferred',
    },
    conflicts,
  };
}

/**
 * Formats the provider-independent CompositionalGatewayPacket into a clear composition
 * prompt block that strictly distinguishes explicit author directives (verbatim & authoritative)
 * from adaptive/inferred specifications, and enforces three-tier epistemic integrity.
 */
export function formatGatewayPacketPromptBlock(packet: CompositionalGatewayPacket): string {
  const lines: string[] = [
    '[COMPOSITIONAL INTENT GATEWAY PACKET // v1.0 · PROVIDER-INDEPENDENT SPECIFICATION]',
    `Authoritative Studio Inquiry: "${packet.authoritativeInquiry || 'Staged visual/material inquiry'}"`,
    `Composition Mode: ${
      packet.isAdaptive
        ? 'ADAPTIVE COMPOSITION (Intent & Form left open — adaptive specifications inferred from inquiry)'
        : 'AUTHOR-DIRECTED COMPOSABLE INTENT (Explicit directives take precedence over inferred preferences)'
    }`,
  ];

  // Section A: Explicit User Instructions (Verbatim & Highest Precedence after Inquiry)
  const hasExplicitBlock =
    packet.verbatimDirective.trim().length > 0 ||
    packet.explicitDescriptors.length > 0 ||
    packet.purpose.source === 'explicit_user' ||
    packet.epistemicPosture.source === 'explicit_user' ||
    packet.structure.source === 'explicit_user' ||
    packet.constraints.explicit.length > 0;

  if (hasExplicitBlock) {
    lines.push('');
    lines.push('EXPLICIT AUTHOR INSTRUCTIONS (HIGHEST PRECEDENCE — DO NOT OVERRIDE WITH INFERRED DEFAULTS):');
    if (packet.verbatimDirective.trim().length > 0) {
      lines.push(`- Verbatim Intent & Form Directive: ${JSON.stringify(packet.verbatimDirective)}`);
    }
    if (packet.explicitDescriptors.length > 0) {
      lines.push(
        `- Composable Intent Descriptors (Non-Exclusive — Synthesize Together): ${packet.explicitDescriptors
          .map(getDescriptorLabel)
          .join(' + ')}`
      );
      lines.push(`  • Approach Synthesis: ${packet.narrativeApproach.value.summary}`);
    }
    if (packet.epistemicPosture.source === 'explicit_user') {
      lines.push(`- Explicit Epistemic Posture: ${packet.epistemicPosture.value.label}`);
    }
    if (packet.structure.source === 'explicit_user') {
      lines.push(
        `- Explicit Structural Logic (${packet.structure.value.label}): ${packet.structure.value.progressionGuidance}`
      );
    }
    for (const c of packet.constraints.explicit) {
      lines.push(`- Explicit Constraint: ${c}`);
    }
  }

  // Section B: Adaptive / Inferred Specifications (Distinguishable & Subordinate to Explicit Constraints)
  lines.push('');
  lines.push(
    'ADAPTIVE / INFERRED SPECIFICATIONS (APPLY UNLESS SUPERSEDED BY EXPLICIT AUTHOR INSTRUCTIONS ABOVE):'
  );
  if (packet.purpose.source === 'inferred_adaptive') {
    lines.push(`- Inferred Purpose: ${packet.purpose.value}`);
  }
  if (packet.narrativeApproach.source === 'inferred_adaptive') {
    lines.push(`- Inferred Narrative Approach: ${packet.narrativeApproach.value.summary}`);
  }
  if (packet.structure.source === 'inferred_adaptive') {
    lines.push(
      `- Inferred Structural Logic (${packet.structure.value.label}): ${packet.structure.value.progressionGuidance}`
    );
  }
  for (const inf of packet.constraints.inferred) {
    lines.push(`- Inferred Preference: ${inf}`);
  }

  // Section B-2: Structure Freedom & Axis Calibration Precedence
  if (packet.structureFreedom || packet.axisInfluence) {
    lines.push('');
    lines.push('ACT & PLATE FREEDOM + AXIS PRECEDENCE:');
    if (packet.structureFreedom) {
      lines.push(
        `- Structure & Pacing (${packet.structureFreedom.value.label}): ${packet.structureFreedom.value.directive}`
      );
    }
    if (packet.axisInfluence) {
      lines.push(
        `- Axis & Tailor Calibration (${packet.axisInfluence.value.label}): ${packet.axisInfluence.value.directive}`
      );
    }
  }

  // Section C: Mandatory Three-Tier Epistemic Integrity Contract
  lines.push('');
  lines.push(
    `EPISTEMIC INTEGRITY CONTRACT (${packet.epistemicPosture.value.label.toUpperCase()} · ${
      packet.epistemicPosture.source === 'explicit_user' ? 'EXPLICIT' : 'ADAPTIVE'
    }):`
  );
  lines.push(`1. Factual Evidence: ${packet.epistemicPosture.value.factualEvidenceRule}`);
  lines.push(`2. Analytical Interpretation: ${packet.epistemicPosture.value.interpretationRule}`);
  lines.push(`3. Fictional Invention: ${packet.epistemicPosture.value.fictionalInventionRule}`);

  return lines.join('\n');
}
