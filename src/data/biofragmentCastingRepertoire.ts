/**
 * Reusable Casting Repertoire for Biofragment Merge (Omni Loop · Episode 001)
 * Implements the `mimi.casting.preset.v1` layered conditioning schema:
 * Manifestation -> Accession -> Construction -> Symbolism -> Worldbuilding.
 */

export type CastingSeason = 'Blooming' | 'Burning' | 'Frozen' | 'Rotting';

export type CastingLikenessDirectionId =
  | 'portrait_faithful'
  | 'sculptural_reinterpretation'
  | 'imagined_character';

export type CastingSymbolicRegisterId =
  | 'ghost_mode'
  | 'the_corps'
  | 'white_swan'
  | 'black_swan';

export interface CastingSymbolicRegisterSpec {
  id: CastingSymbolicRegisterId;
  label: string;
  meaning: string;
  materials: string;
  swatchHex: string;
  promptClause: string;
}

export interface CastingLikenessDirectionSpec {
  id: CastingLikenessDirectionId;
  label: string;
  description: string;
  promptClause: string;
}

export interface CastingRepertoirePlate {
  id: string;
  presetId: string;
  code: string;
  title: string;
  tagline: string;
  summary: string;
  progressionStage: 'Manifestation' | 'Accession' | 'Construction' | 'Symbolism';
  defaultSeason: CastingSeason;
  seasonLabel: string;
  referenceImageUrl: string;
  inputLabel: string;
  outputLabel: string;
  material: string;
  opticalRecipe: string;
  scene: string;
  wardrobeCue: string;
  lightingCue: string;
  recommendedRecipeId: string;
  basePrompt: string;
  defaultSymbolicRegisters: CastingSymbolicRegisterId[];
}

export interface CastingSceneRoadmapItem {
  scene: string;
  narrativeFunction: string;
  season: string;
}

export interface CastingPresetV1 {
  schema: 'mimi.casting.preset.v1';
  presetId: string;
  characterRef: string;
  identityPolicy: {
    preserveLikeness: boolean;
    allowUserDirectedRevision: boolean;
  };
  conditioning: {
    house: string;
    season: CastingSeason;
    likenessDirection: CastingLikenessDirectionId;
    symbolicRegisters: CastingSymbolicRegisterId[];
    material: string;
    opticalRecipe: string;
    scene: string;
  };
  output: {
    type: 'doll_manifestation';
    destination: 'doll_passport';
    registerOnApproval: true;
    replaceCanonical: false;
    updateAccountAvatar: false;
    visibility: 'private';
  };
}

export const CASTING_SEASONS: CastingSeason[] = ['Blooming', 'Burning', 'Frozen', 'Rotting'];

export const CASTING_LIKENESS_DIRECTIONS: CastingLikenessDirectionSpec[] = [
  {
    id: 'portrait_faithful',
    label: 'Portrait faithful',
    description: 'Preserve recognizable facial features, complexion, hair, and individual likeness.',
    promptClause:
      "Likeness Direction: Portrait faithful — preserve the subject's recognizable facial features, complexion, hair characteristics, expression, and individual likeness across the doll sculpt.",
  },
  {
    id: 'sculptural_reinterpretation',
    label: 'Sculptural reinterpretation',
    description: 'Translate likeness through porcelain planes, poised geometry, and atelier styling.',
    promptClause:
      'Likeness Direction: Sculptural reinterpretation — distill the subject into poetic bisque porcelain planes and museum-grade BJD proportions while retaining unmistakable gaze and spirit.',
  },
  {
    id: 'imagined_character',
    label: 'Imagined character',
    description: 'Author a new fictional persona inspired by your taste without inheriting a photo.',
    promptClause:
      'Likeness Direction: Imagined character — render an original, authored Omni Loop doll persona guided by the selected register, materials, and season without forcing a literal photograph match.',
  },
];

export const CASTING_SYMBOLIC_REGISTERS: CastingSymbolicRegisterSpec[] = [
  {
    id: 'ghost_mode',
    label: 'Ghost Mode',
    meaning: 'Privacy, interiority, creative incubation, selective visibility.',
    materials: 'Vellum · organza · frosted glass · diffused light',
    swatchHex: '#E8E3DC',
    promptClause:
      'Symbolic Register — Ghost Mode: weave translucent organza, frosted vellum veils, and softly diffused interior light representing privacy, interiority, and selective visibility.',
  },
  {
    id: 'the_corps',
    label: 'The Corps',
    meaning: 'Craft, collaboration, interconnected taste, creative infrastructure.',
    materials: 'Silver filament · lace · graphite · intricate geometry',
    swatchHex: '#8E8D92',
    promptClause:
      'Symbolic Register — The Corps: weave fine silver filament, delicate architectural web lace, graphite precision lines, and interconnected geometry representing craft and collaborative taste.',
  },
  {
    id: 'white_swan',
    label: 'White Swan',
    meaning: 'Emergence, clarity, composure, intentional simplicity.',
    materials: 'Bisque · ivory satin · pearls · daylight',
    swatchHex: '#FAF6F0',
    promptClause:
      'Symbolic Register — White Swan: emphasize unglazed bisque porcelain, ivory satin, luminous pearl highlights, still water, and clear daylight representing emergence and composure.',
  },
  {
    id: 'black_swan',
    label: 'Black Swan',
    meaning: 'Reinvention, theatricality, contradiction, unconventional expression.',
    materials: 'Obsidian · black taffeta · lacquer · midnight light',
    swatchHex: '#1A191B',
    promptClause:
      'Symbolic Register — Black Swan: emphasize obsidian sheen, sculptural black taffeta, lacquer accents, and controlled midnight chiaroscuro representing reinvention and theatricality.',
  },
];

export const BIOFRAGMENT_CASTING_REPERTOIRE: CastingRepertoirePlate[] = [
  {
    id: 'first_manifestation',
    presetId: 'omni-loop.casting.001',
    code: '001 · The First Manifestation',
    title: 'The First Manifestation',
    tagline: 'Become Mimi.',
    summary:
      'The canonical BJD transformation. Establishes the first visual manifestation in the Doll Passport.',
    progressionStage: 'Manifestation',
    defaultSeason: 'Blooming',
    seasonLabel: 'Blooming · Biopraxis / Origin',
    referenceImageUrl: '/assets/casting/first-manifestation.jpg',
    inputLabel: 'Uploaded portrait',
    outputLabel: 'Canonical doll candidate',
    material: 'Bisque porcelain',
    opticalRecipe: 'TN-OL-01',
    scene: 'The First Manifestation',
    wardrobeCue: 'Minimalist ivory atelier garment with unglazed bisque porcelain joints and glass eyes',
    lightingCue: 'Soft north-window daylight, mineral shadows, delicate silver-gelatin grain',
    recommendedRecipeId: 'omni_biopraxis_origin',
    defaultSymbolicRegisters: ['white_swan'],
    basePrompt: `Translate {{DOLL_TAG}} (Doll Passport reference for {{DOLL_NAME}}) into a finely crafted ball-jointed doll (BJD) belonging to the fictional Omni Loop universe.

Preserve the subject's recognizable facial features, complexion, hair characteristics, expression, and individual likeness. Reinterpret these through the material vocabulary of unglazed bisque porcelain, subtly translucent cast resin, articulated joints, hand-painted faceup, and finely crafted glass eyes.

Photograph the doll wearing a minimalist ivory atelier garment against a limestone studio backdrop. Use soft north-window daylight, mineral shadows, delicate silver-gelatin grain, and restrained museum-quality editorial composition.

The figure should read as a collectible artist doll rather than a cartoon, commercial toy, or generic beauty ideal.

Centered portrait, clear facial visibility, neutral pose, canonical character reference.

OMNI LOOP HOUSE PRESS · MIMI-IGIN · {{SEASON_UPPER}} SEASON.`,
  },
  {
    id: 'court_of_resemblance',
    presetId: 'omni-loop.casting.002',
    code: '002 · The Court of Resemblance',
    title: 'The Court of Resemblance',
    tagline: 'Enter the Omni Loop archive.',
    summary:
      "A fictional institutional dossier documenting the arrival of the user's doll.",
    progressionStage: 'Accession',
    defaultSeason: 'Blooming',
    seasonLabel: 'Blooming · Institutional Pink',
    referenceImageUrl: '/assets/casting/court-resemblance-pink.jpg',
    inputLabel: '{{DOLL_TAG}}',
    outputLabel: 'Fictional archival dossier',
    material: 'Powder-pink cotton stationery & manila board',
    opticalRecipe: 'TN-OL-01',
    scene: 'The Court of Resemblance',
    wardrobeCue: 'Mounted miniature front and profile portraits with blush silk ribbon and silver paperclips',
    lightingCue: 'Overhead editorial still life, soft natural daylight, faded burgundy ink, gentle analog grain',
    recommendedRecipeId: 'omni_biopraxis_origin',
    defaultSymbolicRegisters: ['ghost_mode'],
    basePrompt: `Create a fictional Omni Loop Court of Resemblance accession dossier featuring {{DOLL_TAG}} ({{DOLL_NAME}}) as its central subject.

An open manila folder contains pale powder-pink institutional stationery, a mounted portrait of {{DOLL_TAG}}, miniature front and profile photographs, a translucent vellum overlay, archival accession stamps, silk ribbon, and delicately typeset administrative annotations.

The document records the doll's arrival into the fictional Omni Loop universe through the process known as Biofragment Merge.

Include the headings:
OMNI LOOP COURT OF RESEMBLANCE
CERTIFICATE OF MANIFESTATION
AUTHORSHIP: SELF-DIRECTED
LINEAGE: NOT REQUIRED
STATUS: ADMITTED

Preserve the doll's canonical likeness. Art-direct the composition as an elegant, slightly enigmatic fashion-house archive rather than a contemporary government document.

Powder pink, manila cream, faded burgundy ink, silver paperclips, soft photographic grain, overhead editorial still life.

OMNI LOOP HOUSE PRESS · {{SEASON_UPPER}} SEASON.`,
  },
  {
    id: 'dollmakers_specification',
    presetId: 'omni-loop.casting.003',
    code: '003 · The Dollmaker’s Specification',
    title: "The Dollmaker's Specification",
    tagline: 'Inspect the architecture of your likeness.',
    summary:
      "A technical casting plate documenting the doll's sculpt, materials, and interchangeable components.",
    progressionStage: 'Construction',
    defaultSeason: 'Blooming',
    seasonLabel: 'Blooming · Material Intelligence',
    referenceImageUrl: '/assets/casting/dollmaker-spec.jpg',
    inputLabel: '{{DOLL_TAG}}',
    outputLabel: 'Technical character sheet',
    material: 'Aged cotton-rag drafting paper, sepia ink & resin/steel joints',
    opticalRecipe: 'TN-OL-01',
    scene: "The Dollmaker's Specification",
    wardrobeCue: 'Front, profile, and three-quarter study with exploded resin/steel joints, wig, and material swatches',
    lightingCue: 'Museum conservation photography, north-window daylight, hairline sepia technical ink, analog grain',
    recommendedRecipeId: 'omni_biofragment_merge',
    defaultSymbolicRegisters: ['the_corps'],
    basePrompt: `Translate {{DOLL_TAG}} ({{DOLL_NAME}}) into an archival dollmaker's Field Specification Sheet documenting the construction of an authored likeness.

Present the character in front, profile, and three-quarter views alongside an exploded study of their articulated resin and steel joints, interchangeable hands, glass eyes, wig construction, porcelain sculpt, and hand-painted faceup.

Use aged cotton-rag drafting paper, sepia technical ink, fine dimension lines, miniature material swatches, and restrained handwritten atelier annotations.

Maintain facial continuity across every view. Treat the technical components as conceptual dollmaking illustrations rather than verified engineering specifications.

Include a small manila accession tab and the inscription:
MIMI DOLL FIELD SPECIFICATION
BIOFRAGMENT MERGE
SCULPT / FACEUP / RESIN / WIG
REVISION PERMITTED

Museum conservation photography meets haute couture atelier documentation. North-window daylight, delicate analog grain, architectural precision.

OMNI LOOP HOUSE PRESS · {{SEASON_UPPER}} SEASON.`,
  },
  {
    id: 'semiotics_of_becoming',
    presetId: 'omni-loop.casting.004',
    code: '004 · The Semiotics of Becoming',
    title: 'The Semiotics of Becoming',
    tagline: 'Choose your symbolic companions.',
    summary:
      'A character-centered allegorical portrait incorporating selectable house semiotics from Omni Loop.',
    progressionStage: 'Symbolism',
    defaultSeason: 'Blooming',
    seasonLabel: 'All seasons · House Semiotics',
    referenceImageUrl: '/assets/casting/semiotics-becoming.jpg',
    inputLabel: '{{DOLL_TAG}} + symbolic register',
    outputLabel: 'Allegorical portrait',
    material: 'Porcelain, translucent organza, silver thread & still water',
    opticalRecipe: 'TN-OL-01',
    scene: 'The Semiotics of Becoming',
    wardrobeCue: 'Sculptural translucent organza and porcelain styling guided by your selected symbolic register',
    lightingCue: 'Carefully controlled chiaroscuro, limestone backdrop, delicate analog film grain',
    recommendedRecipeId: 'omni_biofragment_merge',
    defaultSymbolicRegisters: ['ghost_mode', 'the_corps', 'white_swan'],
    basePrompt: `Compose a fine-art allegorical portrait of {{DOLL_TAG}} ({{DOLL_NAME}}) within the fictional Omni Loop universe, surrounded by the selected symbolic vocabulary of the House.

Place {{DOLL_TAG}} at the center of the composition, preserving their canonical sculpt and recognizable likeness.

The symbolic companions should appear as elegant editorial motifs rather than threatening supernatural entities.

Use porcelain surfaces, translucent organza, silver thread, still water, limestone, and carefully controlled chiaroscuro.

Allow the selected symbolic register to determine the chromatic atmosphere, styling, and composition.

OMNI LOOP · SEMIOTIC PORTRAIT · THE AUTHORED DOUBLE · {{SEASON_UPPER}} SEASON.`,
  },
];

export const BIOFRAGMENT_CASTING_ROADMAP: CastingSceneRoadmapItem[] = [
  { scene: 'The First Manifestation', narrativeFunction: 'Establish likeness', season: 'Blooming' },
  { scene: 'Court of Resemblance', narrativeFunction: 'Establish fictional provenance', season: 'Blooming' },
  { scene: "Dollmaker's Specification", narrativeFunction: 'Establish material vocabulary', season: 'Blooming' },
  { scene: 'Semiotic Portrait', narrativeFunction: 'Establish symbolic vocabulary', season: 'Any' },
  { scene: 'The Midnight Casting', narrativeFunction: 'Haute couture casting photographs', season: 'Burning' },
  { scene: 'The Invitation', narrativeFunction: 'Doll pictured with a mysterious salon invitation', season: 'Burning' },
  { scene: 'The Interchangeable Self', narrativeFunction: 'Wig, wardrobe, and faceup variations', season: 'Any' },
  { scene: 'The Cabinet of Possible Selves', narrativeFunction: 'Multiple approved manifestations displayed together', season: 'Frozen' },
  { scene: 'The Obsidian Archive', narrativeFunction: 'Dark editorial portrait among covered mirrors', season: 'Frozen' },
  { scene: 'The Unfinished Sculpt', narrativeFunction: 'An atelier study of revision and renewal', season: 'Rotting' },
];

export function compileCastingPresetPrompt(params: {
  plate: CastingRepertoirePlate;
  dollTag: string;
  dollName: string;
  season: CastingSeason;
  likenessDirection: CastingLikenessDirectionId;
  symbolicRegisters: CastingSymbolicRegisterId[];
}): string {
  const { plate, dollTag, dollName, season, likenessDirection, symbolicRegisters } = params;
  const cleanTag = dollTag.trim() || '*Mimi';
  const cleanName = dollName.trim() || cleanTag.replace(/^[*@]+/, '') || 'Your Mimi';

  const base = plate.basePrompt
    .replace(/\{\{\s*DOLL_TAG\s*\}\}/g, cleanTag)
    .replace(/\{\{\s*DOLL_NAME\s*\}\}/g, cleanName)
    .replace(/\{\{\s*SEASON_UPPER\s*\}\}/g, season.toUpperCase());

  const likenessSpec = CASTING_LIKENESS_DIRECTIONS.find((l) => l.id === likenessDirection);
  const registerClauses = symbolicRegisters
    .map((id) => CASTING_SYMBOLIC_REGISTERS.find((r) => r.id === id)?.promptClause)
    .filter((c): c is string => Boolean(c));

  const layers = [base];
  if (likenessSpec) {
    layers.push(likenessSpec.promptClause);
  }
  if (registerClauses.length > 0) {
    layers.push(registerClauses.join('\n'));
  } else {
    layers.push(
      'Symbolic Register: Minimalist house study — rely solely on porcelain, limestone, and the selected season atmosphere.'
    );
  }
  layers.push(
    'Output Policy: Collectible authored manifestation for Doll Passport (private by default). Account profile avatar stays unchanged. No watermarks, corporate logos, or commercial toy styling.'
  );
  return layers.join('\n\n');
}

export function buildCastingPresetJson(params: {
  plate: CastingRepertoirePlate;
  characterRef: string;
  season: CastingSeason;
  likenessDirection: CastingLikenessDirectionId;
  symbolicRegisters: CastingSymbolicRegisterId[];
}): CastingPresetV1 {
  return {
    schema: 'mimi.casting.preset.v1',
    presetId: params.plate.presetId,
    characterRef: params.characterRef || '{{activeDoll.reference}}',
    identityPolicy: {
      preserveLikeness: params.likenessDirection !== 'imagined_character',
      allowUserDirectedRevision: true,
    },
    conditioning: {
      house: 'Omni Loop',
      season: params.season,
      likenessDirection: params.likenessDirection,
      symbolicRegisters: [...params.symbolicRegisters],
      material: params.plate.material,
      opticalRecipe: params.plate.opticalRecipe,
      scene: params.plate.scene,
    },
    output: {
      type: 'doll_manifestation',
      destination: 'doll_passport',
      registerOnApproval: true,
      replaceCanonical: false,
      updateAccountAvatar: false,
      visibility: 'private',
    },
  };
}
