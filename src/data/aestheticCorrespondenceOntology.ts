/**
 * Mimi — Versioned Semantic Aesthetic Correspondence Ontology
 *
 * Strictly separated from generated issue-level calibration records.
 * Every correspondence discloses its epistemic basis, source references,
 * association mechanism, cultural/historical context, and counterinterpretations.
 *
 * Note: This ontology supports creative direction and designer collaboration;
 * it does not encode universal psychological laws or replace human design judgment.
 */

export const ONTOLOGY_VERSION = '2026.12.1';

export type EpistemicBasis =
  | 'empirical_research'
  | 'semiotic_theory'
  | 'historical_convention'
  | 'design_heuristic';

export type AssociationMechanism =
  | 'ecological_valence'
  | 'perceptual_contrast'
  | 'indexical_material'
  | 'historical_lineage'
  | 'symbolic_convention'
  | 'structural_analogy';

export type SemanticDimensionId =
  | 'temperature'
  | 'formality'
  | 'density'
  | 'contrast'
  | 'historical_distance'
  | 'tactility'
  | 'editorial_tension'
  | 'signal_clarity';

export interface SemanticDimensionSpec {
  id: SemanticDimensionId;
  label: string;
  lowPole: string;
  highPole: string;
  description: string;
}

export interface OntologySourceReference {
  id: string;
  authors: string;
  year: number;
  title: string;
  publication: string;
  epistemicBasis: EpistemicBasis;
  scopeNote: string;
  url?: string;
}

export interface MaterialAnalogySpec {
  id: string;
  alias: string;
  label: string;
  surfaceFinish: string;
  tactileNote: string;
  printLineage: string;
  dimensions: Partial<Record<SemanticDimensionId, number>>;
  limitations: string;
}

export interface ChromaticSemanticRegister {
  id: string;
  alias: string;
  label: string;
  temperature: 'warm' | 'cool' | 'neutral' | 'split';
  palette: {
    ground: { hex: string; name: string; rationale: string };
    surface: { hex: string; name: string; rationale: string };
    ink: { hex: string; name: string; rationale: string };
    muted: { hex: string; name: string; rationale: string };
    accent: { hex: string; name: string; rationale: string };
    rule: { hex: string; name: string; rationale: string };
  };
  dimensions: Record<SemanticDimensionId, number>;
  associationMechanisms: AssociationMechanism[];
  historicalAssociations: string;
  culturalCaveat: string;
  counterinterpretations: string[];
  materialAnalogyIds: string[];
  epistemicBasis: EpistemicBasis;
  sourceIds: string[];
}

export type TypographicClassificationId =
  | 'garalde_oldstyle'
  | 'high_contrast_didone'
  | 'soft_optical_serif'
  | 'editorial_book_serif'
  | 'humanist_neo_sans'
  | 'geometric_display_sans'
  | 'technical_mono'
  | 'editorial_mono';

export interface TypographicMorphology {
  strokeContrast: 'low' | 'moderate' | 'high' | 'extreme';
  xHeight: 'compact' | 'moderate' | 'tall';
  aperture: 'open' | 'semi-open' | 'closed';
  terminals: string;
  serifForm: string;
  stressAxis: 'diagonal' | 'vertical' | 'monoline';
}

export interface TypographicClassificationSpec {
  id: TypographicClassificationId;
  alias: string;
  label: string;
  morphology: TypographicMorphology;
  dimensions: Record<SemanticDimensionId, number>;
  historicalAssociations: string;
  materialAnalogyIds: string[];
  associationMechanisms: AssociationMechanism[];
  limitations: string;
  counterinterpretations: string[];
  epistemicBasis: EpistemicBasis;
  sourceIds: string[];
}

export type FontAvailabilityStatus =
  | 'loaded'
  | 'google_on_demand'
  | 'system_fallback'
  | 'external_licensed';

export interface FontCatalogEntry {
  id: string;
  family: string;
  cssStack: string;
  role: 'display' | 'body' | 'mono' | 'versatile';
  classificationId: TypographicClassificationId;
  availability: FontAvailabilityStatus;
  license: string;
  licenseCommercialOk: boolean;
  variableAxes: {
    weight: { min: number; max: number; step: number; default: number };
    italicSupported: boolean;
    opticalSizeAxis?: boolean;
  };
  rendererCompatibility: {
    web: boolean;
    canvasExport: 'native' | 'requires_load_wait' | 'fallback_likely';
    printPdf: 'native' | 'embed_recommended' | 'system_dependent';
    note: string;
  };
  recommendedTrackingEm: { display: number; body: number; mono: number };
  recommendedLeading: { display: number; body: number; mono: number };
}

export interface SemanticConceptNode {
  id: string;
  alias: string;
  kind: 'subject' | 'perception' | 'metaphor';
  label: string;
  keywords: string[];
  dimensions: Partial<Record<SemanticDimensionId, number>>;
  registerAffinities: string[];
  counterpointRegisterIds: string[];
  metaphorRegisterIds: string[];
  materialAnalogyIds: string[];
  preferredDisplayClassIds: TypographicClassificationId[];
  preferredBodyClassIds: TypographicClassificationId[];
  preferredMonoClassIds: TypographicClassificationId[];
  rationaleSeed: string;
}

export const EPISTEMIC_LABELS: Record<EpistemicBasis, { short: string; label: string; description: string }> = {
  empirical_research: {
    short: 'Empirical',
    label: 'Empirical Research',
    description: 'Supported by peer-reviewed experimental studies or formal usability standards; effects remain context-dependent.',
  },
  semiotic_theory: {
    short: 'Semiotic',
    label: 'Semiotic Theory',
    description: 'Grounded in sign theory (icon, index, symbol, connotation) rather than direct statistical measurement.',
  },
  historical_convention: {
    short: 'Historical',
    label: 'Historical Convention',
    description: 'Derived from documented print, publishing, and typographic lineages that shape cultural recognition.',
  },
  design_heuristic: {
    short: 'Heuristic',
    label: 'Proposed Design Heuristic',
    description: 'Practitioner guideline or editorial hypothesis offered as a starting point for critique and revision.',
  },
};

export const SEMANTIC_DIMENSIONS: SemanticDimensionSpec[] = [
  {
    id: 'temperature',
    label: 'Temperature',
    lowPole: 'Cool / mineral',
    highPole: 'Warm / solar',
    description: 'Perceived thermal bias across paper ground, pigment hue, and ink undertone.',
  },
  {
    id: 'formality',
    label: 'Formality',
    lowPole: 'Candid / intimate',
    highPole: 'Institutional / ceremonial',
    description: 'Degree of structural restraint, symmetry, and historical distance.',
  },
  {
    id: 'density',
    label: 'Density',
    lowPole: 'Airy / contemplative',
    highPole: 'Compact / archival',
    description: 'Visual pacing between margin generosity and information concentration.',
  },
  {
    id: 'contrast',
    label: 'Contrast',
    lowPole: 'Whispered / tonal',
    highPole: 'Sharp / graphic',
    description: 'Luminance jump between ground and ink alongside thick–thin stroke modulation.',
  },
  {
    id: 'historical_distance',
    label: 'Historical Distance',
    lowPole: 'Immediate / contemporary',
    highPole: 'Archival / classical',
    description: 'Whether typographic and paper cues signal present-day utility or lineage.',
  },
  {
    id: 'tactility',
    label: 'Tactility',
    lowPole: 'Synthetic / smooth',
    highPole: 'Fibrous / physical',
    description: 'Implied material grain, tooth, ink absorption, and hand-worked presence.',
  },
  {
    id: 'editorial_tension',
    label: 'Editorial Tension',
    lowPole: 'Harmonious / settled',
    highPole: 'Dialectic / charged',
    description: 'Productive friction between subject expectations and visual presentation.',
  },
  {
    id: 'signal_clarity',
    label: 'Signal Clarity',
    lowPole: 'Atmospheric / poetic',
    highPole: 'Analytical / legible',
    description: 'Priority given to rapid scanning, indexing, and unambiguous typographic hierarchy.',
  },
];

export const ONTOLOGY_SOURCES: OntologySourceReference[] = [
  {
    id: 'elliot-maier-2012',
    authors: 'Elliot, A. J. & Maier, M. A.',
    year: 2012,
    title: 'Color-in-Context Theory',
    publication: 'Advances in Experimental Social Psychology, 45, 61–125',
    epistemicBasis: 'empirical_research',
    scopeNote: 'Establishes that chromatic meaning shifts by context rather than carrying fixed universal associations.',
  },
  {
    id: 'palmer-schloss-2010',
    authors: 'Palmer, S. E. & Schloss, K. B.',
    year: 2010,
    title: 'An Ecological Valence Theory of Human Color Preference',
    publication: 'Proceedings of the National Academy of Sciences (PNAS), 107(19), 8877–8882',
    epistemicBasis: 'empirical_research',
    scopeNote: 'Links color preference and affect to average valence of associated ecological objects and experiences.',
  },
  {
    id: 'dyson-2004',
    authors: 'Dyson, M. C.',
    year: 2004,
    title: 'How Physical Text Layout Affects Reading from Screen',
    publication: 'Behaviour & Information Technology, 23(6), 377–393',
    epistemicBasis: 'empirical_research',
    scopeNote: 'Empirical review covering line length, line spacing (leading), and column measure in screen reading.',
  },
  {
    id: 'beier-2012',
    authors: 'Beier, S.',
    year: 2012,
    title: 'Reading Letters: Designing for Legibility',
    publication: 'BIS Publishers, Amsterdam',
    epistemicBasis: 'empirical_research',
    scopeNote: 'Synthesizes letterform recognition findings including x-height, aperture width, and stroke modulation.',
  },
  {
    id: 'w3c-wcag-21',
    authors: 'W3C Web Accessibility Initiative',
    year: 2018,
    title: 'Web Content Accessibility Guidelines (WCAG) 2.1 — Contrast Ratio (SC 1.4.3 / 1.4.6)',
    publication: 'W3C Recommendation',
    epistemicBasis: 'empirical_research',
    scopeNote: 'Defines relative luminance ratio thresholds: 4.5:1 (AA normal), 3.0:1 (AA large), and 7.0:1 (AAA normal).',
    url: 'https://www.w3.org/TR/WCAG21/',
  },
  {
    id: 'barthes-1964',
    authors: 'Barthes, R.',
    year: 1964,
    title: 'Elements of Semiology',
    publication: 'Éditions du Seuil / Hill and Wang',
    epistemicBasis: 'semiotic_theory',
    scopeNote: 'Distinguishes denotation from connotation—useful for separating literal subject matter from editorial register.',
  },
  {
    id: 'peirce-1931',
    authors: 'Peirce, C. S.',
    year: 1931,
    title: 'Collected Papers (Icon, Index, Symbol Triad)',
    publication: 'Harvard University Press',
    epistemicBasis: 'semiotic_theory',
    scopeNote: 'Classifies visual references as likeness (icon), material trace (index), or cultural convention (symbol).',
  },
  {
    id: 'albers-1963',
    authors: 'Albers, J.',
    year: 1963,
    title: 'Interaction of Color',
    publication: 'Yale University Press',
    epistemicBasis: 'design_heuristic',
    scopeNote: 'Demonstrates color relativity: perceived hue and value shift continuously against neighboring grounds.',
  },
  {
    id: 'itten-1961',
    authors: 'Itten, J.',
    year: 1961,
    title: 'The Art of Color',
    publication: 'Otto Maier Verlag / Van Nostrand Reinhold',
    epistemicBasis: 'historical_convention',
    scopeNote: 'Canonical taxonomy of color contrasts (warm–cool, complementary, light–dark, saturation) in visual composition.',
  },
  {
    id: 'bringhurst-2004',
    authors: 'Bringhurst, R.',
    year: 2004,
    title: 'The Elements of Typographic Style',
    publication: 'Hartley & Marks',
    epistemicBasis: 'historical_convention',
    scopeNote: 'Historical lineage of type classifications, rhythmic leading, tracking discipline, and book proportion.',
  },
  {
    id: 'hochuli-2008',
    authors: 'Hochuli, J.',
    year: 2008,
    title: 'Detail in Typography',
    publication: 'Hyphen Press',
    epistemicBasis: 'design_heuristic',
    scopeNote: 'Practical guidance on optical sizing, word spacing, micro-tracking, and calm long-form reading cadence.',
  },
  {
    id: 'lupton-2010',
    authors: 'Lupton, E.',
    year: 2010,
    title: 'Thinking with Type',
    publication: 'Princeton Architectural Press',
    epistemicBasis: 'design_heuristic',
    scopeNote: 'Structured editorial guidance connecting typographic hierarchy, grid discipline, and reader navigation.',
  },
];

export const MATERIAL_ANALOGIES: MaterialAnalogySpec[] = [
  {
    id: 'cotton_rag',
    alias: 'material::cotton-rag',
    label: 'Uncoated Cotton Rag',
    surfaceFinish: 'Matte fibrous tooth',
    tactileNote: 'Absorbs ink slightly into warm fibers, softening stark digital contrast.',
    printLineage: 'Archival monographs, museum catalogues, fine press editions',
    dimensions: { temperature: 0.65, tactility: 0.9, historical_distance: 0.72 },
    limitations: 'Digital screens cannot reproduce fiber grain; overly faint sepia inks reduce screen accessibility.',
  },
  {
    id: 'linen_buckram',
    alias: 'material::linen-buckram',
    label: 'Greyboard & Linen Buckram',
    surfaceFinish: 'Woven dry bookcloth',
    tactileNote: 'Restrained, structural binding that frames essays as durable reference works.',
    printLineage: 'University press hardcovers, institutional archives',
    dimensions: { formality: 0.82, tactility: 0.78, density: 0.55 },
    limitations: 'Can read austere or overly academic for playful or ephemeral cultural criticism.',
  },
  {
    id: 'botanical_vellum',
    alias: 'material::herbarium-vellum',
    label: 'Pressed Herbarium Vellum',
    surfaceFinish: 'Translucent pale bone sheet',
    tactileNote: 'Delicate stratification evocative of mounted specimens and annotated field plates.',
    printLineage: 'Natural history folios, botanical field guides, anatomical atlases',
    dimensions: { temperature: 0.58, tactility: 0.7, signal_clarity: 0.66 },
    limitations: 'Requires disciplined darker inks so translucency cues do not dilute reading contrast.',
  },
  {
    id: 'darkroom_rc',
    alias: 'material::darkroom-silver-print',
    label: 'Darkroom Silver Gelatin Print',
    surfaceFinish: 'Low-sheen deep shadow emulsion',
    tactileNote: 'Luminous highlights emerging from velvety charcoal grounds.',
    printLineage: 'Photographic monographs, nocturnal cinema stills, contact sheets',
    dimensions: { temperature: 0.25, contrast: 0.88, formality: 0.68 },
    limitations: 'Extended reading of reversed pale text on pure black causes halation for many readers; soften ink and ground.',
  },
  {
    id: 'calendered_art',
    alias: 'material::calendered-art-paper',
    label: 'Calendered Satin Art Paper',
    surfaceFinish: 'Smooth matte-coated stock',
    tactileNote: 'Crisp hairline rules and sharp chromatic edge fidelity.',
    printLineage: 'Contemporary exhibition catalogues, architectural reviews, design annuals',
    dimensions: { signal_clarity: 0.85, contrast: 0.72, tactility: 0.35 },
    limitations: 'Can feel clinically detached when paired with intimate autobiographical writing.',
  },
  {
    id: 'cyanotype_sheet',
    alias: 'material::cyanotype-blueprint',
    label: 'Cyanotype / Technical Proof',
    surfaceFinish: 'Iron-salt Prussian blue wash',
    tactileNote: 'Indexes architectural measurement, reproducibility, and working hypotheses.',
    printLineage: 'Architectural blueprints, early photograms, engineering dossiers',
    dimensions: { temperature: 0.14, signal_clarity: 0.82, historical_distance: 0.62 },
    limitations: 'Heavy blue saturation fatigues long-form reading; reserve rich Prussian blue for ink, accents, or plates.',
  },
  {
    id: 'newsprint_tabloid',
    alias: 'material::oxidized-newsprint',
    label: 'Oxidized Newsprint',
    surfaceFinish: 'High-tooth warm groundwood',
    tactileNote: 'Signals immediacy, pamphlet urgency, and collective circulation.',
    printLineage: 'Independent zines, literary broadsheets, exhibition handbills',
    dimensions: { temperature: 0.62, formality: 0.25, editorial_tension: 0.74 },
    limitations: 'Low contrast muddy greys weaken legibility; preserve crisp near-black ink for body copy.',
  },
  {
    id: 'terracotta_plaster',
    alias: 'material::mineral-lime-plaster',
    label: 'Mineral Lime & Terracotta Plaster',
    surfaceFinish: 'Chalky earth pigment',
    tactileNote: 'Carries sun-baked warmth and architectural mass without synthetic gloss.',
    printLineage: 'Ceramic studio monographs, Mediterranean craft journals, material essays',
    dimensions: { temperature: 0.86, tactility: 0.88, historical_distance: 0.56 },
    limitations: 'Earth accents lose energy against yellow grounds; anchor with deep espresso or soot ink.',
  },
];

export const CHROMATIC_REGISTERS: ChromaticSemanticRegister[] = [
  {
    id: 'archival_vellum',
    alias: 'chroma::archival-vellum',
    label: 'Archival Vellum & Charcoal',
    temperature: 'warm',
    palette: {
      ground: { hex: '#FBF9F5', name: 'Alabaster Paper', rationale: 'Warm off-white reduces harsh screen glare while preserving print neutrality.' },
      surface: { hex: '#F1ECE3', name: 'Limestone Folio', rationale: 'Subtle tonal step distinguishes margin plates and callouts without heavy boxes.' },
      ink: { hex: '#1C1917', name: 'Carbon Soot', rationale: 'Deep warm charcoal delivers high WCAG AAA readability without sterile #000 edge.' },
      muted: { hex: '#5E574E', name: 'Graphite Umber', rationale: 'Subdued metadata tone calibrated to retain AA contrast on warm paper.' },
      accent: { hex: '#6D3D2E', name: 'Iron Gall Rust', rationale: 'Quiet archival accent referencing marginalia and oxidized ink.' },
      rule: { hex: '#D8D0C3', name: 'Parchment Hairline', rationale: 'Low-contrast divider preserving calm rhythm across long-form reading.' },
    },
    dimensions: { temperature: 0.66, formality: 0.76, density: 0.42, contrast: 0.72, historical_distance: 0.78, tactility: 0.82, editorial_tension: 0.28, signal_clarity: 0.76 },
    associationMechanisms: ['indexical_material', 'historical_lineage', 'perceptual_contrast'],
    historicalAssociations: 'Museum catalogues, literary quarterlies, and letterpress editions printed on acid-free cotton stock.',
    culturalCaveat: 'Euro-American book arts often equate warm ivory with permanence; younger digital readers may occasionally read it as nostalgic or conservative.',
    counterinterpretations: [
      'Can feel overly cautious or institutional for provocative subcultural essays.',
      'May blend into standard editorial blog aesthetics if typography lacks decisive scale.',
    ],
    materialAnalogyIds: ['cotton_rag', 'linen_buckram'],
    epistemicBasis: 'historical_convention',
    sourceIds: ['albers-1963', 'bringhurst-2004', 'w3c-wcag-21'],
  },
  {
    id: 'mineral_monograph',
    alias: 'chroma::mineral-monograph',
    label: 'Gallery Stark & Slate',
    temperature: 'neutral',
    palette: {
      ground: { hex: '#FFFFFF', name: 'Chalk White', rationale: 'Maximum neutrality prevents hue bias from altering embedded photographic plates.' },
      surface: { hex: '#F3F4F6', name: 'Mist Gallery', rationale: 'Cool micro-shift frames technical metadata and diagrams crisply.' },
      ink: { hex: '#0F1115', name: 'Obsidian Ink', rationale: 'Near-black anchor yields sharp graphic edges and strong legibility.' },
      muted: { hex: '#525866', name: 'Museum Slate', rationale: 'Balanced neutral grey meeting WCAG AA contrast for captions.' },
      accent: { hex: '#2F4858', name: 'Lead Slate Blue', rationale: 'Restrained cool accent signaling rigor without corporate SaaS brightness.' },
      rule: { hex: '#DFE2E6', name: 'Whisper Rule', rationale: 'Clean structural separation modeled on contemporary architectural journals.' },
    },
    dimensions: { temperature: 0.36, formality: 0.8, density: 0.48, contrast: 0.86, historical_distance: 0.34, tactility: 0.34, editorial_tension: 0.35, signal_clarity: 0.92 },
    associationMechanisms: ['perceptual_contrast', 'historical_lineage'],
    historicalAssociations: 'Swiss typographic monographs, contemporary art gallery walls, architectural specifications.',
    culturalCaveat: 'Absolute white is prized in Western gallery display (white cube) for impartiality, yet can feel sterile or clinical for intimate personal narratives.',
    counterinterpretations: [
      'Risk of resembling generic SaaS documentation unless paired with expressive display proportions.',
      'Strong brightness can increase eye strain during late-night reading sessions.',
    ],
    materialAnalogyIds: ['calendered_art'],
    epistemicBasis: 'design_heuristic',
    sourceIds: ['albers-1963', 'lupton-2010', 'w3c-wcag-21'],
  },
  {
    id: 'nocturnal_velvet',
    alias: 'chroma::nocturnal-velvet',
    label: 'Darkroom Charcoal & Silver',
    temperature: 'cool',
    palette: {
      ground: { hex: '#141518', name: 'Matte Obsidian', rationale: 'Lifted deep charcoal avoids harsh OLED black halation against light letterforms.' },
      surface: { hex: '#1E2025', name: 'Tray Shadow', rationale: 'Layered slate creates quiet depth for embedded captions and specimens.' },
      ink: { hex: '#EAE6DF', name: 'Silver Bone', rationale: 'Slightly warmed off-white softens luminance glare in dark reading environments.' },
      muted: { hex: '#A3A09A', name: 'Pewter Dust', rationale: 'Calibrated above WCAG AA threshold against matte obsidian.' },
      accent: { hex: '#C69F6B', name: 'Safelight Brass', rationale: 'Restrained warm metallic accent echoing tungsten darkroom lamps.' },
      rule: { hex: '#32353D', name: 'Oxide Hairline', rationale: 'Subtle structural frame preserving nocturnal quietude.' },
    },
    dimensions: { temperature: 0.24, formality: 0.72, density: 0.44, contrast: 0.84, historical_distance: 0.52, tactility: 0.6, editorial_tension: 0.62, signal_clarity: 0.74 },
    associationMechanisms: ['ecological_valence', 'indexical_material', 'perceptual_contrast'],
    historicalAssociations: 'Contact sheets, cinema screening rooms, nocturnal photography books, avant-garde exhibition plates.',
    culturalCaveat: 'Dark grounds evoke introspection, glamour, or nocturnal secrecy in print, though extended body reading in dark mode may reduce comfort for readers with astigmatism.',
    counterinterpretations: [
      'Can read as gaming or crypto-tech aesthetics if paired with neon or geometric techno fonts.',
      'Requires slightly looser leading and lighter font weights to counteract ink-spread illusions.',
    ],
    materialAnalogyIds: ['darkroom_rc'],
    epistemicBasis: 'empirical_research',
    sourceIds: ['palmer-schloss-2010', 'elliot-maier-2012', 'dyson-2004', 'w3c-wcag-21'],
  },
  {
    id: 'botanical_herbarium',
    alias: 'chroma::botanical-herbarium',
    label: 'Herbarium Paper & Forest Ink',
    temperature: 'split',
    palette: {
      ground: { hex: '#F7F8F4', name: 'Pressed Bone', rationale: 'Barely green-shifted paper ground cools bright glare organically.' },
      surface: { hex: '#EBF0E8', name: 'Lichen Wash', rationale: 'Quiet botanical tint separates field notes from primary narrative.' },
      ink: { hex: '#18241D', name: 'Forest Gall', rationale: 'Deep pine-charcoal keeps natural warmth while exceeding WCAG AAA contrast.' },
      muted: { hex: '#4B5B51', name: 'Dried Sage', rationale: 'Muted olive-slate for specimen numbers and citations.' },
      accent: { hex: '#1E5B45', name: 'Botanical Viridian', rationale: 'Earth-anchored green evoking archival field labels and copperplate plates.' },
      rule: { hex: '#CCD6C9', name: 'Moss Hairline', rationale: 'Delicate tonal divider suited for taxonomic grids.' },
    },
    dimensions: { temperature: 0.48, formality: 0.62, density: 0.52, contrast: 0.74, historical_distance: 0.64, tactility: 0.76, editorial_tension: 0.3, signal_clarity: 0.8 },
    associationMechanisms: ['ecological_valence', 'indexical_material'],
    historicalAssociations: '19th-century botanical atlases, ecology journals, natural pigment studies, apothecary ledgers.',
    culturalCaveat: 'Greens frequently carry ecological valence (growth, restoration) in Palmer & Schloss studies, but oversaturated greens tilt toward wellness marketing clichés.',
    counterinterpretations: [
      'Literal pairing with nature topics can feel predictable unless tempered with unexpected typography.',
      'Pale sage backgrounds demand strict ink luminance discipline for small mono captions.',
    ],
    materialAnalogyIds: ['botanical_vellum', 'cotton_rag'],
    epistemicBasis: 'empirical_research',
    sourceIds: ['palmer-schloss-2010', 'elliot-maier-2012', 'w3c-wcag-21'],
  },
  {
    id: 'solar_terracotta',
    alias: 'chroma::solar-terracotta',
    label: 'Limestone & Kiln Terracotta',
    temperature: 'warm',
    palette: {
      ground: { hex: '#FAF4EC', name: 'Raw Linen', rationale: 'Sun-warmed ground sets an inviting tactile atmosphere for craft and culture.' },
      surface: { hex: '#F1E5D6', name: 'Sandstone Slip', rationale: 'Layered warm neutral highlights quotes, interviews, and tactile notes.' },
      ink: { hex: '#261B16', name: 'Roasted Umber', rationale: 'Espresso-dark ink harmonizes with terracotta without washing out contrast.' },
      muted: { hex: '#685247', name: 'Sienna Dust', rationale: 'Earth-toned caption ink maintaining AA contrast.' },
      accent: { hex: '#9A3412', name: 'Kiln Terracotta', rationale: 'Deep baked iron oxide creates focused focal weight and warmth.' },
      rule: { hex: '#DECBB6', name: 'Clay Hairline', rationale: 'Soft earthy divider connecting material plates.' },
    },
    dimensions: { temperature: 0.88, formality: 0.44, density: 0.48, contrast: 0.72, historical_distance: 0.56, tactility: 0.88, editorial_tension: 0.42, signal_clarity: 0.72 },
    associationMechanisms: ['ecological_valence', 'indexical_material', 'historical_lineage'],
    historicalAssociations: 'Ceramicist monographs, vernacular architecture surveys, Mediterranean culinary essays, studio craft journals.',
    culturalCaveat: 'Terracotta warmth carries hospitality and handcraft connotations in many Western markets, yet can read as lifestyle-magazine nostalgia in hard technical discourse.',
    counterinterpretations: [
      'Warm orange-brown hues can overpower cool photographic plates inside the same issue.',
      'May drift toward cliché "artisan branding" without rigorous typographic structure.',
    ],
    materialAnalogyIds: ['terracotta_plaster', 'cotton_rag'],
    epistemicBasis: 'historical_convention',
    sourceIds: ['itten-1961', 'palmer-schloss-2010', 'albers-1963'],
  },
  {
    id: 'cobalt_dossier',
    alias: 'chroma::cobalt-dossier',
    label: 'Blueprint Paper & Prussian Blue',
    temperature: 'cool',
    palette: {
      ground: { hex: '#F4F7FB', name: 'Drafting Vellum', rationale: 'Cool daylight paper tone reinforces analytical clarity and crisp spacing.' },
      surface: { hex: '#E6EEF7', name: 'Cyanotype Wash', rationale: 'Soft blue tint isolates specifications, schematics, and research notes.' },
      ink: { hex: '#101F36', name: 'Prussian Ink', rationale: 'Rich navy-black offers softer chromatic cohesion than neutral black.' },
      muted: { hex: '#435873', name: 'Slate Indigo', rationale: 'Technical annotation ink exceeding WCAG AA.' },
      accent: { hex: '#1E40AF', name: 'Archival Cobalt', rationale: 'High-signal blue signaling index, proof, and investigative authority.' },
      rule: { hex: '#C6D4E6', name: 'Grid Hairline', rationale: 'Quiet drafting-grid rule suitable for indices and diagrams.' },
    },
    dimensions: { temperature: 0.16, formality: 0.78, density: 0.62, contrast: 0.82, historical_distance: 0.48, tactility: 0.44, editorial_tension: 0.4, signal_clarity: 0.9 },
    associationMechanisms: ['historical_lineage', 'symbolic_convention', 'perceptual_contrast'],
    historicalAssociations: 'Cyanotype architectural proofs, legal and investigative dossiers, maritime charts, technical manuals.',
    culturalCaveat: 'Blue is empirically among the highest-rated neutral hues across several Western cohorts (Palmer & Schloss), yet carries institutional/corporate associations that can cool emotional essays.',
    counterinterpretations: [
      'Prussian cobalt can unintentionally mimic financial or software-enterprise interfaces.',
      'Pairs best with expressive human prose or serif headlines to retain editorial warmth.',
    ],
    materialAnalogyIds: ['cyanotype_sheet', 'calendered_art'],
    epistemicBasis: 'empirical_research',
    sourceIds: ['elliot-maier-2012', 'palmer-schloss-2010', 'w3c-wcag-21'],
  },
  {
    id: 'crimson_dialectic',
    alias: 'chroma::crimson-dialectic',
    label: 'Broadsheet & Vermilion',
    temperature: 'split',
    palette: {
      ground: { hex: '#F9F6F0', name: 'Broadsheet Cream', rationale: 'Warm groundwood paper tone invokes urgent public circulation and critique.' },
      surface: { hex: '#EFEAE0', name: 'Folded Sheet', rationale: 'Subtle step framing editorial pull-quotes and footnotes.' },
      ink: { hex: '#141210', name: 'Rotary Black', rationale: 'Bold carbon ink delivers immediate pamphlet-level legibility.' },
      muted: { hex: '#59524C', name: 'Lead Grey', rationale: 'Subdued metadata tone retaining accessible contrast.' },
      accent: { hex: '#8F1D2C', name: 'Oxblood Carmine', rationale: 'Disciplined crimson commands attention and signals conceptual tension.' },
      rule: { hex: '#D4CCC0', name: 'Column Rule', rationale: 'Tight editorial grid divider inspired by literary journals and manifestos.' },
    },
    dimensions: { temperature: 0.62, formality: 0.52, density: 0.68, contrast: 0.88, historical_distance: 0.58, tactility: 0.72, editorial_tension: 0.86, signal_clarity: 0.8 },
    associationMechanisms: ['symbolic_convention', 'perceptual_contrast', 'historical_lineage'],
    historicalAssociations: 'Constructivist pamphlets, mid-century literary reviews, cultural criticism broadsheets, protest graphics.',
    culturalCaveat: 'Red triggers context-sensitive vigilance and salience (Elliot & Maier), signaling urgency in criticism, alarm in warnings, or celebration and prosperity in East Asian contexts.',
    counterinterpretations: [
      'Overuse of carmine transforms quiet emphasis into visual shouting or error-state confusion.',
      'Best restricted to focal indices, drop caps, and critical counterpoints.',
    ],
    materialAnalogyIds: ['newsprint_tabloid', 'cotton_rag'],
    epistemicBasis: 'semiotic_theory',
    sourceIds: ['elliot-maier-2012', 'barthes-1964', 'itten-1961'],
  },
  {
    id: 'plum_salon',
    alias: 'chroma::plum-salon',
    label: 'Stone Paper & Aubergine',
    temperature: 'split',
    palette: {
      ground: { hex: '#F9F7F8', name: 'Rose-Ash Paper', rationale: 'Cool stone paper softened by a faint mineral violet undertone.' },
      surface: { hex: '#EFEAEF', name: 'Pressed Mauve', rationale: 'Tonal margin zone reminiscent of archival silk wrappers and endpapers.' },
      ink: { hex: '#231720', name: 'Damson Charcoal', rationale: 'Deep plum-black preserves warmth and literary restraint at AAA contrast.' },
      muted: { hex: '#63505E', name: 'Faded Mulberry', rationale: 'Dusty metadata ink tuned for accessible contrast.' },
      accent: { hex: '#5C3A52', name: 'Atelier Aubergine', rationale: 'Rich nocturnal plum bridging sensual subjectivity and disciplined archive.' },
      rule: { hex: '#D8CED6', name: 'Silk Hairline', rationale: 'Delicate division framing speculative or reflective plates.' },
    },
    dimensions: { temperature: 0.44, formality: 0.68, density: 0.4, contrast: 0.72, historical_distance: 0.66, tactility: 0.74, editorial_tension: 0.54, signal_clarity: 0.7 },
    associationMechanisms: ['historical_lineage', 'symbolic_convention', 'structural_analogy'],
    historicalAssociations: 'Fin-de-siècle salons, literary correspondence, theatrical programmes, fashion monographs.',
    culturalCaveat: 'Aubergine and plum carry historical dye scarcity associations in Western contexts, yet can tilt ornamental if paired with overly flourished display scripts.',
    counterinterpretations: [
      'May signal luxury-cosmetics aesthetics rather than critical inquiry unless grounded by crisp mono metadata.',
      'Less neutral behind saturated green or orange photographs.',
    ],
    materialAnalogyIds: ['cotton_rag', 'linen_buckram'],
    epistemicBasis: 'semiotic_theory',
    sourceIds: ['barthes-1964', 'peirce-1931', 'albers-1963'],
  },
];

export const TYPOGRAPHIC_CLASSIFICATIONS: TypographicClassificationSpec[] = [
  {
    id: 'garalde_oldstyle',
    alias: 'type::garalde-oldstyle',
    label: 'Garalde / Old-Style Serif',
    morphology: {
      strokeContrast: 'moderate',
      xHeight: 'compact',
      aperture: 'open',
      terminals: 'Teardrop and softly angled',
      serifForm: 'Bracketed, slightly asymmetrical wedge serifs',
      stressAxis: 'diagonal',
    },
    dimensions: { temperature: 0.64, formality: 0.74, density: 0.44, contrast: 0.66, historical_distance: 0.86, tactility: 0.78, editorial_tension: 0.25, signal_clarity: 0.72 },
    historicalAssociations: 'Renaissance Venetian and French humanist book printing (16th-century Aldine/Garamond lineage).',
    materialAnalogyIds: ['cotton_rag', 'linen_buckram'],
    associationMechanisms: ['historical_lineage', 'indexical_material'],
    limitations: 'Small x-height and delicate hairlines lose sturdiness below 14px on low-DPI screens.',
    counterinterpretations: [
      'Can feel deferential or antiquarian when setting urgent contemporary technology critique.',
      'Works exceptionally well as counterpoint inside sharp analytical essays.',
    ],
    epistemicBasis: 'historical_convention',
    sourceIds: ['bringhurst-2004', 'hochuli-2008'],
  },
  {
    id: 'high_contrast_didone',
    alias: 'type::transitional-display-serif',
    label: 'High-Contrast Editorial Serif',
    morphology: {
      strokeContrast: 'high',
      xHeight: 'moderate',
      aperture: 'semi-open',
      terminals: 'Ball and crisp teardrop terminals',
      serifForm: 'Fine bracketed to hairline serifs',
      stressAxis: 'vertical',
    },
    dimensions: { temperature: 0.46, formality: 0.88, density: 0.42, contrast: 0.92, historical_distance: 0.72, tactility: 0.56, editorial_tension: 0.58, signal_clarity: 0.68 },
    historicalAssociations: 'Enlightenment printing, fashion mastheads, luxury monographs, cultural criticism covers.',
    materialAnalogyIds: ['calendered_art', 'darkroom_rc'],
    associationMechanisms: ['historical_lineage', 'perceptual_contrast'],
    limitations: 'High thick–thin contrast produces dazzling vibration in dense small body text; reserve for display.',
    counterinterpretations: [
      'Immediately recalls fashion glossies—use deliberately to evoke glamour or subvert it with raw prose.',
    ],
    epistemicBasis: 'empirical_research',
    sourceIds: ['beier-2012', 'bringhurst-2004'],
  },
  {
    id: 'soft_optical_serif',
    alias: 'type::soft-optical-serif',
    label: 'Optical / Soft Serif',
    morphology: {
      strokeContrast: 'moderate',
      xHeight: 'tall',
      aperture: 'open',
      terminals: 'Rounded, bulbous warm terminals',
      serifForm: 'Generously bracketed soft serifs',
      stressAxis: 'diagonal',
    },
    dimensions: { temperature: 0.78, formality: 0.42, density: 0.46, contrast: 0.58, historical_distance: 0.52, tactility: 0.84, editorial_tension: 0.38, signal_clarity: 0.76 },
    historicalAssociations: 'Revival of soft mid-century display serifs with variable optical sizing for contemporary magazines.',
    materialAnalogyIds: ['terracotta_plaster', 'newsprint_tabloid'],
    associationMechanisms: ['structural_analogy', 'historical_lineage'],
    limitations: 'Playful softened terminals can undercut austere institutional or legal authority.',
    counterinterpretations: [
      'Widely adopted across contemporary lifestyle startups; pair with disciplined grids to avoid trend fatigue.',
    ],
    epistemicBasis: 'design_heuristic',
    sourceIds: ['lupton-2010', 'beier-2012'],
  },
  {
    id: 'editorial_book_serif',
    alias: 'type::editorial-book-serif',
    label: 'Contemporary Book Serif',
    morphology: {
      strokeContrast: 'moderate',
      xHeight: 'tall',
      aperture: 'open',
      terminals: 'Clean wedge and modest ball endings',
      serifForm: 'Sturdy bracketed serifs engineered for screens',
      stressAxis: 'vertical',
    },
    dimensions: { temperature: 0.56, formality: 0.68, density: 0.52, contrast: 0.62, historical_distance: 0.54, tactility: 0.62, editorial_tension: 0.24, signal_clarity: 0.88 },
    historicalAssociations: 'Digital broadsheets, university press e-monographs, investigative journalism.',
    materialAnalogyIds: ['cotton_rag', 'calendered_art'],
    associationMechanisms: ['perceptual_contrast', 'historical_lineage'],
    limitations: 'Less flamboyant as a solo cover voice; shines in long-form body reading.',
    counterinterpretations: [
      'Neutral authority can flatten experimental voice unless contrasted with an arresting display header or accent.',
    ],
    epistemicBasis: 'empirical_research',
    sourceIds: ['beier-2012', 'dyson-2004', 'hochuli-2008'],
  },
  {
    id: 'humanist_neo_sans',
    alias: 'type::humanist-neo-sans',
    label: 'Humanist / Neo-Grotesque Sans',
    morphology: {
      strokeContrast: 'low',
      xHeight: 'tall',
      aperture: 'open',
      terminals: 'Clean diagonal or horizontal cuts',
      serifForm: 'None (sans-serif)',
      stressAxis: 'monoline',
    },
    dimensions: { temperature: 0.44, formality: 0.58, density: 0.5, contrast: 0.52, historical_distance: 0.2, tactility: 0.36, editorial_tension: 0.32, signal_clarity: 0.94 },
    historicalAssociations: '20th-century transit signage, contemporary product interfaces, clean editorial decks.',
    materialAnalogyIds: ['calendered_art', 'cyanotype_sheet'],
    associationMechanisms: ['perceptual_contrast', 'symbolic_convention'],
    limitations: 'Risk of generic digital-app neutrality when used without deliberate scale, tracking, or serif contrast.',
    counterinterpretations: [
      'Paired with archival paper and classical subject matter, creates crisp modernist tension.',
    ],
    epistemicBasis: 'empirical_research',
    sourceIds: ['beier-2012', 'dyson-2004', 'lupton-2010'],
  },
  {
    id: 'geometric_display_sans',
    alias: 'type::geometric-display-sans',
    label: 'Expressive Geometric Display',
    morphology: {
      strokeContrast: 'low',
      xHeight: 'tall',
      aperture: 'semi-open',
      terminals: 'Wide architectural straight cuts',
      serifForm: 'None (wide geometric sans)',
      stressAxis: 'monoline',
    },
    dimensions: { temperature: 0.38, formality: 0.4, density: 0.56, contrast: 0.78, historical_distance: 0.24, tactility: 0.32, editorial_tension: 0.84, signal_clarity: 0.72 },
    historicalAssociations: 'Avant-garde art journals, experimental posters, architectural exhibition signage.',
    materialAnalogyIds: ['newsprint_tabloid', 'darkroom_rc'],
    associationMechanisms: ['structural_analogy', 'symbolic_convention'],
    limitations: 'Wide horizontal proportions slow scanning in multi-sentence body paragraphs; restrict to titles and labels.',
    counterinterpretations: [
      'Can signal hype or futuristic cliché if paired with neon accents; stabilize with muted mineral palettes.',
    ],
    epistemicBasis: 'design_heuristic',
    sourceIds: ['lupton-2010', 'barthes-1964'],
  },
  {
    id: 'technical_mono',
    alias: 'type::technical-mono',
    label: 'Technical Fixed-Width Mono',
    morphology: {
      strokeContrast: 'low',
      xHeight: 'tall',
      aperture: 'open',
      terminals: 'Squared engineered endings with slashed/dotted zero',
      serifForm: 'Slab cues on i/l/1 for disambiguation',
      stressAxis: 'monoline',
    },
    dimensions: { temperature: 0.24, formality: 0.62, density: 0.72, contrast: 0.58, historical_distance: 0.26, tactility: 0.4, editorial_tension: 0.5, signal_clarity: 0.9 },
    historicalAssociations: 'Code specimens, scientific tables, laboratory accession numbers, metadata indices.',
    materialAnalogyIds: ['cyanotype_sheet', 'calendered_art'],
    associationMechanisms: ['indexical_material', 'symbolic_convention'],
    limitations: 'Uniform advance width breaks natural word-shape rhythm for long-form prose; reserve for meta, captions, and indices.',
    counterinterpretations: [
      'Evokes objectivity and precision—sometimes creating an ironic "clinical" tone over poetic subjects.',
    ],
    epistemicBasis: 'semiotic_theory',
    sourceIds: ['peirce-1931', 'dyson-2004', 'hochuli-2008'],
  },
  {
    id: 'editorial_mono',
    alias: 'type::editorial-mono',
    label: 'Editorial Typewriter Mono',
    morphology: {
      strokeContrast: 'low',
      xHeight: 'moderate',
      aperture: 'open',
      terminals: 'Pronounced blocky slab terminals',
      serifForm: 'Mechanical typewriter slabs',
      stressAxis: 'monoline',
    },
    dimensions: { temperature: 0.52, formality: 0.46, density: 0.62, contrast: 0.62, historical_distance: 0.64, tactility: 0.76, editorial_tension: 0.6, signal_clarity: 0.78 },
    historicalAssociations: 'Manuscript drafts, screenplays, archival catalogues, annotated field dispatches.',
    materialAnalogyIds: ['newsprint_tabloid', 'cotton_rag'],
    associationMechanisms: ['indexical_material', 'historical_lineage'],
    limitations: 'Dense character rhythm consumes ~25% more horizontal width than proportional sans/serif.',
    counterinterpretations: [
      'Signifies "work in progress" or documentary authenticity, though overuse triggers retro pastiche.',
    ],
    epistemicBasis: 'semiotic_theory',
    sourceIds: ['peirce-1931', 'barthes-1964', 'bringhurst-2004'],
  },
];

export const FONT_CATALOG: FontCatalogEntry[] = [
  {
    id: 'cormorant-garamond',
    family: 'Cormorant Garamond',
    cssStack: "'Cormorant Garamond', Georgia, serif",
    role: 'display',
    classificationId: 'garalde_oldstyle',
    availability: 'loaded',
    license: 'SIL Open Font License 1.1',
    licenseCommercialOk: true,
    variableAxes: { weight: { min: 400, max: 700, step: 100, default: 500 }, italicSupported: true },
    rendererCompatibility: {
      web: true,
      canvasExport: 'native',
      printPdf: 'native',
      note: 'Preloaded in Mimi index.html; reliable in web, PNG plate export, and print CSS.',
    },
    recommendedTrackingEm: { display: -0.02, body: 0.002, mono: 0 },
    recommendedLeading: { display: 1.06, body: 1.62, mono: 1.45 },
  },
  {
    id: 'plus-jakarta-sans',
    family: 'Plus Jakarta Sans',
    cssStack: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    role: 'versatile',
    classificationId: 'humanist_neo_sans',
    availability: 'loaded',
    license: 'SIL Open Font License 1.1',
    licenseCommercialOk: true,
    variableAxes: { weight: { min: 400, max: 700, step: 100, default: 400 }, italicSupported: false },
    rendererCompatibility: {
      web: true,
      canvasExport: 'native',
      printPdf: 'native',
      note: 'Preloaded in Mimi index.html; note italic style is synthesized unless swapped to serif.',
    },
    recommendedTrackingEm: { display: -0.025, body: -0.004, mono: 0 },
    recommendedLeading: { display: 1.1, body: 1.64, mono: 1.45 },
  },
  {
    id: 'jetbrains-mono',
    family: 'JetBrains Mono',
    cssStack: "'JetBrains Mono', ui-monospace, monospace",
    role: 'mono',
    classificationId: 'technical_mono',
    availability: 'loaded',
    license: 'SIL Open Font License 1.1',
    licenseCommercialOk: true,
    variableAxes: { weight: { min: 400, max: 600, step: 100, default: 400 }, italicSupported: false },
    rendererCompatibility: {
      web: true,
      canvasExport: 'native',
      printPdf: 'native',
      note: 'Preloaded in Mimi index.html with tabular numerals for contrast ratios and index labels.',
    },
    recommendedTrackingEm: { display: -0.01, body: -0.005, mono: 0.04 },
    recommendedLeading: { display: 1.2, body: 1.55, mono: 1.5 },
  },
  {
    id: 'space-mono',
    family: 'Space Mono',
    cssStack: "'Space Mono', 'JetBrains Mono', ui-monospace, monospace",
    role: 'mono',
    classificationId: 'editorial_mono',
    availability: 'loaded',
    license: 'SIL Open Font License 1.1',
    licenseCommercialOk: true,
    variableAxes: { weight: { min: 400, max: 700, step: 300, default: 400 }, italicSupported: false },
    rendererCompatibility: {
      web: true,
      canvasExport: 'native',
      printPdf: 'native',
      note: 'Preloaded in Mimi index.html with weights 400 and 700 only (intermediate weights snap).',
    },
    recommendedTrackingEm: { display: 0, body: 0, mono: 0.03 },
    recommendedLeading: { display: 1.22, body: 1.58, mono: 1.52 },
  },
  {
    id: 'playfair-display',
    family: 'Playfair Display',
    cssStack: "'Playfair Display', Georgia, serif",
    role: 'display',
    classificationId: 'high_contrast_didone',
    availability: 'google_on_demand',
    license: 'SIL Open Font License 1.1',
    licenseCommercialOk: true,
    variableAxes: { weight: { min: 400, max: 800, step: 100, default: 500 }, italicSupported: true },
    rendererCompatibility: {
      web: true,
      canvasExport: 'requires_load_wait',
      printPdf: 'embed_recommended',
      note: 'Loads dynamically from Google Fonts; wait for document.fonts.ready before PNG export.',
    },
    recommendedTrackingEm: { display: -0.018, body: 0.002, mono: 0 },
    recommendedLeading: { display: 1.08, body: 1.6, mono: 1.45 },
  },
  {
    id: 'fraunces',
    family: 'Fraunces',
    cssStack: "'Fraunces', Georgia, serif",
    role: 'display',
    classificationId: 'soft_optical_serif',
    availability: 'google_on_demand',
    license: 'SIL Open Font License 1.1',
    licenseCommercialOk: true,
    variableAxes: { weight: { min: 400, max: 800, step: 100, default: 500 }, italicSupported: true, opticalSizeAxis: true },
    rendererCompatibility: {
      web: true,
      canvasExport: 'requires_load_wait',
      printPdf: 'embed_recommended',
      note: 'Supports variable optical size (opsz) when loaded from Google Fonts.',
    },
    recommendedTrackingEm: { display: -0.02, body: 0.002, mono: 0 },
    recommendedLeading: { display: 1.08, body: 1.62, mono: 1.45 },
  },
  {
    id: 'newsreader',
    family: 'Newsreader',
    cssStack: "'Newsreader', Georgia, serif",
    role: 'body',
    classificationId: 'editorial_book_serif',
    availability: 'google_on_demand',
    license: 'SIL Open Font License 1.1',
    licenseCommercialOk: true,
    variableAxes: { weight: { min: 400, max: 700, step: 100, default: 400 }, italicSupported: true, opticalSizeAxis: true },
    rendererCompatibility: {
      web: true,
      canvasExport: 'requires_load_wait',
      printPdf: 'embed_recommended',
      note: 'Optical-size book serif tuned for sustained reading; loads on demand.',
    },
    recommendedTrackingEm: { display: -0.015, body: 0.002, mono: 0 },
    recommendedLeading: { display: 1.12, body: 1.68, mono: 1.45 },
  },
  {
    id: 'source-serif-4',
    family: 'Source Serif 4',
    cssStack: "'Source Serif 4', Georgia, serif",
    role: 'body',
    classificationId: 'editorial_book_serif',
    availability: 'google_on_demand',
    license: 'SIL Open Font License 1.1',
    licenseCommercialOk: true,
    variableAxes: { weight: { min: 400, max: 700, step: 100, default: 400 }, italicSupported: true, opticalSizeAxis: true },
    rendererCompatibility: {
      web: true,
      canvasExport: 'requires_load_wait',
      printPdf: 'embed_recommended',
      note: 'Open-source editorial workhorse with high x-height; loads on demand.',
    },
    recommendedTrackingEm: { display: -0.012, body: 0.001, mono: 0 },
    recommendedLeading: { display: 1.12, body: 1.66, mono: 1.45 },
  },
  {
    id: 'dm-sans',
    family: 'DM Sans',
    cssStack: "'DM Sans', 'Plus Jakarta Sans', system-ui, sans-serif",
    role: 'body',
    classificationId: 'humanist_neo_sans',
    availability: 'google_on_demand',
    license: 'SIL Open Font License 1.1',
    licenseCommercialOk: true,
    variableAxes: { weight: { min: 400, max: 700, step: 100, default: 400 }, italicSupported: true },
    rendererCompatibility: {
      web: true,
      canvasExport: 'requires_load_wait',
      printPdf: 'embed_recommended',
      note: 'Low-contrast neo-grotesque for crisp decks and metadata; loads on demand.',
    },
    recommendedTrackingEm: { display: -0.02, body: -0.002, mono: 0 },
    recommendedLeading: { display: 1.12, body: 1.62, mono: 1.45 },
  },
  {
    id: 'syne',
    family: 'Syne',
    cssStack: "'Syne', 'Plus Jakarta Sans', sans-serif",
    role: 'display',
    classificationId: 'geometric_display_sans',
    availability: 'google_on_demand',
    license: 'SIL Open Font License 1.1',
    licenseCommercialOk: true,
    variableAxes: { weight: { min: 500, max: 800, step: 100, default: 700 }, italicSupported: false },
    rendererCompatibility: {
      web: true,
      canvasExport: 'requires_load_wait',
      printPdf: 'embed_recommended',
      note: 'Wide expressive display face; keep to titles and short mastheads only.',
    },
    recommendedTrackingEm: { display: -0.03, body: 0, mono: 0 },
    recommendedLeading: { display: 1.04, body: 1.5, mono: 1.45 },
  },
  {
    id: 'georgia-system',
    family: 'Georgia',
    cssStack: 'Georgia, "Times New Roman", serif',
    role: 'body',
    classificationId: 'editorial_book_serif',
    availability: 'system_fallback',
    license: 'Bundled OS font (proprietary system license)',
    licenseCommercialOk: true,
    variableAxes: { weight: { min: 400, max: 700, step: 300, default: 400 }, italicSupported: true },
    rendererCompatibility: {
      web: true,
      canvasExport: 'native',
      printPdf: 'system_dependent',
      note: 'Universally available on desktop OS; zero network wait, weights 400/700.',
    },
    recommendedTrackingEm: { display: -0.012, body: 0.002, mono: 0 },
    recommendedLeading: { display: 1.14, body: 1.68, mono: 1.45 },
  },
  {
    id: 'ui-monospace-system',
    family: 'System Monospace',
    cssStack: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    role: 'mono',
    classificationId: 'technical_mono',
    availability: 'system_fallback',
    license: 'OS system default',
    licenseCommercialOk: true,
    variableAxes: { weight: { min: 400, max: 700, step: 300, default: 400 }, italicSupported: false },
    rendererCompatibility: {
      web: true,
      canvasExport: 'native',
      printPdf: 'system_dependent',
      note: 'Zero latency fallback; exact glyph appearance varies slightly by OS.',
    },
    recommendedTrackingEm: { display: 0, body: 0, mono: 0.03 },
    recommendedLeading: { display: 1.2, body: 1.55, mono: 1.5 },
  },
];

export const SEMANTIC_CONCEPTS: SemanticConceptNode[] = [
  // Subject concepts (what the issue is about)
  {
    id: 'subject_botany_ecology',
    alias: 'subject::botany-ecology',
    kind: 'subject',
    label: 'Botany & Living Systems',
    keywords: ['botan', 'plant', 'flora', 'garden', 'forest', 'moss', 'ecology', 'soil', 'seed', 'mushroom', 'fungi', 'mycel', 'bio', 'nature', 'herb'],
    dimensions: { temperature: 0.5, tactility: 0.82, signal_clarity: 0.72 },
    registerAffinities: ['botanical_herbarium', 'archival_vellum'],
    counterpointRegisterIds: ['cobalt_dossier', 'mineral_monograph'],
    metaphorRegisterIds: ['solar_terracotta', 'nocturnal_velvet'],
    materialAnalogyIds: ['botanical_vellum'],
    preferredDisplayClassIds: ['garalde_oldstyle', 'soft_optical_serif'],
    preferredBodyClassIds: ['editorial_book_serif'],
    preferredMonoClassIds: ['technical_mono'],
    rationaleSeed: 'Organic subjects traditionally map onto herbarium paper and warm serif stems, though analytical contrast can foreground structural taxonomy.',
  },
  {
    id: 'subject_architecture_space',
    alias: 'subject::architecture-space',
    kind: 'subject',
    label: 'Architecture & Spatial Form',
    keywords: ['architect', 'building', 'concrete', 'brutalis', 'spatial', 'interior', 'pavilion', 'room', 'threshold', 'monolith', 'urban', 'city', 'structure'],
    dimensions: { formality: 0.78, signal_clarity: 0.88, historical_distance: 0.45 },
    registerAffinities: ['mineral_monograph', 'cobalt_dossier'],
    counterpointRegisterIds: ['solar_terracotta', 'plum_salon'],
    metaphorRegisterIds: ['nocturnal_velvet', 'archival_vellum'],
    materialAnalogyIds: ['calendered_art', 'cyanotype_sheet'],
    preferredDisplayClassIds: ['humanist_neo_sans', 'geometric_display_sans'],
    preferredBodyClassIds: ['humanist_neo_sans', 'editorial_book_serif'],
    preferredMonoClassIds: ['technical_mono'],
    rationaleSeed: 'Spatial disciplines benefit from measured grids, calm neutral grounds, and crisp index typography.',
  },
  {
    id: 'subject_memory_archive',
    alias: 'subject::memory-archive',
    kind: 'subject',
    label: 'Memory, History & Archive',
    keywords: ['archive', 'memory', 'history', 'museum', 'artifact', 'heirloom', 'letter', 'diary', 'nostalg', 'lineage', 'provenance', 'folio', 'past', 'ghost'],
    dimensions: { historical_distance: 0.86, tactility: 0.84, temperature: 0.64 },
    registerAffinities: ['archival_vellum', 'plum_salon'],
    counterpointRegisterIds: ['mineral_monograph', 'cobalt_dossier'],
    metaphorRegisterIds: ['nocturnal_velvet', 'crimson_dialectic'],
    materialAnalogyIds: ['cotton_rag', 'linen_buckram'],
    preferredDisplayClassIds: ['garalde_oldstyle', 'editorial_book_serif'],
    preferredBodyClassIds: ['editorial_book_serif', 'garalde_oldstyle'],
    preferredMonoClassIds: ['editorial_mono'],
    rationaleSeed: 'Archival inquiries draw credibility from warm cotton-rag grounds and historical book proportions.',
  },
  {
    id: 'subject_cinema_nocturne',
    alias: 'subject::cinema-nocturne',
    kind: 'subject',
    label: 'Cinema, Light & Night',
    keywords: ['cinema', 'film', 'night', 'nocturn', 'shadow', 'darkroom', 'neon', 'midnight', 'dream', 'sleep', 'soundtrack', 'music', 'stage', 'theater'],
    dimensions: { temperature: 0.28, contrast: 0.84, editorial_tension: 0.6 },
    registerAffinities: ['nocturnal_velvet', 'plum_salon'],
    counterpointRegisterIds: ['mineral_monograph', 'archival_vellum'],
    metaphorRegisterIds: ['crimson_dialectic', 'solar_terracotta'],
    materialAnalogyIds: ['darkroom_rc'],
    preferredDisplayClassIds: ['high_contrast_didone', 'garalde_oldstyle'],
    preferredBodyClassIds: ['humanist_neo_sans', 'editorial_book_serif'],
    preferredMonoClassIds: ['editorial_mono'],
    rationaleSeed: 'Time-based and nocturnal subjects resonate with deep matte grounds and high-contrast display optics.',
  },
  {
    id: 'subject_craft_material',
    alias: 'subject::craft-material',
    kind: 'subject',
    label: 'Craft, Ceramics & Tactility',
    keywords: ['ceramic', 'clay', 'craft', 'textile', 'fabric', 'linen', 'wood', 'stone', 'plaster', 'handmade', 'culinary', 'food', 'tea', 'coffee', 'pottery'],
    dimensions: { temperature: 0.82, tactility: 0.92, formality: 0.42 },
    registerAffinities: ['solar_terracotta', 'archival_vellum'],
    counterpointRegisterIds: ['mineral_monograph', 'nocturnal_velvet'],
    metaphorRegisterIds: ['botanical_herbarium', 'cobalt_dossier'],
    materialAnalogyIds: ['terracotta_plaster', 'cotton_rag'],
    preferredDisplayClassIds: ['soft_optical_serif', 'garalde_oldstyle'],
    preferredBodyClassIds: ['editorial_book_serif'],
    preferredMonoClassIds: ['editorial_mono'],
    rationaleSeed: 'Material practices carry strong ecological warmth that benefits from earthy pigments and generous serif tooth.',
  },
  {
    id: 'subject_tech_systems',
    alias: 'subject::systems-technology',
    kind: 'subject',
    label: 'Technology, Data & Systems',
    keywords: ['algorithm', 'software', 'system', 'network', 'ai', 'model', 'compute', 'signal', 'protocol', 'digital', 'code', 'science', 'research', 'market'],
    dimensions: { temperature: 0.24, signal_clarity: 0.92, historical_distance: 0.22 },
    registerAffinities: ['cobalt_dossier', 'mineral_monograph'],
    counterpointRegisterIds: ['archival_vellum', 'solar_terracotta'],
    metaphorRegisterIds: ['crimson_dialectic', 'nocturnal_velvet'],
    materialAnalogyIds: ['cyanotype_sheet', 'calendered_art'],
    preferredDisplayClassIds: ['humanist_neo_sans', 'geometric_display_sans'],
    preferredBodyClassIds: ['humanist_neo_sans'],
    preferredMonoClassIds: ['technical_mono'],
    rationaleSeed: 'Analytical systems favor crisp drafting grounds and fixed-width tabular indexing to prevent ambiguity.',
  },
  {
    id: 'subject_fashion_identity',
    alias: 'subject::fashion-identity',
    kind: 'subject',
    label: 'Style, Body & Identity',
    keywords: ['fashion', 'style', 'garment', 'dress', 'beauty', 'portrait', 'identity', 'body', 'salon', 'perfume', 'scent', 'couture', 'aesthetic', 'self'],
    dimensions: { formality: 0.66, contrast: 0.8, editorial_tension: 0.56 },
    registerAffinities: ['plum_salon', 'nocturnal_velvet', 'archival_vellum'],
    counterpointRegisterIds: ['cobalt_dossier', 'botanical_herbarium'],
    metaphorRegisterIds: ['crimson_dialectic', 'solar_terracotta'],
    materialAnalogyIds: ['calendered_art', 'darkroom_rc'],
    preferredDisplayClassIds: ['high_contrast_didone', 'garalde_oldstyle'],
    preferredBodyClassIds: ['humanist_neo_sans', 'editorial_book_serif'],
    preferredMonoClassIds: ['technical_mono'],
    rationaleSeed: 'Sartorial and identity inquiries leverage contrast between poised display serifs and dry index metadata.',
  },
  {
    id: 'subject_politics_critique',
    alias: 'subject::critique-culture',
    kind: 'subject',
    label: 'Criticism, Labor & Public Life',
    keywords: ['critic', 'politic', 'manifesto', 'labor', 'work', 'economy', 'power', 'media', 'protest', 'public', 'institution', 'truth', 'essay', 'dissent'],
    dimensions: { editorial_tension: 0.84, density: 0.66, contrast: 0.84 },
    registerAffinities: ['crimson_dialectic', 'mineral_monograph'],
    counterpointRegisterIds: ['plum_salon', 'botanical_herbarium'],
    metaphorRegisterIds: ['cobalt_dossier', 'nocturnal_velvet'],
    materialAnalogyIds: ['newsprint_tabloid'],
    preferredDisplayClassIds: ['geometric_display_sans', 'high_contrast_didone'],
    preferredBodyClassIds: ['editorial_book_serif', 'humanist_neo_sans'],
    preferredMonoClassIds: ['editorial_mono'],
    rationaleSeed: 'Dialectical essays gain traction from broadsheet urgency, firm column rules, and deliberate focal accents.',
  },

  // Perception concepts (how the reader should experience the issue)
  {
    id: 'perception_contemplative',
    alias: 'perception::contemplative-quiet',
    kind: 'perception',
    label: 'Contemplative & Unhurried',
    keywords: ['quiet', 'slow', 'calm', 'still', 'tender', 'intimate', 'soft', 'meditat', 'gentle', 'solitude', 'silence', 'rest', 'poetic', 'reflective'],
    dimensions: { density: 0.28, editorial_tension: 0.22, tactility: 0.78 },
    registerAffinities: ['archival_vellum', 'plum_salon'],
    counterpointRegisterIds: ['crimson_dialectic'],
    metaphorRegisterIds: ['botanical_herbarium', 'nocturnal_velvet'],
    materialAnalogyIds: ['cotton_rag'],
    preferredDisplayClassIds: ['garalde_oldstyle', 'soft_optical_serif'],
    preferredBodyClassIds: ['editorial_book_serif'],
    preferredMonoClassIds: ['editorial_mono'],
    rationaleSeed: 'Wide margins, relaxed leading (1.68+), and muted tonal shifts physically slow reading velocity.',
  },
  {
    id: 'perception_rigorous',
    alias: 'perception::analytical-rigor',
    kind: 'perception',
    label: 'Analytical & Evidentiary',
    keywords: ['clear', 'precise', 'rigor', 'clinical', 'method', 'evidence', 'index', 'audit', 'study', 'guide', 'framework', 'objective', 'spec'],
    dimensions: { signal_clarity: 0.94, formality: 0.76, density: 0.58 },
    registerAffinities: ['mineral_monograph', 'cobalt_dossier'],
    counterpointRegisterIds: ['solar_terracotta'],
    metaphorRegisterIds: ['archival_vellum'],
    materialAnalogyIds: ['calendered_art', 'cyanotype_sheet'],
    preferredDisplayClassIds: ['humanist_neo_sans', 'editorial_book_serif'],
    preferredBodyClassIds: ['humanist_neo_sans', 'editorial_book_serif'],
    preferredMonoClassIds: ['technical_mono'],
    rationaleSeed: 'High x-height faces, crisp luminance hierarchy, and tabular metadata support verifiable reading.',
  },
  {
    id: 'perception_urgent',
    alias: 'perception::urgent-provocative',
    kind: 'perception',
    label: 'Urgent & Unruly',
    keywords: ['urgent', 'bold', 'loud', 'raw', 'rebel', 'radical', 'sharp', 'electric', 'bright', 'unruly', 'punk', 'clash', 'provoc', 'wild', 'vivid'],
    dimensions: { editorial_tension: 0.9, contrast: 0.9, density: 0.68 },
    registerAffinities: ['crimson_dialectic', 'nocturnal_velvet'],
    counterpointRegisterIds: ['archival_vellum'],
    metaphorRegisterIds: ['solar_terracotta', 'cobalt_dossier'],
    materialAnalogyIds: ['newsprint_tabloid'],
    preferredDisplayClassIds: ['geometric_display_sans', 'high_contrast_didone'],
    preferredBodyClassIds: ['humanist_neo_sans'],
    preferredMonoClassIds: ['editorial_mono'],
    rationaleSeed: 'Tighter display tracking, bold scale jumps, and decisive focal accents communicate friction and pulse.',
  },
  {
    id: 'perception_ceremonial',
    alias: 'perception::ceremonial-poised',
    kind: 'perception',
    label: 'Poised & Ceremonial',
    keywords: ['monograph', 'luxury', 'refined', 'timeless', 'canonical', 'sacred', 'ritual', 'elegant', 'noble', 'classical', 'elevated', 'formal'],
    dimensions: { formality: 0.9, historical_distance: 0.8, contrast: 0.78 },
    registerAffinities: ['archival_vellum', 'nocturnal_velvet', 'plum_salon'],
    counterpointRegisterIds: ['crimson_dialectic'],
    metaphorRegisterIds: ['mineral_monograph'],
    materialAnalogyIds: ['linen_buckram', 'darkroom_rc'],
    preferredDisplayClassIds: ['high_contrast_didone', 'garalde_oldstyle'],
    preferredBodyClassIds: ['editorial_book_serif'],
    preferredMonoClassIds: ['technical_mono'],
    rationaleSeed: 'Generous negative space paired with high-contrast serif display evokes exhibition-catalogue weight.',
  },

  // Metaphor bridges (non-literal central image / tension)
  {
    id: 'metaphor_palimpsest',
    alias: 'metaphor::palimpsest-layer',
    kind: 'metaphor',
    label: 'Palimpsest & Sediment',
    keywords: ['layer', 'trace', 'echo', 'palimpsest', 'sediment', 'fossil', 'residue', 'patina', 'overlay', 'margin', 'footnote', 'rewrite'],
    dimensions: { historical_distance: 0.72, tactility: 0.84, density: 0.56 },
    registerAffinities: ['archival_vellum', 'botanical_herbarium'],
    counterpointRegisterIds: ['mineral_monograph'],
    metaphorRegisterIds: ['archival_vellum', 'plum_salon'],
    materialAnalogyIds: ['botanical_vellum', 'cotton_rag'],
    preferredDisplayClassIds: ['garalde_oldstyle'],
    preferredBodyClassIds: ['editorial_book_serif'],
    preferredMonoClassIds: ['editorial_mono'],
    rationaleSeed: 'Treats paper and surface tones as archaeological strata separating primary text from editorial trace.',
  },
  {
    id: 'metaphor_threshold',
    alias: 'metaphor::threshold-aperture',
    kind: 'metaphor',
    label: 'Threshold & Aperture',
    keywords: ['door', 'window', 'mirror', 'frame', 'border', 'edge', 'portal', 'glass', 'lens', 'light', 'shadow', 'split', 'bridge', 'horizon'],
    dimensions: { contrast: 0.82, editorial_tension: 0.58, signal_clarity: 0.74 },
    registerAffinities: ['nocturnal_velvet', 'mineral_monograph'],
    counterpointRegisterIds: ['solar_terracotta'],
    metaphorRegisterIds: ['nocturnal_velvet', 'cobalt_dossier'],
    materialAnalogyIds: ['darkroom_rc', 'cyanotype_sheet'],
    preferredDisplayClassIds: ['high_contrast_didone', 'humanist_neo_sans'],
    preferredBodyClassIds: ['humanist_neo_sans', 'editorial_book_serif'],
    preferredMonoClassIds: ['technical_mono'],
    rationaleSeed: 'Frames the viewport as an optical aperture where sharp ground-to-ink contrast acts like daylight meeting shadow.',
  },
  {
    id: 'metaphor_loom_vessel',
    alias: 'metaphor::loom-vessel',
    kind: 'metaphor',
    label: 'Loom, Thread & Vessel',
    keywords: ['weave', 'thread', 'loom', 'knot', 'fabric', 'vessel', 'kiln', 'container', 'braid', 'fold', 'stitch', 'spine', 'bind'],
    dimensions: { temperature: 0.74, tactility: 0.9, formality: 0.48 },
    registerAffinities: ['solar_terracotta', 'archival_vellum'],
    counterpointRegisterIds: ['cobalt_dossier'],
    metaphorRegisterIds: ['solar_terracotta', 'botanical_herbarium'],
    materialAnalogyIds: ['terracotta_plaster', 'linen_buckram'],
    preferredDisplayClassIds: ['soft_optical_serif', 'garalde_oldstyle'],
    preferredBodyClassIds: ['editorial_book_serif'],
    preferredMonoClassIds: ['editorial_mono'],
    rationaleSeed: 'Translates woven structure into rhythmic hairline rules, warm tactile pigment, and interlocking serif/mono pairing.',
  },
  {
    id: 'metaphor_blueprint_compass',
    alias: 'metaphor::cartography-proof',
    kind: 'metaphor',
    label: 'Map, Proof & Specimen',
    keywords: ['map', 'atlas', 'compass', 'chart', 'grid', 'blueprint', 'index', 'specimen', 'catalog', 'diagram', 'coordinate', 'signal'],
    dimensions: { signal_clarity: 0.9, density: 0.62, temperature: 0.24 },
    registerAffinities: ['cobalt_dossier', 'mineral_monograph'],
    counterpointRegisterIds: ['solar_terracotta'],
    metaphorRegisterIds: ['cobalt_dossier', 'botanical_herbarium'],
    materialAnalogyIds: ['cyanotype_sheet', 'botanical_vellum'],
    preferredDisplayClassIds: ['humanist_neo_sans', 'geometric_display_sans'],
    preferredBodyClassIds: ['editorial_book_serif', 'humanist_neo_sans'],
    preferredMonoClassIds: ['technical_mono'],
    rationaleSeed: 'Adopts iron-salt blueprint contrast and fixed-width specimen numbering to stage inquiry as working cartography.',
  },
];

export function getOntologySource(id: string): OntologySourceReference | undefined {
  return ONTOLOGY_SOURCES.find((s) => s.id === id);
}

export function getChromaticRegister(id: string): ChromaticSemanticRegister | undefined {
  return CHROMATIC_REGISTERS.find((r) => r.id === id);
}

export function getTypographicClassification(id: TypographicClassificationId): TypographicClassificationSpec | undefined {
  return TYPOGRAPHIC_CLASSIFICATIONS.find((c) => c.id === id);
}

export function getFontCatalogEntry(id: string): FontCatalogEntry | undefined {
  return FONT_CATALOG.find((f) => f.id === id || f.family.toLowerCase() === id.toLowerCase());
}

export function getMaterialAnalogy(id: string): MaterialAnalogySpec | undefined {
  return MATERIAL_ANALOGIES.find((m) => m.id === id);
}
