import type {
  CompositionalGatewayPacket,
  CompositionalIntentInput,
  CreativeDirectionMode,
  ToneTag,
  ZineContent,
} from '../types';
import {
  compileCompositionalGatewayPacket,
  formatGatewayPacketPromptBlock,
  getDescriptorLabel,
  hasConceptualOrFictionalStaging,
} from './compositionalIntentCompiler';

export interface ToneVibeProfile {
  label: string;
  voiceGuidance: string;
  imageryMood: string;
}

const TONE_VIBE_MAP: Record<string, ToneVibeProfile> = {
  Chic: {
    label: 'Chic',
    voiceGuidance:
      'Composed, poised, selective, and effortlessly incisive. Short declarative sentences mixed with tactile precision; zero hype or over-explaining.',
    imageryMood:
      'Clean gallery daylight, sculpted shadows, understated luxury, tactile natural fabrics, refined framing.',
  },
  Cryptic: {
    label: 'Cryptic',
    voiceGuidance:
      'Allusive, elliptical, and atmospheric. Leave resonant silences between observations; speak through coded detail, subtext, and uncanny understatement.',
    imageryMood:
      'Half-lit thresholds, oblique angles, nocturnal glass reflections, veiled silhouettes, enigmatic objects.',
  },
  Romantic: {
    label: 'Romantic',
    voiceGuidance:
      'Devotional, lyrical, and sensory-rich without becoming cliché. Attend closely to longing, texture, light on skin or stone, and emotional memory.',
    imageryMood:
      'Golden-hour warmth, soft optical halation, intimate close-ups, windswept drapery, painterly depth.',
  },
  Editorial: {
    label: 'Editorial',
    voiceGuidance:
      'Authoritative magazine journalism and cultural criticism. Sharp thesis-driven paragraphs, vivid reporting, crisp transitions, and discerning curation.',
    imageryMood:
      'Print-monograph photography, medium-format clarity, intentional negative space, high-craft studio or location staging.',
  },
  Academic: {
    label: 'Academic',
    voiceGuidance:
      'Rigorous, lucid, and structurally disciplined. Name frameworks, historical parallels, and material evidence plainly without dense unreadable jargon.',
    imageryMood:
      'Archival specimen plates, museum-lighting precision, orthographic framing, calm documentary clarity.',
  },
  Melancholic: {
    label: 'Melancholic',
    voiceGuidance:
      'Reflective, unhurried, and quietly haunted by time and impermanence. Let small lingering details carry emotional weight.',
    imageryMood:
      'Overcast blue-hour light, damp surfaces, muted mineral tones, quiet solitude, nostalgic film grain.',
  },
  Brutalist: {
    label: 'Brutalist',
    voiceGuidance:
      'Unsentimental, blunt, and load-bearing. Strip away ornament; favor stark contrasts, raw cadence, and direct confrontation with form.',
    imageryMood:
      'Hard directional light, monolithic shadows, raw concrete/metal/heavy cloth, stark architectural geometry.',
  },
  Calculated: {
    label: 'Calculated',
    voiceGuidance:
      'Measured, cool-headed, strategic, and exacting. Every observation functions like a deliberate move on a board.',
    imageryMood:
      'Symmetrical composition, clinical tungsten or cool daylight, razor-sharp focus, minimalist restraint.',
  },
  Obsessive: {
    label: 'Obsessive',
    voiceGuidance:
      'Hyper-attentive, cataloging, and zoomed-in on minutiae. Circle back to recurring textures, numbers, seams, gestures, and micro-details.',
    imageryMood:
      'Extreme macro studies, contact-sheet repetition, pinned specimen walls, forensic close-up lighting.',
  },
  Playful: {
    label: 'Playful',
    voiceGuidance:
      'Witty, buoyant, mischievous, and visually surprising. Embrace clever juxtapositions, unexpected humor, and spirited pacing.',
    imageryMood:
      'Bright editorial color pops, whimsical props, lively off-kilter staging, tactile kinetic energy.',
  },
};

export function resolveToneVibeProfile(tone?: ToneTag | string | null): ToneVibeProfile {
  const clean = String(tone || 'Editorial').trim();
  const exact = TONE_VIBE_MAP[clean];
  if (exact) return exact;
  const caseMatch = Object.entries(TONE_VIBE_MAP).find(
    ([key]) => key.toLowerCase() === clean.toLowerCase()
  );
  if (caseMatch) return caseMatch[1];
  return {
    label: clean || 'Editorial',
    voiceGuidance: `Write with an unmistakably ${clean || 'editorial'} mood, rhythm, and lexical sensibility while staying completely faithful to the user's requested subject.`,
    imageryMood: `Visual direction shaped by a ${clean || 'editorial'} atmosphere, color temperature, and photographic mood.`,
  };
}

export function normalizeCreativeDirectionMode(
  raw?: string | null
): CreativeDirectionMode {
  if (raw === 'fictional_conceptual' || raw === 'fictional' || raw === 'conceptual') {
    return 'fictional_conceptual';
  }
  return 'editorial';
}

/**
 * Builds the primary Query Adherence + Tone-as-Vibe + Creative Direction directive
 * injected at the very top of zine generation prompts so the user's literal request
 * drives the entire composition rather than generic platform boilerplate.
 */
export function buildZineCompositionDirective(params: {
  userQuery: string;
  tone?: ToneTag | string | null;
  creativeMode?: CreativeDirectionMode | string | null;
  compositionalIntent?: Partial<CompositionalIntentInput> | null;
  gatewayPacket?: CompositionalGatewayPacket | null;
}): string {
  const cleanQuery = (params.userQuery || '').trim() || 'A contemporary visual and cultural study.';
  const vibe = resolveToneVibeProfile(params.tone);
  const mode = normalizeCreativeDirectionMode(params.creativeMode);

  const queryBlock = `PRIMARY COMPOSITIONAL BLUEPRINT (HIGHEST PRIORITY — OBEY DIRECTLY):
- User Query: "${cleanQuery}"
- Treat the user's query as a sovereign, specific creative brief. Build the zine's title, cover image prompt, every Act & Plate, screenwrite scene, semiotic touchpoints, conclusion, and closing provocation directly around the exact subject, objects, places, characters, scenes, or structural format requested.
- ORGANIC, QUERY-LED ACTS & PLATES: Let the user's query and Intent & Form dictate how each Act and Plate is structured, titled, paced, and visually framed. Do NOT cram every query into a rigid academic "Premise → Institutional Codification → Counter-Evidence → Synthesis" mold. Vary page layoutType organically across plates ("editorial-spread", "full-bleed", "split-visual", "typographic-plate", "pull-quote-focus", "annotated-archive") and write bespoke headlines, subheads, and imagePrompts native to THIS query alone.
- Do NOT dilute, abstract away, or overwrite the user's specific topic with generic art-magazine filler or unrelated clichés. If the user asks for a very specific concept, narrative, catalog, manifesto, diary, visual study, or world, deliver that exact composition clearly and unmistakably.
- TONE TAG AS MOOD / VIBE ONLY ("${vibe.label}"): Use the tone tag to govern prose cadence, diction, emotional temperature, and visual lighting mood—NEVER let the tone tag override or replace the concrete subject of the user's query.
  • Prose Vibe: ${vibe.voiceGuidance}
  • Visual Mood: ${vibe.imageryMood}`;

  let modeBlock: string;
  if (params.gatewayPacket || params.compositionalIntent) {
    const resolvedPacket =
      params.gatewayPacket ||
      compileCompositionalGatewayPacket({
        inquiryText: cleanQuery,
        intent: params.compositionalIntent,
        legacyCreativeMode: params.creativeMode,
        tone: (vibe.label || 'Editorial') as ToneTag,
      });

    const activeDescriptors =
      resolvedPacket.explicitDescriptors.length > 0
        ? resolvedPacket.explicitDescriptors
        : resolvedPacket.inferredDescriptors;
    const descriptorHeading = activeDescriptors.map(getDescriptorLabel).join(' + ') || 'Adaptive';
    const postureMode = resolvedPacket.epistemicPosture.value.mode;
    const freedomMode = resolvedPacket.structureFreedom?.value?.mode || 'query_led';
    const visualGuidance =
      postureMode === 'fictional_invention' || postureMode === 'hybrid_explicit'
        ? 'VISUAL & IMAGE PROMPTS (coverImagePrompt, every page\'s imagePrompt, and screenwritePlate.visualPrompt): Synthesize concrete camera-ready staging that honors both the subject inquiry and the active composable approaches—combining tactile photographic specificity with conceptual tableaux, narrative blocking, or speculative artifacts where invited.'
        : 'VISUAL & IMAGE PROMPTS (coverImagePrompt, every page\'s imagePrompt, and screenwritePlate.visualPrompt): Write vivid, concrete, camera-ready photographic or curatorial art-direction prompts depicting the actual subject of each plate (never vague abstract buzzwords).';
    const actFreedomCue =
      freedomMode === 'query_led'
        ? 'ACT & PLATE FREEDOM (QUERY-LED): Treat Acts and Plates as flexible creative movements shaped directly by the query and Intent & Form above—NOT as rigid essay slots. Adapt each Act’s voice, rhythm, and visual framing so two different queries never feel stamped from the same template.'
        : freedomMode === 'balanced'
        ? 'ACT & PLATE FREEDOM (BALANCED ARC): Let the query and Intent & Form lead every Act’s angle, voice, and visual staging while preserving a clean curatorial progression.'
        : 'ACT & PLATE FREEDOM (STRUCTURED MONOGRAPH): Deliver a disciplined multi-act editorial monograph firmly anchored to the query and Intent & Form.';

    modeBlock = `COMPOSITIONAL INTENT & GATEWAY SPECIFICATION (${
      resolvedPacket.isAdaptive ? 'ADAPTIVE' : descriptorHeading.toUpperCase()
    }):
${formatGatewayPacketPromptBlock(resolvedPacket)}
- ${actFreedomCue}
- ${visualGuidance}`;
  } else {
    modeBlock =
      mode === 'fictional_conceptual'
        ? `CREATIVE MODE: FICTIONAL & CONCEPTUAL COMPOSITION (ACTIVE)
- You are composing an imaginative, fictional, speculative, or conceptual art zine—NOT a dry documentary report.
- PROSE FREEDOM: Invent vivid fictional worlds, characters, speculative artifacts, imagined archives, mythic histories, poetic narratives, surrealist encounters, or conceptual manifestos directly inspired by the user's query. Write evocative, literary, original prose where scenes breathe and unfold cinematically.
- VISUAL & IMAGE PROMPTS (coverImagePrompt, every page's imagePrompt, and screenwritePlate.visualPrompt): Design bold, highly specific conceptual photography, surrealist tableaux, imagined architectural sets, speculative fashion/object still-lifes, or cinematic fictional film stills. Include concrete subject staging, lighting, lens/film texture, color palette, and atmospheric detail tailored directly to each plate's fictional scene.
- SCREENWRITE PLATE: Stage a vivid original fictional scene with memorable dialogue and sensory blocking drawn directly from this world.
- SEMIOTIC TOUCHPOINTS: Keep the three touchpoints tightly woven into the conceptual universe (an evocative tactile object/artifact real or resonant with the premise, a rare/precise word that unlocks the piece's mood, and a rich conceptual inquiry to explore further).`
        : `CREATIVE MODE: EDITORIAL & CURATORIAL COMPOSITION
- Compose a sharp, grounded, culturally literate editorial zine that directly answers and explores the user's query with concrete material detail, organic query-native progression across Acts, and publication-grade visual art direction.
- VISUAL & IMAGE PROMPTS (coverImagePrompt, every page's imagePrompt, and screenwritePlate.visualPrompt): Write vivid, concrete, camera-ready photographic or editorial art-direction prompts depicting the actual subject of each plate (never vague abstract buzzwords).`;
  }

  const provocationBlock = `CLOSING PROVOCATION (MANDATORY — UNIQUE & CONTINUUM-READY):
- Populate the top-level "provocation" field with ONE singular, sharp, thought-provoking question or creative prompt (1–2 sentences) written exclusively for THIS zine.
- It MUST reference a specific motif, contradiction, character, object, or unresolved question from this edition's actual content so it could never belong to a different zine.
- Frame it explicitly as a compelling creative launching pad for writing a **new Continuum sequel piece** branching off this work.`;

  return `${queryBlock}\n\n${modeBlock}\n\n${provocationBlock}`;
}

const GENERIC_PROVOCATION_PATTERNS = [
  /compulsion to edit the experience while you are still inside it/i,
  /the audience is always in the room/i,
  /if we set aside inherited assumptions around/i,
];

export function isGenericProvocation(text?: string | null): boolean {
  const clean = (text || '').trim();
  if (!clean || clean.length < 24) return true;
  return GENERIC_PROVOCATION_PATTERNS.some((re) => re.test(clean));
}

/**
 * Generates a unique, edition-specific, Continuum-ready provocation whenever a
 * legacy or fallback zine lacks a bespoke provocation.
 */
export function buildUniqueContinuumProvocation(params: {
  title?: string | null;
  seedPrompt?: string | null;
  structuralConclusion?: string | null;
  unresolvedTension?: string | null;
  firstActHeadline?: string | null;
  lastActHeadline?: string | null;
  semioticObject?: string | null;
  semioticTerm?: string | null;
  creativeMode?: CreativeDirectionMode | string | null;
}): string {
  const title = (params.title || '').trim();
  const tension = (params.unresolvedTension || '').trim().replace(/[.?!]+$/, '');
  const conclusion = (params.structuralConclusion || '').trim().replace(/[.?!]+$/, '');
  const firstAct = (params.firstActHeadline || '').trim();
  const lastAct = (params.lastActHeadline || '').trim();
  const obj = (params.semioticObject || '').trim();
  const term = (params.semioticTerm || '').trim();
  const seed = (params.seedPrompt || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 90)
    .replace(/[.?!,;:]+$/, '');
  const isFictional = normalizeCreativeDirectionMode(params.creativeMode) === 'fictional_conceptual';

  if (tension && tension.length > 20 && !/counter-tension held in reserve/i.test(tension)) {
    return isFictional
      ? `In the next Continuum chapter after "${title || 'this issue'}", what happens when ${tension.charAt(0).toLowerCase()}${tension.slice(1)} stops remaining in the margins and overtakes the entire scene?`
      : `For your next Continuum piece following "${title || 'this edition'}", how would the argument transform if you centered it on ${tension.charAt(0).toLowerCase()}${tension.slice(1)}?`;
  }

  if (firstAct && lastAct && firstAct.toLowerCase() !== lastAct.toLowerCase()) {
    return isFictional
      ? `Write the Continuum sequel to "${title || firstAct}" from the perspective of what survived between "${firstAct}" and "${lastAct}"${obj ? `—carrying ${obj} as its only witness` : ''}.`
      : `In a Continuum follow-up to "${title || firstAct}", what counter-narrative emerges if you invert the arc from "${firstAct}" back toward "${lastAct}"${term ? ` through the lens of ${term}` : ''}?`;
  }

  if (conclusion && conclusion.length > 24) {
    return `If "${title || 'this work'}" closes on the premise that ${conclusion.charAt(0).toLowerCase()}${conclusion.slice(1)}, what unexpected sequel does your next Continuum edition uncover by testing its opposite?`;
  }

  if (seed) {
    return isFictional
      ? `Take "${seed}" one step further into uncharted territory: what fictional artifact, witness, or aftermath demands its own Continuum volume after "${title || 'this edition'}"?`
      : `Branching off "${title || seed}", which overlooked detail inside "${seed}" deserves to become the sole subject of your next Continuum piece?`;
  }

  return `What unresolved scene or counter-argument left outside the frame of "${title || 'this edition'}" demands to open your next Continuum volume?`;
}

/**
 * Resolves the best display/Continuum provocation for any zine, preserving bespoke
 * AI provocations and upgrading missing or legacy generic strings automatically.
 */
export function resolveEditionProvocation(content: Partial<ZineContent> & { title?: string }): string {
  const existing = (content.provocation || '').trim();
  if (existing && !isGenericProvocation(existing)) {
    return existing;
  }
  const pages = Array.isArray(content.pages) ? content.pages : [];
  const inferredMode: CreativeDirectionMode = hasConceptualOrFictionalStaging(content)
    ? 'fictional_conceptual'
    : normalizeCreativeDirectionMode(content.creativeDirectionMode);
  return buildUniqueContinuumProvocation({
    title: content.title,
    seedPrompt: content.seedPrompt,
    structuralConclusion: content.structuralConclusion || content.conclusionPlate?.finalEditorialObservation,
    unresolvedTension: content.conclusionPlate?.unresolvedTensions?.[0],
    firstActHeadline: pages[0]?.headline,
    lastActHeadline: pages[pages.length - 1]?.headline,
    semioticObject: content.semioticTouchpoints?.object?.title,
    semioticTerm: content.semioticTouchpoints?.lexicon?.term,
    creativeMode: inferredMode,
  });
}
