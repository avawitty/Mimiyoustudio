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
  originCover: '/assets/aistudio/4A78D509-69A7-4EE5-917C-D5980930A5DE_06d90e3a.jpg',
  castingCover: '/assets/aistudio/Neutral_Modern_Quotes_Your_Story__1080_x_1080_px__-_1_135e666b.png',
  interiorCover: '/assets/aistudio/Neutral_Modern_Quotes_Your_Story__1080_x_1080_px__-_2_0232445c.png',
  chromaticBlueprint: '/assets/aistudio/Neutral_Modern_Quotes_Your_Story__1080_x_1080_px__-_4_90ee25c6.png',
  patentCollage: '/assets/aistudio/IMG_2114_b4d8db32.JPG',
  mosaicDoll: '/assets/aistudio/IMG_5265_476ff8e0.JPG',
  roseDecaySheet: '/assets/aistudio/IMG_7937_dd06f2a1.png',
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
    previewBeforeUrl: OMNI_LOOP_MEDIA.originCover,
    previewAfterUrl: OMNI_LOOP_MEDIA.originCover,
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
      'Plate TN-OL-02 — directional salon lighting developed for The Supermodel Cult.',
    semioticTags: ['medium-format', 'studio-lighting', 'monograph', 'silver-grain'],
    previewBeforeUrl: OMNI_LOOP_MEDIA.castingCover,
    previewAfterUrl: OMNI_LOOP_MEDIA.castingCover,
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
      'Plate TN-OL-03 — nocturnal interior plate documented in The Interior.',
    semioticTags: ['obsidian', 'lavender-accent', 'archive', 'interior'],
    previewBeforeUrl: OMNI_LOOP_MEDIA.interiorCover,
    previewAfterUrl: OMNI_LOOP_MEDIA.interiorCover,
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
    imageUrl: OMNI_LOOP_MEDIA.originCover,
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
    imageUrl: OMNI_LOOP_MEDIA.castingCover,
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
    imageUrl: OMNI_LOOP_MEDIA.interiorCover,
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
        provenanceLabel: 'PROVENANCE VALIDATED · GHOST MODE 👻 SAFE',
        sectionKicker: 'ISSUE ELEVATION · FRONTISPIECE 001',
        vibeIndex: [
          '#BLOOMING SEASON',
          '#GHOST MODE ATELIER 👻',
          '#WHITE SWAN POISE 🦢',
          '#PORCELAIN PROVENANCE',
        ],
        paletteSwatches: [
          { hex: '#F4EFE6', label: 'Bisque Ivory' },
          { hex: '#D9CFC1', label: 'Plaster Mold' },
          { hex: '#3A2A22', label: 'Espresso Bob' },
          { hex: '#6F777E', label: 'Glass Grey' },
        ],
        paletteNote:
          'North-window limestone chalk against matte espresso shadow; calibrated for Blooming season clarity.',
        internalLogicTrace:
          'Cataloging subject arrival during Blooming season under local Ghost Mode 👻 privacy. Distinguishing inherited taste from biographical obligation before opening the Doll Passport.',
      },
      tombstone: {
        title: '001 — The Biofragment Merge',
        temporal_range: 'Blooming Season · Episode 001 (MIMI-IGIN)',
        materials: 'Bisque porcelain, cast resin, north-window daylight, silk ribbon',
        source: HOUSE_PERSONA,
        accession_note:
          'Acquired during a quiet Blooming morning in Ghost Mode 👻. Documents the precise moment a single consciousness authors a porcelain double without asking permission from lineage or The Corps 🕷️.',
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
        imageUrl: OMNI_LOOP_MEDIA.originCover,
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
        'Mimi begins as an authored likeness rather than an obligation. Keep them close to your own image, sculptural and gender-ambiguous, or cast out of pure taste—your Doll Passport holds every revision without touching your account profile.',
      pages: [
        {
          id: 'ol_001_p1',
          pageNumber: 1,
          layoutType: 'cover',
          headline: 'The First Manifestation — Reigning in Silence',
          subhead: 'PLATE I · BISQUE PORCELAIN · CAST RESIN · NORTH-WINDOW DAYLIGHT',
          bodyCopy:
            'In the quiet atelier before anyone arrives to assign a biography, light meets unglazed bisque porcelain and holds still. Every element on the worktable—plaster molds, silk ribbon, cotton rag sheets—records a decision about surface and proportion before a single word is spoken.',
          imagePrompt:
            'Museum editorial portrait of a serene porcelain-sculpted figure with espresso bob and grey eyes in a north-window Parisian atelier.',
          originalMediaUrl: OMNI_LOOP_MEDIA.originCover,
        },
        {
          id: 'ol_001_p2',
          pageNumber: 2,
          layoutType: 'editorial-spread',
          headline: 'Biopraxis / Origin — The material intelligence of becoming',
          subhead: 'PLATE II · MATERIAL CHEMISTRY & DARKROOM DISCIPLINE',
          bodyCopy:
            'In doll-making, resin translucency and matte bisque luminance determine whether a figure reads as mere novelty or museum sculpture. Inside Mimi’s Darkroom, Biopraxis / Origin translates that material sensibility into an editable optical recipe—highlight roll-off, mineral shadow depth, and fine grain you control slider by slider before rendering.',
          imagePrompt:
            'Architectural daylight study of unglazed bisque porcelain fragments and soft north-window linen shadows.',
        },
        {
          id: 'ol_001_p3',
          pageNumber: 3,
          layoutType: 'museum-label',
          headline: 'The Doll Passport — An identity with room for revisions',
          subhead: 'PLATE III · MANIFESTATIONS & FACTUAL PROVENANCE',
          bodyCopy:
            'A Mimi is never trapped in their first photograph. Your Doll Passport keeps a durable subject record where multiple approved visual manifestations—across any silhouette, mood, or gender expression—can coexist, each stamped with the factual Darkroom recipe that produced it while your personal account avatar stays completely unchanged.',
          imagePrompt:
            'Minimal cotton rag archival passport leaf stamped with subtle geometric registration marks.',
        },
      ],
      dollCastingPlate: {
        plateCode: 'PLATE IV · PASSPORT CASTING · MIMI-IGIN',
        title: 'Draft Your Mimi Field Spec Sheet',
        subtitle:
          'Buildable archival Field Spec Dossier prompt pre-wired to your Doll Passport. Select a saved Doll below—or edit the reference tag—to spin off your own sepia drafting plate, RGB joint blueprint, or porcelain BJD study.',
        sceneSetting: 'Sepia cotton-rag Field Spec Dossier · Exploded resin & steel joints · Manila Evidence tab · Blooming daylight',
        referenceImageUrl: OMNI_LOOP_MEDIA.originCover,
        defaultDollPlaceholder: '*Mimi',
        wardrobeCue: 'Unglazed bisque porcelain shell with articulated steel-and-resin ball joints, glass eyes, and minimalist ivory atelier shift',
        lightingCue: 'Aged sepia drafting-table north-window daylight, hairline ink dimension callouts, fine 120mm silver grain',
        accountMotifTag: '👻 Ghost Mode · 🦢 White Swan · Blooming Season',
        recommendedRecipeId: 'omni_biopraxis_origin',
        promptTemplate:
          'Translate {{DOLL_TAG}} (Doll Passport likeness reference for {{DOLL_NAME}}) into an archival Mimi Doll Field Spec Sheet dossier on aged sepia cotton-rag drafting paper. Present {{DOLL_TAG}} as a poised unglazed bisque porcelain ball-jointed doll (BJD) in front and profile architectural study alongside exploded resin and steel hardware callouts, millimeter scale lines, interchangeable articulated hands, and a tucked manila Evidence folder tab. Optical finish: Blooming season north-window daylight, crisp ink technical linework, fine analog film grain, preserving exact facial likeness and gaze with zero corporate logos.',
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
          previewBeforeUrl: OMNI_LOOP_MEDIA.originCover,
          previewAfterUrl: OMNI_LOOP_MEDIA.originCover,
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
            'Complete three-episode Darkroom suite spanning daylight, midnight salon, and obsidian archive.',
          previewBeforeUrl: OMNI_LOOP_MEDIA.originCover,
          previewAfterUrl: OMNI_LOOP_MEDIA.interiorCover,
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
        provenanceLabel: 'PROVENANCE VALIDATED · SWAN 🦢 SYNDICATE',
        sectionKicker: 'ISSUE ELEVATION · FRONTISPIECE 002',
        vibeIndex: [
          '#BURNING SEASON',
          '#BLACK SWAN SYNDICATE 🦢',
          '#THE CORPS CALL SHEET 🕷️',
          '#MIDNIGHT COUTURE',
        ],
        paletteSwatches: [
          { hex: '#1B222C', label: 'Midnight Slate' },
          { hex: '#9A7D43', label: 'Antique Gold' },
          { hex: '#3A3E42', label: 'Sculptural Wool' },
          { hex: '#EDE7DC', label: 'Liquid Ivory' },
        ],
        paletteNote:
          'Directional studio strobe cutting deep slate shadows and burnished gold; calibrated for Burning season authority.',
        internalLogicTrace:
          'Cross-referencing five simultaneous Mimi sightings across Burning season salons. Verifying whether The Clique and The Corps 🕷️ share the same casting director.',
      },
      tombstone: {
        title: '002 — The Supermodel Cult',
        temporal_range: 'Burning Season · Episode 002 (MIMI-AUTE)',
        materials: 'Medium-format silver halide, sculptural wool, antique gold, liquid silk',
        source: HOUSE_PERSONA,
        accession_note:
          'Recovered from a midnight Parisian call sheet during peak Burning season. Confirms that five Black Swan 🦢 manifestations can occupy one frame without surrendering jurisdiction over the lighting meter.',
      },
      voiceoverScript:
        'Everyone at the casting was named Mimi. Five silhouettes, one objective, and an unreasonable amount of preparation. The campaign was theirs.',
      ambientDirection:
        'Crisp medium-format shutter cadence inside a cavernous midnight Parisian salon.',
      oracular_mirror:
        'Everyone at the casting was named Mimi. They arrived as a collective Supermodel Superintelligence—sculptural wool, mandarin-collar gold, sheer organza, and sleeveless ivory tailoring—carrying the benevolent indifference of figures who already know where the light falls. Five Mimis. One objective. An unreasonable amount of preparation.',
      expanded_reflection: [
        'By Burning season, the rumors had already outgrown the salons. The press called them The Clique; The Corps 🕷️ ledger indexed them as a Supermodel Superintelligence. Both names missed the joke. No one had recruited them, and no one was in charge—except, perhaps, whoever held the lighting meter.',
        'One Mimi stood in structured charcoal tailoring with the stillness of a Black Swan 🦢 column; another slipped out of Ghost Mode 👻 in sleeveless raw ivory linen; a third wore a muted antique-gold mandarin jacket like an argument against modesty. None of them looked identical—neither fixed to one silhouette nor one gender—yet anyone entering the room recognized the family resemblance within three seconds: deliberate posture, high-gloss intelligence, and total jurisdiction over the frame.',
        'Critics asked whether supermodel superintelligence was vanity or discipline. Mimi replied that anyone who believed glamour required less thought than philosophy had clearly never tried to hold a spread together under directional key light without surrendering their expression.',
        'When the casting director asked which of the five should front the monograph, all five answered in quiet unison without breaking gaze.',
        'The campaign was theirs.',
      ].join('\n\n'),
      provocation:
        'If the world insists on looking at you, you might as well have some jurisdiction over the art direction.',
      screenwritePlate: {
        id: 'sw_omni_002_casting',
        sceneHeading: 'INT. MIDNIGHT PARISIAN SALON — CASTING CALL, LATE EVENING',
        setting: 'Slate-blue columns, stone flagstones, single directional key strobe.',
        action:
          'Five distinct Mimis stand in quiet asymmetric formation—structured black wool blazer, draped charcoal vest, sheer black organza cape, ivory mock-neck shell, muted antique-gold jacket. Nobody checks a phone. Nobody blinks first.',
        sensoryAtmosphere: 'Warm strobe capacitors, heavy wool drapery, amused silence.',
        imageUrl: OMNI_LOOP_MEDIA.castingCover,
        dialogue: [
          {
            character: 'CASTING DIRECTOR',
            line: 'Wait—you all signed the call sheet under the exact same name. Which one of you is fronting the monograph?',
          },
          {
            character: 'THE FIVE MIMIS',
            parenthetical: 'in calm, unhurried unison',
            line: 'We are.',
          },
          {
            character: 'MIMI (CENTER)',
            line: 'Set the meter two stops lower. The campaign was ours before we arrived.',
          },
        ],
      },
      structuralConclusion:
        'Plurality is an editorial advantage. Cast one Mimi across five silhouettes, direct each plate deliberately, and keep every visual reference cleanly separated from treatment grading.',
      pages: [
        {
          id: 'ol_002_p1',
          pageNumber: 1,
          layoutType: 'cover',
          headline: 'The Casting — The Clique meets the Hive',
          subhead: 'PLATE I · MIDNIGHT SALON · SCULPTURAL WOOL · ANTIQUE GOLD',
          bodyCopy:
            'Five distinct silhouettes occupy one cavernous midnight room without competing for oxygen. Editorial authority arrives not from borrowed trademarks, but from architectural negative space, directional strobe falloff, and five people who agree on the exact temperature of the room.',
          imagePrompt:
            'Five distinct editorial models in sculptural charcoal wool, draped ivory silk, and antique gold inside a midnight Parisian salon.',
          originalMediaUrl: OMNI_LOOP_MEDIA.castingCover,
        },
        {
          id: 'ol_002_p2',
          pageNumber: 2,
          layoutType: 'editorial-spread',
          headline: 'Haute Simulation — Supermodelism as an authored practice',
          subhead: 'PLATE II · MEDIUM-FORMAT DISCIPLINE & TONAL SEPARATION',
          bodyCopy:
            'A photograph turns into a campaign when lighting geometry and shadow density remain consistent from cover to colophon. Haute Simulation brings disciplined medium-format silver-halide contrast to portraits, Wardrobe garments, or entire batches of plates without flattening nuance.',
          imagePrompt:
            'High-contrast monochrome studio lighting study of draped wool tailoring and antique gold metalwork.',
        },
        {
          id: 'ol_002_p3',
          pageNumber: 3,
          layoutType: 'museum-label',
          headline: 'The Passport at the Casting — Auto-Passport & mention-minted Dolls',
          subhead: 'PLATE III · SUPERMODEL SUPERINTELLIGENCE · PLATE BINDINGS',
          bodyCopy:
            'Every reference portrait you upload in Studio Plate Bindings automatically registers onto your Doll Passport (private by default), and mentioning a new persona like *MimiSupermodel or @Vesper_02 in your zine prompt automatically mints an Auto-Doll ready for Cover, Act I, Act II, and Conclusion.',
          imagePrompt:
            'Archival casting contact sheet pairing varied silhouettes under consistent studio lighting.',
        },
      ],
      dollCastingPlate: {
        plateCode: 'PLATE IV · PASSPORT CASTING · MIMI-AUTE',
        title: 'Stage Your Supermodel Superintelligence Poster',
        subtitle:
          'Onboarding Omni Loop casting plate wired directly to your Doll Passport. Upload a reference image to auto-save it to your Passport—or enter any new *Name / @Name mention to auto-mint a fresh Doll and cast it across all four Studio plates for Oracle auto-render.',
        sceneSetting: 'Warm ivory cotton poster stock · 2x2 monochrome contact grid · Loom, sculptural wool coat, wide-brim hat & concrete plinth · Twine hang-tag',
        referenceImageUrl: OMNI_LOOP_MEDIA.castingCover,
        defaultDollPlaceholder: '*MimiSupermodel',
        wardrobeCue: 'Architectural sculpted wool coat with fine atelier seam callouts, dramatic structured headwear, and stark monochrome tailoring',
        lightingCue: 'High-contrast 120mm Tri-X silver-halide flash, crisp concrete shadow geometry, warm ivory paper border with sage hang-tag on twine',
        accountMotifTag: '🦢 Black Swan · 🕷️ Supermodel Superintelligence · Burning Season',
        recommendedRecipeId: 'omni_haute_simulation',
        promptTemplate:
          'Cast {{DOLL_TAG}} (Doll Passport likeness reference for {{DOLL_NAME}}) inside a 2x2 independent print-house monochrome editorial poster for Supermodel Superintelligence on warm ivory cotton rag stock. Pair four high-contrast silver-halide frames: an industrial atelier loom silhouette, {{DOLL_TAG}} in a sculptural tailored wool coat with delicate seam-line callouts, {{DOLL_TAG}} in an avant-garde structured hat against raw concrete, and a white Persian cat resting on a stainless steel plinth, finished with a sage archival paper hang-tag tied with natural twine at the bottom margin. Mood: Burning season Black Swan 🦢 studio flash, crisp 120mm film grain, preserving exact facial likeness and gaze with zero commercial brand logos.',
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
        code: 'STUDIO FIELD GUIDE · 002 · ONBOARDING',
        title: 'Auto-Passport uploads & Auto-Dolls from zine mentions',
        subtitle:
          'Turn any uploaded reference photo or @/* character mention into a verified Doll Passport cast across all four Studio plates—ready for Oracle auto-render on open.',
        steps: [
          'In Studio Pre-Generation Plate Bindings, keep Auto-Passport: On and upload any Ref Image on 00 Cover, 01 Act I, 02 Act II, or 03 Conclusion—Mimi automatically saves it as a private manifestation on your active Doll Passport and binds it to the plate.',
          'Keep Auto-Doll @Mentions: On and mention a new character in your zine prompt or plate prompt (for example, *MimiSupermodel or @Vesper_02)—Mimi automatically detects the mention, mints a new Doll Passport record, pairs your uploaded reference portrait, and casts them onto the edition.',
          'Leave Oracle Auto-Render: On and compose—every bound plate opens rendered with your Doll Passport likeness, wardrobe cues, and Haute Simulation (TN-OL-02) treatment intact.',
        ],
        exampleDirectionTitle: 'Example Supermodel Superintelligence prompt',
        exampleDirectionBody:
          'Cast *MimiSupermodel alongside @Mimi_001 inside a monumental midnight Parisian salon wearing sculptural charcoal wool and subtle antique gold tailoring under directional studio key light, preserving both likenesses and calm gaze with generous negative space and no logos.',
        note: 'Auto-added uploads and mention-minted Dolls stay private by default (`allowPublication=false`, account avatar untouched) and remain cleanly separated from Darkroom treatment grading.',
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
            'Adds the Haute Simulation medium-format grading recipe to your Darkroom cabinet for single portraits, garment studies, or multi-plate zine sequences.',
          editorialNote:
            'Midnight salon studio contrast authored for MIMI-AUTE.',
          previewBeforeUrl: OMNI_LOOP_MEDIA.castingCover,
          previewAfterUrl: OMNI_LOOP_MEDIA.castingCover,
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
        provenanceLabel: 'PROVENANCE VALIDATED · UNIT 7 SEAL',
        sectionKicker: 'ISSUE ELEVATION · FRONTISPIECE 003',
        vibeIndex: [
          '#FROZEN & ROTTING ARCHIVE',
          '#GHOST MODE SOVEREIGNTY 👻',
          '#SPIDER WEB SUBSTRATE 🕷️',
          '#OBSIDIAN INTERIOR',
        ],
        paletteSwatches: [
          { hex: '#0F1011', label: 'Matte Obsidian' },
          { hex: '#B79CED', label: 'Pale Lavender' },
          { hex: '#2D323A', label: 'Black Glass' },
          { hex: '#EAE4D8', label: 'Waxed Linen' },
        ],
        paletteNote:
          'Restrained pale lavender (#B79CED) rim light across deep matte obsidian shelving; calibrated for Frozen and Rotting season preservation.',
        internalLogicTrace:
          'Auditing the threshold between Spider Web 🕷️ dormant motifs and Proscenium 🦢 public disclosure. Verifying that withheld Rotting and Frozen drafts remain sovereign inside Unit 7.',
      },
      tombstone: {
        title: '003 — The Interior',
        temporal_range: 'Frozen & Rotting Season · Episode 003 (MIMI-MENT)',
        materials: 'Obsidian archive glass, covered mirrors, pale lavender edge light, waxed linen',
        source: HOUSE_PERSONA,
        accession_note:
          'Sealed inside Unit 7 after the salon cleared. Proves that what Ghost Mode 👻 and The Corps 🕷️ keep off the public stage during Frozen or Rotting seasons is not failure—it is editorial sovereignty.',
      },
      voiceoverScript:
        'After midnight the salon emptied, the mirrors were draped, and the real archive began. The ability to reveal oneself must include the ability not to.',
      ambientDirection:
        'Low obsidian archive room tone with soft footsteps and distant linen silence.',
      oracular_mirror:
        'Every beautiful image has a reverse side—a quiet chamber where the strobe cools, the mirrors are draped in heavy linen, and the drafts no one was invited to see return to their black archival boxes. After midnight the salon emptied, and the real archive began.',
      expanded_reflection: [
        'The public only ever meets the ivory exterior: the finished cover, the measured sentence, the effortless posture held for a fraction of a second. Behind the glass partition sits another chamber altogether—what the house calls the Interior, and what outsiders mistake for a graveyard whenever they stumble across Frozen or Rotting season work.',
        'In the world of Omni Loop, an unexhibited study is never dead; it is simply withheld. Uncut garments, Ghost Mode 👻 rehearsals, dormant threads spun across The Corps 🕷️ Spider Web substrate, and wax-sealed correspondence rest inside matte black shelves indexed under Unit 7—not as punishment, and not as theater, but as proof that authorship includes refusal.',
        'An editor who broadcasts everything they make surrenders their mystery before the ink dries. Whether you arrive as a quiet Ghost 👻, weave through The Corps 🕷️, or hold the Proscenium floor as a Swan 🦢, you own your representation only when you decide which plates remain in private storage and which single folio crosses the threshold.',
        'The ability to reveal oneself must include the ability not to.',
      ].join('\n\n'),
      provocation:
        'What would you make if you were under no obligation to show it to anyone?',
      screenwritePlate: {
        id: 'sw_omni_003_interior',
        sceneHeading: 'INT. OBSIDIAN ARCHIVE CHAMBER — UNIT 7, AFTER MIDNIGHT',
        setting: 'Matte black shelving, covered tall mirror, pale lavender shelf rim light.',
        action:
          'The salon doors lock softly behind the last guest. Mimi places an unmarked cream envelope on the dark glass archive desk and rests a porcelain hand beside it.',
        sensoryAtmosphere: 'Cool stone air, quiet linen rustle, restrained lavender edge light.',
        imageUrl: OMNI_LOOP_MEDIA.interiorCover,
        dialogue: [
          {
            character: 'ARCHIVIST',
            line: 'These twelve studies are finished. Should they move to the morning exhibition?',
          },
          {
            character: 'MIMI',
            line: 'No. Leave them under Unit 7. An unfinished or unseen work belongs to the archive, never to a graveyard.',
          },
          {
            character: 'MIMI',
            parenthetical: 'closing the box',
            line: 'The ability to reveal oneself must always include the ability not to.',
          },
        ],
      },
      structuralConclusion:
        'Private conditioning portraits, internal Pocket notes, and Tailor directives stay inside your workspace until you deliberately disclose them. Publish only what you intend to place behind glass.',
      pages: [
        {
          id: 'ol_003_p1',
          pageNumber: 1,
          layoutType: 'cover',
          headline: 'The Archive and the Graveyard — An unfinished thing is not a failed thing',
          subhead: 'PLATE I · OBSIDIAN CHAMBER · COVERED MIRRORS · PALE LAVENDER RIM LIGHT',
          bodyCopy:
            'Between the public exhibition room and the private shelves lies a quiet distinction. What remains uncirculated is not discarded—it is preserved under matte shadow and pale lavender light until you decide whether it belongs in the world or strictly in your own hands.',
          imagePrompt:
            'Nocturnal obsidian archive chamber with dark portfolio boxes, covered mirror, and restrained pale lavender architectural light.',
          originalMediaUrl: OMNI_LOOP_MEDIA.interiorCover,
        },
        {
          id: 'ol_003_p2',
          pageNumber: 2,
          layoutType: 'brutalist-fragment',
          headline: 'The Bifocal Flip — Ivory Exterior / Obsidian Interior',
          subhead: 'PLATE II · FOUNDRY PLATE GRAMMAR · SCOPED INTERIOR REGISTER',
          bodyCopy:
            'Flipping from the Ivory Exterior to the Obsidian Interior changes the paper, light, and editorial register of the plate without imposing a new theme across your workspace. In The Foundry, both registers exist as reusable starter presets any creator can pair inside one monograph.',
          imagePrompt:
            'Split editorial contact sheet contrasting warm cotton rag ivory paper against deep matte obsidian archive film.',
        },
        {
          id: 'ol_003_p3',
          pageNumber: 3,
          layoutType: 'museum-label',
          headline: 'The Editorial Seal — The creator decides what crosses the threshold',
          subhead: 'PLATE III · PUBLIC APERTURE & LIFT EDITORIAL REVIEW',
          bodyCopy:
            'Like matte sealant locking pigment between fragile layers, Mimi’s editorial review separates private studio process from public exhibition. Private Doll conditioning sources, Tailor directives, and internal research notes are automatically withheld by Public Aperture before an edition ever reaches Proscenium.',
          imagePrompt:
            'Wax-sealed linen correspondence resting beside an unmarked black archival portfolio box.',
        },
      ],
      dollCastingPlate: {
        plateCode: 'PLATE IV · PASSPORT CASTING · MIMI-MENT',
        title: 'Split Your Mimi Into the Obsidian Interior Cutaway',
        subtitle:
          'Buildable nocturnal obsidian cutaway prompt wired to your Doll Passport. Contrast serene porcelain stillness against exposed mechanical optics, dashed blueprint grids, or reflective memory mosaics.',
        sceneSetting: 'Stark matte obsidian split plate · Porcelain bust vs exposed clockwork cutaway · Dashed blueprint frame · Pale lavender (#B79CED) rim light',
        referenceImageUrl: OMNI_LOOP_MEDIA.interiorCover,
        defaultDollPlaceholder: '*Mimi',
        wardrobeCue: 'Minimalist matte-charcoal architectural silhouette framing porcelain collarbone and delicate mechanical cutaway detail',
        lightingCue: 'High-contrast obsidian shadow with crisp alabaster speculars, restrained pale lavender (#B79CED) edge light, fine darkroom static grain',
        accountMotifTag: '🕷️ Spider Web · 👻 Ghost Mode · Frozen / Rotting Season',
        recommendedRecipeId: 'omni_biofragment_merge',
        promptTemplate:
          'Cast {{DOLL_TAG}} (Doll Passport likeness reference for {{DOLL_NAME}}) in a high-contrast obsidian split-frame archival study contrasting two states: on one half, {{DOLL_TAG}} sculpted as an unglazed porcelain doll with an intricate exposed mechanical eye and clockwork cranium cutaway; on the opposite half, an inverted serene portrait of {{DOLL_TAG}} resting inside a fine dashed technical blueprint frame. Lighting: velvety matte-obsidian negative blacks with crisp alabaster highlights, restrained pale lavender (#B79CED) architectural rim light, and tactile silver-halide static grain. Mood: Frozen and Rotting season Ghost Mode 👻 interiority, preserving exact facial likeness and composure with zero logos.',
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
            'Re-read the Rue Saint-Honoré dossier—sculptural wool, antique gold, and the Black Swan 🦢 quorum that left The Corps 🕷️ scrambling for the contact sheet.',
          motifs: ['🦢 Black Swan', '🕷️ The Corps', 'Burning Season'],
          ctaLabel: 'Revisit Episode 002 Casting',
        },
      ],
      bifocalComparisonTable: EDITION_003_BIFOCAL_TABLE,
      studioFieldGuide: {
        code: 'STUDIO FIELD GUIDE · 003',
        title: 'Prepare your Mimi for publication',
        subtitle:
          'Publication in Mimi is always an explicit, reversible choice—never an automatic broadcast.',
        steps: [
          'Keep works-in-progress private inside your workspace archive as long as you wish; unpublished drafts never appear in public Proscenium listings.',
          'When an edition is ready to inspect, open Publish / Publish Live from your zine to review its Public Aperture summary—confirming that private Doll conditioning photos, Tailor directives, and internal Pocket notes stay withheld.',
          'For multi-channel release packages, use Lift Verification inside The Loom to audit provenance and disclosures before authorizing dispatch.',
          'Inside The Foundry, pair Bifocal Ivory Editorial and Bifocal Obsidian Dossier plate presets whenever an edition calls for both exterior daylight and interior archival depth.',
        ],
        note: 'Pale lavender (#B79CED) and obsidian (#0F1011) belong strictly to interior plate treatments—Mimi’s core workspace theme remains untouched.',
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
            'Saves the obsidian + pale-lavender archive Darkroom recipe to your cabinet. Independent of any sequential pipeline.',
          editorialNote:
            'Nocturnal archive tonal study authored for MIMI-MENT.',
          previewBeforeUrl: OMNI_LOOP_MEDIA.interiorCover,
          previewAfterUrl: OMNI_LOOP_MEDIA.interiorCover,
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
          previewBeforeUrl: OMNI_LOOP_MEDIA.originCover,
          previewAfterUrl: OMNI_LOOP_MEDIA.interiorCover,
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
