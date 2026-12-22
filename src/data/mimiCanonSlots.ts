import type { AspectRatio } from '../types';

/**
 * Mimi Onboarding & Proscenium Canon Reference Plates + Buildable Prompt Architecture
 *
 * Maps the authentic Mimi visual references (Field Spec Sheet, 2x2 Print-House Poster,
 * Obsidian Cutaway, Chromatic Schematic, Rose Decay Contact Sheet, Memory-Mosaic Doll,
 * Archival Dossiers, and Motion Films) directly into the Omni Loop Proscenium slots
 * so curators can inspect reference plates, build custom spin-off prompts, generate
 * their own variations, and mint their contribution into the Mimi Canon Ledger.
 */

export interface CanonReferencePlate {
  id: string;
  label: string;
  caption: string;
  assetUrl: string;
  kind: 'image' | 'video';
  aspectHint: 'portrait' | 'square' | 'landscape';
  motifCue: string;
}

export interface BuildablePromptModuleOption {
  id: string;
  label: string;
  promptFragment: string;
}

export interface BuildablePromptModule {
  id: 'subject' | 'surface' | 'lighting' | 'artifact';
  label: string;
  options: BuildablePromptModuleOption[];
  defaultOptionId: string;
}

export interface MimiCanonSlotDefinition {
  slotCode: '001 / 003' | '002 / 003' | '003 / 003';
  editionSlug:
    | 'omni-loop-001-origin-fragment'
    | 'omni-loop-002-supermodel-cult'
    | 'omni-loop-003-the-interior';
  episodeCode: string;
  canonPrefix: string;
  title: string;
  subtitle: string;
  aestheticSummary: string;
  primaryCoverUrl: string;
  primaryCoverAlt: string;
  coverObjectPosition: string;
  recommendedRecipeId: string;
  featuredFilm: CanonReferencePlate;
  referencePlates: CanonReferencePlate[];
  promptModules: BuildablePromptModule[];
  baseStyleGuard: string;
}

export const MIMI_CANON_FILMS: Record<'atelierFilm' | 'manifestoReel', CanonReferencePlate> = {
  atelierFilm: {
    id: 'film_taste_is_infrastructure',
    label: 'Mimi::you — Press & Doll Film (The Biofragment Merge)',
    caption:
      'Pastoral toile opening into atelier drawers, ivory-to-obsidian mannequin under optical lens, The Biofragment Merge salon, Supermodel Cult plates, and the Corps / Ghost / Swan membership curtain.',
    assetUrl: '/assets/aistudio/mimi-one-film-under50_82c03800.MP4',
    kind: 'video',
    aspectHint: 'landscape',
    motifCue: 'Toile-to-atelier · Obsidian BJD · Biofragment Merge · Corps / Ghost / Swan',
  },
  manifestoReel: {
    id: 'film_headlines_poster_reel',
    label: 'Psyche & The Feed — Manifesto Poster Reel',
    caption:
      'Editorial typography reel: Taste Is Infrastructure, Every Feed Is a Fiction of the Self, Solitairia, and The Architecture of Absence.',
    assetUrl: '/assets/aistudio/Headlines__Poster__US___3007e78a.mp4',
    kind: 'video',
    aspectHint: 'portrait',
    motifCue: 'Editorial manifesto typography · 3x3 zine wall · Nocturnal silhouette',
  },
};

export const MIMI_CANON_SLOTS: MimiCanonSlotDefinition[] = [
  {
    slotCode: '001 / 003',
    editionSlug: 'omni-loop-001-origin-fragment',
    episodeCode: 'EPISODE 001 · MIMI-IGIN',
    canonPrefix: 'MIMI-CN-001',
    title: 'The Biofragment Merge',
    subtitle: 'Field spec dossiers, exploded resin anatomy, and the authored porcelain double.',
    aestheticSummary:
      'Sepia drafting paper, clinical measurement callouts, RGB-shifted joint blueprints, and tactile manila evidence tabs from the Mimi Institute of Aesthetic Intelligence.',
    primaryCoverUrl: '/assets/aistudio/4A78D509-69A7-4EE5-917C-D5980930A5DE_06d90e3a.jpg',
    primaryCoverAlt: 'Mimi Doll Field Spec Sheet Dossier No. 3:9:1:3 archival drafting plate',
    coverObjectPosition: 'object-center',
    recommendedRecipeId: 'omni_biopraxis_origin',
    featuredFilm: MIMI_CANON_FILMS.atelierFilm,
    referencePlates: [
      {
        id: 'ref_001_field_spec',
        label: 'Field Spec Sheet · Dossier 3:9:1:3',
        caption: 'Sepia drafting plate with front/profile BJD proportions, exploded resin hardware, and manila Evidence 03 folder.',
        assetUrl: '/assets/aistudio/4A78D509-69A7-4EE5-917C-D5980930A5DE_06d90e3a.jpg',
        kind: 'image',
        aspectHint: 'portrait',
        motifCue: 'Sepia technical drafting · Resin & steel joints · Evidence folder',
      },
      {
        id: 'ref_001_chromatic_blueprint',
        label: 'Chromatic Joint Schematic',
        caption: 'RGB chromatic-aberration blueprint mapping head cap, eye mechanism, shoulder, wrist, hip, and articulated hands.',
        assetUrl: '/assets/aistudio/Neutral_Modern_Quotes_Your_Story__1080_x_1080_px__-_4_90ee25c6.png',
        kind: 'image',
        aspectHint: 'square',
        motifCue: 'Crisp white technical sheet · RGB shift · Articulated anatomy',
      },
      {
        id: 'ref_001_patent_board',
        label: 'Atelier Patent & Repair Collage',
        caption: '1961 doll patent diagrams, glass iris specimen chart, townhouse cross-section, and resin repair plates.',
        assetUrl: '/assets/aistudio/IMG_2114_b4d8db32.JPG',
        kind: 'image',
        aspectHint: 'portrait',
        motifCue: 'Archival pinboard · Glass iris chart · Patent linework',
      },
      {
        id: 'ref_001_imprint_seal',
        label: 'Mimi Asterism Imprint Mark',
        caption: 'Warm alabaster square frame with cropped monumental Didone serif and four-point asterism star.',
        assetUrl: '/assets/aistudio/mimi-app-icon-light_5e4e9555.png',
        kind: 'image',
        aspectHint: 'square',
        motifCue: 'Warm alabaster paper · Monumental serif · Asterism registration',
      },
    ],
    promptModules: [
      {
        id: 'subject',
        label: 'Vessel & Subject',
        defaultOptionId: 'porcelain_spec',
        options: [
          {
            id: 'porcelain_spec',
            label: 'Porcelain BJD Spec Portrait',
            promptFragment:
              'Translate {{DOLL_TAG}} into an unglazed bisque porcelain ball-jointed doll archival field-spec study with front and three-quarter architectural framing and visible articulated resin and steel joints',
          },
          {
            id: 'chromatic_anatomy',
            label: 'Chromatic Joint Blueprint',
            promptFragment:
              'Render {{DOLL_TAG}} as a dual inverted monochrome porcelain figure and exploded joint-anatomy schematic mapping head cap, glass eyes, articulated hands, and poised posture',
          },
          {
            id: 'atelier_collage',
            label: 'Atelier Patent Pinboard',
            promptFragment:
              'Compose an archival studio mood-plate of {{DOLL_TAG}} surrounded by 1960s mechanical patent drawings, glass iris color swatches, millimeter brass rulers, and tailored atelier studies',
          },
          {
            id: 'spiral_zine_desk',
            label: 'Porcelain Muse & Spiral Zine',
            promptFragment:
              'Stage {{DOLL_TAG}} as a luminous porcelain doll seated beside an open black spiral-bound editorial zine on a dark glass atelier desk with offset press proof sheets',
          },
        ],
      },
      {
        id: 'surface',
        label: 'Drafting Surface & Medium',
        defaultOptionId: 'sepia_cotton_rag',
        options: [
          {
            id: 'sepia_cotton_rag',
            label: 'Sepia Cotton-Rag Drafting Paper',
            promptFragment:
              'printed on warm aged sepia cotton-rag technical paper with fine ink hairline dimension rules, millimeter grids, and delicate coffee-tinted patina',
          },
          {
            id: 'stark_rgb_blueprint',
            label: 'Stark White RGB-Shift Print',
            promptFragment:
              'printed on stark gallery-white heavy matte stock with restrained red-cyan chromatic aberration micro-registration offsets and clinical blueprint ticks',
          },
          {
            id: 'bisque_medium_format',
            label: '120mm Bisque Film Plate',
            promptFragment:
              'photographed on medium-format 120mm analog film with unglazed bisque translucency, subtle plaster dust texture, and natural silver-halide grain',
          },
        ],
      },
      {
        id: 'lighting',
        label: 'Refraction Season & Light',
        defaultOptionId: 'blooming_north',
        options: [
          {
            id: 'blooming_north',
            label: 'Blooming · North-Window Daylight',
            promptFragment:
              'illuminated by serene Blooming-season north-window atelier daylight with soft ivory highlight roll-off and mineral shadows',
          },
          {
            id: 'burning_tungsten',
            label: 'Burning · Warm Editorial Tungsten',
            promptFragment:
              'lit by directional Burning-season amber studio tungsten casting crisp architectural contour shadows across porcelain planes',
          },
          {
            id: 'frozen_clinical',
            label: 'Frozen · Overcast Museum Glass',
            promptFragment:
              'lit by cool Frozen-season overcast vitrine light with crisp graphite contrast and quiet silver clarity',
          },
          {
            id: 'rotting_halide',
            label: 'Rotting · Soft Silver Decay',
            promptFragment:
              'lit with aged Rotting-season darkroom chiaroscuro, delicate vignette falloff, and tactile archival wear',
          },
        ],
      },
      {
        id: 'artifact',
        label: 'Archival Annotation Cue',
        defaultOptionId: 'manila_evidence_tab',
        options: [
          {
            id: 'manila_evidence_tab',
            label: 'Manila Evidence Tab & Callouts',
            promptFragment:
              'with subtle manila dossier folder edges, fine ink callout leader lines, and minimalist typewriter specimen margins',
          },
          {
            id: 'pink_case_note',
            label: 'Archival String Tag & Case Note',
            promptFragment:
              'accented by a small matte archival paper hang-tag tied with natural linen twine and a single folded case slip resting at the corner',
          },
          {
            id: 'clean_gallery_plate',
            label: 'Clean Borderless Plate (No Text)',
            promptFragment:
              'presented as a clean, borderless fine-art museum photograph with generous negative space and zero overlaid text or watermarks',
          },
        ],
      },
    ],
    baseStyleGuard:
      'Preserve the sitter likeness, dignified gaze, and museum print-house restraint of Mimi. Never add modern corporate logos, neon cyberpunk glow, or glossy plastic toy reflections.',
  },
  {
    slotCode: '002 / 003',
    editionSlug: 'omni-loop-002-supermodel-cult',
    episodeCode: 'EPISODE 002 · MIMI-AUTE',
    canonPrefix: 'MIMI-CN-002',
    title: 'The Supermodel Cult',
    subtitle: 'Supermodel Superintelligence: auto-passport uploads, mention-minted Dolls, and 2x2 print-house contact posters.',
    aestheticSummary:
      'Quadriptych monochrome photography on warm ivory cotton rag, vermilion italic editorial accents, sage hang-tags on twine, and brutalist couture staging wired to Auto-Passport casting.',
    primaryCoverUrl:
      '/assets/aistudio/Neutral_Modern_Quotes_Your_Story__1080_x_1080_px__-_1_135e666b.png',
    primaryCoverAlt:
      'Mimi 2x2 photographic editorial poster with vermilion italic masthead and sage twine hang-tag',
    coverObjectPosition: 'object-center',
    recommendedRecipeId: 'omni_haute_simulation',
    featuredFilm: MIMI_CANON_FILMS.manifestoReel,
    referencePlates: [
      {
        id: 'ref_002_quad_poster',
        label: '2x2 Print-House Poster & Hang-Tag',
        caption: 'Four-frame monochrome editorial grid (loom silhouette, seam-annotated coat, sculptural hat, white Persian cat on steel plinth) with sage hang-tag.',
        assetUrl:
          '/assets/aistudio/Neutral_Modern_Quotes_Your_Story__1080_x_1080_px__-_1_135e666b.png',
        kind: 'image',
        aspectHint: 'square',
        motifCue: '2x2 contact grid · Vermilion editorial accent · Twine hang-tag',
      },
      {
        id: 'ref_002_panopticon_report',
        label: 'Section Report · Panopticon Frontispiece',
        caption: 'Editorial broadsheet layout pairing metaphorical anchor, calibrated palette chips, and clinical curatorial trace.',
        assetUrl: '/assets/aistudio/Image_12-21-25_at_6.42_PM_de4afe2c.jpeg',
        kind: 'image',
        aspectHint: 'portrait',
        motifCue: 'Warm broadsheet typography · Emerald provenance · Palette calibration',
      },
      {
        id: 'ref_002_beloved_enemy',
        label: 'Provenance Validated · Gallery Placard',
        caption: 'Museum accession specimen card with bold archival display serif, curator seal, and high-contrast editorial staging.',
        assetUrl: '/assets/aistudio/Screenshot_2026-01-03_at_12.21.05_PM_ecea33cb.png',
        kind: 'image',
        aspectHint: 'portrait',
        motifCue: 'Museum placard · Verified provenance · Editorial display serif',
      },
      {
        id: 'ref_002_scenario_card',
        label: 'Scenario Projection · Tilted Proof',
        caption: 'Tactile tilted silver-print reference card over alabaster curatorial grid with structured posture notes.',
        assetUrl: '/assets/aistudio/Screenshot_2025-11-27_at_12.26.29_PM_f8e92e27.png',
        kind: 'image',
        aspectHint: 'portrait',
        motifCue: 'Tilted contact proof · Paper grain · Curatorial workspace',
      },
    ],
    promptModules: [
      {
        id: 'subject',
        label: 'Editorial Cast & Staging',
        defaultOptionId: 'quad_contact_poster',
        options: [
          {
            id: 'quad_contact_poster',
            label: '2x2 Monochrome Campaign Quadriptych',
            promptFragment:
              'Stage {{DOLL_TAG}} inside a four-panel 2x2 high-fashion monochrome editorial poster pairing an industrial atelier loom silhouette, an architectural tailored wool coat with pattern callouts, a sculptural wide-brim couture silhouette, and a white Persian cat resting on a brushed steel plinth in a gridded concrete chamber',
          },
          {
            id: 'five_mimi_ensemble',
            label: 'Five-Silhouette Midnight Salon',
            promptFragment:
              'Cast {{DOLL_TAG}} as the poised center figure in an avant-garde five-person couture ensemble wearing sculptural charcoal wool, draped ivory raw silk, sheer black organza, and muted antique-gold tailoring inside a monumental Parisian stone salon',
          },
          {
            id: 'sculptural_solo_cover',
            label: 'Solitary Architectural Couture Plate',
            promptFragment:
              'Photograph {{DOLL_TAG}} alone in an architectural tailored overcoat and structured headwear standing against a monolithic raw-concrete gallery wall with dramatic negative space',
          },
          {
            id: 'offset_press_spread',
            label: 'Offset Printing Press Proof Sheet',
            promptFragment:
              'Capture an overhead studio photograph of freshly inked black-and-white campaign proof sheets featuring {{DOLL_TAG}} rolling off a vintage steel offset printing press onto warm cotton paper',
          },
        ],
      },
      {
        id: 'surface',
        label: 'Print-House Stock & Tone',
        defaultOptionId: 'ivory_cotton_poster',
        options: [
          {
            id: 'ivory_cotton_poster',
            label: 'Warm Ivory Cotton Poster Stock',
            promptFragment:
              'composed on heavy warm-ivory uncoated cotton print-house stock with crisp black silver-halide photography and subtle deckled paper grain',
          },
          {
            id: 'medium_format_silver',
            label: '120mm Silver-Halide Salon Print',
            promptFragment:
              'shot on 120mm Tri-X black-and-white silver film with velvety obsidian blacks, sculpted highlight gradation, and tactile grain',
          },
          {
            id: 'broadsheet_newsprint',
            label: 'Editorial Broadsheet Proof',
            promptFragment:
              'printed as a museum broadsheet frontispiece on off-white limestone paper with refined hairline border rules and archival ink density',
          },
        ],
      },
      {
        id: 'lighting',
        label: 'Refraction Season & Light',
        defaultOptionId: 'burning_strobe',
        options: [
          {
            id: 'burning_strobe',
            label: 'Burning · Directional Salon Strobe',
            promptFragment:
              'sculpted by crisp Burning-season directional studio strobe light carving deep architectural shadow geometry and luminous fabric sheen',
          },
          {
            id: 'blooming_gallery',
            label: 'Blooming · Soft Daylight Atrium',
            promptFragment:
              'bathed in diffused Blooming-season skylight across pale limestone and raw linen with airy editorial clarity',
          },
          {
            id: 'frozen_concrete',
            label: 'Frozen · Stark Concrete Overcast',
            promptFragment:
              'lit by cool Frozen-season architectural concrete reflections with high-contrast monochrome restraint',
          },
          {
            id: 'rotting_halide',
            label: 'Rotting · Darkroom Flash Halation',
            promptFragment:
              'captured with moody Rotting-season flash falloff, soft analog halation, and lived-in archival texture',
          },
        ],
      },
      {
        id: 'artifact',
        label: 'Tactile Print Detail',
        defaultOptionId: 'sage_hangtag_twine',
        options: [
          {
            id: 'sage_hangtag_twine',
            label: 'Sage Paper Hang-Tag & Twine',
            promptFragment:
              'finished with a tactile sage-tinted archival paper hang-tag tied with natural twine resting across the lower margin and subtle vermilion editorial registration accents',
          },
          {
            id: 'pattern_seam_lines',
            label: 'Atelier Seam & Drafting Callouts',
            promptFragment:
              'annotated with delicate white pattern-making seam construction ticks and quiet archival plate numbering along the border',
          },
          {
            id: 'unmarked_campaign_print',
            label: 'Unmarked Campaign Negative (No Text)',
            promptFragment:
              'kept completely pure and unmarked as a gallery photographic print with zero typography, logos, or borders',
          },
        ],
      },
    ],
    baseStyleGuard:
      'Maintain high-fashion independent print-house authority (Mimi aesthetic). Preserve sitter likeness and garment architecture; never invent real-world luxury trademarks or synthetic stock-photo gloss.',
  },
  {
    slotCode: '003 / 003',
    editionSlug: 'omni-loop-003-the-interior',
    episodeCode: 'EPISODE 003 · MIMI-MENT',
    canonPrefix: 'MIMI-CN-003',
    title: 'The Interior',
    subtitle: 'Obsidian cutaways, memory-mosaic reflections, and silver-halide rose decay.',
    aestheticSummary:
      'High-contrast obsidian negative plates contrasting porcelain stillness against mechanical interior schematics, reflective mosaic tiles, and four-stage silver decay.',
    primaryCoverUrl:
      '/assets/aistudio/Neutral_Modern_Quotes_Your_Story__1080_x_1080_px__-_2_0232445c.png',
    primaryCoverAlt:
      'Mimi obsidian split cutaway contrasting mechanical skull schematic and inverted porcelain doll portrait',
    coverObjectPosition: 'object-center',
    recommendedRecipeId: 'omni_biofragment_merge',
    featuredFilm: MIMI_CANON_FILMS.atelierFilm,
    referencePlates: [
      {
        id: 'ref_003_obsidian_cutaway',
        label: 'Obsidian Cutaway · Blooming / Rotting / Burning',
        caption: 'Stark black split composition pairing exposed mechanical eye/skull cutaway against inverted serene porcelain bust in dashed blueprint frames.',
        assetUrl:
          '/assets/aistudio/Neutral_Modern_Quotes_Your_Story__1080_x_1080_px__-_2_0232445c.png',
        kind: 'image',
        aspectHint: 'square',
        motifCue: 'Obsidian split cutaway · Dashed blueprint frame · Season polarity',
      },
      {
        id: 'ref_003_mosaic_doll',
        label: 'Memory-Mosaic Porcelain Mimi',
        caption: 'Reflective mosaic-tiled porcelain Mimi portrait floating against dark nocturnal bokeh, each facet holding a memory frame.',
        assetUrl: '/assets/aistudio/IMG_5265_476ff8e0.JPG',
        kind: 'image',
        aspectHint: 'square',
        motifCue: 'Mirrored mosaic facets · Nocturnal bokeh · Memory refraction',
      },
      {
        id: 'ref_003_rose_decay',
        label: '2x2 Silver-Halide Rose Decay Sheet',
        caption: 'Four-stage monochrome transformation: pristine white rose, wilting petals, digital glitch fracture, and pure silver-grain static.',
        assetUrl: '/assets/aistudio/IMG_7937_dd06f2a1.png',
        kind: 'image',
        aspectHint: 'square',
        motifCue: '4-frame decay sequence · Silver halide · Digital static dissolution',
      },
      {
        id: 'ref_003_obsidian_ledger',
        label: 'The Obsidian Ledger · Taste Constellation',
        caption: 'Dark archival research vault with glowing semantic cluster nodes and quiet editorial cartography.',
        assetUrl: '/assets/aistudio/IMG_1936_fc8a2693.png',
        kind: 'image',
        aspectHint: 'portrait',
        motifCue: 'Obsidian ledger · Semantic taste constellation · Private vault',
      },
      {
        id: 'ref_003_field_ops',
        label: 'Field Ops · Captive Sentinel Dossier',
        caption: 'Restricted manila field report with stark archival stamp and documentary capture framing.',
        assetUrl: '/assets/aistudio/IMG_1701_cb94a3a5.png',
        kind: 'image',
        aspectHint: 'portrait',
        motifCue: 'Restricted dossier · Field Ops seal · Manila paper stock',
      },
      {
        id: 'ref_003_oracular_refraction',
        label: 'Oracular Refraction · Affection in Drag',
        caption: 'Clinical insight monograph spread balancing stark typographic hierarchy with obsidian psychological study.',
        assetUrl: '/assets/aistudio/Screenshot_2026-01-03_at_12.21.09_PM_ff2cc1b5.jpeg',
        kind: 'image',
        aspectHint: 'portrait',
        motifCue: 'Oracular refraction · Editorial monolith · Clinical commentary',
      },
    ],
    promptModules: [
      {
        id: 'subject',
        label: 'Interior Subject & Anomaly',
        defaultOptionId: 'obsidian_cutaway_split',
        options: [
          {
            id: 'obsidian_cutaway_split',
            label: 'Split Porcelain / Mechanical Cutaway',
            promptFragment:
              'Compose a stark obsidian split-frame study of {{DOLL_TAG}}: one side an unglazed porcelain bust with an exposed clockwork-and-optical-lens cutaway cranium, the opposite side an inverted calm portrait resting inside a fine dashed blueprint frame',
          },
          {
            id: 'memory_mosaic_vessel',
            label: 'Reflective Memory-Mosaic Portrait',
            promptFragment:
              'Sculpt {{DOLL_TAG}} as a serene porcelain doll whose head and collarbones are tiled in tiny reflective glass memory mosaics, each square catching miniature cinema stills against a deep nocturnal darkroom bokeh void',
          },
          {
            id: 'rose_decay_contact',
            label: '4-Stage Silver Decay Contact Sheet',
            promptFragment:
              'Create a 2x2 black-and-white silver-halide contact sheet moving from a pristine botanical rose alongside {{DOLL_TAG}} through wilting shadow, fine scanline fracture, and atmospheric analog static grain',
          },
          {
            id: 'unit7_glass_desk',
            label: 'Unit 7 Obsidian Glass Archive Desk',
            promptFragment:
              'Seat {{DOLL_TAG}} symmetrically behind a reflective black glass archive desk inside a pitch-obsidian vault with a single sealed cream linen envelope resting between articulated porcelain hands',
          },
        ],
      },
      {
        id: 'surface',
        label: 'Obsidian Register & Texture',
        defaultOptionId: 'matte_obsidian_blueprint',
        options: [
          {
            id: 'matte_obsidian_blueprint',
            label: 'Matte Obsidian & Dashed Hairline Grid',
            promptFragment:
              'rendered on deep velvety matte-obsidian negative stock with crisp alabaster highlights and razor-thin dashed technical framing lines',
          },
          {
            id: 'silver_halide_grain',
            label: 'Silver-Halide Static & Darkroom Film',
            promptFragment:
              'rendered as a silver-gelatin darkroom contact print with expressive analog film grain, deep black borders, and delicate scanline static dissolution',
          },
          {
            id: 'reflective_glass_bokeh',
            label: 'Nocturnal Glass & Specular Mosaic',
            promptFragment:
              'photographed with macro cinema optics catching crisp glass mosaic reflections and soft out-of-focus nocturnal studio bulbs in the dark background',
          },
        ],
      },
      {
        id: 'lighting',
        label: 'Refraction Season & Light',
        defaultOptionId: 'frozen_lavender_rim',
        options: [
          {
            id: 'frozen_lavender_rim',
            label: 'Frozen · Pale Lavender (#B79CED) Rim',
            promptFragment:
              'edged by restrained Frozen-season pale lavender (#B79CED) architectural rim light cutting across matte obsidian shadow without neon glare',
          },
          {
            id: 'rotting_monochrome_decay',
            label: 'Rotting · Silver Chiaroscuro Decay',
            promptFragment:
              'immersed in Rotting-season silver-halide chiaroscuro where highlights gently dissolve into grainy shadow static',
          },
          {
            id: 'burning_blueprint_wire',
            label: 'Burning · Crimson-Wire Schematic Glow',
            promptFragment:
              'accented by sharp Burning-season tungsten speculars and fine technical draftsmanship contrast',
          },
          {
            id: 'blooming_interior_lamp',
            label: 'Blooming · Quiet Alabaster Desk Lamp',
            promptFragment:
              'lit by a single Blooming-season warm ivory reading beam emerging from deep archive stillness',
          },
        ],
      },
      {
        id: 'artifact',
        label: 'Unit 7 Seal & Framing',
        defaultOptionId: 'dashed_schematic_frame',
        options: [
          {
            id: 'dashed_schematic_frame',
            label: 'Dashed Technical Frame & Registration',
            promptFragment:
              'framed with subtle dashed architectural drafting borders and minimal corner crosshairs',
          },
          {
            id: 'restricted_manila_slip',
            label: 'Unit 7 Sealed Envelope & Manila Clip',
            promptFragment:
              'accompanied by a single unmarked cream waxed-linen envelope and quiet archival specimen numbering',
          },
          {
            id: 'pure_obsidian_negative',
            label: 'Pure Obsidian Negative (No Text)',
            promptFragment:
              'presented as a pure borderless darkroom artwork with zero text overlays, stickers, or watermarks',
          },
        ],
      },
    ],
    baseStyleGuard:
      'Preserve subject composure and archival nocturnal sophistication. Keep pale lavender accents architectural and restrained; avoid gaudy cyberpunk neon or horror clichés.',
  },
];

export type ProsceniumFramingId =
  | 'full_bleed'
  | 'bifocal_ivory'
  | 'bifocal_obsidian'
  | 'contact_sheet'
  | 'widescreen_proscenium';

export interface ProsceniumFramingOption {
  id: ProsceniumFramingId;
  label: string;
  shortLabel: string;
  ratioLabel: string;
  generationAspectRatio: AspectRatio;
  foundryPresetId?: 'foundry_bifocal_ivory' | 'foundry_bifocal_obsidian';
  description: string;
  promptDirective: string;
  certificateTheme: 'ivory' | 'obsidian';
}

export const PROSCENIUM_FRAMING_OPTIONS: ProsceniumFramingOption[] = [
  {
    id: 'full_bleed',
    label: 'Full-Bleed Stage',
    shortLabel: 'Full-Bleed',
    ratioLabel: '4:5',
    generationAspectRatio: '3:4',
    description: 'Edge-to-edge vertical Proscenium monograph plate with generous negative space.',
    promptDirective:
      'Framed full-bleed edge-to-edge as a vertical 4:5 Proscenium monograph plate with poised architectural negative space and no outer border',
    certificateTheme: 'ivory',
  },
  {
    id: 'bifocal_ivory',
    label: 'Bifocal Ivory Mat',
    shortLabel: 'Bifocal Ivory',
    ratioLabel: '4:5',
    generationAspectRatio: '3:4',
    foundryPresetId: 'foundry_bifocal_ivory',
    description: 'Warm cotton-rag ivory exhibition mat (#FAF8F5) with hairline rules and corner brackets.',
    promptDirective:
      'Framed inside a Bifocal Ivory Editorial gallery mat (#FAF8F5) with generous museum cotton-rag margins, fine archival bracket ticks, and calm exhibition balance',
    certificateTheme: 'ivory',
  },
  {
    id: 'bifocal_obsidian',
    label: 'Bifocal Obsidian Vault',
    shortLabel: 'Bifocal Obsidian',
    ratioLabel: '4:5',
    generationAspectRatio: '3:4',
    foundryPresetId: 'foundry_bifocal_obsidian',
    description: 'Deep matte obsidian dossier frame (#0F1011) with restrained pale lavender (#B79CED) registration marks.',
    promptDirective:
      'Framed inside a Bifocal Obsidian Dossier interior vault (#0F1011) with crisp double hairline rules, corner registration crosshairs, and restrained pale lavender (#B79CED) edge luminance',
    certificateTheme: 'obsidian',
  },
  {
    id: 'contact_sheet',
    label: 'Contact Sheet Proof',
    shortLabel: 'Contact 1:1',
    ratioLabel: '1:1',
    generationAspectRatio: '1:1',
    description: 'Square medium-format 120mm silver-halide proof frame with rebate indexing.',
    promptDirective:
      'Framed as a square 1:1 medium-format 120mm contact proof with dark silver-halide film rebate edges, quiet frame exposure numbering, and geometric symmetry',
    certificateTheme: 'ivory',
  },
  {
    id: 'widescreen_proscenium',
    label: 'Proscenium Aperture',
    shortLabel: 'Aperture 16:9',
    ratioLabel: '16:9',
    generationAspectRatio: '16:9',
    description: 'Widescreen theatrical proscenium letterbox aperture for cinematic staging.',
    promptDirective:
      'Framed in a widescreen 16:9 theatrical Proscenium aperture with expansive horizontal staging, asymmetric architectural depth, and quiet dark curtain framing',
    certificateTheme: 'obsidian',
  },
];

export function getProsceniumFramingOption(
  id?: ProsceniumFramingId | string | null
): ProsceniumFramingOption {
  if (id) {
    const match = PROSCENIUM_FRAMING_OPTIONS.find((opt) => opt.id === id);
    if (match) return match;
  }
  return PROSCENIUM_FRAMING_OPTIONS[0];
}

export function getDefaultFramingForSlot(
  slot?: MimiCanonSlotDefinition | null
): ProsceniumFramingId {
  if (!slot) return 'full_bleed';
  if (slot.editionSlug === 'omni-loop-001-origin-fragment') return 'bifocal_ivory';
  if (slot.editionSlug === 'omni-loop-002-supermodel-cult') return 'contact_sheet';
  if (slot.editionSlug === 'omni-loop-003-the-interior') return 'bifocal_obsidian';
  return 'full_bleed';
}

export function getCanonSlotByEditionSlug(slug?: string): MimiCanonSlotDefinition | undefined {
  if (!slug) return undefined;
  return MIMI_CANON_SLOTS.find((slot) => slot.editionSlug === slug);
}

export function getDefaultPromptSelections(
  slot: MimiCanonSlotDefinition
): Record<BuildablePromptModule['id'], string> {
  const result = {} as Record<BuildablePromptModule['id'], string>;
  for (const mod of slot.promptModules) {
    result[mod.id] = mod.defaultOptionId;
  }
  return result;
}

export function compileBuildableCanonPrompt(params: {
  slot: MimiCanonSlotDefinition;
  selections: Record<BuildablePromptModule['id'], string>;
  dollTag?: string;
  selectedReference?: CanonReferencePlate | null;
  framingId?: ProsceniumFramingId;
  customTwist?: string;
}): string {
  const cleanTag = (params.dollTag || '*Mimi').trim() || '*Mimi';
  const normalizedTag = cleanTag.startsWith('*') ? cleanTag : `*${cleanTag}`;

  const parts: string[] = [];
  for (const mod of params.slot.promptModules) {
    const selectedId = params.selections[mod.id] || mod.defaultOptionId;
    const option =
      mod.options.find((opt) => opt.id === selectedId) || mod.options[0];
    if (option) {
      parts.push(option.promptFragment.replaceAll('{{DOLL_TAG}}', normalizedTag));
    }
  }

  const framing = params.framingId ? getProsceniumFramingOption(params.framingId) : null;
  const framingClause = framing
    ? `Proscenium framing (${framing.label}, ${framing.ratioLabel}): ${framing.promptDirective}.`
    : '';

  const refCue = params.selectedReference?.motifCue
    ? `Visual canon reference anchor: ${params.selectedReference.label} (${params.selectedReference.motifCue}).`
    : '';

  const twist = (params.customTwist || '').trim();
  const twistClause = twist ? `Curator spin-off direction: ${twist}.` : '';

  const body = parts.join(', ');

  return [
    `${body}.`,
    framingClause,
    refCue,
    twistClause,
    params.slot.baseStyleGuard,
  ]
    .filter(Boolean)
    .join(' ');
}
