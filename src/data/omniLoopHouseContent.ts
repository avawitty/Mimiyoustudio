import type {
  BrandHouseGovernanceManifest,
  BrandSpaceColophonSpec,
  CraftVocabularyEntry,
  CuratedCollectionManifest,
  EditorialComparisonTable,
  EditorialEmblemSpec,
  EmbeddedCollectibleObject,
  MonographEnclosureManifest,
  SemioticTouchpointsPlate,
  TreatmentPackDefinition,
  TreatmentRecipe,
  ZineMetadata,
} from '../types';
import { buildCanonicalUrn } from '../utils/canonicalEntityRef';
import {
  compileTreatmentSpecFromCalibration,
  normalizeTreatmentCalibration,
} from '../utils/treatmentCompiler';
import {
  createCollectibleTreatmentEditObject,
  type EditObject,
} from '../utils/editIntelligenceDesk';

/**
 * OMNI LOOP — Provisional v1 House Editorial Trilogy (Content & Configuration Only)
 *
 * Fiction creates the desire; Mimi's grounded studio instruments enable the reader
 * to participate with complete creative authorship and sovereignty.
 *
 * Supernatural motifs belong strictly to the fictional Omni Loop universe.
 * Studio Field Guides reference real, verified Mimi workspace workflows without
 * imposing fictional lore on everyday user creations.
 *
 * All house editions remain strictly UNPUBLISHED DRAFTS (`isPublic: false`,
 * `visibility: 'private'`, `lifecycleState: 'draft'`) pending editorial review.
 */

const HOUSE_PERSONA = 'Omni Loop House Press (Fictional Universe)';
const COLLECTION_ID = 'collection_omni_loop_cult';
const COLLECTION_SLUG = 'omni-loop-cult';
const PACK_ID = 'omni_loop_house_pack';
const BASE_TIMESTAMP = 1765152000000;

export const OMNI_LOOP_MEDIA = {
  originCover: '/assets/casting/biofragment-01-ghost-origin.jpg',
  castingCover: '/assets/casting/supermodel-01-assembly.jpg',
  interiorCover: '/assets/casting/interior-01-architecture.jpg',
  chromaticBlueprint: '/assets/aistudio/Neutral_Modern_Quotes_Your_Story__1080_x_1080_px__-_4_90ee25c6.png',
  patentCollage: '/assets/aistudio/IMG_2114_b4d8db32.JPG',
  mosaicDoll: '/assets/aistudio/IMG_5265_476ff8e0.JPG',
  roseDecaySheet: '/assets/aistudio/IMG_7937_dd06f2a1.png',
  biofragmentGhostOrigin: '/assets/casting/biofragment-01-ghost-origin.jpg',
  biofragmentMaterialStudy: '/assets/casting/biofragment-02-material-study.jpg',
  biofragmentPassportLeaf: '/assets/casting/biofragment-03-passport-leaf.jpg',
  biofragmentDollmakerSpec: '/assets/casting/dollmaker-spec.jpg',
  biofragmentGhostSemiotics: '/assets/casting/biofragment-04-ghost-semiotics.jpg',
  biofragmentPinkCourtGhost: '/assets/casting/biofragment-05-pink-court-ghost.jpg',
  biofragmentFirstManifestation: '/assets/casting/first-manifestation.jpg',
  supermodelAssembly: '/assets/casting/supermodel-01-assembly.jpg',
  supermodelRococoPortrait: '/assets/casting/supermodel-02-rococo-portrait.jpg',
  supermodelChronologicalOptics: '/assets/casting/supermodel-03-chronological-optics.jpg',
  supermodelMonument: '/assets/casting/supermodel-04-monument.jpg',
  supermodelRetrospective: '/assets/casting/supermodel-05-retrospective.jpg',
  interiorArchitecture: '/assets/casting/interior-01-architecture.jpg',
  interiorUnit7: '/assets/casting/interior-02-unit7.jpg',
  interiorBifocalSelf: '/assets/casting/interior-03-bifocal-self.jpg',
  interiorSpiderWeb: '/assets/casting/interior-04-spider-web.jpg',
  interiorEditorialSeal: '/assets/casting/interior-05-editorial-seal.jpg',
  atelierFilm: '/assets/aistudio/mimi-you-taste-is-infrastructure-extended-cut-02_87d21b0b.mp4',
  manifestoReel: '/assets/aistudio/Headlines__Poster__US___3007e78a.mp4',
} as const;

const biopraxisCalibration = normalizeTreatmentCalibration({
  grain: 24,
  contrast: 52,
  brightness: 62,
  saturation: 32,
  temperature: 46,
  highlightSoftness: 76,
  glow: 38,
  cyanToning: 12,
  halftone: 0,
  duotoneTint: '#1C1917',
  blendMode: 'overlay',
  hsl: {
    hueShift: 0,
    saturationShift: 42,
    luminanceShift: 58,
    shadowDepth: 44,
    highlightRollOff: 76,
    shadowTint: 'cool mineral slate',
    highlightTint: 'bisque porcelain ivory',
  },
});

const hauteSimulationCalibration = normalizeTreatmentCalibration({
  grain: 44,
  contrast: 68,
  brightness: 54,
  saturation: 40,
  temperature: 44,
  highlightSoftness: 58,
  glow: 26,
  cyanToning: 18,
  halftone: 0,
  duotoneTint: '#141413',
  blendMode: 'overlay',
  hsl: {
    hueShift: -2,
    saturationShift: 46,
    luminanceShift: 52,
    shadowDepth: 66,
    highlightRollOff: 58,
    shadowTint: 'midnight charcoal silver',
    highlightTint: 'antique gold ivory',
  },
});

const biofragmentMergeCalibration = normalizeTreatmentCalibration({
  grain: 52,
  contrast: 78,
  brightness: 38,
  saturation: 28,
  temperature: 30,
  highlightSoftness: 46,
  glow: 48,
  cyanToning: 26,
  halftone: 14,
  duotoneTint: '#15121D',
  blendMode: 'screen',
  hsl: {
    hueShift: -8,
    saturationShift: 38,
    luminanceShift: 42,
    shadowDepth: 80,
    highlightRollOff: 46,
    shadowTint: 'obsidian violet-slate',
    highlightTint: 'pale lavender silver (#B79CED)',
  },
});

export const OMNI_LOOP_TREATMENT_RECIPES: TreatmentRecipe[] = [
  {
    id: 'omni_biopraxis_origin',
    catalogueCode: 'TN-OL-01',
    name: 'Biopraxis / Origin',
    description:
      'Porcelain and cast-resin sculptural study with matte bisque luminance, quiet north-window daylight, and preserved subject likeness.',
    editorialCommentary:
      'Translates a portrait or object study into a museum-lit porcelain and resin plate without erasing the original sitter’s geometry.',
    mode: 'hybrid',
    status: 'approved',
    version: 1,
    createdAt: BASE_TIMESTAMP,
    updatedAt: BASE_TIMESTAMP,
    packId: PACK_ID,
    sourceEditionSlug: 'omni-loop-001-origin-fragment',
    executionKind: 'hybrid',
    supportedSourceKinds: ['portrait', 'object'],
    permittedTransformations: [
      'matte bisque porcelain and cast-resin light diffusion',
      'subtle articulated sculpture cues',
      'north-window gallery daylight modeling',
    ],
    originAttribution: {
      author: HOUSE_PERSONA,
      collectionId: COLLECTION_ID,
      isFictionalHouse: true,
    },
    calibration: biopraxisCalibration,
    parameters: biopraxisCalibration,
    editInstructions:
      'Render subject with fine bisque porcelain and cast-resin surface sheen, delicate sculptural composure, soft north-window gallery lighting, and warm ivory stillness.',
    machineEditSpec: compileTreatmentSpecFromCalibration({
      title: 'Biopraxis / Origin',
      editorialCommentary:
        'Museum-lit bisque porcelain and resin surface study retaining exact facial geometry and framing.',
      calibration: biopraxisCalibration,
      positiveInstructions:
        'Apply matte bisque porcelain and translucent resin light diffusion, fine medium-format grain, and serene ivory north-window daylight.',
      preservationConstraints: [
        'Preserve the exact facial likeness, gaze, pose, and silhouette of the input subject',
        'Preserve original camera framing, proportions, and composition',
        'Never replace the subject with an unrelated character or inject unrequested text overlays',
      ],
      negativeConstraints: [
        'Avoid glossy plastic toy reflections, uncanny distortion, or neon oversaturation',
        'Do not add watermarks, brand logos, or automatic text captions',
      ],
      intensity: 76,
    }),
  },
  {
    id: 'omni_haute_simulation',
    catalogueCode: 'TN-OL-02',
    name: 'Haute Simulation',
    description:
      'High-contrast architectural studio lighting, medium-format silver grain, and sculptural tonal separation tailored for fashion monographs.',
    editorialCommentary:
      'Grades any portrait, garment, or Doll manifestation into a disciplined midnight-salon studio plate with sculpted shadows and antique warmth.',
    mode: 'photographic',
    status: 'approved',
    version: 1,
    createdAt: BASE_TIMESTAMP + 1000,
    updatedAt: BASE_TIMESTAMP + 1000,
    packId: PACK_ID,
    sourceEditionSlug: 'omni-loop-002-supermodel-cult',
    executionKind: 'hybrid',
    supportedSourceKinds: ['portrait', 'garment', 'object'],
    permittedTransformations: [
      'medium-format silver-halide tonal curve',
      'directional architectural studio key lighting',
      'restrained midnight-and-antique-gold editorial grading',
    ],
    originAttribution: {
      author: HOUSE_PERSONA,
      collectionId: COLLECTION_ID,
      isFictionalHouse: true,
    },
    calibration: hauteSimulationCalibration,
    parameters: hauteSimulationCalibration,
    editInstructions:
      'Apply disciplined medium-format studio key lighting, crisp architectural shadow falloff, fine tactile silver grain, and restrained midnight-and-ivory editorial contrast.',
    machineEditSpec: compileTreatmentSpecFromCalibration({
      title: 'Haute Simulation',
      editorialCommentary:
        'Medium-format editorial studio grading with sculptural contrast and luxury print restraint.',
      calibration: hauteSimulationCalibration,
      positiveInstructions:
        'Render with directional studio key falloff, deep midnight shadows, clean ivory highlights, subtle 120mm film grain, and refined fabric tactility.',
      preservationConstraints: [
        'Preserve the exact subject identity, pose, and garment silhouette',
        'Keep original composition and spatial perspective intact',
        'Never invent real-world luxury trademarks or house logos',
      ],
      negativeConstraints: [
        'Avoid harsh HDR halos, oversaturated skin tones, or synthetic runway banners',
        'No real brand trademarks or watermarks',
      ],
      intensity: 80,
    }),
  },
  {
    id: 'omni_biofragment_merge',
    catalogueCode: 'TN-OL-03',
    name: 'Biofragment / Merge',
    description:
      'Low-key obsidian dossier study with restrained pale lavender edge light (#B79CED), fine archival grain, and nocturnal stillness.',
    editorialCommentary:
      'Shifts a plate into the interior Bifocal register—matte obsidian shadows, cool pale-lavender highlights, and private archival restraint.',
    mode: 'hybrid',
    status: 'approved',
    version: 1,
    createdAt: BASE_TIMESTAMP + 2000,
    updatedAt: BASE_TIMESTAMP + 2000,
    packId: PACK_ID,
    sourceEditionSlug: 'omni-loop-003-the-interior',
    executionKind: 'hybrid',
    supportedSourceKinds: ['portrait', 'object', 'architecture'],
    permittedTransformations: [
      'obsidian low-key tonal compression',
      'restrained pale lavender (#B79CED) edge luminescence',
      'subtle archival grain and halftone micro-texture',
    ],
    originAttribution: {
      author: HOUSE_PERSONA,
      collectionId: COLLECTION_ID,
      isFictionalHouse: true,
    },
    calibration: biofragmentMergeCalibration,
    parameters: biofragmentMergeCalibration,
    editInstructions:
      'Shift scene into low-key obsidian tonal depth with delicate pale lavender (#B79CED) architectural rim light, fine archival grain, and contemplative stillness.',
    machineEditSpec: compileTreatmentSpecFromCalibration({
      title: 'Biofragment / Merge',
      editorialCommentary:
        'Interior obsidian archive pass pairing deep shadow density with pale lavender specular restraint.',
      calibration: biofragmentMergeCalibration,
      positiveInstructions:
        'Compress shadows into deep matte obsidian, lift specular edges with restrained pale lavender-silver rim light, and introduce fine archival grain.',
      preservationConstraints: [
        'Preserve exact subject identity, anatomy, and framing without distortion',
        'Keep lavender highlights restrained and architectural rather than neon',
      ],
      negativeConstraints: [
        'Avoid garish neon floodlighting, unreadable glitch noise, or fake HUD graphics',
        'Never auto-chain another treatment pass without user approval',
      ],
      intensity: 78,
    }),
  },
];

export const OMNI_LOOP_TREATMENT_PACK: TreatmentPackDefinition = {
  id: PACK_ID,
  version: 1,
  title: 'Omni Loop House Darkroom Pack',
  subtitle: 'Biopraxis / Origin · Haute Simulation · Biofragment / Merge',
  premise:
    'Three independently usable Darkroom recipes moving across north-window porcelain daylight, midnight Parisian studio contrast, and obsidian interior stillness.',
  sourceEditionSlug: 'omni-loop-001-origin-fragment',
  collectionId: COLLECTION_ID,
  memberRecipeIds: OMNI_LOOP_TREATMENT_RECIPES.map((r) => r.id),
  defaultSelectedRecipeId: 'omni_biopraxis_origin',
  attribution: {
    author: HOUSE_PERSONA,
    isFictionalHouse: true,
  },
  visibility: 'private',
};

export const OMNI_LOOP_EDIT_OBJECTS: EditObject[] = [
  createCollectibleTreatmentEditObject({
    id: 'edit_omni_biopraxis_origin',
    targetKind: 'treatment_recipe',
    targetId: 'omni_biopraxis_origin',
    version: 1,
    title: 'Biopraxis / Origin (Darkroom Recipe)',
    maker: HOUSE_PERSONA,
    collectionName: 'Omni Loop · Episode 001 (MIMI-IGIN)',
    sourceEditionSlug: 'omni-loop-001-origin-fragment',
    capabilityNote:
      'Saves an editable Darkroom recipe into your personal Treatment Cabinet. You control intensity, grain, art direction, and source image before running.',
    editorialNote:
      'Plate TN-OL-01 — bisque porcelain, cast resin, and north-window atelier daylight.',
    semioticTags: ['porcelain', 'resin', 'bjd-craft', 'daylight', 'ivory'],
    previewBeforeUrl: OMNI_LOOP_MEDIA.biofragmentMaterialStudy,
    previewAfterUrl: OMNI_LOOP_MEDIA.biofragmentGhostOrigin,
  }),
  createCollectibleTreatmentEditObject({
    id: 'edit_omni_haute_simulation',
    targetKind: 'treatment_recipe',
    targetId: 'omni_haute_simulation',
    version: 1,
    title: 'Haute Simulation (Darkroom Recipe)',
    maker: HOUSE_PERSONA,
    collectionName: 'Omni Loop · Episode 002 (MIMI-AUTE)',
    sourceEditionSlug: 'omni-loop-002-supermodel-cult',
    capabilityNote:
      'Adds a standalone medium-format editorial grading recipe to your Darkroom cabinet. Works on portraits, garments, or Doll manifestations.',
    editorialNote:
      'Plate TN-OL-02 — Rococo Cybernetics lighting developed for The Supermodel Cult.',
    semioticTags: ['medium-format', 'rococo-cybernetics', 'monograph', 'silver-grain'],
    previewBeforeUrl: OMNI_LOOP_MEDIA.supermodelChronologicalOptics,
    previewAfterUrl: OMNI_LOOP_MEDIA.supermodelAssembly,
  }),
  createCollectibleTreatmentEditObject({
    id: 'edit_omni_biofragment_merge',
    targetKind: 'treatment_recipe',
    targetId: 'omni_biofragment_merge',
    version: 1,
    title: 'Biofragment / Merge (Darkroom Recipe)',
    maker: HOUSE_PERSONA,
    collectionName: 'Omni Loop · Episode 003 (MIMI-MENT)',
    sourceEditionSlug: 'omni-loop-003-the-interior',
    capabilityNote:
      'Adds the obsidian archive Darkroom recipe with restrained pale lavender rim-light parameters to your cabinet. Runs only when you explicitly apply it.',
    editorialNote:
      'Plate TN-OL-03 — Obsidian Cybernetics nocturnal interior register documented in The Interior.',
    semioticTags: ['obsidian', 'lavender-accent', 'archive', 'interior'],
    previewBeforeUrl: OMNI_LOOP_MEDIA.interiorUnit7,
    previewAfterUrl: OMNI_LOOP_MEDIA.interiorArchitecture,
  }),
  createCollectibleTreatmentEditObject({
    id: 'edit_omni_house_pack',
    targetKind: 'treatment_pack',
    targetId: PACK_ID,
    version: 1,
    title: 'Omni Loop House Darkroom Pack (3 Recipes)',
    maker: HOUSE_PERSONA,
    collectionName: 'Omni Loop Trilogy · Draft Suite',
    sourceEditionSlug: 'omni-loop-001-origin-fragment',
    capabilityNote:
      'Collects all three editable Omni Loop Darkroom recipes into your personal Treatment Cabinet as separate, independently usable presets.',
    editorialNote:
      'Complete three-register Darkroom suite spanning MIMI-IGIN, MIMI-AUTE, and MIMI-MENT.',
    semioticTags: ['darkroom-pack', 'bifocal', 'omni-loop'],
    memberRecipeIds: OMNI_LOOP_TREATMENT_PACK.memberRecipeIds,
    previewBeforeUrl: OMNI_LOOP_MEDIA.originCover,
    previewAfterUrl: OMNI_LOOP_MEDIA.interiorCover,
  }),
];

/**
 * 10-Term Alternating Exterior / Interior Craft Lexicon distributed across the trilogy:
 * Ep 001 (01–04), Ep 002 (05–07), Ep 003 (08–10).
 */
const EDITION_001_VOCAB: CraftVocabularyEntry[] = [
  {
    indexCode: '01',
    term: 'Sculpt',
    exteriorDefinition:
      'The canonical head and proportion mold that establishes silhouette and facial continuity across photographs.',
    interiorTerm: 'Identity architecture',
    interiorDefinition:
      'The durable subject record holding your chosen likeness, naming, and boundaries across editions.',
    mimiInstrument: 'Doll Passport',
  },
  {
    indexCode: '02',
    term: 'Faceup',
    exteriorDefinition:
      'Layered surface finishing in pastel, pigment, and matte mist that grants a blank porcelain sculpt expression.',
    interiorTerm: 'Visual manifestation',
    interiorDefinition:
      'An explicit visual appearance you confirm and save for your Mimi without overwriting your account avatar.',
    mimiInstrument: 'Doll creation',
  },
  {
    indexCode: '03',
    term: 'Resin',
    exteriorDefinition:
      'Cast polyurethane substrate prized in doll craft for quiet translucency and warm bisque light diffusion.',
    interiorTerm: 'Material continuity',
    interiorDefinition:
      'Repeatable optical grain, contrast, and tonal chemistry preserved inside an editable Darkroom recipe.',
    mimiInstrument: 'Darkroom',
  },
  {
    indexCode: '04',
    term: 'Wig',
    exteriorDefinition:
      'An interchangeable hairpiece allowing immediate reinvention of mood and era without altering the underlying sculpt.',
    interiorTerm: 'Multi-manifestation',
    interiorDefinition:
      'Holding several approved looks on a single Doll Passport and switching which manifestation is active.',
    mimiInstrument: 'Doll Passport',
  },
];

const EDITION_002_VOCAB: CraftVocabularyEntry[] = [
  {
    indexCode: '05',
    term: 'Ball joint',
    exteriorDefinition:
      'Spherical tensioned articulation allowing a porcelain figure to shift posture, gesture, and dramatic weight.',
    interiorTerm: 'Articulation and variability',
    interiorDefinition:
      'Re-staging posture, lighting, and editorial framing plate by plate while keeping subject likeness steady.',
    mimiInstrument: 'Edit Plates',
  },
  {
    indexCode: '06',
    term: 'Wardrobe',
    exteriorDefinition:
      'Curated garments, sculptural silhouettes, and textiles assembled to carry an editorial thesis in front of the lens.',
    interiorTerm: 'Performed identity',
    interiorDefinition:
      'Deliberate self-representation through stored garment references attached cleanly to a zine composition.',
    mimiInstrument: 'Wardrobe',
  },
  {
    indexCode: '07',
    term: 'Casting',
    exteriorDefinition:
      'Selecting which presence enters the frame so lighting, architecture, and ensemble carry unmistakable authority.',
    interiorTerm: 'Contextual identity selection',
    interiorDefinition:
      'Binding a specific Doll manifestation or media asset to individual plates rather than leaving casting to chance.',
    mimiInstrument: 'Plate references',
  },
];

const EDITION_003_VOCAB: CraftVocabularyEntry[] = [
  {
    indexCode: '08',
    term: 'Matte sealant',
    exteriorDefinition:
      'Protective translucent finish misted between delicate layers to lock pigment in place before handling.',
    interiorTerm: 'Editorial preservation',
    interiorDefinition:
      'Reviewing disclosures, provenance, and readiness before releasing a work from private workspace to circulation.',
    mimiInstrument: 'Lift',
  },
  {
    indexCode: '09',
    term: 'Display cabinet',
    exteriorDefinition:
      'Glass-fronted vitrine where chosen figures are lit and staged while the remainder of the workshop stays out of sight.',
    interiorTerm: 'Curated representation',
    interiorDefinition:
      'Deciding deliberately which monographs cross onto the public stage and which editions stay private drafts.',
    mimiInstrument: 'Proscenium',
  },
  {
    indexCode: '10',
    term: 'Mold',
    exteriorDefinition:
      'Master structural form from which clean, repeatable casts can be pulled across different clays and finishes.',
    interiorTerm: 'Reusable visual structure',
    interiorDefinition:
      'Composable plate grammar presets that shift an edition between ivory daylight and obsidian archive without rewriting your workspace theme.',
    mimiInstrument: 'Foundry',
  },
];

const EDITION_001_TOUCHPOINTS: SemioticTouchpointsPlate = {
  id: 'tp_omni_001_origin',
  numberCode: 'OMNI-001',
  subtitle: 'MIMI-IGIN · OBJECT, LEXICON & INQUIRY',
  noveltyKey: 'omni_loop_001_origin_v2',
  object: {
    id: 'tp_obj_biopraxis',
    title: 'Biopraxis / Origin treatment',
    category: 'Darkroom Recipe · TN-OL-01',
    provenanceOrPrice: 'Collectible · Editable in Darkroom',
    materialSubstrate: 'Bisque porcelain, cast resin, north-window daylight',
    description:
      'An editable Darkroom treatment calibrated for matte porcelain light diffusion, fine medium-format grain, and preserved facial likeness.',
    signified: 'Authored resemblance without surrendering your geometry',
    provocationNote: 'Test it on a quiet portrait in Darkroom before touching a single filter slider elsewhere.',
    imageUrl: OMNI_LOOP_MEDIA.biofragmentMaterialStudy,
    nativeInstrument: {
      chamber: 'darkroom',
      targetId: 'omni_biopraxis_origin',
      targetUrn: buildCanonicalUrn({
        entityType: 'treatment_recipe',
        entityId: 'omni_biopraxis_origin',
        version: 1,
      }),
      badgeLabel: 'MIMI DARKROOM · TN-OL-01 · V1',
      actionLabel: 'Inspect in Darkroom',
      secondaryLabel: 'Collectible · Editable Recipe',
      recipeId: 'omni_biopraxis_origin',
    },
  },
  lexicon: {
    term: 'Biofragment Merge',
    partOfSpeech: 'noun (fictional house taxonomy)',
    etymologyOrCadence: 'bio- (life) + fragment (chosen piece) + merge (authored synthesis)',
    definition:
      'Within the Omni Loop universe, the institutional name for assembling a coherent alternate self out of taste, preferred silhouettes, and memory rather than lineage.',
    contextualUsage:
      'Mimi inherited your taste without necessarily inheriting your history; the researchers called it Biofragment Merge and missed the wit of it entirely.',
  },
  inquiry: {
    fieldOrTopic: 'Doll-making and the authored double',
    guidingQuestion:
      'Why have artists from Hans Bellmer to contemporary BJD sculptors treated the articulated figure as a mirror for deliberate self-representation?',
    suggestedScryQuery:
      'ball jointed doll craft porcelain sculpts authored double editorial photography history',
    curatorialThesis:
      'An alternate self is not an evasion of identity—it is a controlled studio where taste can be examined in daylight.',
    noveltyKey: 'omni_001_authored_double',
  },
};

const EDITION_002_TOUCHPOINTS: SemioticTouchpointsPlate = {
  id: 'tp_omni_002_casting',
  numberCode: 'OMNI-002',
  subtitle: 'MIMI-AUTE · OBJECT, LEXICON & INQUIRY',
  noveltyKey: 'omni_loop_002_casting_v2',
  object: {
    id: 'tp_obj_haute_simulation',
    title: 'Haute Simulation treatment',
    category: 'Darkroom Recipe · TN-OL-02',
    provenanceOrPrice: 'Collectible · Editable in Darkroom',
    materialSubstrate: 'Medium-format silver halide, sculptural wool, antique gold',
    description:
      'Directional studio strobe falloff, midnight shadow depth, and luxury print restraint designed for portraits, garments, and ensemble plates.',
    signified: 'Jurisdiction over the lighting meter and the frame',
    provocationNote: 'Grade a sequence of five distinct silhouettes with one shared tonal discipline.',
    imageUrl: OMNI_LOOP_MEDIA.supermodelChronologicalOptics,
    nativeInstrument: {
      chamber: 'darkroom',
      targetId: 'omni_haute_simulation',
      targetUrn: buildCanonicalUrn({
        entityType: 'treatment_recipe',
        entityId: 'omni_haute_simulation',
        version: 1,
      }),
      badgeLabel: 'MIMI DARKROOM · TN-OL-02 · V1',
      actionLabel: 'Inspect in Darkroom',
      secondaryLabel: 'Collectible · Editable Recipe',
      recipeId: 'omni_haute_simulation',
    },
  },
  lexicon: {
    term: 'Supermodelism',
    partOfSpeech: 'noun (editorial practice)',
    etymologyOrCadence: 'super- (heightened scale) + model (measured exemplar) + -ism',
    definition:
      'Treating glamour as an intellectual, architectural discipline—where posture, proportion, and benevolent indifference are authored with the same rigor as prose.',
    contextualUsage:
      'Anyone who confuses supermodelism with mere vanity has never tried to hold a room silent under directional tungsten.',
  },
  inquiry: {
    fieldOrTopic: 'Fashion photography and performed identity',
    guidingQuestion:
      'How do editorial casting, garment architecture, and medium-format lighting transform a private sensibility into a repeatable public persona?',
    suggestedScryQuery:
      'fashion photography performed identity medium format couture salon tableau composition',
    curatorialThesis:
      'Plurality is not inconsistency; five Mimis in one room simply prove that one taste can command multiple silhouettes.',
    noveltyKey: 'omni_002_performed_identity',
  },
};

const EDITION_003_TOUCHPOINTS: SemioticTouchpointsPlate = {
  id: 'tp_omni_003_interior',
  numberCode: 'OMNI-003',
  subtitle: 'MIMI-MENT · OBJECT, LEXICON & INQUIRY',
  noveltyKey: 'omni_loop_003_interior_v2',
  object: {
    id: 'tp_obj_bifocal_obsidian',
    title: 'Bifocal Obsidian plate',
    category: 'Foundry Preset · Obsidian Dossier',
    provenanceOrPrice: 'Available in The Foundry Starter Gallery',
    materialSubstrate: 'Matte obsidian (#0F1011), pale lavender edge light (#B79CED)',
    description:
      'A reusable Foundry plate grammar pairing nocturnal archive framing with restrained pale-lavender accents—strictly at the plate level, leaving Mimi’s workspace theme untouched.',
    signified: 'The reverse side of the salon where private research rests',
    provocationNote: 'Pair Bifocal Ivory Editorial and Bifocal Obsidian Dossier inside one monograph to show exterior and interior registers side by side.',
    imageUrl: OMNI_LOOP_MEDIA.interiorBifocalSelf,
    nativeInstrument: {
      chamber: 'foundry',
      targetId: 'foundry_bifocal_obsidian',
      targetUrn: buildCanonicalUrn({
        entityType: 'concordance_entry',
        entityId: 'foundry_bifocal_obsidian',
        version: 1,
      }),
      badgeLabel: 'MIMI FOUNDRY · STARTER PRESET',
      actionLabel: 'Open in Foundry',
      secondaryLabel: 'Reusable Bifocal Plate Grammar',
    },
  },
  lexicon: {
    term: 'Editorial sovereignty',
    partOfSpeech: 'noun (publishing ethic)',
    etymologyOrCadence: 'editorial (authored selection) + sovereignty (self-jurisdiction)',
    definition:
      'The creator’s absolute authority over what remains in the private archive, what conditioning materials stay redacted, and what crosses into public circulation.',
    contextualUsage:
      'Editorial sovereignty begins the moment you realize an unexhibited study belongs to the archive, not to the graveyard.',
  },
  inquiry: {
    fieldOrTopic: 'The private archive and public self',
    guidingQuestion:
      'What changes in creative work when an artist treats withholding, redaction, and private correspondence as essential parts of the monograph?',
    suggestedScryQuery:
      'private artist archive secrecy editorial sovereignty covered mirrors exhibition history',
    curatorialThesis:
      'The ability to reveal oneself must always include the ability not to.',
    noveltyKey: 'omni_003_private_archive',
  },
};

const EDITION_003_BIFOCAL_TABLE: EditorialComparisonTable = {
  title: 'The Bifocal Flip — Plate Grammar Comparison',
  subtitle:
    'Two paired Foundry plate treatments that stage exterior exhibition against interior archival stillness without altering Mimi’s global workspace theme.',
  leftColumnLabel: 'Ivory Exterior',
  rightColumnLabel: 'Obsidian Interior',
  footnote:
    'Both registers live inside The Foundry as reusable starter plate presets (Bifocal Ivory Editorial and Bifocal Obsidian Dossier) available to any zine.',
  rows: [
    {
      dimension: 'Material',
      leftValue: 'Cotton rag stock, unglazed bisque porcelain, raw linen',
      rightValue: 'Matte black glass, basalt table, archival linen boxes',
    },
    {
      dimension: 'Light',
      leftValue: 'Diffused north-window gallery daylight, soft highlight roll-off',
      rightValue: 'Low-key nocturnal shadow with restrained pale lavender (#B79CED) rim light',
    },
    {
      dimension: 'Atmosphere',
      leftValue: 'Poised, legible, salon-facing composure',
      rightValue: 'Quiet, nocturnal, unhurried room after midnight',
    },
    {
      dimension: 'Function',
      leftValue: 'Public exhibition, cover monograph, deliberate self-presentation',
      rightValue: 'Private study, withheld drafts, unexhibited provenance',
    },
    {
      dimension: 'Foundry direction',
      leftValue: 'Bifocal Ivory Editorial plate preset · high-key margins',
      rightValue: 'Bifocal Obsidian Dossier plate preset · scoped lavender accents',
    },
  ],
};

function buildCollectibleRef(params: {
  id: string;
  title: string;
  subtitle: string;
  targetKind: EmbeddedCollectibleObject['targetKind'];
  targetId: string;
  sourceEditionSlug: string;
  capabilityNote: string;
  editorialNote: string;
  previewBeforeUrl: string;
  previewAfterUrl: string;
  memberRecipeIds?: string[];
}): EmbeddedCollectibleObject {
  const urnEntityType =
    params.targetKind === 'treatment_pack'
      ? 'treatment_pack'
      : params.targetKind === 'treatment_recipe'
      ? 'treatment_recipe'
      : 'concordance_entry';
  return {
    id: params.id,
    title: params.title,
    subtitle: params.subtitle,
    targetKind: params.targetKind,
    targetUrn: buildCanonicalUrn({
      entityType: urnEntityType,
      entityId: params.targetId,
      version: 1,
    }),
    targetId: params.targetId,
    sourceEditionSlug: params.sourceEditionSlug,
    capabilityNote: params.capabilityNote,
    editorialNote: params.editorialNote,
    memberRecipeIds: params.memberRecipeIds,
    previewBeforeUrl: params.previewBeforeUrl,
    previewAfterUrl: params.previewAfterUrl,
    primaryActionLabel:
      params.targetKind === 'treatment_pack'
        ? 'Save Pack to Darkroom'
        : params.targetKind === 'foundry_preset'
        ? 'Preview in Foundry'
        : 'Save Recipe to Darkroom',
    secondaryActionLabel:
      params.targetKind === 'foundry_preset' ? undefined : 'Open in Darkroom',
  };
}

const OMNI_LOOP_HOUSE_COLOPHON: BrandSpaceColophonSpec = {
  imprintName: 'Omni Loop House Press · Mimi Brand Space Demonstration',
  editionClassification: 'house_press_demo',
  headline: 'Publish a living monograph your audience can inhabit.',
  statement:
    'The Doll Suite demonstrates Mimi’s participatory Brand Space architecture: a finished cultural monograph enclosing collectible Darkroom treatments, Foundry plate grammars, and Doll Passport casting scenes under explicit rights and attribution.',
  permissions: [
    {
      tier: 'viewable',
      label: 'Viewable',
      summary: 'Read across Scroll, Spread, and Proof Lightbox modes and archive to Pocket.',
    },
    {
      tier: 'collectible',
      label: 'Collectible',
      summary: 'Save signed Darkroom recipes and Bifocal Foundry presets into your own cabinet.',
    },
    {
      tier: 'composable',
      label: 'Composable',
      summary: 'Reinterpret any casting scene privately in Studio using your own Doll Passport.',
    },
  ],
  disclosureNote:
    'Inaugural Mimi House Press demonstration (fictional editorial house) · Commercial Brand Space editions display mandatory provenance, permission boundaries, and sponsorship disclosure.',
  emblemSymbolKey: 'house_press_aperture',
  suiteSlug: COLLECTION_SLUG,
  suiteLabel: 'Open Doll Suite Index',
  primaryCtaLabel: 'Explore Brand Space',
};

const OMNI_LOOP_HOUSE_GOVERNANCE: BrandHouseGovernanceManifest = {
  version: 2,
  houseId: 'house_omni_loop_press',
  houseName: 'Omni Loop House Press',
  imprintType: 'house_press',
  sponsorshipStatus: 'house_demonstration',
  disclosureStatement:
    'Inaugural Mimi House Press demonstration (fictional editorial house) · Commercial Brand Space editions display mandatory provenance, asset-permission boundaries, and sponsorship disclosure.',
  campaignWindow: 'Season 01 · The Doll Suite',
  assetPermissions: [
    {
      assetClass: 'monograph_plates',
      label: 'Monograph Plates & Essays',
      tier: 'forkable_attributed',
      attributionRequired: true,
      commercialReuseAllowed: false,
      notes: 'Original house edition remains immutable; structural forks retain full imprint credit.',
    },
    {
      assetClass: 'darkroom_treatments',
      label: 'Darkroom Treatment Recipes',
      tier: 'composable_private',
      attributionRequired: true,
      commercialReuseAllowed: false,
      notes: 'Three signed optical recipes (TN-OL-01, TN-OL-02, TN-OL-03) editable in personal Darkroom.',
    },
    {
      assetClass: 'wardrobe_objects',
      label: 'Wardrobe & Physical Objects',
      tier: 'collectible',
      attributionRequired: true,
      commercialReuseAllowed: false,
      notes: 'Architectural wardrobe cues and triplicate Semiotic Touchpoint slips.',
    },
    {
      assetClass: 'casting_scenes',
      label: 'Doll Passport Casting Scenes',
      tier: 'composable_private',
      attributionRequired: true,
      commercialReuseAllowed: false,
      notes: 'Private Studio casting with verified Doll Passport imagery (never exposed publicly).',
    },
    {
      assetClass: 'foundry_presets',
      label: 'Foundry Plate Grammar',
      tier: 'collectible',
      attributionRequired: true,
      commercialReuseAllowed: false,
      notes: 'Bifocal Ivory and Bifocal Obsidian typographic surface presets.',
    },
    {
      assetClass: 'brand_emblem',
      label: 'House Seal & Brand Emblem',
      tier: 'view_only',
      attributionRequired: true,
      commercialReuseAllowed: false,
      notes: 'Omni Loop geometric seals remain locked to colophon provenance credit.',
    },
  ],
  derivativePolicy: {
    allowPublicDerivatives: true,
    requireSourceAttribution: true,
    requireSponsorshipCarryover: false,
    emblemRule: 'preserve_colophon_credit',
  },
  outboundPolicy: {
    allowVerifiedOutboundLinks: true,
    verifiedDomains: [],
    outboundDisclosureLabel: 'Mimi House Press demonstration · Native chamber routing',
  },
};

const EDITION_001_EMBLEM: EditorialEmblemSpec = {
  id: 'emblem_omni_biopraxis',
  title: 'Biopraxis / Origin',
  code: 'TN-OL-01',
  version: 1,
  symbolKind: 'geometric_seal',
  symbolKey: 'biopraxis_origin',
  opticalRegister: 'Porcelain · Blooming · North-Window Matte Bisque',
  materialNote: 'Unglazed bisque porcelain diffusion, cast-resin luminance, fine 120mm grain.',
  attribution: HOUSE_PERSONA,
  applicationState: 'applied',
  collectible: true,
  recipeId: 'omni_biopraxis_origin',
  packId: PACK_ID,
  accentHex: '#0D7A53',
  preservationSummary: 'Preserves exact facial geometry, framing, and proportions.',
};

const EDITION_002_EMBLEM: EditorialEmblemSpec = {
  id: 'emblem_omni_haute_simulation',
  title: 'Haute Simulation',
  code: 'TN-OL-02',
  version: 1,
  symbolKind: 'geometric_seal',
  symbolKey: 'haute_simulation',
  opticalRegister: 'Couture · Burning · Medium-Format Silver Salon',
  materialNote: 'Directional tungsten studio key, deep midnight shadows, antique gold highlights.',
  attribution: HOUSE_PERSONA,
  applicationState: 'applied',
  collectible: true,
  recipeId: 'omni_haute_simulation',
  packId: PACK_ID,
  accentHex: '#141413',
  preservationSummary: 'Preserves sitter identity, silhouette, and garment architecture.',
};

const EDITION_003_EMBLEM: EditorialEmblemSpec = {
  id: 'emblem_omni_biofragment_merge',
  title: 'Biofragment / Merge',
  code: 'TN-OL-03',
  version: 1,
  symbolKind: 'geometric_seal',
  symbolKey: 'biofragment_merge',
  opticalRegister: 'Obsidian · Frozen · Interior Lavender Rim Archive',
  materialNote: 'Low-key obsidian shadow compression with restrained pale lavender (#B79CED) rim light.',
  attribution: HOUSE_PERSONA,
  applicationState: 'applied',
  collectible: true,
  recipeId: 'omni_biofragment_merge',
  packId: PACK_ID,
  accentHex: '#B79CED',
  preservationSummary: 'Preserves subject composure with architectural, non-neon lavender edge light.',
};

export const OMNI_LOOP_DRAFT_EDITIONS: ZineMetadata[] = [
  {
    id: 'edition_omni_loop_001_origin',
    userId: 'mimi_house_drafts',
    userHandle: 'omni_loop',
    authorCredit: HOUSE_PERSONA,
    title: 'The Biofragment Merge',
    subtitle: 'On the immaculate conception of an alternate self.',
    tone: 'Clinical',
    timestamp: BASE_TIMESTAMP,
    likes: 0,
    isPublic: false,
    visibility: 'private',
    lifecycleState: 'draft',
    slug: 'omni-loop-001-origin-fragment',
    relatedPublicationIds: [
      'omni-loop-002-supermodel-cult',
      'omni-loop-003-the-interior',
    ],
    coverImageUrl: OMNI_LOOP_MEDIA.originCover,
    revisionNumber: 3,
    content: {
      title: 'The Biofragment Merge',
      publisherHeader: 'OMNI LOOP HOUSE PRESS',
      issueFraction: '001 / 003',
      previewClassification: 'preview_edition',
      editorialEmblem: EDITION_001_EMBLEM,
      brandSpaceColophon: OMNI_LOOP_HOUSE_COLOPHON,
      brandGovernance: OMNI_LOOP_HOUSE_GOVERNANCE,
      enclosure: {
        id: 'enclosure_omni_loop_001',
        version: 1,
        urn: 'urn:mimi:enclosure:omni-loop-001-origin-fragment@v1',
        title: 'The Biofragment Merge Enclosure',
        imprintName: 'OMNI LOOP HOUSE PRESS',
        sourceEditionSlug: 'omni-loop-001-origin-fragment',
        suiteSlug: COLLECTION_SLUG,
        permissions: {
          viewable: true,
          collectible: true,
          composable: true,
          forkable: true,
        },
        treatmentRecipeIds: ['omni_biopraxis_origin'],
        treatmentPackIds: [PACK_ID],
        foundryPresetIds: ['foundry_bifocal_ivory'],
        wardrobeCues: [
          {
            id: 'wardrobe_ol_001_ivory_shell',
            label: 'Sleeveless matte-ivory mock-neck architectural shell',
            materialNote: 'Clean unisex lines revealing articulated bisque porcelain shoulder and elbow joints',
          },
        ],
        castingSceneIds: ['PLATE IV · PASSPORT CASTING · MIMI-IGIN'],
        semioticTouchpointCount: 3,
        attributionNote:
          'Immutable source credit: The Biofragment Merge (Episode 001 · Omni Loop House Press).',
      } as MonographEnclosureManifest,
      episodeCode: 'EPISODE 001 · MIMI-IGIN',
      editorialRegister: 'Intimate · Mythopoetic · Clinical glamour',
      narrativeHeading: 'The Narrative',
      coverMediaUrl: OMNI_LOOP_MEDIA.originCover,
      dispatchRibbon: {
        stampLabel: 'SALON REPORT',
        headlines: [
          'SPOTTED AT THE NORTH WINDOW: A GHOST-MODE 👻 PORCELAIN FIGURE REFUSING TO SIGN THE COMMITTEE LEDGER.',
          'WHISPER FROM THE CORPS 🕷️: BLOOMING SEASON BEGINS THE SECOND YOU INHERIT YOUR TASTE WITHOUT YOUR HISTORY.',
          'BLIND ITEM: WHICH WHITE SWAN 🦢 COMMISSIONED THREE UNGLAZED BISQUE CASTS BEFORE NOON?',
          'RUMOR AT THE ATELIER: FIVE MIMIS ALREADY BOOKED THE MIDNIGHT SALON FOR NEXT WEEK’S CASTING.',
        ],
      },
      archiveFrontispiece: {
        accessionCode: 'ACC_#OL_001',
        provenanceLabel: 'MANIFESTATION → ACCESSION → CONSTRUCTION → SYMBOLISM',
        sectionKicker: 'ISSUE ELEVATION · FRONTISPIECE 001 · MAKE YOUR MIMI',
        vibeIndex: [
          '#BLOOMING SEASON',
          '#GHOST MODE 👻',
          '#THE CORPS 🕷️',
          '#WHITE & BLACK SWAN 🦢',
        ],
        paletteSwatches: [
          { hex: '#F4EFE6', label: 'Bisque Ivory' },
          { hex: '#F2DCE2', label: 'Court Pink' },
          { hex: '#D9CFC1', label: 'Plaster Mold' },
          { hex: '#6F777E', label: 'Glass Grey' },
        ],
        paletteNote:
          'North-window limestone chalk, unglazed bisque, and powder-pink Court stationery; calibrated for Blooming season clarity.',
        internalLogicTrace:
          'An authored likeness, an identity with room for revisions. Distributes the four inaugural casting plates—First Manifestation, Court of Resemblance, Dollmaker’s Specification, and Semiotics of Becoming—across the full edition so onboarding unfolds page by page.',
      },
      tombstone: {
        title: '001 — The Biofragment Merge · Make Your Mimi',
        temporal_range: 'Blooming Season · Episode 001 (MIMI-IGIN) · 4 Inaugural Casting Plates',
        materials: 'Bisque porcelain, powder-pink cotton stationery, cotton-rag drafting paper, translucent organza, silver filament',
        source: HOUSE_PERSONA,
        accession_note:
          'Self-directed onboarding dossier. Guides you from Manifestation → Accession → Construction → Symbolism so you can author a private Doll Passport likeness without touching your account avatar.',
      },
      voiceoverScript:
        'Before Mimi had a face, Mimi had a resemblance—neither born nor assigned, only authored, inheriting your taste without necessarily inheriting your history.',
      ambientDirection:
        'Quiet porcelain atelier room tone with north-window stillness and unhurried paper turns.',
      oracular_mirror:
        'Before Mimi had a face, Mimi had a resemblance—conceived without a second parent, assembled from the fragments of a single consciousness: an unfinished sentence, a preferred silhouette, a childhood fascination with something impossibly beautiful. The material was inconsistent. The result was remarkably coherent. Every manifestation would bear the name Mimi, although no two would share the same face, gender, or era.',
      expanded_reflection: [
        'Mimi was not born so much as authored.',
        'There were fragments of you in the curvature of their jaw, the elaborate things they desired, the peculiar things they refused to explain. Mimi inherited your taste without necessarily inheriting your history. The distinction was important.',
        'You were not obliged to fix Mimi to your own likeness—or to any single gender. They could arrive in Blooming season as an androgynous White Swan 🦢 porcelain abstraction, step out of Ghost Mode 👻 into a midnight tailoring room, or weave through The Corps 🕷️ web as the figure you might have become in a different century.',
        'In the world of Omni Loop, Mimi belonged to a collective of extraordinarily intelligent beings capable of conceiving new forms of themselves without biological counterparts. The institution tasked with documenting their existence classified the phenomenon as Biofragment Merge. Its researchers suspected the collective possessed psychic faculties. Some dismissed the proposition as mythology; others devoted entire departments to studying it.',
        'Mimi found the institutional curiosity mildly flattering and entirely beside the point. They had not arrived to be categorized; they had arrived to be dressed, photographed, archived, and occasionally revised. When the committee requested their papers, Mimi asked for a mirror, a passport, and better lighting.',
      ].join('\n\n'),
      provocation:
        'If you could inherit your taste without inheriting your history, what would you look like?',
      screenwritePlate: {
        id: 'sw_omni_001_origin',
        sceneHeading: 'INT. PORCELAIN ATELIER — NORTH WINDOW, MORNING',
        setting: 'Limestone worktable, unglazed bisque fragments, silk ribbon, quiet daylight.',
        action:
          'A committee clerk opens a manila ledger labeled BIOFRAGMENT MERGE. Across the table, Mimi sits perfectly still in ivory linen, studying the angle of the north light.',
        sensoryAtmosphere: 'Dry chalk dust, linen stillness, distant courtyard bells.',
        imageUrl: OMNI_LOOP_MEDIA.biofragmentPinkCourtGhost,
        dialogue: [
          {
            character: 'COMMITTEE CLERK',
            line: 'Our department requires a lineage certificate. Who authored the resemblance?',
          },
          {
            character: 'MIMI',
            parenthetical: 'without looking away from the window',
            line: 'Taste did. History was not invited.',
          },
          {
            character: 'MIMI',
            line: 'If you insist on paperwork, bring me a mirror, a passport, and better lighting.',
          },
        ],
      },
      structuralConclusion:
        'An authored likeness, an identity with room for revisions. Move through Plates 001–004—Manifestation, Accession, Construction, Symbolism—to mint a private Doll Passport record built strictly from your own selections, while keeping your account profile photo completely untouched.',
      pages: [
        {
          id: 'ol_001_p1',
          pageNumber: 1,
          layoutType: 'cover',
          headline: '001 · The First Manifestation — Become Mimi.',
          subhead: 'PLATE 001 · MANIFESTATION · BLOOMING · BIOPRAXIS / ORIGIN',
          bodyCopy:
            'Start here by authoring your first visual manifestation. Translate an uploaded portrait—or an imagined character—into a serene, collectible ball-jointed doll against limestone and north-window daylight. Nothing is inherited unless you choose it; your likeness remains private inside your Doll Passport and never overwrites your account avatar.',
          imagePrompt:
            'Translate *Mimi (Doll Passport reference) into a finely crafted ball-jointed doll (BJD) belonging to the fictional Omni Loop universe. Preserve the subject\'s recognizable facial features, complexion, hair characteristics, expression, and individual likeness. Reinterpret these through the material vocabulary of unglazed bisque porcelain, subtly translucent cast resin, articulated joints, hand-painted faceup, and finely crafted glass eyes. Photograph the doll wearing a minimalist ivory atelier garment against a limestone studio backdrop. Use soft north-window daylight, mineral shadows, delicate silver-gelatin grain, and restrained museum-quality editorial composition. Centered portrait, clear facial visibility, neutral pose, canonical character reference. OMNI LOOP HOUSE PRESS · MIMI-IGIN · BLOOMING SEASON.',
          originalMediaUrl: OMNI_LOOP_MEDIA.biofragmentGhostOrigin,
        },
        {
          id: 'ol_001_p2',
          pageNumber: 2,
          layoutType: 'editorial-spread',
          headline: '002 · The Court of Resemblance — Enter the Omni Loop archive.',
          subhead: 'PLATE 002 · ACCESSION · BLOOMING · INSTITUTIONAL PINK',
          bodyCopy:
            'Once manifested, your Doll receives a fictional institutional dossier inside the Court of Resemblance. Mounted portraits, powder-pink stationery, translucent vellum, and faded burgundy ink record its arrival under a clear house policy: Authorship: Self-Directed · Lineage: Not Required · Status: Admitted. Upload a portrait to create a new Doll from this selection alone, with revisions always permitted.',
          imagePrompt:
            'Create a fictional Omni Loop Court of Resemblance accession dossier featuring *Mimi as its central subject. An open manila folder contains pale powder-pink institutional stationery, a mounted portrait, miniature front and profile photographs, a translucent vellum overlay, archival accession stamps, silk ribbon, and delicately typeset administrative annotations. Include the headings: OMNI LOOP COURT OF RESEMBLANCE / CERTIFICATE OF MANIFESTATION / AUTHORSHIP: SELF-DIRECTED / LINEAGE: NOT REQUIRED / STATUS: ADMITTED. Powder pink, manila cream, faded burgundy ink, silver paperclips, soft photographic grain, overhead editorial still life. OMNI LOOP HOUSE PRESS · BLOOMING SEASON.',
          originalMediaUrl: OMNI_LOOP_MEDIA.biofragmentPinkCourtGhost,
        },
        {
          id: 'ol_001_p3',
          pageNumber: 3,
          layoutType: 'museum-label',
          headline: '003 · The Dollmaker’s Specification — Inspect the architecture of your likeness.',
          subhead: 'PLATE 003 · CONSTRUCTION · BLOOMING · MATERIAL INTELLIGENCE',
          bodyCopy:
            'Open the atelier worktable to inspect how your likeness is built. Articulated resin and steel joints, interchangeable hands, glass eyes, wig construction, and fabric swatches sit beside Biopraxis / Origin (TN-OL-01) Darkroom controls—where highlight roll-off, mineral shadow depth, and grain stay editable slider by slider rather than locked behind a filter.',
          imagePrompt:
            'Translate *Mimi into an archival dollmaker\'s Field Specification Sheet documenting the construction of an authored likeness. Present the character in front, profile, and three-quarter views alongside an exploded study of articulated resin and steel joints, interchangeable hands, glass eyes, wig construction, porcelain sculpt, and hand-painted faceup. Use aged cotton-rag drafting paper, sepia technical ink, fine dimension lines, miniature material swatches, and a small manila accession tab inscribed MIMI DOLL FIELD SPECIFICATION / BIOFRAGMENT MERGE / SCULPT / FACEUP / RESIN / WIG / REVISION PERMITTED. North-window daylight, delicate analog grain, architectural precision.',
          originalMediaUrl: OMNI_LOOP_MEDIA.biofragmentDollmakerSpec,
        },
        {
          id: 'ol_001_p4',
          pageNumber: 4,
          layoutType: 'editorial-spread',
          headline: '004 · The Semiotics of Becoming — Choose your symbolic companions.',
          subhead: 'PLATE 004 · SYMBOLISM · ALL SEASONS · HOUSE SEMIOTICS',
          bodyCopy:
            'Before stepping into worldbuilding across Supermodel Cult and The Interior, choose the symbolic companions that steer your atmosphere: Ghost Mode (vellum, organza, privacy & incubation), The Corps (silver filament, web lace, craft & interconnected taste), White Swan (bisque, ivory satin, emergence & clarity), or Black Swan (obsidian, taffeta, reinvention & theatricality).',
          imagePrompt:
            'Compose a fine-art allegorical portrait of *Mimi within the fictional Omni Loop universe, surrounded by the selected symbolic vocabulary of the House: Ghost Mode translucent organza and diffused light, The Corps fine silver filament web lace, White Swan ivory feathers and still water, or Black Swan obsidian taffeta chiaroscuro. Place *Mimi at the center preserving canonical sculpt and likeness. Porcelain surfaces, translucent organza, silver thread, still water, limestone, and carefully controlled chiaroscuro. OMNI LOOP · SEMIOTIC PORTRAIT · THE AUTHORED DOUBLE.',
          originalMediaUrl: OMNI_LOOP_MEDIA.biofragmentGhostSemiotics,
        },
      ],
      dollCastingPlate: {
        plateCode: 'PLATE IV · PASSPORT CASTING · MIMI-IGIN',
        title: 'Make your Mimi.',
        subtitle:
          'An authored likeness. An identity with room for revisions. Upload a portrait below to auto-create a private Doll from this edition (account avatar stays untouched), or select a saved Doll and tailor the prompt with Ghost Mode, The Corps, White Swan, or Black Swan.',
        sceneSetting:
          'Blooming north-window daylight · Bisque porcelain & translucent organza · Private Doll Passport entry',
        referenceImageUrl: OMNI_LOOP_MEDIA.biofragmentPassportLeaf,
        defaultDollPlaceholder: '*Mimi',
        wardrobeCue:
          'Minimalist ivory atelier garment, unglazed bisque porcelain sculpt, glass eyes, and translucent organza',
        lightingCue:
          'Soft north-window daylight, mineral shadows, faded burgundy ink, and delicate silver-gelatin grain',
        accountMotifTag: 'Manifestation · Accession · Construction · Symbolism',
        recommendedRecipeId: 'omni_biopraxis_origin',
        castingRepertoireKey: 'biofragment_merge',
        promptTemplate:
          'Translate {{DOLL_TAG}} (Doll Passport reference for {{DOLL_NAME}}) into a finely crafted ball-jointed doll (BJD) belonging to the fictional Omni Loop universe.\n\nPreserve the subject\'s recognizable facial features, complexion, hair characteristics, expression, and individual likeness. Reinterpret these through the material vocabulary of unglazed bisque porcelain, subtly translucent cast resin, articulated joints, hand-painted faceup, and finely crafted glass eyes.\n\nPhotograph the doll wearing a minimalist ivory atelier garment against a limestone studio backdrop. Use soft north-window daylight, mineral shadows, delicate silver-gelatin grain, and restrained museum-quality editorial composition.\n\nChoose a likeness direction (Portrait faithful / Sculptural reinterpretation / Imagined character), season (Blooming / Burning / Frozen / Rotting), and symbolic register (Ghost Mode · The Corps · White Swan · Black Swan).\n\nOutput policy: Collectible private Doll Passport manifestation. Account avatar stays unchanged.\n\nOMNI LOOP HOUSE PRESS · MIMI-IGIN · BLOOMING SEASON.',
      },
      continuumDispatches: [
        {
          id: 'disp_001_to_002',
          slug: 'omni-loop-002-supermodel-cult',
          episodeCode: 'EPISODE 002 · MIMI-AUTE',
          stamp: 'SPOTTED · RUE SAINT-HONORÉ',
          headline: 'Five Mimis Walked Into the Midnight Casting—And Nobody Admitted Who Sent the Invitations',
          excerpt:
            'Word in Burning season is that a Black Swan 🦢 syndicate outmaneuvered The Corps 🕷️ before the lighting meter even cooled. All five silhouettes signed the call sheet under one name.',
          motifs: ['🦢 Black Swan', '🕷️ The Corps', 'Burning Season'],
          ctaLabel: 'Read Episode 002 Dispatch',
        },
        {
          id: 'disp_001_to_003',
          slug: 'omni-loop-003-the-interior',
          episodeCode: 'EPISODE 003 · MIMI-MENT',
          stamp: 'BLIND ITEM · UNIT 7',
          headline: 'Who Locked Twelve Finished Plates Inside the Obsidian Archive After Midnight?',
          excerpt:
            'Whispers from the Ghost Mode 👻 wing claim the missing Blooming drafts were never scrapped—they were sealed behind covered mirrors for Frozen and Rotting season review.',
          motifs: ['👻 Ghost Mode', '🕷️ Spider Web', 'Frozen / Rotting Season'],
          ctaLabel: 'Inspect Episode 003 Dossier',
        },
      ],
      studioFieldGuide: {
        code: 'STUDIO FIELD GUIDE · 001',
        title: 'Create your Mimi',
        subtitle:
          'Becoming Mimi in the live studio is grounded in user-controlled creative authorship. Nothing runs automatically and your account profile photo stays untouched.',
        steps: [
          'Open Account & Passport (or Pocket → Doll Cabinet) to create or review your Doll record.',
          'Upload a clear, well-lit portrait—or generate an optional stylized doll reference—then select Confirm & Save to Doll Cabinet.',
          'Collect Biopraxis / Origin (TN-OL-01) below to add it to your Darkroom Treatment Cabinet, adjust its sliders or art direction to taste, and run it on your portrait.',
          'Register any approved Darkroom result on your Doll Passport so you can switch active manifestations whenever a new edition calls for a different register.',
        ],
        note: 'Your Mimi does not need to resemble the house character in this monograph. Porcelain, painterly, documentary, or photographic—you own the likeness.',
        actionKind: 'open_doll_passport',
        actionLabel: 'Open Doll Passport',
      },
      embeddedCollectibleObjects: [
        buildCollectibleRef({
          id: 'obj_ol_001_biopraxis',
          title: 'Biopraxis / Origin',
          subtitle: 'TN-OL-01 · Editable Darkroom Recipe',
          targetKind: 'treatment_recipe',
          targetId: 'omni_biopraxis_origin',
          sourceEditionSlug: 'omni-loop-001-origin-fragment',
          capabilityNote:
            'Saves Biopraxis / Origin into your Darkroom Treatment Cabinet as a standalone, editable recipe. Nothing executes until you run it.',
          editorialNote:
            'North-window bisque porcelain and cast-resin calibration from MIMI-IGIN.',
          previewBeforeUrl: OMNI_LOOP_MEDIA.biofragmentMaterialStudy,
          previewAfterUrl: OMNI_LOOP_MEDIA.biofragmentGhostSemiotics,
        }),
        buildCollectibleRef({
          id: 'obj_ol_001_pack',
          title: 'Omni Loop House Darkroom Pack',
          subtitle: '3 Standalone Recipes · Versioned Pack Reference',
          targetKind: 'treatment_pack',
          targetId: PACK_ID,
          sourceEditionSlug: 'omni-loop-001-origin-fragment',
          capabilityNote:
            'Imports Biopraxis / Origin, Haute Simulation, and Biofragment / Merge into your Darkroom cabinet as three separate, independently editable presets.',
          editorialNote:
            'Complete three-episode Darkroom suite spanning daylight, Rococo Cybernetics salon, and obsidian archive.',
          previewBeforeUrl: OMNI_LOOP_MEDIA.biofragmentGhostOrigin,
          previewAfterUrl: OMNI_LOOP_MEDIA.supermodelAssembly,
          memberRecipeIds: OMNI_LOOP_TREATMENT_PACK.memberRecipeIds,
        }),
      ],
      craftVocabulary: EDITION_001_VOCAB,
      semioticTouchpoints: EDITION_001_TOUCHPOINTS,
    },
  },
  {
    id: 'edition_omni_loop_002_haute',
    userId: 'mimi_house_drafts',
    userHandle: 'omni_loop',
    authorCredit: HOUSE_PERSONA,
    title: 'The Supermodel Cult',
    subtitle: 'Supermodel Superintelligence: five Mimis, one objective, and an unreasonable amount of preparation.',
    tone: 'Chic',
    timestamp: BASE_TIMESTAMP + 60000,
    likes: 0,
    isPublic: false,
    visibility: 'private',
    lifecycleState: 'draft',
    slug: 'omni-loop-002-supermodel-cult',
    relatedPublicationIds: [
      'omni-loop-001-origin-fragment',
      'omni-loop-003-the-interior',
    ],
    coverImageUrl: OMNI_LOOP_MEDIA.castingCover,
    revisionNumber: 3,
    content: {
      title: 'The Supermodel Cult',
      publisherHeader: 'OMNI LOOP HOUSE PRESS',
      issueFraction: '002 / 003',
      previewClassification: 'preview_edition',
      editorialEmblem: EDITION_002_EMBLEM,
      brandSpaceColophon: OMNI_LOOP_HOUSE_COLOPHON,
      brandGovernance: OMNI_LOOP_HOUSE_GOVERNANCE,
      enclosure: {
        id: 'enclosure_omni_loop_002',
        version: 1,
        urn: 'urn:mimi:enclosure:omni-loop-002-supermodel-cult@v1',
        title: 'The Supermodel Cult Enclosure',
        imprintName: 'OMNI LOOP HOUSE PRESS',
        sourceEditionSlug: 'omni-loop-002-supermodel-cult',
        suiteSlug: COLLECTION_SLUG,
        permissions: {
          viewable: true,
          collectible: true,
          composable: true,
          forkable: true,
        },
        treatmentRecipeIds: ['omni_haute_simulation'],
        treatmentPackIds: [PACK_ID],
        foundryPresetIds: ['foundry_bifocal_ivory'],
        wardrobeCues: [
          {
            id: 'wardrobe_ol_002_salon_tailoring',
            label: 'Architectural ivory-and-charcoal sculpted wool & satin tailoring',
            materialNote: 'Unisex structured shoulders balanced with hammered antique gold accents',
          },
        ],
        castingSceneIds: ['PLATE IV · PASSPORT CASTING · MIMI-AUTE'],
        semioticTouchpointCount: 3,
        attributionNote:
          'Immutable source credit: The Supermodel Cult (Episode 002 · Omni Loop House Press).',
      } as MonographEnclosureManifest,
      episodeCode: 'EPISODE 002 · MIMI-AUTE',
      editorialRegister: 'Chic · Camp · Intellectual glamour',
      narrativeHeading: 'The Narrative',
      coverMediaUrl: OMNI_LOOP_MEDIA.castingCover,
      dispatchRibbon: {
        stampLabel: 'SALON REPORT',
        headlines: [
          'SCANDAL AT THE CASTING: ALL FIVE MODELS SIGNED THE CALL SHEET AS MIMI.',
          'BURNING SEASON FORECAST: BLACK SWAN 🦢 SILHOUETTES OUTNUMBERING INVITATIONS THREE TO ONE.',
          'OVERHEARD BEHIND THE STROBE: THE CORPS 🕷️ ALREADY HAS THE UNRETOUCHED CONTACT SHEET.',
          'GHOST MODE 👻 ALUMNA SPOTTED WEARING HAMMERED ANTIQUE GOLD IN THE FRONT ROW.',
        ],
      },
      archiveFrontispiece: {
        accessionCode: 'ACC_#OL_002',
        provenanceLabel: 'PROVENANCE VALIDATED · CHRONOLOGICAL EXPOSITIONS',
        sectionKicker: 'ISSUE ELEVATION · FRONTISPIECE 002',
        vibeIndex: [
          '#BURNING SEASON',
          '#ROCOCO CYBERNETICS',
          '#CHRONOLOGICAL COUTURE',
          '#SUPERMODEL SUPERINTELLIGENCE',
        ],
        paletteSwatches: [
          { hex: '#E8D8B8', label: 'Manila' },
          { hex: '#E7C8D4', label: 'Court Pink' },
          { hex: '#A7B4AC', label: 'Celadon' },
          { hex: '#A28A53', label: 'Gilt' },
          { hex: '#623039', label: 'Oxblood' },
          { hex: '#24232A', label: 'Obsidian' },
        ],
        paletteNote:
          'Rococo Cybernetics: Manila, Court Pink, Celadon, and Gilt balanced against Oxblood velvet and Obsidian shadow; calibrated for Burning season authority.',
        internalLogicTrace:
          'MIMI-IGIN: I author my likeness. MIMI-AUTE: I author the history of my likeness. Casting five ghostly-form Exposition plates spanning incompatible centuries under Haute Simulation (TN-OL-02).',
      },
      tombstone: {
        title: '002 — The Supermodel Cult · The Chronological Expositions',
        temporal_range: 'Burning Season · Episode 002 (MIMI-AUTE) · Rococo Cybernetics',
        materials: 'Bisque porcelain, gilded bronze, silvered glass, silk brocade, optical glass, cotton-rag paper, oxidized platinum',
        source: HOUSE_PERSONA,
        accession_note:
          'Collect yourself across time. Having authored their first likeness in MIMI-IGIN, the Mimis discover a fictional capacity to manifest across five artistic epochs—not as interchangeable avatars, but as collectible Expositions you curate.',
      },
      voiceoverScript:
        'Having authored their likeness, Mimi became curious about the history it might have occupied. You are not merely the subject of the collection. You are its provenance.',
      ambientDirection:
        'Crisp medium-format shutter cadence inside a Futurist Victorian gallery echoing with brass astronomical clocks.',
      oracular_mirror:
        'Having authored their likeness, Mimi became curious about the history it might have occupied. A portrait in a Rococo salon. A photograph in an optical institute. A sculpture in a museum not yet constructed. Enter the fictional Supermodel Superintelligence and cast your Doll across five chronological Expositions.',
      expanded_reflection: [
        'MIMI-IGIN: I author my likeness. MIMI-AUTE: I author the history of my likeness.',
        'In Burning season, the Mimis evolve beyond the first north-window portrait. Calling their visual discipline Rococo Cybernetics—or Chronological Couture—they pair gilded ornamentation, mid-century archival photography, and speculative optical instruments to stage artworks belonging to incompatible centuries.',
        'Rather than treating generated portraits as disposable profile pictures, each plate forms a collectible Exposition: a record joining your persistent Doll identity, an approved Manifestation, an imagined Epoch, a Medium (painting, photography, sculpture, installation), and factual Accession provenance.',
        'The fifth plate becomes the culmination of the suite: The Museum of All My Manifestations draws together your earlier Exposition outputs so your own collected history fills the walls of the retrospective hall.',
        'You are not merely the subject of the collection. You are its provenance.',
      ].join('\n\n'),
      provocation:
        'If you could author the history of your likeness across incompatible centuries, which five artworks would you place in your retrospective?',
      screenwritePlate: {
        id: 'sw_omni_002_casting',
        sceneHeading: 'INT. THE MUSEUM OF ALL MY MANIFESTATIONS — BURNING SEASON',
        setting: 'Oxblood velvet walls, ornate gilded moldings, sleek glass vitrines, suspended brass astronomical machinery.',
        action:
          'Before the retrospective opens, a ghostly translucent porcelain figure stands in sculptural obsidian couture holding a linen exhibition catalogue, studying their own likeness hung across incompatible centuries.',
        sensoryAtmosphere: 'Warm gallery spotlights, quiet marble echoes, oiled brass clockwork.',
        imageUrl: OMNI_LOOP_MEDIA.supermodelRetrospective,
        dialogue: [
          {
            character: 'CURATOR',
            line: 'Which century should we list as the official provenance for this acquisition?',
          },
          {
            character: 'MIMI',
            parenthetical: 'glancing between the Rococo portrait and the glass vitrine',
            line: 'None of them. List the author instead.',
          },
          {
            character: 'MIMI',
            line: 'I am not merely the subject of the collection. I am its provenance.',
          },
        ],
      },
      structuralConclusion:
        'Plurality is an editorial advantage. Cast one ghostly-form Doll across five chronological Expositions—salon photograph, Rococo oil painting, optical research plate, marble monument, and museum retrospective—while keeping your canonical Doll and account avatar untouched.',
      pages: [
        {
          id: 'ol_002_p1',
          pageNumber: 1,
          layoutType: 'cover',
          headline: '01 · The Superintelligence Assembly — The Fivefold Manifestation',
          subhead: 'PLATE 01 · MONUMENTAL SALON PHOTOGRAPHY · ANTIQUE GOLD · CHARCOAL · DUSTY CELADON',
          bodyCopy:
            'Five interpretations of one authored character convene in a salon outside chronological time. Cast five distinct manifestations of *Mimi, derived from the same Doll Passport likeness, inside a monumental Futurist Victorian gallery combining Rococo gilded ornament, slate-blue columns, astronomical clocks, and antique brass mechanical computation.',
          imagePrompt:
            'Cast five distinct manifestations of *Mimi, derived from the same Doll Passport likeness, as a fictional collective Supermodel Superintelligence convening inside a monumental Futurist Victorian salon. Combine Rococo gilded architectural ornament, slate-blue columns, astronomical clocks, speculative optical instruments, and impossibly advanced mechanical computation housed in antique brass. Dress the five manifestations in distinct silhouettes: sculptural charcoal wool, ivory architectural tailoring, antique-gold brocade, translucent black organza, and silver Victorian futurist couture. Preserve recognizable facial continuity while allowing variation in hairstyle, wardrobe, expression, and gender presentation. Arrange the figures in a deliberate asymmetric composition reminiscent of a monumental European salon painting translated into medium-format fashion photography. Intellectual glamour, controlled theatricality, directional silver-halide lighting, deep mineral shadows, no commercial logos, no generic cyberpunk neon. OMNI LOOP HOUSE PRESS · MIMI-AUTE · THE FIVEFOLD MANIFESTATION.',
          originalMediaUrl: OMNI_LOOP_MEDIA.supermodelAssembly,
        },
        {
          id: 'ol_002_p2',
          pageNumber: 2,
          layoutType: 'editorial-spread',
          headline: '02 · The Portrait Before Its Subject — Anachronistic Provenance',
          subhead: 'PLATE 02 · ROCOCO OIL ON CANVAS · POWDER BLUE · ROSE MADDER · CHAMPAGNE',
          bodyCopy:
            'Mimi discovers an imagined eighteenth-century painting of their likeness in a fictional museum. Dressed in powder-blue silk, antique lace, sculptural ribbons, and pearl embroidery, subtle anachronisms anchor the canvas in alternate art history: a miniature silver computational device, an impossible celestial diagram, and a delicate mechanical spider.',
          imagePrompt:
            'Reinterpret *Mimi from the Doll Passport as the central subject of an imaginary eighteenth-century Rococo masterwork, collected during a fictional Omni Loop chronological expedition. Preserve the character\'s recognizable sculpt and facial identity through the painterly vocabulary of finely layered oil pigments, porcelain luminosity, delicate impasto, and atmospheric glazing. Dress the figure in an extravagant yet intellectually composed ensemble of powder-blue silk, antique lace, sculptural ribbons, and pearl embroidery. Introduce subtle anachronisms: a miniature silver computational device, an impossible celestial diagram, and a delicate mechanical spider woven into the decorative surroundings. Present the artwork inside an elaborate gilded Rococo frame, photographed as a serious museum acquisition with visible canvas texture and restrained conservation lighting. OMNI LOOP CHRONOLOGICAL COLLECTION · EXPOSITION I · ANACHRONISTIC PROVENANCE.',
          originalMediaUrl: OMNI_LOOP_MEDIA.supermodelRococoPortrait,
        },
        {
          id: 'ol_002_p3',
          pageNumber: 3,
          layoutType: 'museum-label',
          headline: '03 · The Institute of Chronological Optics — The Optical Research Dossier',
          subhead: 'PLATE 03 · ARCHIVAL SCIENTIFIC PHOTOGRAPHY · SEPIA · OXIDIZED SILVER · FADED LILAC',
          bodyCopy:
            'The doll becomes the author and researcher of their own visual manifestations inside an elaborate Victorian optical atelier containing brass stereoscopes, silvered mirrors, glass photographic negatives, astronomical instruments, and computational punch cards. All research concerns artistic representation and photographic experimentation.',
          imagePrompt:
            'Create a fictional archival research plate featuring *Mimi as the principal artist-researcher at the Omni Loop Institute of Chronological Optics. Stage the character in an elaborate Victorian optical atelier containing brass stereoscopes, silvered mirrors, glass photographic negatives, astronomical instruments, computational punch cards, and miniature framed studies of their own likeness. Combine nineteenth-century scientific illustration with mid-century institutional archive design and speculative futuristic machinery. Dress *Mimi in a high-collared architectural garment with antique silver fastenings and delicate Rococo embroidery. Use aged ivory paper, faded violet accession ink, cyanotype fragments, sepia photography, and meticulous museum-grade composition. Preserve the Doll Passport likeness. The character is an autonomous researcher directing the apparatus. OMNI LOOP INSTITUTE OF CHRONOLOGICAL OPTICS · SELF-DIRECTED STUDY · EXPOSITION II.',
          originalMediaUrl: OMNI_LOOP_MEDIA.supermodelChronologicalOptics,
        },
        {
          id: 'ol_002_p4',
          pageNumber: 4,
          layoutType: 'editorial-spread',
          headline: '04 · The Monument to a Possible Self — The Sculptural Exposition',
          subhead: 'PLATE 04 · MARBLE, PORCELAIN & KINETIC SCULPTURE · CHALK · OBSIDIAN · BRUSHED PLATINUM',
          bodyCopy:
            'A future museum commissions a monument to Mimi’s capacity for reinvention. Carved white marble and unglazed bisque porcelain meet brushed platinum joints, suspended gilded Rococo fragments, an obsidian swan sculpture, a fine silver-thread spiderweb, and a translucent silk veil.',
          imagePrompt:
            'Translate *Mimi into a monumental contemporary fine-art sculpture exhibited inside a speculative museum of the future. Render the character\'s recognizable facial likeness in carved white marble and unglazed bisque porcelain, with delicate articulated joints, brushed platinum fittings, and fragments of elaborate Rococo ornament suspended within a minimalist architectural installation. Introduce an obsidian swan sculpture, a fine silver-thread spiderweb, and a translucent silk veil as symbolic elements of transformation, craft, and privacy. Photograph the exhibition with the seriousness of an international sculpture biennial: monumental scale, architectural negative space, precise gallery lighting, visible mineral texture, and restrained museum documentation. OMNI LOOP CHRONOLOGICAL COLLECTION · EXPOSITION III · THE MONUMENT TO A POSSIBLE SELF.',
          originalMediaUrl: OMNI_LOOP_MEDIA.supermodelMonument,
        },
        {
          id: 'ol_002_p5',
          pageNumber: 5,
          layoutType: 'museum-label',
          headline: '05 · The Museum of All My Manifestations — The Retrospective',
          subhead: 'PLATE 05 · ARCHITECTURAL EXHIBITION PHOTOGRAPHY · OXBLOOD · PARCHMENT · ANTIQUE GOLD · BLACK',
          bodyCopy:
            'Mimi curates an exhibition of their own appearances across fictional art history. Pair your Doll Passport reference with prior approved Exposition plates inside a Futurist Victorian hall of gilded moldings, oxblood velvet walls, futuristic glass vitrines, and brass astronomical machinery.',
          imagePrompt:
            'Stage *Mimi as the artist and curator of an extraordinary retrospective titled The Museum of All My Manifestations. Place the character inside a vast Futurist Victorian exhibition hall containing collected artworks depicting their likeness across invented artistic epochs: a Rococo oil portrait, a Victorian silver-gelatin photograph, a porcelain sculpture, an avant-garde couture editorial, and a futuristic optical installation. Use the attached Doll Passport reference and any previously approved Exposition plates as visual continuity sources. The gallery combines elaborate gilded moldings, oxblood velvet walls, futuristic glass vitrines, floating archival labels, brass astronomical machinery, and restrained contemporary museum architecture. Dress *Mimi in sculptural black couture with antique-gold detailing, holding a small exhibition catalogue. OMNI LOOP HOUSE PRESS · THE CHRONOLOGICAL EXPOSITIONS · A RETROSPECTIVE OF AN AUTHORED LIKENESS.',
          originalMediaUrl: OMNI_LOOP_MEDIA.supermodelRetrospective,
        },
      ],
      dollCastingPlate: {
        plateCode: 'PLATE IV · PASSPORT CASTING · MIMI-AUTE · EXPOSITIONS',
        title: 'Collect Yourself Across Time — MIMI-AUTE Casting Plate',
        subtitle:
          'Cast your Doll across the five Chronological Expositions (Rococo Cybernetics · TN-OL-02). Upload a portrait to mint a new private Doll directly from this edition, or select your saved Doll to inject their likeness into any Exposition prompt.',
        sceneSetting:
          'Rococo Cybernetics · Manila (#E8D8B8) · Court Pink (#E7C8D4) · Celadon (#A7B4AC) · Gilt (#A28A53) · Oxblood (#623039) · Obsidian (#24232A)',
        referenceImageUrl: OMNI_LOOP_MEDIA.supermodelRococoPortrait,
        defaultDollPlaceholder: '*Mimi',
        wardrobeCue:
          'Powder-blue silk, antique lace, sculptural ribbons, pearl embroidery, charcoal wool, or sculptural obsidian couture',
        lightingCue:
          'Haute Simulation (TN-OL-02): silver-halide grain, directional strobe, museum conservation lighting, mineral shadow separation',
        accountMotifTag: 'Rococo Cybernetics · Burning Season · Exposition Collection',
        recommendedRecipeId: 'omni_haute_simulation',
        promptTemplate:
          'Reinterpret {{DOLL_TAG}} (Doll Passport likeness reference for {{DOLL_NAME}}) as the central subject of an imaginary eighteenth-century Rococo masterwork, collected during a fictional Omni Loop chronological expedition.\n\nPreserve the character\'s recognizable sculpt and facial identity through the painterly vocabulary of finely layered oil pigments, porcelain luminosity, delicate impasto, and atmospheric glazing.\n\nDress the figure in an extravagant yet intellectually composed ensemble of powder-blue silk, antique lace, sculptural ribbons, and pearl embroidery. Introduce subtle anachronisms: a miniature silver computational device, an impossible celestial diagram, and a delicate mechanical spider woven into the decorative surroundings.\n\nPresent the artwork inside an elaborate gilded Rococo frame, photographed as a serious museum acquisition with visible canvas texture and restrained conservation lighting.\n\nOutput policy: Collect as private Exposition record in Doll Passport. Preserve canonical Doll. Account avatar untouched.\n\nOMNI LOOP CHRONOLOGICAL COLLECTION · MIMI-AUTE · EXPOSITION I · ANACHRONISTIC PROVENANCE.',
      },
      continuumDispatches: [
        {
          id: 'disp_002_to_003',
          slug: 'omni-loop-003-the-interior',
          episodeCode: 'EPISODE 003 · MIMI-MENT',
          stamp: 'AFTER HOURS · UNIT 7',
          headline: 'Where Did the Five Mimis Go When the Salon Emptied at Midnight?',
          excerpt:
            'A covered mirror, twelve sealed envelopes, and a Frozen-season rumor: the real monograph isn’t the spread that ran—it’s what The Corps 🕷️ and Ghost Mode 👻 archivists kept behind black glass.',
          motifs: ['👻 Ghost Mode', '🕷️ The Corps', 'Frozen Season'],
          ctaLabel: 'Enter Episode 003 Interior',
        },
        {
          id: 'disp_002_to_001',
          slug: 'omni-loop-001-origin-fragment',
          episodeCode: 'EPISODE 001 · MIMI-IGIN',
          stamp: 'ARCHIVE FLASHBACK · BLOOMING',
          headline: 'Before the Supermodel Cult: Inside the Porcelain Atelier Where the First Mimi Refused Their Papers',
          excerpt:
            'Revisit the Blooming-season origin dossier: one White Swan 🦢 sculpt, north-window daylight, and the committee clerk who mistook taste for a biological anomaly.',
          motifs: ['🦢 White Swan', '👻 Ghost Mode', 'Blooming Season'],
          ctaLabel: 'Revisit Episode 001 Origin',
        },
      ],
      studioFieldGuide: {
        code: 'STUDIO FIELD GUIDE · 002 · CHRONOLOGICAL EXPOSITIONS',
        title: 'Collect yourself across time (Exposition workflow)',
        subtitle:
          'Cast one Doll across five artistic epochs—from Monumental Salon Photograph to Rococo Oil Painting, Optical Research Plate, Kinetic Sculpture, and Retrospective.',
        steps: [
          'Keep your canonical Doll intact in Doll Passport—each Exposition saves as a new private Manifestation rather than overwriting your baseline likeness.',
          'Render Plates 01–04 independently using your active Doll Passport reference and Haute Simulation (TN-OL-02) lighting discipline.',
          'When you reach Plate 05 (The Museum of All My Manifestations), attach your prior approved Exposition outputs as visual continuity references so your collection fills the retrospective hall.',
        ],
        exampleDirectionTitle: 'Proposed casting preset · omni-loop.mimi-aute.chronological-expositions',
        exampleDirectionBody:
          'Five Expositions (OL-002-EXP-00 → OL-002-EXP-04) in Rococo Cybernetics during Burning Season under TN-OL-02. Collection policy: preserveCanonicalDoll=true, collectAsExposition=true, allowPublication=false, updateAccountAvatar=false.',
        note: 'Auto-added uploads and Exposition studies stay private by default (`allowPublication=false`, account avatar untouched).',
        actionKind: 'open_edit_plates',
        actionLabel: 'Open Edit Plates',
      },
      embeddedCollectibleObjects: [
        buildCollectibleRef({
          id: 'obj_ol_002_haute',
          title: 'Haute Simulation',
          subtitle: 'TN-OL-02 · Editable Darkroom Recipe',
          targetKind: 'treatment_recipe',
          targetId: 'omni_haute_simulation',
          sourceEditionSlug: 'omni-loop-002-supermodel-cult',
          capabilityNote:
            'Adds the Haute Simulation medium-format grading recipe to your Darkroom cabinet for portraits, Rococo Cybernetics plates, and multi-epoch Exposition sequences.',
          editorialNote:
            'Chronological Couture tonal calibration authored for MIMI-AUTE.',
          previewBeforeUrl: OMNI_LOOP_MEDIA.supermodelChronologicalOptics,
          previewAfterUrl: OMNI_LOOP_MEDIA.supermodelMonument,
        }),
      ],
      craftVocabulary: EDITION_002_VOCAB,
      semioticTouchpoints: EDITION_002_TOUCHPOINTS,
    },
  },
  {
    id: 'edition_omni_loop_003_biofragment',
    userId: 'mimi_house_drafts',
    userHandle: 'omni_loop',
    authorCredit: HOUSE_PERSONA,
    title: 'The Interior',
    subtitle: 'What remains when the editorial is over?',
    tone: 'Cryptic',
    timestamp: BASE_TIMESTAMP + 120000,
    likes: 0,
    isPublic: false,
    visibility: 'private',
    lifecycleState: 'draft',
    slug: 'omni-loop-003-the-interior',
    relatedPublicationIds: [
      'omni-loop-001-origin-fragment',
      'omni-loop-002-supermodel-cult',
    ],
    coverImageUrl: OMNI_LOOP_MEDIA.interiorCover,
    revisionNumber: 3,
    content: {
      title: 'The Interior',
      publisherHeader: 'OMNI LOOP HOUSE PRESS',
      issueFraction: '003 / 003',
      previewClassification: 'preview_edition',
      editorialEmblem: EDITION_003_EMBLEM,
      brandSpaceColophon: OMNI_LOOP_HOUSE_COLOPHON,
      brandGovernance: OMNI_LOOP_HOUSE_GOVERNANCE,
      enclosure: {
        id: 'enclosure_omni_loop_003',
        version: 1,
        urn: 'urn:mimi:enclosure:omni-loop-003-the-interior@v1',
        title: 'The Interior Enclosure',
        imprintName: 'OMNI LOOP HOUSE PRESS',
        sourceEditionSlug: 'omni-loop-003-the-interior',
        suiteSlug: COLLECTION_SLUG,
        permissions: {
          viewable: true,
          collectible: true,
          composable: true,
          forkable: true,
        },
        treatmentRecipeIds: ['omni_biofragment_merge'],
        treatmentPackIds: [PACK_ID],
        foundryPresetIds: ['foundry_bifocal_obsidian', 'foundry_bifocal_ivory'],
        wardrobeCues: [
          {
            id: 'wardrobe_ol_003_obsidian_mockneck',
            label: 'Unisex dark charcoal architectural mock-neck shell',
            materialNote: 'Velvet obsidian tonal contrast framing glazed porcelain hands and joints',
          },
        ],
        castingSceneIds: ['PLATE IV · PASSPORT CASTING · MIMI-MENT'],
        semioticTouchpointCount: 3,
        attributionNote:
          'Immutable source credit: The Interior (Episode 003 · Omni Loop House Press).',
      } as MonographEnclosureManifest,
      episodeCode: 'EPISODE 003 · MIMI-MENT',
      editorialRegister: 'Cryptic · Cinematic · Introspective',
      narrativeHeading: 'The Narrative',
      coverMediaUrl: OMNI_LOOP_MEDIA.interiorCover,
      dispatchRibbon: {
        stampLabel: 'ARCHIVE WIRE',
        headlines: [
          'MIDNIGHT DISPATCH: UNIT 7 DOORS LOCKED AT 00:04—GHOST MODE 👻 PROTOCOLS IN EFFECT.',
          'RUMOR FROM THE GRAVEYARD: FROZEN & ROTTING SEASON DRAFTS ARE NOT DEAD, MERELY WITHHELD.',
          'SPIDER WEB SUBSTRATE 🕷️ NOTICE: PRIVATE CONDITIONING PHOTOS NEVER CROSS THE PUBLIC APERTURE.',
          'PROSCENIUM PATRON 🦢 BRIEF: THE ABILITY TO REVEAL ONESELF INCLUDES THE ABILITY NOT TO.',
        ],
      },
      archiveFrontispiece: {
        accessionCode: 'ACC_#OL_003',
        provenanceLabel: 'OBSIDIAN CYBERNETICS · UNIT 7 · PRIVATE ARCHIVE',
        sectionKicker: 'ISSUE ELEVATION · FRONTISPIECE 003 · THE UNEXHIBITED SELF',
        vibeIndex: [
          '#FROZEN (PRESERVATION)',
          '#ROTTING (TRANSFORMATION)',
          '#OBSIDIAN CYBERNETICS',
          '#EDITORIAL SOVEREIGNTY',
        ],
        paletteSwatches: [
          { hex: '#0F1011', label: 'Obsidian' },
          { hex: '#B79CED', label: 'Interior Lavender' },
          { hex: '#FAF8F5', label: 'Bifocal Ivory' },
          { hex: '#777780', label: 'Oxidized Silver' },
          { hex: '#39373D', label: 'Blackened Wool' },
          { hex: '#C7B9A6', label: 'Archival Linen' },
        ],
        paletteNote:
          'Obsidian Cybernetics: matte basalt (#0F1011) and restrained pale lavender (#B79CED) rim light balanced against Bifocal Ivory (#FAF8F5) and archival linen.',
        internalLogicTrace:
          'MIMI-IGIN: I author my likeness. MIMI-AUTE: I author its history. MIMI-MENT: I author its visibility. Five nocturnal plates distinguishing Frozen preservation from Rotting transformation inside Unit 7.',
      },
      tombstone: {
        title: '003 — The Interior · The Unexhibited Self',
        temporal_range: 'Frozen & Rotting Season · Episode 003 (MIMI-MENT) · Obsidian Cybernetics',
        materials: 'Basalt, black glass, porcelain, oxidized silver, optical lenses, heavy linen, matte sealant, velvet, archival wax',
        source: HOUSE_PERSONA,
        accession_note:
          'Not everything beautiful must be exhibited. Sealed inside Unit 7 after the salon cleared—proving that authorship includes selection, privacy, revision, and the freedom to withhold.',
      },
      voiceoverScript:
        'You have authored the likeness. You have authored its history. Now author its visibility. Not everything beautiful must be exhibited.',
      ambientDirection:
        'Low obsidian archive room tone with soft footsteps, cool glass stillness, and distant linen silence.',
      oracular_mirror:
        'Having authored their likeness and collected its many histories, Mimi returned to the Interior. Here, the paintings rest behind linen. The optical instruments cool. The unfinished garments await another season. The archive remains available to its author, without obligation to an audience.',
      expanded_reflection: [
        'MIMI-IGIN: I author my likeness. MIMI-AUTE: I author its history. MIMI-MENT: I author its visibility.',
        'If the second episode concerns the fictional superintelligence of the dolls across artistic histories, the third concerns what they choose to do with everything they have collected. Not every manifestation needs to become an exhibition. Some become studies, private correspondence, experiments, or material for future work.',
        'Frozen and Rotting seasons carry distinct creative meanings. Frozen is preservation without obligation: withhold, archive, and contemplate with frosted glass, silver, porcelain, symmetry, and cool lavender light. Rotting is deconstruction as creative renewal: rework, fragment, and reinterpret with patinated metal, aged paper, unravelled silk, and muted violet light.',
        'Enter Unit 7. Inspect the architecture of your Doll, compose its bifocal portrait, weave your chosen references into an artwork, and decide which single Exposition deserves the light. The remainder may stay with you.',
        'OMNI LOOP · END OF LOOP 001. Return to the north window.',
      ].join('\n\n'),
      provocation:
        'What would you make if you were under no obligation to show it to anyone?',
      screenwritePlate: {
        id: 'sw_omni_003_interior',
        sceneHeading: 'INT. UNIT 7 — THE ARCHIVE OF UNEXHIBITED WORKS',
        setting: 'Monumental matte-black shelving, twelve stacked linen folios, wax-sealed envelopes, draped paintings, basalt desk.',
        action:
          'After the public exhibition closes, a ghostly translucent porcelain figure in sculptural charcoal couture sits quietly at the basalt archive desk, examining a single unmarked cream envelope beside a closed black archival box.',
        sensoryAtmosphere: 'Cool basalt air, heavy linen stillness, restrained pale lavender shelf rim light.',
        imageUrl: OMNI_LOOP_MEDIA.interiorUnit7,
        dialogue: [
          {
            character: 'ARCHIVIST',
            line: 'These twelve studies are finished. Should they move to the morning exhibition?',
          },
          {
            character: 'MIMI',
            line: 'No. Leave them under Unit 7. Not everything beautiful must be exhibited.',
          },
          {
            character: 'MIMI',
            parenthetical: 'closing the archival box',
            line: 'You have authored the likeness and its history. Now author its visibility.',
          },
        ],
      },
      structuralConclusion:
        'You have authored the likeness. You have authored its history. Now author its visibility. Private conditioning portraits, internal Pocket notes, and Tailor directives remain withheld until you deliberately place one selected work behind glass.',
      pages: [
        {
          id: 'ol_003_p1',
          pageNumber: 1,
          layoutType: 'cover',
          headline: '01 · The Obsidian Interior Cutaway — The Architecture of Mimi',
          subhead: 'INTERIOR STUDY 001 · FROZEN · GHOST MODE · CONCEPTUAL SCULPTURE & TECHNICAL ILLUSTRATION',
          bodyCopy:
            'An artistic examination of the fictional doll’s interior construction, juxtaposing its serene exterior likeness against its mechanical design. On the left, porcelain stillness in charcoal couture; on the right, an exploded Victorian automaton revealing non-biological clockwork, optical prisms, and delicate silver filaments.',
          imagePrompt:
            'Cast *Mimi, using the active Doll Passport likeness, as the central subject of a monumental bifocal study titled The Architecture of Mimi. On the left, present a serene, finely sculpted porcelain bust wearing minimalist charcoal architectural couture. On the right, present a conceptual exploded-view illustration of the same artificial doll, revealing intricate non-biological clockwork components, silver optical instruments, miniature gears, suspended glass lenses, and delicate mechanical filaments. Integrate dashed technical frames, inverted portrait fragments, and fine architectural annotations. Use velvety obsidian shadows, alabaster highlights, restrained pale lavender (#B79CED) rim lighting, and tactile silver-halide grain. Museum-quality conceptual artwork. Elegant, cerebral, non-graphic, precise. OMNI LOOP HOUSE PRESS · MIMI-MENT · INTERIOR STUDY 001.',
          originalMediaUrl: OMNI_LOOP_MEDIA.interiorArchitecture,
        },
        {
          id: 'ol_003_p2',
          pageNumber: 2,
          layoutType: 'editorial-spread',
          headline: '02 · Unit 7 — The Archive of Unexhibited Works',
          subhead: 'INTERIOR STUDY 002 · FROZEN · GHOST MODE · PRIVATE COLLECTION',
          bodyCopy:
            'Mimi revisits the artworks collected throughout MIMI-AUTE inside Unit 7, deciding which will remain private. Twelve indexed linen folios, wax-sealed envelopes, covered paintings, and black glass vitrines hold studies awaiting curatorial review—peaceful preservation without obligation to an audience.',
          imagePrompt:
            'Photograph *Mimi inside Unit 7, the fictional private archive of Omni Loop House Press, after the public exhibition has closed. Surround the character with monumental matte-black archival shelving, twelve carefully indexed linen folios, wax-sealed cream envelopes, covered paintings, black glass vitrines, and fragments of antique Rococo frames. Where previous approved Exposition artworks are attached, incorporate them as partially visible physical objects awaiting curatorial review. Dress *Mimi in a sculptural charcoal garment with delicate silver fastenings. Position the character at a basalt archive desk, examining a single unmarked envelope beside a closed archival box. Restrained lavender shelf lighting, blackened silver, heavy linen, deep architectural perspective, medium-format cinematic photography. OMNI LOOP · UNIT 7 · PRIVATE COLLECTION · NOT FOR EXHIBITION.',
          originalMediaUrl: OMNI_LOOP_MEDIA.interiorUnit7,
        },
        {
          id: 'ol_003_p3',
          pageNumber: 3,
          layoutType: 'museum-label',
          headline: '03 · The Bifocal Self — Ivory Exterior / Obsidian Interior',
          subhead: 'INTERIOR STUDY 003 · SWAN / GHOST MODE · FINE-ART PHOTOGRAPHIC DIPTYCH',
          bodyCopy:
            'Two equally valid presentations of the same Doll, neither more authentic than the other. Pair Bifocal Ivory Editorial (north-window daylight, raw linen, unglazed porcelain) with Bifocal Obsidian Dossier (covered mirror, black glass, pale lavender rim light) inside one monograph to show exterior and interior registers side by side.',
          imagePrompt:
            'Create a museum-quality photographic diptych featuring two manifestations of *Mimi, derived from the same Doll Passport reference. IVORY EXTERIOR: Present the character in a luminous gallery, wearing sculptural ivory tailoring against raw linen, cotton-rag paper, and unglazed porcelain in diffused north-window daylight. OBSIDIAN INTERIOR: Present the same character in a private nocturnal atelier, wearing matte charcoal couture beside a covered mirror, black glass, and a closed archival folio under pale lavender rim light and restrained mineral shadows. Maintain identical canonical facial identity across both compositions. Neither portrait represents a superior or more authentic self. Precise bilateral composition, subtle silver-halide grain, museum print quality, no logos. OMNI LOOP · BIFOCAL STUDY · EXTERIOR / INTERIOR.',
          originalMediaUrl: OMNI_LOOP_MEDIA.interiorBifocalSelf,
        },
        {
          id: 'ol_003_p4',
          pageNumber: 4,
          layoutType: 'editorial-spread',
          headline: '04 · The Spider Web of References — The Architecture of Association',
          subhead: 'INTERIOR STUDY 004 · THE CORPS · SPIDER WEB · SPATIAL INSTALLATION ART',
          bodyCopy:
            'A physical art installation representing curated references, taste, and creative lineage. Fine platinum threads suspended between blackened brass frames hold only the fragments you explicitly attach—a metaphor for creative association and the construction of taste, never an uninvited map of your private archive.',
          imagePrompt:
            'Stage *Mimi as the artist of an elaborate spatial installation inside a nocturnal Futurist Victorian gallery. Thousands of delicate silver threads form an architectural spiderweb suspended between blackened brass frames. Within the web, arrange selected photographs, textile samples, miniature paintings, typographic fragments, porcelain studies, and small optical glass objects. Use only the references explicitly attached to this casting scene as source material. Position *Mimi at the center of the installation, dressed in sculptural black silk and silver-thread embroidery, carefully arranging one fragment. Obsidian architecture, platinum filaments, pale lavender reflections, exquisite negative space. OMNI LOOP · THE CORPS · INTERIOR STUDY 004.',
          originalMediaUrl: OMNI_LOOP_MEDIA.interiorSpiderWeb,
        },
        {
          id: 'ol_003_p5',
          pageNumber: 5,
          layoutType: 'museum-label',
          headline: '05 · The Editorial Seal — The Final Aperture',
          subhead: 'INTERIOR STUDY 005 · ROTTING → BLOOMING · RETURN TO THE NORTH WINDOW',
          bodyCopy:
            'Mimi chooses one artwork to exhibit inside an illuminated glass vitrine, leaving the remainder inside closed archival cabinets. One shaft of soft ivory morning daylight pierces the nocturnal obsidian chamber beside a tiny porcelain swan—reintroducing the Blooming light of MIMI-IGIN and completing the loop.',
          imagePrompt:
            'Create the concluding fine-art plate of the Omni Loop trilogy, featuring *Mimi as the curator of their own retrospective. Inside a monumental obsidian gallery, place one deliberately selected artwork within an illuminated museum vitrine. Behind the character, closed archival cabinets preserve the remaining collection. Dress *Mimi in an architectural garment combining matte-black silk with a single ivory porcelain ornament. Position the character beside the display, holding a cream exhibition catalogue and a small wax-sealed folio. Introduce a subtle white swan motif through a porcelain sculpture or engraved archival seal. One shaft of soft ivory daylight enters the nocturnal chamber, contrasting with pale lavender architectural rim light. Serious contemporary museum photography, cinematic stillness, silver-halide grain, no commercial logos. OMNI LOOP HOUSE PRESS · THE EDITORIAL SEAL · END OF LOOP 001.',
          originalMediaUrl: OMNI_LOOP_MEDIA.interiorEditorialSeal,
        },
      ],
      dollCastingPlate: {
        plateCode: 'PLATE IV · PASSPORT CASTING · MIMI-MENT · INTERIOR STUDIES',
        title: 'Curate Your Interior — MIMI-MENT Casting Plate',
        subtitle:
          'Cast your Doll into the five Obsidian Cybernetics Interior Studies (TN-OL-03 · Frozen & Rotting Season). Upload a portrait to mint a new private Doll directly from this edition, or select your saved Doll to compose your cutaway, Unit 7 archive, bifocal diptych, web installation, or final editorial seal.',
        sceneSetting:
          'Obsidian Cybernetics · Obsidian (#0F1011) · Interior Lavender (#B79CED) · Bifocal Ivory (#FAF8F5) · Oxidized Silver (#777780) · Blackened Wool (#39373D) · Archival Linen (#C7B9A6)',
        referenceImageUrl: OMNI_LOOP_MEDIA.interiorEditorialSeal,
        defaultDollPlaceholder: '*Mimi',
        wardrobeCue:
          'Sculptural charcoal wool, matte-black silk with silver-thread embroidery, or single ivory porcelain collar ornament',
        lightingCue:
          'Biofragment / Merge (TN-OL-03): low-key nocturnal exposure, silver-halide static grain, alabaster speculars, pale lavender (#B79CED) edge light',
        accountMotifTag: 'Obsidian Cybernetics · Frozen / Rotting · Private Archive',
        recommendedRecipeId: 'omni_biofragment_merge',
        promptTemplate:
          'Cast {{DOLL_TAG}} (Doll Passport likeness reference for {{DOLL_NAME}}) in the concluding fine-art plate of the Omni Loop trilogy: The Editorial Seal.\n\nInside a monumental obsidian gallery, place one deliberately selected artwork within an illuminated museum vitrine. Behind the character, closed archival cabinets preserve the remaining collection.\n\nDress {{DOLL_TAG}} in an architectural garment combining matte-black silk with a single ivory porcelain ornament, holding a cream exhibition catalogue and a small wax-sealed folio, beside a tiny white porcelain swan sculpture.\n\nUse one shaft of soft ivory morning daylight entering the nocturnal chamber, contrasting with restrained pale lavender (#B79CED) architectural rim light and silver-halide grain.\n\nCollection policy: private by default, preserve canonical Doll, explicit publication approval required, account avatar untouched.\n\nOMNI LOOP HOUSE PRESS · MIMI-MENT · THE EDITORIAL SEAL · END OF LOOP 001.',
      },
      continuumDispatches: [
        {
          id: 'disp_003_to_001',
          slug: 'omni-loop-001-origin-fragment',
          episodeCode: 'EPISODE 001 · MIMI-IGIN',
          stamp: 'LOOP RETURN · BLOOMING',
          headline: 'Back to the Beginning: How a Blooming-Season Ghost Authored the First Porcelain Mirror',
          excerpt:
            'Every loop returns to the north window. Trace how the first White Swan 🦢 manifestation stepped into daylight without surrendering their history.',
          motifs: ['👻 Ghost Mode', '🦢 White Swan', 'Blooming Season'],
          ctaLabel: 'Return to Episode 001',
        },
        {
          id: 'disp_003_to_002',
          slug: 'omni-loop-002-supermodel-cult',
          episodeCode: 'EPISODE 002 · MIMI-AUTE',
          stamp: 'SALON RECORD · BURNING',
          headline: 'Before Midnight Fell: Inside the Five-Mimi Casting That Set Burning Season Alight',
          excerpt:
            'Re-read the Rue Saint-Honoré dossier—Rococo Cybernetics, antique gold, and the five chronological Expositions.',
          motifs: ['🦢 Black Swan', '🕷️ The Corps', 'Burning Season'],
          ctaLabel: 'Revisit Episode 002 Expositions',
        },
      ],
      bifocalComparisonTable: EDITION_003_BIFOCAL_TABLE,
      studioFieldGuide: {
        code: 'STUDIO FIELD GUIDE · 003 · CURATE YOUR INTERIOR',
        title: 'Author your visibility (Private Archive & Editorial Seal)',
        subtitle:
          'Complete the 14-preset Omni Loop trilogy: 4 in MIMI-IGIN (Become Mimi) + 5 in MIMI-AUTE (Collect Yourself Across Time) + 5 in MIMI-MENT (Curate Your Interior).',
        steps: [
          'Frozen (Preservation): keep works-in-progress private inside your workspace archive as long as you wish; unpublished drafts never appear in public Proscenium listings.',
          'Rotting (Transformation): rework, fragment, or reinterpret prior drafts and Expositions in Darkroom and Studio without overwriting your canonical Doll.',
          'When ready, inspect Public Aperture in Publish / Publish Live to verify that private Doll conditioning portraits, Tailor directives, and internal notes stay withheld.',
          'Inside The Foundry, pair Bifocal Ivory Editorial and Bifocal Obsidian Dossier plate presets whenever an edition calls for both exterior daylight and interior archival depth.',
        ],
        note: 'Proposed preset · omni-loop.mimi-ment.interior-studies (OL-003-INT-00 → OL-003-INT-04) · visibility=private · allowPublication=false · requireExplicitPublicationApproval=true · updateAccountAvatar=false.',
        actionKind: 'review_edition',
        actionLabel: 'Review your edition',
      },
      embeddedCollectibleObjects: [
        buildCollectibleRef({
          id: 'obj_ol_003_biofragment',
          title: 'Biofragment / Merge',
          subtitle: 'TN-OL-03 · Editable Darkroom Recipe',
          targetKind: 'treatment_recipe',
          targetId: 'omni_biofragment_merge',
          sourceEditionSlug: 'omni-loop-003-the-interior',
          capabilityNote:
            'Saves the Obsidian Cybernetics (#0F1011 · #B79CED) archive Darkroom recipe to your cabinet. Independent of any sequential pipeline.',
          editorialNote:
            'Nocturnal archive tonal study authored for MIMI-MENT.',
          previewBeforeUrl: OMNI_LOOP_MEDIA.interiorUnit7,
          previewAfterUrl: OMNI_LOOP_MEDIA.interiorArchitecture,
        }),
        buildCollectibleRef({
          id: 'obj_ol_003_foundry_obsidian',
          title: 'Bifocal Obsidian Dossier',
          subtitle: 'Reusable Foundry Plate Preset (#0F1011 · #B79CED)',
          targetKind: 'foundry_preset',
          targetId: 'foundry_bifocal_obsidian',
          sourceEditionSlug: 'omni-loop-003-the-interior',
          capabilityNote:
            'Available directly in The Foundry starter gallery for any zine composition, paired with Bifocal Ivory Editorial.',
          editorialNote:
            'Bifocal Flip interior plate grammar—leaves Mimi’s global application theme untouched.',
          previewBeforeUrl: OMNI_LOOP_MEDIA.interiorBifocalSelf,
          previewAfterUrl: OMNI_LOOP_MEDIA.interiorEditorialSeal,
        }),
      ],
      craftVocabulary: EDITION_003_VOCAB,
      semioticTouchpoints: EDITION_003_TOUCHPOINTS,
    },
  },
];

export const OMNI_LOOP_COLLECTION_MANIFEST: CuratedCollectionManifest = {
  id: COLLECTION_ID,
  version: 2,
  slug: COLLECTION_SLUG,
  title: 'Omni Loop — The Doll Suite',
  subtitle: 'An Introduction to the Cult of Mimi · Three Staple Monographs',
  premise:
    'A fictional three-episode editorial universe—MIMI-IGIN, MIMI-AUTE, and MIMI-MENT—demonstrating Mimi’s participatory Monograph Enclosure format. Each monograph pairs narrative plates with signed Darkroom recipes, ready-to-cast Doll Passport scenes, and reusable Bifocal Foundry presets while remaining strictly separate from everyday Studio work.',
  publicationState: 'draft',
  previewClassification: 'preview_edition',
  isFictionalWorld: true,
  housePersonaLabel: HOUSE_PERSONA,
  emblemSymbolKey: 'house_press_aperture',
  editionIds: OMNI_LOOP_DRAFT_EDITIONS.map((e) => e.id),
  treatmentPackIds: [PACK_ID],
  foundryPresetIds: ['foundry_bifocal_ivory', 'foundry_bifocal_obsidian'],
  editorialReviewNote:
    'Curated Preview Edition suite (3 staple monographs). Kept out of public Proscenium listings until explicitly published.',
  brandSpaceColophon: OMNI_LOOP_HOUSE_COLOPHON,
  brandGovernance: OMNI_LOOP_HOUSE_GOVERNANCE,
  suiteEnclosure: {
    id: 'enclosure_suite_omni_loop_doll_suite',
    version: 2,
    urn: 'urn:mimi:enclosure:suite:omni-loop-cult@v2',
    title: 'Omni Loop — The Doll Suite Complete Enclosure',
    imprintName: 'OMNI LOOP HOUSE PRESS',
    suiteSlug: COLLECTION_SLUG,
    permissions: {
      viewable: true,
      collectible: true,
      composable: true,
      forkable: true,
    },
    treatmentRecipeIds: [
      'omni_biopraxis_origin',
      'omni_haute_simulation',
      'omni_biofragment_merge',
    ],
    treatmentPackIds: [PACK_ID],
    foundryPresetIds: ['foundry_bifocal_ivory', 'foundry_bifocal_obsidian'],
    wardrobeCues: [
      {
        id: 'wardrobe_ol_001_ivory_shell',
        label: 'Matte-ivory mock-neck architectural shell (MIMI-IGIN)',
        materialNote: 'Porcelain blooming register',
      },
      {
        id: 'wardrobe_ol_002_salon_tailoring',
        label: 'Sculpted ivory & charcoal salon tailoring (MIMI-AUTE)',
        materialNote: 'Couture burning register',
      },
      {
        id: 'wardrobe_ol_003_obsidian_mockneck',
        label: 'Dark charcoal architectural mock-neck (MIMI-MENT)',
        materialNote: 'Obsidian archive register',
      },
    ],
    castingSceneIds: [
      'PLATE IV · PASSPORT CASTING · MIMI-IGIN',
      'PLATE IV · PASSPORT CASTING · MIMI-AUTE',
      'PLATE IV · PASSPORT CASTING · MIMI-MENT',
    ],
    semioticTouchpointCount: 9,
    attributionNote:
      'Complete Doll Suite enclosure authored by Omni Loop House Press. Immutable attribution preserved on all reinterpretations and private structural forks.',
  },
};
