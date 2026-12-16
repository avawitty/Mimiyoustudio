import type {
  AstronomicalEphemerisData,
  CelestialBigThreeSynthesis,
  CelestialCalibrationPlate,
  CelestialElementalEntry,
  CelestialProfile,
  ChromaticSwatch,
} from '../types';
import {
  calculateAstronomicalEphemeris,
  SIGN_SYMBOLIC_ASSOCIATIONS,
  ZODIAC_SIGNS,
  type ZodiacSign,
} from './celestialLogic';
import {
  ASTROLOGY_REFERENCE_VERSION,
  composeBigThreeSituationReading,
  computePersonalSolarTransitContact,
  computeSolarSeasonNote,
  computeVerifiedNatalAspectNote,
  extractReliableNatalLongitudes,
  getPlacementReference,
  type AstrologyInputSource,
} from '../data/astrologyReadingReference';

export interface ZodiacSignMetadata {
  sign: ZodiacSign;
  glyph: string;
  element: 'Fire' | 'Earth' | 'Air' | 'Water';
  modality: 'Cardinal' | 'Fixed' | 'Mutable';
  ruler: string;
  archetype: string;
  sunVoice: string;
  moonVoice: string;
  risingVoice: string;
  shadowTension: string;
  creativeDiscipline: string;
  palette: [string, string, string, string];
  swatchNames: [string, string, string, string];
  materials: string[];
  motifs: string[];
}

export const ZODIAC_SIGN_CATALOG: Record<ZodiacSign, ZodiacSignMetadata> = {
  Aries: {
    sign: 'Aries',
    glyph: '♈',
    element: 'Fire',
    modality: 'Cardinal',
    ruler: 'Mars',
    archetype: 'The First Incision',
    sunVoice:
      'Leads with decisive ignition—drawn to unadorned beginnings, kinetic silhouette, and ideas that cut straight past hesitation.',
    moonVoice:
      'Processes feeling at immediate heat; craves honest emotional temperature, directness, and work that feels unmistakably alive.',
    risingVoice:
      'Enters the room with sharp contour and forward posture—signaling urgency, candor, and crisp architectural edge.',
    shadowTension:
      'Impatience with slow ripening; mistaking speed for clarity when an idea asks to sit in silence.',
    creativeDiscipline: 'Open with a single bold premise and resist over-explaining the gesture.',
    palette: ['#9A2A2A', '#E6E0D6', '#1F1B1A', '#C86D4A'],
    swatchNames: ['Cinnabar', 'Raw Plaster', 'Forged Iron', 'Burned Terracotta'],
    materials: ['Brushed Steel', 'Raw Linen', 'Saddle Leather'],
    motifs: ['Ignition threshold', 'Sharp silhouette', 'First draft nerve'],
  },
  Taurus: {
    sign: 'Taurus',
    glyph: '♉',
    element: 'Earth',
    modality: 'Fixed',
    ruler: 'Venus',
    archetype: 'The Tactile Archive',
    sunVoice:
      'Anchors creative intent in material permanence—favoring weight, sensory honesty, and beauty that deepens with wear.',
    moonVoice:
      'Finds equilibrium through texture, warmth, and unhurried ritual; instinctively remembers how objects feel in the hand.',
    risingVoice:
      'Projects composed stillness and grounded presence—inviting trust through proportion, restraint, and tangible craft.',
    shadowTension:
      'Clinging to familiar comfort after its vitality has cooled; resisting necessary rupture.',
    creativeDiscipline: 'Let tactile specificity carry the thesis before adding commentary.',
    palette: ['#4E614E', '#EFE8DC', '#3E2E26', '#BFA582'],
    swatchNames: ['Moss Travertine', 'Cream Rag', 'Umber Bark', 'Warm Parchment'],
    materials: ['Honed Travertine', 'Heavyweight Boucle', 'Oiled Walnut'],
    motifs: ['Patina and permanence', 'Sensory weight', 'Unhurried cadence'],
  },
  Gemini: {
    sign: 'Gemini',
    glyph: '♊',
    element: 'Air',
    modality: 'Mutable',
    ruler: 'Mercury',
    archetype: 'The Split Mirror',
    sunVoice:
      'Works through nimble juxtaposition—linking footnotes, overheard idioms, and contrasting references into sparkling dialogue.',
    moonVoice:
      'Metabolizes emotion through language, curiosity, and shifting perspectives; restless until a feeling finds its exact phrase.',
    risingVoice:
      'Meets the world with quick observational wit, agile pacing, and an eye that notices two narratives at once.',
    shadowTension:
      'Scattering attention across too many gleaming threads before one reaches depth.',
    creativeDiscipline: 'Pair two unlikely artifacts side by side and let the margin notes connect them.',
    palette: ['#C8B68E', '#F5F2EB', '#2A333C', '#7D95A5'],
    swatchNames: ['Vellum Ochre', 'Newsprint Ivory', 'Graphite Ink', 'Airborne Slate'],
    materials: ['Archival Newsprint', 'Fluted Glass', 'Fine Poplin'],
    motifs: ['Cross-reference', 'Duality and dialogue', 'Annotated margin'],
  },
  Cancer: {
    sign: 'Cancer',
    glyph: '♋',
    element: 'Water',
    modality: 'Cardinal',
    ruler: 'Moon',
    archetype: 'The Private Tide',
    sunVoice:
      'Shapes work around memory, lineage, and protective intimacy—turning domestic or heirloom traces into resonant cultural record.',
    moonVoice:
      'Feels atmospheric shifts before anyone names them; holds a deep, tidal archive of mood, place, and belonging.',
    risingVoice:
      'Carries a receptive, softly luminous threshold—drawing people in through subtle warmth rather than loud spectacle.',
    shadowTension:
      'Retreating behind nostalgia or defensive shells when visibility feels too exposed.',
    creativeDiscipline: 'Treat one personal memory or heirloom with museum-grade rigor.',
    palette: ['#8FA3AC', '#F4F1EA', '#25313A', '#C9BFB3'],
    swatchNames: ['Silver Tide', 'Chalk Shell', 'Deep Harbor', 'Linen Pearl'],
    materials: ['Mother of Pearl', 'Washed Silk', 'Limed Oak'],
    motifs: ['Heirloom resonance', 'Lunar reflection', 'Sheltered interior'],
  },
  Leo: {
    sign: 'Leo',
    glyph: '♌',
    element: 'Fire',
    modality: 'Fixed',
    ruler: 'Sun',
    archetype: 'The Lit Proscenium',
    sunVoice:
      'Creates with unmistakable signature and generous presence—treating form as a stage where conviction becomes luminous.',
    moonVoice:
      'Needs heartfelt resonance, devotion, and creative pride; wilts under cynicism and blooms where craft is honored.',
    risingVoice:
      'Commands visual center effortlessly—framing even understated pieces with theatrical poise and warm authority.',
    shadowTension:
      'Confusing applause with intimacy, or guarding pride when vulnerability would sharpen the work.',
    creativeDiscipline: 'Commit to one sovereign centerpiece and clear the surrounding clutter.',
    palette: ['#C6923A', '#FBF6EC', '#241B15', '#9C4A2F'],
    swatchNames: ['Burnished Gold', 'Alabaster Light', 'Espresso Velvet', 'Sienna Stage'],
    materials: ['Satin Brass', 'Silk Velvet', 'Warm Sandstone'],
    motifs: ['Centerpiece poise', 'Solar warmth', 'Unapologetic signature'],
  },
  Virgo: {
    sign: 'Virgo',
    glyph: '♍',
    element: 'Earth',
    modality: 'Mutable',
    ruler: 'Mercury',
    archetype: 'The Precision Loom',
    sunVoice:
      'Distills complexity through editorial discernment—finding eloquence in exact margins, quiet utility, and disciplined craft.',
    moonVoice:
      'Settles into peace when details align; expresses care through attentiveness, curation, and thoughtful order.',
    risingVoice:
      'Presents crisp composure and exacting taste—signaling an editor who notices every seam, kerning pair, and material grain.',
    shadowTension:
      'Over-editing the pulse out of a living idea in pursuit of an unreachable polish.',
    creativeDiscipline: 'Keep the structural rigor, then leave one deliberate imperfection intact.',
    palette: ['#6E7A65', '#F3EFE6', '#2B2B28', '#B8A88A'],
    swatchNames: ['Sage Herbarium', 'Unbleached Cotton', 'Archival Slate', 'Dry Reed'],
    materials: ['Dry Cotton Twill', 'Porcelain', 'Raw Maple'],
    motifs: ['Indexical clarity', 'Seamline precision', 'Quiet utility'],
  },
  Libra: {
    sign: 'Libra',
    glyph: '♎',
    element: 'Air',
    modality: 'Cardinal',
    ruler: 'Venus',
    archetype: 'The Poised Counterweight',
    sunVoice:
      'Composes through relational harmony and visual proportion—sensitive to symmetry, cultural grace, and the dialogue between opposites.',
    moonVoice:
      'Seeks aesthetic equilibrium and emotional reciprocity; discord in the room registers immediately in the body.',
    risingVoice:
      'Projects effortless diplomacy, refined silhouette, and an intuitive sense of visual balance at first glance.',
    shadowTension:
      'Polishing away a sharp stance to keep everyone comfortable.',
    creativeDiscipline: 'Balance two contrasting references, then let one unmistakably win the page.',
    palette: ['#C8A8A1', '#F7F3EE', '#2C2A2E', '#8E99A8'],
    swatchNames: ['Dusty Rose Clay', 'Gallery Chalk', 'Charcoal Ink', 'Dusk Periwinkle'],
    materials: ['Translucent Organza', 'Honed Marble', 'Brushed Silver'],
    motifs: ['Proportional tension', 'Mirrored composition', 'Diplomatic grace'],
  },
  Scorpio: {
    sign: 'Scorpio',
    glyph: '♏',
    element: 'Water',
    modality: 'Fixed',
    ruler: 'Pluto & Mars',
    archetype: 'The Subterranean Lens',
    sunVoice:
      'Investigates what lies beneath surface polish—drawn to psychological candor, transformation, and charged visual stillness.',
    moonVoice:
      'Feels with total depth and quiet intensity; reads subtext effortlessly and distrusts shallow ornament.',
    risingVoice:
      'Holds magnetic reserve—communicating more through gaze, shadow, and deliberate omission than overt explanation.',
    shadowTension:
      'Guarding control so tightly that playfulness or unexpected lightness cannot enter.',
    creativeDiscipline: 'Name the unspoken tension at the center of the subject rather than circling it.',
    palette: ['#5A1F2B', '#EDE7E1', '#141214', '#7C5D63'],
    swatchNames: ['Oxblood Ink', 'Bone Paper', 'Obsidian Ground', 'Smoked Plum'],
    materials: ['Smoked Glass', 'Blackened Bronze', 'Matte Calfskin'],
    motifs: ['Chiaroscuro depth', 'Concealed subtext', 'Alchemical restraint'],
  },
  Sagittarius: {
    sign: 'Sagittarius',
    glyph: '♐',
    element: 'Fire',
    modality: 'Mutable',
    ruler: 'Jupiter',
    archetype: 'The Horizon Atlas',
    sunVoice:
      'Orbits wide cultural horizons—connecting philosophy, travel, folklore, and sweeping narrative arcs with buoyant conviction.',
    moonVoice:
      'Requires intellectual breathing room, honesty, and a sense of movement; suffocates in overly narrow routines.',
    risingVoice:
      'Arrives with open-sky energy, candid curiosity, and an editorial stance that looks beyond local fashion cycles.',
    shadowTension:
      'Leaping toward the grand thesis while skipping the tactile proof on the ground.',
    creativeDiscipline: 'Anchor the wide cultural claim in one small, undeniable physical detail.',
    palette: ['#2F4A6D', '#F5EFE5', '#231D1A', '#C47B3E'],
    swatchNames: ['Indigo Atlas', 'Sunlit Vellum', 'Saddle Espresso', 'Saffron Ochre'],
    materials: ['Dyed Indigo Linen', 'Saddle Canvas', 'Hand-blown Glass'],
    motifs: ['Distant horizon', 'Cross-cultural synthesis', 'Philosophical candor'],
  },
  Capricorn: {
    sign: 'Capricorn',
    glyph: '♑',
    element: 'Earth',
    modality: 'Cardinal',
    ruler: 'Saturn',
    archetype: 'The Load-Bearing Column',
    sunVoice:
      'Builds for endurance and authority—favoring disciplined silhouette, architectural bone structure, and earned permanence.',
    moonVoice:
      'Holds emotion with quiet self-possession; trusts actions, continuity, and craft over theatrical reassurance.',
    risingVoice:
      'Establishes instant gravitas and composure—projecting timeless restraint that ages well past seasonal noise.',
    shadowTension:
      'Carrying duty so heavily that pleasure and spontaneous play feel unearned.',
    creativeDiscipline: 'Let the skeleton of the work stay visible; stark structure is your ornament.',
    palette: ['#3A3D3B', '#EFECE6', '#161615', '#8C8173'],
    swatchNames: ['Basalt Stone', 'Limestone Rag', 'Monolith Black', 'Weathered Pewter'],
    materials: ['Poured Concrete', 'Dry Wool Gabardine', 'Cast Iron'],
    motifs: ['Architectural spine', 'Long-horizon craft', 'Sovereign restraint'],
  },
  Aquarius: {
    sign: 'Aquarius',
    glyph: '♒',
    element: 'Air',
    modality: 'Fixed',
    ruler: 'Uranus & Saturn',
    archetype: 'The Signal Tower',
    sunVoice:
      'Operates slightly ahead of consensus—drawn to systems thinking, off-kilter elegance, and independent cultural vantage points.',
    moonVoice:
      'Needs clarity, spaciousness, and intellectual honesty to process emotion; observes feeling from an unusual altitude.',
    risingVoice:
      'Reads as quietly unconventional and crisp—signaling original taste that refuses predictable styling scripts.',
    shadowTension:
      'Detaching into pure concept at the exact moment a piece needs human warmth.',
    creativeDiscipline: 'Keep the unexpected angle, then bring one visceral human detail up close.',
    palette: ['#3C6E78', '#F2F4F4', '#181E24', '#94AAB3'],
    swatchNames: ['Mineral Cyan', 'Cold Porcelain', 'Nocturne Steel', 'Silver Vapor'],
    materials: ['Anodized Aluminum', 'Frosted Acrylic', 'Technical Ripstop'],
    motifs: ['Signal clarity', 'Future archive', 'Constructive detachment'],
  },
  Pisces: {
    sign: 'Pisces',
    glyph: '♓',
    element: 'Water',
    modality: 'Mutable',
    ruler: 'Neptune & Jupiter',
    archetype: 'The Liminal Aperture',
    sunVoice:
      'Synthesizes atmosphere, myth, and sensory drift—dissolving rigid boundaries so disparate moods bleed into unified cinema.',
    moonVoice:
      'Absorbs the emotional weather of rooms and images effortlessly; dreams in metaphor, sound, and soft-focus memory.',
    risingVoice:
      'Creates a poetic, slightly enigmatic first impression—inviting viewers into mood before revealing structure.',
    shadowTension:
      'Letting edges dissolve so completely that the central editorial frame loses grip.',
    creativeDiscipline: 'Give the dreamlike atmosphere a hard typographic or architectural border.',
    palette: ['#5B6C82', '#F3F2EE', '#1E222B', '#A9B5C2'],
    swatchNames: ['Mist Indigo', 'Sea Salt Paper', 'Deep Nocturne', 'Silver Fog'],
    materials: ['Washed Organza', 'Hand-laid Paper', 'Iridescent Glass'],
    motifs: ['Soft-focus cinema', 'Liminal threshold', 'Atmospheric drift'],
  },
};

export const ZODIAC_SIGN_LIST: ZodiacSignMetadata[] = ZODIAC_SIGNS.map(
  (sign) => ZODIAC_SIGN_CATALOG[sign]
);

export function normalizeZodiacSign(raw?: string | null): ZodiacSign | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase();
  const found = ZODIAC_SIGNS.find((s) => s.toLowerCase() === trimmed);
  return found ?? null;
}

export function getZodiacMeta(raw?: string | null): ZodiacSignMetadata | null {
  const sign = normalizeZodiacSign(raw);
  return sign ? ZODIAC_SIGN_CATALOG[sign] : null;
}

function buildLunarPhaseGuidance(lunarPhaseLabel?: string | null): string | undefined {
  if (!lunarPhaseLabel) return undefined;
  const lower = lunarPhaseLabel.toLowerCase();
  if (lower.includes('new moon')) {
    return `${lunarPhaseLabel} — An inception sky: favor stripped-back silhouettes, clean premises, and quiet first drafts over heavy ornament.`;
  }
  if (lower.includes('waxing crescent')) {
    return `${lunarPhaseLabel} — Early momentum: test tentative hypotheses, gather material references, and let curiosity lead before locking form.`;
  }
  if (lower.includes('first quarter')) {
    return `${lunarPhaseLabel} — Productive friction: sharpen contrast, commit to an editorial stance, and cut polite detours.`;
  }
  if (lower.includes('waxing gibbous')) {
    return `${lunarPhaseLabel} — Refinement phase: tighten pacing, adjust tonal balance, and polish the connective tissue between scenes.`;
  }
  if (lower.includes('full moon')) {
    return `${lunarPhaseLabel} — Peak illumination: bring latent tensions into full frame; high contrast and direct statement land cleanly now.`;
  }
  if (lower.includes('waning gibbous')) {
    return `${lunarPhaseLabel} — Interpretive harvest: step back, distill what the work actually revealed, and share the sharpest insight.`;
  }
  if (lower.includes('last quarter')) {
    return `${lunarPhaseLabel} — Editorial pruning: strip away borrowed habits and leave only load-bearing images and sentences.`;
  }
  if (lower.includes('waning crescent')) {
    return `${lunarPhaseLabel} — Subterranean quiet: favor stillness, archival memory, and reflective footnotes over loud declarations.`;
  }
  return `${lunarPhaseLabel} — Use the current lunar cadence to calibrate pacing between restraint and reveal.`;
}

function describeElementalInterplay(
  sun: ZodiacSignMetadata | null,
  moon: ZodiacSignMetadata | null,
  rising: ZodiacSignMetadata | null
): { elementalSummary: string; interplay: string } {
  const present = [
    sun ? { role: 'Sun', meta: sun } : null,
    moon ? { role: 'Moon', meta: moon } : null,
    rising ? { role: 'Rising', meta: rising } : null,
  ].filter(Boolean) as Array<{ role: string; meta: ZodiacSignMetadata }>;

  if (present.length === 0) {
    return {
      elementalSummary: 'Unmapped',
      interplay: 'Add a birth chart or select your Sun, Moon, and Rising signs to map your triad interplay.',
    };
  }

  const elements = present.map((p) => p.meta.element);
  const modalities = present.map((p) => p.meta.modality);
  const uniqueElements = Array.from(new Set(elements));

  const elementCounts: Record<string, number> = {};
  elements.forEach((e) => {
    elementCounts[e] = (elementCounts[e] || 0) + 1;
  });
  const sortedElements = Object.entries(elementCounts).sort((a, b) => b[1] - a[1]);
  const dominantElement = sortedElements[0][0];

  const modalityCounts: Record<string, number> = {};
  modalities.forEach((m) => {
    modalityCounts[m] = (modalityCounts[m] || 0) + 1;
  });
  const dominantModality = Object.entries(modalityCounts).sort((a, b) => b[1] - a[1])[0][0];

  const elementalSummary =
    uniqueElements.length === 1
      ? `Concentrated ${dominantElement} · ${dominantModality} cadence`
      : `${uniqueElements.join(' × ')} · ${dominantModality} anchor`;

  if (sun && moon && rising) {
    if (uniqueElements.length === 1) {
      return {
        elementalSummary,
        interplay: `All three placements converge in ${dominantElement} (${sun.sign} Sun, ${moon.sign} Moon, ${rising.sign} Rising), giving your taste an unusually unified frequency. Because inner instinct, core drive, and outer framing speak the same language, introducing deliberate contrast in texture or pacing keeps the work electric rather than airtight.`,
      };
    }
    if (sun.element === moon.element && rising.element !== sun.element) {
      return {
        elementalSummary,
        interplay: `${sun.sign} Sun and ${moon.sign} Moon share an internal ${sun.element} current, while ${rising.sign} Rising introduces an outward ${rising.element} frame. People first meet your ${rising.element.toLowerCase()} composure before discovering the steadier ${sun.element.toLowerCase()} conviction underneath.`,
      };
    }
    if (sun.element === rising.element && moon.element !== sun.element) {
      return {
        elementalSummary,
        interplay: `${sun.sign} Sun and ${rising.sign} Rising align in ${sun.element}, giving your outward voice clean coherence, while a ${moon.sign} Moon introduces a private ${moon.element.toLowerCase()} undercurrent that quietly deepens the emotional stakes of your selections.`,
      };
    }
    if (moon.element === rising.element && sun.element !== moon.element) {
      return {
        elementalSummary,
        interplay: `A ${moon.sign} Moon and ${rising.sign} Rising weave ${moon.element.toLowerCase()} atmosphere across both instinct and silhouette, while your ${sun.sign} Sun steers the work with a distinct ${sun.element.toLowerCase()} center of gravity.`,
      };
    }
    return {
      elementalSummary,
      interplay: `A three-element triad—${sun.sign} Sun (${sun.element}), ${moon.sign} Moon (${moon.element}), and ${rising.sign} Rising (${rising.element})—creates rich editorial counterpoint. Your ${rising.sign} outer frame sets the threshold, your ${moon.sign} interior supplies the emotional weather, and your ${sun.sign} core keeps the thesis unmistakably directed.`,
    };
  }

  if (sun && moon) {
    const relation =
      sun.element === moon.element
        ? `reinforce one another inside ${sun.element}, producing intuitive alignment between intention and mood`
        : `pair ${sun.element.toLowerCase()} intent with ${moon.element.toLowerCase()} emotional weather, giving the work natural chiaroscuro`;
    return {
      elementalSummary,
      interplay: `${sun.sign} Sun and ${moon.sign} Moon ${relation}. Adding a Rising sign (via birth time + city, or manual selection) completes how this balance meets the room.`,
    };
  }

  const single = present[0];
  return {
    elementalSummary,
    interplay: `${single.meta.sign} ${single.role} anchors this reading in ${single.meta.modality} ${single.meta.element} (${single.meta.archetype}). Add your remaining placements to map the full Rising · Moon · Sun interplay.`,
  };
}

/**
 * Sign-only relational note (m:rule-natal-aspect):
 * Two signs or repeated placements alone do NOT establish a degree-based aspect.
 * Degree-based aspects are only computed when reliable natal longitudes exist.
 */
function describeSignRelation(
  signA: ZodiacSignMetadata,
  roleA: string,
  signB: ZodiacSignMetadata,
  roleB: string
): string {
  if (signA.sign === signB.sign) {
    return `${signA.sign} appears on both ${roleA} and ${roleB} — same sign theme expressed through two different roles rather than a degree-verified conjunction.`;
  }
  if (signA.element === signB.element) {
    return `${signA.sign} ${roleA} and ${signB.sign} ${roleB} share the ${signA.element.toLowerCase()} element, letting intent and tone reinforce each other across different modalities (${signA.modality.toLowerCase()} vs. ${signB.modality.toLowerCase()}).`;
  }
  if (signA.modality === signB.modality) {
    return `${signA.sign} ${roleA} and ${signB.sign} ${roleB} share ${signA.modality.toLowerCase()} pacing across ${signA.element.toLowerCase()} and ${signB.element.toLowerCase()}, inviting deliberate counterweight between two approaches.`;
  }
  return `${signA.sign} ${roleA} (${signA.element.toLowerCase()}) and ${signB.sign} ${roleB} (${signB.element.toLowerCase()}) bring distinct rhythms to the same moment without assuming a degree-based natal aspect.`;
}

function buildElementalBreakdownAndInvitation(
  sun: ZodiacSignMetadata | null,
  moon: ZodiacSignMetadata | null,
  rising: ZodiacSignMetadata | null
): {
  elementalBreakdown: CelestialElementalEntry[];
  missingElementInvitation: string;
} {
  const ELEMENT_NOTES: Record<'Fire' | 'Earth' | 'Air' | 'Water', string> = {
    Fire: 'Ignition, conviction, visual heat, and bold first-page velocity.',
    Earth: 'Material honesty, tactile craft, proportion, and archival permanence.',
    Air: 'Conceptual architecture, linguistic wit, cross-reference, and negative space.',
    Water: 'Atmospheric depth, memory, subtext, and emotional weather.',
  };

  const buckets: Record<'Fire' | 'Earth' | 'Air' | 'Water', string[]> = {
    Fire: [],
    Earth: [],
    Air: [],
    Water: [],
  };
  if (sun) buckets[sun.element].push(`${sun.sign} Sun`);
  if (moon) buckets[moon.element].push(`${moon.sign} Moon`);
  if (rising) buckets[rising.element].push(`${rising.sign} Rising`);

  const elementalBreakdown: CelestialElementalEntry[] = (
    ['Fire', 'Earth', 'Air', 'Water'] as const
  ).map((element) => ({
    element,
    count: buckets[element].length,
    placements: buckets[element],
    note: ELEMENT_NOTES[element],
  }));

  const missing = elementalBreakdown.filter((e) => e.count === 0).map((e) => e.element);
  let missingElementInvitation = '';
  if (missing.length === 0) {
    missingElementInvitation = 'All four elements are active across your coordinates.';
  } else if (missing.includes('Earth') && !missing.includes('Air')) {
    missingElementInvitation =
      'Earth is unrepresented in the core triad—anchor high-altitude concepts in concrete physical objects, paper weight, or tactile seams.';
  } else if (missing.includes('Water')) {
    missingElementInvitation =
      'Water sits quiet in the triad—leave space for unspoken mood, acoustic pause, or intimate emotional texture so structure stays warm.';
  } else if (missing.includes('Fire')) {
    missingElementInvitation =
      'Fire is absent from the core triad—introduce one decisive visual shock, bold headline incision, or warm chromatic accent to spark momentum.';
  } else if (missing.includes('Air')) {
    missingElementInvitation =
      'Air is unrepresented in the triad—carve generous white space and crisp margin annotations so intensity has room to breathe.';
  }

  return { elementalBreakdown, missingElementInvitation };
}

function describeModalityDynamics(
  sun: ZodiacSignMetadata | null,
  moon: ZodiacSignMetadata | null,
  rising: ZodiacSignMetadata | null
): string {
  const present = [sun, moon, rising].filter(Boolean) as ZodiacSignMetadata[];
  if (present.length === 0) {
    return 'Configure your coordinates to reveal your Cardinal, Fixed, and Mutable pacing cadence.';
  }
  const counts: Record<'Cardinal' | 'Fixed' | 'Mutable', number> = {
    Cardinal: 0,
    Fixed: 0,
    Mutable: 0,
  };
  present.forEach((m) => {
    counts[m.modality] += 1;
  });

  const parts: string[] = [];
  if (counts.Cardinal > 0) {
    parts.push(
      `Cardinal (${counts.Cardinal}) drives crisp initiation and decisive opening statements`
    );
  }
  if (counts.Fixed > 0) {
    parts.push(
      `Fixed (${counts.Fixed}) sustains deep focus, signature conviction, and cohesive materiality`
    );
  }
  if (counts.Mutable > 0) {
    parts.push(
      `Mutable (${counts.Mutable}) fuels agile cross-pollination, narrative pivots, and synthesis`
    );
  }
  return `${parts.join('; ')}.`;
}

export function synthesizeInformedCosmicReading(params: {
  sunSign?: string | null;
  moonSign?: string | null;
  risingSign?: string | null;
  lunarPhaseLabel?: string | null;
  zineTitle?: string | null;
  zineArchetype?: string | null;
  zineTone?: string | null;
  seedPrompt?: string | null;
  activeScryTags?: string[];
  sourceKind?: 'personal_natal' | 'personal_manual' | 'issue_creation_chart';
  ephemeris?: AstronomicalEphemerisData | null;
  transitDate?: Date | number;
  situationContext?: 'editorial' | 'mirror' | 'sky';
}): CelestialBigThreeSynthesis {
  const sun = getZodiacMeta(params.sunSign);
  const moon = getZodiacMeta(params.moonSign);
  const rising = getZodiacMeta(params.risingSign);
  const primary = sun || moon || rising;

  const { elementalSummary, interplay } = describeElementalInterplay(sun, moon, rising);
  const { elementalBreakdown, missingElementInvitation } = buildElementalBreakdownAndInvitation(
    sun,
    moon,
    rising
  );
  const modalityDynamics = describeModalityDynamics(sun, moon, rising);
  const lunarPhaseNote = buildLunarPhaseGuidance(params.lunarPhaseLabel);

  const cleanTitle = (params.zineTitle || '').trim();
  const cleanTags = (params.activeScryTags || []).filter(Boolean).slice(0, 3);
  const archetypeText = (params.zineArchetype || '').trim();
  const cleanTone = (params.zineTone || '').trim();
  const cleanSeed = (params.seedPrompt || '').replace(/\s+/g, ' ').trim().slice(0, 96);

  const headlineParts = [
    sun ? `${sun.sign} Sun` : null,
    moon ? `${moon.sign} Moon` : null,
    rising ? `${rising.sign} Rising` : null,
  ].filter(Boolean);

  const headline =
    headlineParts.length > 0
      ? headlineParts.join(' · ')
      : 'Uncharted Coordinates';

  const contextLead = cleanTitle
    ? `For “${cleanTitle}”${archetypeText ? ` (${archetypeText})` : ''}`
    : params.sourceKind === 'issue_creation_chart'
    ? 'Under this issue’s creation sky'
    : 'Across your creative practice';

  const tagSuffix =
    cleanTags.length > 0
      ? ` — especially around ${cleanTags.join(', ')}`
      : '';

  const baseDirective = primary
    ? primary.creativeDiscipline
    : 'Establish one concrete visual anchor before expanding.';

  const secondaryNote =
    moon && sun && moon.sign !== sun.sign
      ? ` Let your ${moon.sign} Moon govern the sensory atmosphere while your ${sun.sign} Sun makes the final editorial cut.`
      : rising && sun && rising.sign !== sun.sign
      ? ` Use ${rising.sign} Rising’s sense of framing on the cover and opening sequence.`
      : '';

  const creativeDirective = `${contextLead}${tagSuffix}: ${baseDirective}${secondaryNote}`;

  const rulershipParts = [
    sun ? `${sun.ruler} is the traditional sign ruler of ${sun.sign} Sun` : null,
    moon ? `${moon.ruler} is the traditional sign ruler of ${moon.sign} Moon` : null,
    rising ? `${rising.ruler} is the traditional sign ruler of ${rising.sign} Rising` : null,
  ].filter(Boolean);
  const planetaryRulershipNote =
    rulershipParts.length > 0
      ? `${rulershipParts.join(' · ')}. Traditional rulers inform the symbolic language here without supplying those planets’ natal positions.`
      : undefined;

  const reliableNatalLongitudes =
    params.sourceKind === 'personal_natal'
      ? extractReliableNatalLongitudes(params.ephemeris)
      : {};

  const verifiedNatalAspectNote = computeVerifiedNatalAspectNote(reliableNatalLongitudes, 6);
  const signRelationNotes = [
    sun && moon ? describeSignRelation(sun, 'Sun', moon, 'Moon') : '',
    sun && rising ? describeSignRelation(sun, 'Sun', rising, 'Rising') : '',
    !sun && moon && rising ? describeSignRelation(moon, 'Moon', rising, 'Rising') : '',
  ].filter(Boolean);
  const aspectualTension =
    verifiedNatalAspectNote || (signRelationNotes.length > 0 ? signRelationNotes.join(' ') : undefined);

  const solarSeason = computeSolarSeasonNote({
    date: params.transitDate,
    ...(params.sourceKind === 'issue_creation_chart' && params.ephemeris
      ? {
          transitingSunLongitude: params.ephemeris.solarLongitudeDeg,
          transitingSunSign: params.ephemeris.sunSign,
        }
      : {}),
  });

  const personalSolarTransit =
    params.sourceKind === 'personal_natal'
      ? computePersonalSolarTransitContact({
          transitInstantUtc:
            params.transitDate instanceof Date
              ? params.transitDate
              : typeof params.transitDate === 'number'
              ? new Date(params.transitDate)
              : new Date(),
          transitingSunLongitude: solarSeason.transitingSunLongitude,
          natalLongitudes: reliableNatalLongitudes,
          orbLimitDegrees: 1,
        })
      : null;

  const inputSource: AstrologyInputSource =
    params.sourceKind === 'personal_manual' ? 'user_entry' : 'calculation';

  const composed = composeBigThreeSituationReading({
    sunSign: sun?.sign || null,
    moonSign: moon?.sign || null,
    risingSign: rising?.sign || null,
    source: inputSource,
    zineTitle: cleanTitle || null,
    situationContext:
      params.situationContext ||
      (params.sourceKind === 'issue_creation_chart' ? 'sky' : 'editorial'),
    solarSeason,
    personalSolarTransit,
  });

  const sunPlacementRef = sun ? getPlacementReference('sun', sun.sign) : null;
  const moonPlacementRef = moon ? getPlacementReference('moon', moon.sign) : null;
  const risingPlacementRef = rising ? getPlacementReference('asc', rising.sign) : null;

  const editorialResonance = primary
    ? `${
        cleanTitle ? `In “${cleanTitle}”` : 'In this composition'
      }${cleanTone ? ` (${cleanTone} register)` : ''}, your ${primary.sign} ${primary.archetype.toLowerCase()} lens instinctively looks for ${primary.motifs
        .slice(0, 2)
        .join(' and ')
        .toLowerCase()}.${
        cleanSeed
          ? ` Applied to “${cleanSeed}”, this alignment rewards deliberate contrast between surface composure and underlying feeling.`
          : ' Let one recurring material motif carry across the cover, acts, and closing provocation.'
      }`
    : undefined;

  const ritualPrompt = composed.reflectionQuestion || (primary
    ? `Calibration practice: pair one ${primary.materials[0]?.toLowerCase() || 'tactile'} reference with a single sentence that resists your ${primary.sign} shadow habit (${primary.shadowTension.split(';')[0].toLowerCase()}).`
    : undefined);

  const shadowTension = [
    sun ? `${sun.sign} Sun watchpoint: ${sun.shadowTension}` : null,
    moon && moon.sign !== sun?.sign ? `${moon.sign} Moon undercurrent: ${moon.shadowTension}` : null,
  ]
    .filter(Boolean)
    .join(' ') || primary?.shadowTension || 'Watch for over-polishing before the core thesis breathes.';

  return {
    headline,
    sunVoice: sunPlacementRef?.promptText || (sun
      ? sun.sunVoice
      : 'Add a Sun sign or birth date to anchor what feels worth putting your name on.'),
    moonVoice: moonPlacementRef?.promptText || (moon
      ? moon.moonVoice
      : 'Add birth time & location (or choose a Moon sign manually) to map what helps you settle honestly.'),
    risingVoice: risingPlacementRef?.promptText || (rising
      ? rising.risingVoice
      : 'Add birth time & city (or pick your Rising sign manually) to calibrate your opening move.'),
    interplay,
    creativeDirective,
    lunarPhaseNote,
    shadowTension,
    elementalSummary,
    planetaryRulershipNote,
    aspectualTension,
    modalityDynamics,
    elementalBreakdown,
    missingElementInvitation,
    editorialResonance,
    ritualPrompt,
    situationalReading: composed.situationalReading,
    reflectionQuestion: composed.reflectionQuestion,
    whyThisReading: composed.whyThisReading,
    solarSeason,
    personalSolarTransit,
    referenceVersion: ASTROLOGY_REFERENCE_VERSION,
  };
}

export interface CelestialPaletteContext {
  zineTitle?: string;
  zineArchetype?: string;
  zineTone?: string;
  seedPrompt?: string;
  activeScryTags?: string[];
  visualPalette?: string[];
  entropySeed?: number | string;
}

function hashPaletteSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function parseHexToRgb(hex: string): [number, number, number] | null {
  const clean = String(hex || '').trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }
  return [h, s * 100, l * 100];
}

function hslToHex(h: number, s: number, l: number): string {
  const hn = ((h % 360) + 360) % 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;
  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (hn < 60) {
    rp = c; gp = x; bp = 0;
  } else if (hn < 120) {
    rp = x; gp = c; bp = 0;
  } else if (hn < 180) {
    rp = 0; gp = c; bp = x;
  } else if (hn < 240) {
    rp = 0; gp = x; bp = c;
  } else if (hn < 300) {
    rp = x; gp = 0; bp = c;
  } else {
    rp = c; gp = 0; bp = x;
  }
  const toHex = (v: number) =>
    Math.max(0, Math.min(255, Math.round((v + m) * 255)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toHex(rp)}${toHex(gp)}${toHex(bp)}`;
}

function blendHexInHsl(
  baseHex: string,
  targetHex: string | null,
  blendRatio: number,
  hueShiftDeg: number,
  satDelta: number,
  lightDelta: number,
  lightBounds: [number, number],
  satBounds: [number, number]
): string {
  const baseRgb = parseHexToRgb(baseHex) || [42, 42, 42];
  const [bh, bs, bl] = rgbToHsl(baseRgb[0], baseRgb[1], baseRgb[2]);
  let h = bh;
  let s = bs;
  let l = bl;

  if (targetHex) {
    const targetRgb = parseHexToRgb(targetHex);
    if (targetRgb) {
      const [th, ts, tl] = rgbToHsl(targetRgb[0], targetRgb[1], targetRgb[2]);
      let diff = ((th - bh + 540) % 360) - 180;
      h = (bh + diff * blendRatio + 360) % 360;
      s = bs * (1 - blendRatio) + ts * blendRatio;
      l = bl * (1 - blendRatio * 0.5) + tl * (blendRatio * 0.5);
    }
  }

  const nextH = (h + hueShiftDeg + 360) % 360;
  const nextS = Math.max(satBounds[0], Math.min(satBounds[1], s + satDelta));
  const nextL = Math.max(lightBounds[0], Math.min(lightBounds[1], l + lightDelta));
  return hslToHex(nextH, nextS, nextL);
}

const SWATCH_ROLE_MODIFIERS = {
  ground: ['Chalk', 'Gesso', 'Ochre', 'Silt', 'Linen', 'Flint', 'Plaster', 'Vellum', 'Clay', 'Ash', 'Stone', 'Basalt'],
  paper: ['Alabaster', 'Bone', 'Mist', 'Parchment', 'Ivory', 'Quartz', 'Silk', 'Salt', 'Frost', 'Oat', 'Cloud', 'Pearl'],
  ink: ['Obsidian', 'Graphite', 'Espresso', 'Indigo', 'Charcoal', 'Oxblood', 'Pine', 'Slate', 'Nocturne', 'Umber', 'Iron', 'Soot'],
  accent: ['Vermilion', 'Verdigris', 'Saffron', 'Cobalt', 'Cinnabar', 'Chartreuse', 'Amaranth', 'Cerulean', 'Amber', 'Malachite', 'Copper', 'Ultramarine'],
};

function extractFocalThemeToken(context?: CelestialPaletteContext): string {
  const raw =
    context?.activeScryTags?.[0] ||
    context?.zineTitle ||
    context?.seedPrompt ||
    '';
  const cleaned = String(raw)
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !/^(this|that|with|from|into|about|their|there|where|which|editorial|study|edition|zine)$/i.test(w));
  if (cleaned.length === 0) return '';
  const pick = cleaned[0];
  return pick.charAt(0).toUpperCase() + pick.slice(1).toLowerCase();
}

export function buildChromaticSwatchesForBigThree(
  sunSign?: string | null,
  moonSign?: string | null,
  risingSign?: string | null,
  context?: CelestialPaletteContext
): {
  paletteBias: string[];
  materialAffinity: string[];
  chromaticCalibration: ChromaticSwatch[];
  dominantElement: string;
  dominantModality: string;
  motifs: string[];
} {
  const sun = getZodiacMeta(sunSign);
  const moon = getZodiacMeta(moonSign);
  const rising = getZodiacMeta(risingSign);
  const primary = sun || moon || rising || ZODIAC_SIGN_CATALOG.Capricorn;

  const basePalette = [
    primary.palette[0],
    (moon || primary).palette[1],
    (rising || primary).palette[2],
    primary.palette[3],
  ];

  const hasContext = Boolean(
    context &&
      (context.zineTitle ||
        context.seedPrompt ||
        context.zineTone ||
        context.entropySeed !== undefined ||
        (context.visualPalette && context.visualPalette.length > 0) ||
        (context.activeScryTags && context.activeScryTags.length > 0))
  );

  let paletteBias = [...basePalette];
  let chromaticCalibration: ChromaticSwatch[];

  if (hasContext && context) {
    const validZineHexes = (context.visualPalette || [])
      .map((c) => String(c || '').trim())
      .filter((c) => /^#[0-9a-fA-F]{6}$/.test(c));

    const seedString = [
      sun?.sign || '',
      moon?.sign || '',
      rising?.sign || '',
      context.zineTitle || '',
      context.seedPrompt || '',
      context.zineTone || '',
      context.zineArchetype || '',
      (context.activeScryTags || []).join('|'),
      validZineHexes.join('|'),
      context.entropySeed !== undefined ? String(context.entropySeed) : '',
    ].join('::');

    const h1 = hashPaletteSeed(seedString);
    const h2 = hashPaletteSeed(`${seedString}::accent`);
    const h3 = hashPaletteSeed(`${seedString}::ink`);
    const h4 = hashPaletteSeed(`${seedString}::paper`);

    // Tone bias adjusts saturation & warmth subtly so the palette feels faithful to the zine's mood
    const toneLower = String(context.zineTone || '').toLowerCase();
    const toneHueBias =
      toneLower.includes('noir') || toneLower.includes('cryptic')
        ? -14
        : toneLower.includes('warm') || toneLower.includes('velvet') || toneLower.includes('romantic')
        ? 16
        : toneLower.includes('clinical') || toneLower.includes('archival')
        ? -6
        : 0;
    const toneSatBias =
      toneLower.includes('noir') || toneLower.includes('minimal')
        ? -12
        : toneLower.includes('vivid') || toneLower.includes('lush') || toneLower.includes('camp')
        ? 14
        : 0;

    // Distinct, harmonious shifts per generation (-38..+38 deg on ground/accent, controlled paper/ink)
    const groundHueShift = ((h1 % 77) - 38) + toneHueBias;
    const paperHueShift = ((h4 % 49) - 24) + toneHueBias * 0.5;
    const inkHueShift = ((h3 % 61) - 30) + toneHueBias * 0.5;
    const accentHueShift = ((h2 % 145) - 72) + toneHueBias;

    const groundHex = blendHexInHsl(
      basePalette[0],
      validZineHexes[0] || null,
      validZineHexes[0] ? 0.52 : 0,
      groundHueShift,
      ((h1 >>> 8) % 21) - 10 + toneSatBias,
      ((h1 >>> 16) % 15) - 7,
      [18, 52],
      [12, 62]
    );
    const paperHex = blendHexInHsl(
      basePalette[1],
      validZineHexes[1] || validZineHexes[0] || null,
      validZineHexes[1] ? 0.36 : 0,
      paperHueShift,
      ((h4 >>> 8) % 15) - 7,
      ((h4 >>> 16) % 9) - 4,
      [84, 96],
      [6, 30]
    );
    const inkHex = blendHexInHsl(
      basePalette[2],
      validZineHexes[2] || validZineHexes[0] || null,
      validZineHexes[2] ? 0.42 : 0,
      inkHueShift,
      ((h3 >>> 8) % 17) - 8 + toneSatBias * 0.5,
      ((h3 >>> 16) % 11) - 5,
      [10, 26],
      [10, 44]
    );
    const accentHex = blendHexInHsl(
      basePalette[3],
      validZineHexes[3] || validZineHexes[validZineHexes.length - 1] || null,
      validZineHexes.length > 0 ? 0.55 : 0,
      accentHueShift,
      ((h2 >>> 8) % 25) - 10 + toneSatBias,
      ((h2 >>> 16) % 17) - 8,
      [36, 62],
      [34, 78]
    );

    // Guarantee 4 distinct hexes even in rare collisions
    paletteBias = [groundHex, paperHex, inkHex, accentHex];

    const focalToken = extractFocalThemeToken(context);
    const toneTag = context.zineTone ? String(context.zineTone).trim() : '';
    const contextDescriptor = [focalToken, toneTag].filter(Boolean).join(' · ');

    const groundMod = SWATCH_ROLE_MODIFIERS.ground[h1 % SWATCH_ROLE_MODIFIERS.ground.length];
    const paperMod = SWATCH_ROLE_MODIFIERS.paper[h4 % SWATCH_ROLE_MODIFIERS.paper.length];
    const inkMod = SWATCH_ROLE_MODIFIERS.ink[h3 % SWATCH_ROLE_MODIFIERS.ink.length];
    const accentMod = SWATCH_ROLE_MODIFIERS.accent[h2 % SWATCH_ROLE_MODIFIERS.accent.length];

    const pickBaseNoun = (rawName: string) => {
      const parts = rawName.trim().split(/\s+/);
      return parts[parts.length - 1] || rawName;
    };

    chromaticCalibration = [
      {
        name: `${groundMod} ${pickBaseNoun(primary.swatchNames[0])}`,
        hex: paletteBias[0],
        astrologicalRationale: `${sun ? `${sun.sign} Sun` : primary.element} ground tuned${contextDescriptor ? ` to ${contextDescriptor}` : ' for this edition'}`,
      },
      {
        name: `${paperMod} ${pickBaseNoun((moon || primary).swatchNames[1])}`,
        hex: paletteBias[1],
        astrologicalRationale: `${moon ? `${moon.sign} Moon` : 'Lunar'} paper stock${toneTag ? ` · ${toneTag} luminosity` : ''}`,
      },
      {
        name: `${inkMod} ${pickBaseNoun((rising || primary).swatchNames[2])}`,
        hex: paletteBias[2],
        astrologicalRationale: `${rising ? `${rising.sign} Rising` : 'Structural'} ink anchor${focalToken ? ` for ${focalToken}` : ''}`,
      },
      {
        name: `${accentMod} ${pickBaseNoun(primary.swatchNames[3])}`,
        hex: paletteBias[3],
        astrologicalRationale: `${primary.element} edition signal${contextDescriptor ? ` (${contextDescriptor})` : ''}`,
      },
    ];
  } else {
    chromaticCalibration = [
      {
        name: primary.swatchNames[0],
        hex: paletteBias[0],
        astrologicalRationale: sun ? `${sun.sign} Sun primary ground` : 'Primary editorial ground',
      },
      {
        name: (moon || primary).swatchNames[1],
        hex: paletteBias[1],
        astrologicalRationale: moon ? `${moon.sign} Moon highlight paper` : 'Highlight paper tone',
      },
      {
        name: (rising || primary).swatchNames[2],
        hex: paletteBias[2],
        astrologicalRationale: rising ? `${rising.sign} Rising structural ink` : 'Structural ink',
      },
      {
        name: primary.swatchNames[3],
        hex: paletteBias[3],
        astrologicalRationale: `${primary.element} accent signal`,
      },
    ];
  }

  const materialAffinity = Array.from(
    new Set([
      ...primary.materials.slice(0, 2),
      ...(moon ? moon.materials.slice(0, 1) : []),
      ...(rising ? rising.materials.slice(0, 1) : []),
    ])
  ).slice(0, 4);

  const motifs = Array.from(
    new Set([
      ...primary.motifs.slice(0, 2),
      ...(moon ? moon.motifs.slice(0, 1) : []),
      ...(rising ? rising.motifs.slice(0, 1) : []),
    ])
  ).slice(0, 4);

  return {
    paletteBias,
    materialAffinity,
    chromaticCalibration,
    dominantElement: primary.element,
    dominantModality: primary.modality,
    motifs,
  };
}

/**
 * Builds a complete CelestialProfile from manually chosen Sun, Moon, and/or
 * Rising signs — ideal when a user does not know their birth time or birth city.
 */
export function buildManualCelestialProfile(params: {
  sunSign?: string | null;
  moonSign?: string | null;
  risingSign?: string | null;
  influenceStrength?: 'Off' | 'Subtle' | 'Expressive';
  hideOnShareByDefault?: boolean;
  enabled?: boolean;
}): CelestialProfile | null {
  const sun = normalizeZodiacSign(params.sunSign);
  const moon = normalizeZodiacSign(params.moonSign);
  const rising = normalizeZodiacSign(params.risingSign);

  if (!sun && !moon && !rising) {
    return null;
  }

  const primarySign = sun || moon || rising!;
  const swatches = buildChromaticSwatchesForBigThree(sun, moon, rising);
  const synthesis = synthesizeInformedCosmicReading({
    sunSign: sun,
    moonSign: moon,
    risingSign: rising,
    sourceKind: 'personal_manual',
  });
  const fallbackAssoc = SIGN_SYMBOLIC_ASSOCIATIONS[primarySign];

  return {
    enabled: params.enabled ?? true,
    isUserAuthorized: true,
    inputMode: 'manual_big_three',
    birthDate: '',
    birthTime: null,
    utcOffsetMinutes: null,
    timezone: null,
    birthLocation: null,
    latitude: null,
    longitude: null,
    hideOnShareByDefault: Boolean(params.hideOnShareByDefault),
    influenceStrength: params.influenceStrength || 'Subtle',
    sunSign: sun || '',
    moonSign: moon,
    risingSign: rising,
    elementalBalance: {
      dominantElement: swatches.dominantElement,
      dominantModality: swatches.dominantModality,
      temperamentSummary: synthesis.interplay,
    },
    symbolicTranslation: {
      paletteBias: swatches.paletteBias.length > 0 ? swatches.paletteBias : fallbackAssoc.paletteBias,
      materialityAndTexture:
        swatches.materialAffinity.length > 0
          ? swatches.materialAffinity
          : fallbackAssoc.textures,
      recurringMotifs:
        swatches.motifs.length > 0 ? swatches.motifs : fallbackAssoc.motifs,
    },
    computedAt: Date.now(),
  };
}

export function hasConfiguredCelestialProfile(profile?: CelestialProfile | null): boolean {
  if (!profile || !profile.enabled || profile.isUserAuthorized === false) return false;
  return Boolean(profile.sunSign?.trim() || profile.moonSign?.trim() || profile.risingSign?.trim());
}

function formatCreationDateLabel(date: Date): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
  }
}

/**
 * Automatically builds an Issue Creation Chart plate from the date & time a zine
 * was created when the user has not configured personal cosmic coordinates.
 */
export function buildIssueCreationCelestialPlate(params: {
  createdAtMs?: number | null;
  zineTitle?: string;
  zineArchetype?: string;
  zineTone?: string;
  seedPrompt?: string;
  activeScryTags?: string[];
  visualPalette?: string[];
  entropySeed?: number | string;
  includedInPublication?: boolean;
  userExplicitOverride?: boolean;
  latitude?: number | null;
  longitude?: number | null;
}): CelestialCalibrationPlate {
  const ts =
    typeof params.createdAtMs === 'number' && Number.isFinite(params.createdAtMs)
      ? params.createdAtMs
      : Date.now();
  const createdDate = new Date(ts);
  const utcDateStr = createdDate.toISOString().slice(0, 10);
  const utcTimeStr = createdDate.toISOString().slice(11, 16);

  const ephemeris: AstronomicalEphemerisData | null = calculateAstronomicalEphemeris({
    birthDate: utcDateStr,
    birthTime: utcTimeStr,
    utcOffsetMinutes: 0,
    latitude: params.latitude ?? null,
    longitude: params.longitude ?? null,
  });

  const sunSign = ephemeris?.sunSign || 'Capricorn';
  const moonSign = ephemeris?.moonSign || null;
  const risingSign = ephemeris?.risingSign || null;

  const swatches = buildChromaticSwatchesForBigThree(sunSign, moonSign, risingSign, {
    zineTitle: params.zineTitle,
    zineArchetype: params.zineArchetype,
    zineTone: params.zineTone,
    seedPrompt: params.seedPrompt,
    activeScryTags: params.activeScryTags,
    visualPalette: params.visualPalette,
    entropySeed: params.entropySeed ?? ts,
  });
  const synthesis = synthesizeInformedCosmicReading({
    sunSign,
    moonSign,
    risingSign,
    lunarPhaseLabel: ephemeris?.lunarPhaseLabel,
    zineTitle: params.zineTitle,
    zineArchetype: params.zineArchetype,
    zineTone: params.zineTone,
    seedPrompt: params.seedPrompt,
    activeScryTags: params.activeScryTags,
    sourceKind: 'issue_creation_chart',
    ephemeris,
    transitDate: createdDate,
    situationContext: 'editorial',
  });

  const dateLabel = formatCreationDateLabel(createdDate);

  return {
    id: `cel_issue_${ts}`,
    title: 'Cosmic Coordinates',
    status: 'authorized',
    sourceKind: 'issue_creation_chart',
    sourceLabel: `Issue Creation Chart · ${dateLabel}`,
    createdAtIso: createdDate.toISOString(),
    enabled: true,
    isUserAuthorized: true,
    includedInPublication: params.includedInPublication ?? true,
    ...(params.userExplicitOverride ? { userExplicitOverride: true } : {}),
    sunSign,
    moonSign,
    risingSign,
    dominantElement: swatches.dominantElement,
    elementalPaletteBias: swatches.paletteBias,
    materialAffinity: swatches.materialAffinity,
    temperamentSummary: synthesis.interplay,
    astrologicalInsight: synthesis.creativeDirective,
    symbolicAlignments: swatches.motifs,
    narrativeMotif: synthesis.headline,
    calculatedDataSummary: ephemeris?.astronomicalSummary || `${sunSign} Sun · Creation transit (${dateLabel}).`,
    canonicalSymbolism: synthesis.interplay,
    scryThemeCrossover: synthesis.creativeDirective,
    activeScryTags: params.activeScryTags || [],
    chromaticCalibration: swatches.chromaticCalibration,
    astronomical: ephemeris,
    bigThreeSynthesis: synthesis,
    inputSnapshot: null,
  };
}

/**
 * Converts a user's saved personal CelestialProfile (birth chart or manual Big Three)
 * into a zine-ready CelestialCalibrationPlate with rich contextual synthesis and a
 * generation-unique chromatic palette.
 */
export function buildZinePlateFromPersonalProfile(
  celestialProfile: CelestialProfile,
  context?: {
    zineTitle?: string;
    zineArchetype?: string;
    zineTone?: string;
    seedPrompt?: string;
    activeScryTags?: string[];
    visualPalette?: string[];
    entropySeed?: number | string;
    includedInPublication?: boolean;
  }
): CelestialCalibrationPlate {
  const isManual =
    celestialProfile.inputMode === 'manual_big_three' || !celestialProfile.birthDate?.trim();
  const sunSign = celestialProfile.sunSign || '';
  const moonSign = celestialProfile.moonSign || null;
  const risingSign = celestialProfile.risingSign || null;

  const swatches = buildChromaticSwatchesForBigThree(sunSign, moonSign, risingSign, {
    zineTitle: context?.zineTitle,
    zineArchetype: context?.zineArchetype,
    zineTone: context?.zineTone,
    seedPrompt: context?.seedPrompt,
    activeScryTags: context?.activeScryTags,
    visualPalette: context?.visualPalette,
    entropySeed: context?.entropySeed ?? Date.now(),
  });
  const synthesis = synthesizeInformedCosmicReading({
    sunSign,
    moonSign,
    risingSign,
    lunarPhaseLabel: celestialProfile.astronomical?.lunarPhaseLabel,
    zineTitle: context?.zineTitle,
    zineArchetype: context?.zineArchetype,
    zineTone: context?.zineTone,
    seedPrompt: context?.seedPrompt,
    activeScryTags: context?.activeScryTags,
    sourceKind: isManual ? 'personal_manual' : 'personal_natal',
    ephemeris: isManual ? null : celestialProfile.astronomical || null,
    situationContext: 'editorial',
  });

  const defaultInclude =
    context?.includedInPublication !== undefined
      ? context.includedInPublication
      : !celestialProfile.hideOnShareByDefault;

  return {
    id: `cel_profile_${celestialProfile.computedAt || Date.now()}`,
    title: 'Cosmic Coordinates',
    status: 'authorized',
    sourceKind: isManual ? 'personal_manual' : 'personal_natal',
    sourceLabel: isManual
      ? 'Personal Big Three (Manual)'
      : celestialProfile.birthLocation
      ? `Personal Natal Chart · ${celestialProfile.birthLocation}`
      : 'Personal Natal Chart',
    enabled: true,
    isUserAuthorized: true,
    includedInPublication: defaultInclude,
    sunSign,
    moonSign,
    risingSign,
    dominantElement: swatches.dominantElement,
    elementalPaletteBias: swatches.paletteBias,
    materialAffinity: swatches.materialAffinity,
    temperamentSummary: synthesis.interplay,
    astrologicalInsight: synthesis.creativeDirective,
    symbolicAlignments: swatches.motifs,
    narrativeMotif: synthesis.headline,
    calculatedDataSummary:
      celestialProfile.astronomical?.astronomicalSummary ||
      `${synthesis.headline} (${isManual ? 'Manual selection' : 'Natal ephemeris'}).`,
    canonicalSymbolism: synthesis.interplay,
    scryThemeCrossover: synthesis.creativeDirective,
    activeScryTags: context?.activeScryTags || [],
    chromaticCalibration: swatches.chromaticCalibration,
    astronomical: celestialProfile.astronomical || null,
    bigThreeSynthesis: synthesis,
    inputSnapshot: isManual
      ? { inputMode: 'manual_big_three' }
      : {
          birthDate: celestialProfile.birthDate,
          birthTime: celestialProfile.birthTime || null,
          utcOffsetMinutes: celestialProfile.utcOffsetMinutes ?? null,
          timezone: celestialProfile.timezone || null,
          birthLocation: celestialProfile.birthLocation || null,
          latitude: celestialProfile.latitude ?? null,
          longitude: celestialProfile.longitude ?? null,
          inputMode: 'birth_chart',
        },
  };
}

/**
 * Computes today's live sky transit reading (Sun, Moon, Lunar Phase & editorial synthesis)
 * for the Obsidian Mirror Cosmic Reading panel.
 */
export function buildLiveSkyTransitReading(nowMs = Date.now()): {
  timestampIso: string;
  dateLabel: string;
  ephemeris: AstronomicalEphemerisData | null;
  sunSign: string;
  moonSign: string | null;
  lunarPhaseLabel: string;
  synthesis: CelestialBigThreeSynthesis;
  swatches: ReturnType<typeof buildChromaticSwatchesForBigThree>;
} {
  const now = new Date(nowMs);
  const utcDate = now.toISOString().slice(0, 10);
  const utcTime = now.toISOString().slice(11, 16);
  const ephemeris = calculateAstronomicalEphemeris({
    birthDate: utcDate,
    birthTime: utcTime,
    utcOffsetMinutes: 0,
  });

  const sunSign = ephemeris?.sunSign || 'Capricorn';
  const moonSign = ephemeris?.moonSign || null;
  const lunarPhaseLabel = ephemeris?.lunarPhaseLabel || 'Current Lunation';

  const synthesis = synthesizeInformedCosmicReading({
    sunSign,
    moonSign,
    risingSign: null,
    lunarPhaseLabel,
    sourceKind: 'issue_creation_chart',
    ephemeris,
    transitDate: now,
    situationContext: 'sky',
  });

  const swatches = buildChromaticSwatchesForBigThree(sunSign, moonSign, null);

  return {
    timestampIso: now.toISOString(),
    dateLabel: formatCreationDateLabel(now),
    ephemeris,
    sunSign,
    moonSign,
    lunarPhaseLabel,
    synthesis,
    swatches,
  };
}
