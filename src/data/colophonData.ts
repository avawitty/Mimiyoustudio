import type { ViewMode } from '../components/NavigationMenu';

export type ColophonPhaseId =
  | 'all'
  | 'foundation'
  | 'composition'
  | 'discovery'
  | 'circulation';

export interface ColophonEssayBlock {
  id: string;
  kind: 'paragraph' | 'proposition' | 'coda';
  text: string;
}

export interface ColophonChamberGuide {
  id: ViewMode;
  code: string;
  title: string;
  phase: Exclude<ColophonPhaseId, 'all'>;
  phaseLabel: string;
  purpose: string;
  intention: string;
  howToUtilize: string[];
  connectedTo: { view: ViewMode; label: string }[];
}

export interface ColophonPracticeStep {
  step: string;
  verb: string;
  title: string;
  summary: string;
  primaryChamber: ViewMode;
  primaryChamberLabel: string;
}

export const COLOPHON_ESSAY = {
  kicker: 'Chapter 13 · Colophon & Curatorial Methodology',
  heading: 'Mimi, in Several Senses',
  rawHeading: 'MIMI, IN SEVERAL SENSES',
  subtitle: 'An origin, a methodology, a small study in cultural transmission.',
  blocks: [
    {
      id: 'p1',
      kind: 'paragraph',
      text: 'In cultural theory, a meme describes an element of culture that circulates through imitation, adaptation, and transmission. Images, gestures, expressions, ideas, and aesthetic conventions acquire meaning as they travel between people and contexts.',
    },
    {
      id: 'p2',
      kind: 'paragraph',
      text: 'Mimi is an affectionate reinterpretation of that concept.',
    },
    {
      id: 'p3',
      kind: 'paragraph',
      text: 'And .you introduces the individual into the equation.',
    },
    {
      id: 'p4',
      kind: 'paragraph',
      text: 'Not merely a recipient of cultural influence, but an interpreter, a participant, and a maker of meaning.',
    },
    {
      id: 'p5',
      kind: 'paragraph',
      text: 'Every person encounters culture through a distinct constellation of references: the images they collect, the language they favor, the objects they preserve, the histories they investigate, and the creative possibilities they imagine.',
    },
    {
      id: 'p6',
      kind: 'paragraph',
      text: 'Mimi.you exists to make those relationships more legible.',
    },
    {
      id: 'p7',
      kind: 'paragraph',
      text: 'Part field guide, part creative studio, part evolving archive, Mimi offers instruments for examining cultural references, researching their lineages, identifying meaningful relationships, and composing something original from what one discovers.',
    },
    {
      id: 'p8',
      kind: 'paragraph',
      text: 'Its methodology is rooted in a simple proposition:',
    },
    {
      id: 'p9',
      kind: 'proposition',
      text: 'Taste is neither arbitrary nor fixed. It can be observed, articulated, questioned, cultivated, and transformed.',
    },
    {
      id: 'p10',
      kind: 'paragraph',
      text: 'My background in social media and creative direction informs this perspective. Digital culture is not simply a procession of trends. It is an ongoing exchange of symbols, narratives, behaviors, and interpretations.',
    },
    {
      id: 'p11',
      kind: 'paragraph',
      text: 'Mimi extends that observation into a creative practice.',
    },
    {
      id: 'p12',
      kind: 'paragraph',
      text: 'Here, a reference is not a verdict. A pattern is not a prescription. An interpretation is not automatically a fact.',
    },
    {
      id: 'p13',
      kind: 'paragraph',
      text: 'Creative propositions are welcomed as material for inquiry, while research, attribution, context, and thoughtful disagreement remain essential to their development.',
    },
    {
      id: 'p14',
      kind: 'paragraph',
      text: 'The intention is not to tell anyone who they are, but to give them more ways to express what they notice, imagine, and wish to make.',
    },
    {
      id: 'p15',
      kind: 'paragraph',
      text: 'Art can offer a means of reflection, connection, experimentation, and renewal. Mimi is built around that possibility, without claiming to replace the human relationships or forms of care that exist beyond the screen.',
    },
    {
      id: 'p16',
      kind: 'paragraph',
      text: 'An inquiry into the circulation of culture. An instrument for the individual who encounters, interprets, and transforms it.',
    },
    {
      id: 'p17',
      kind: 'coda',
      text: 'Mimi, and you.',
    },
  ] as ColophonEssayBlock[],
  dedication: 'With all love and aesthetic guidance from my feline companions.',
} as const;

export interface ColophonConstituency {
  number: string;
  title: string;
  subtitle: string;
  paragraphs: string[];
}

export const COLOPHON_INTENTION_AND_APPLICATION = {
  kicker: '02. Intention & Application',
  intelligence: {
    heading: 'An Intelligence of Intention',
    subtitle: 'On creative agency, the acquisition of new mediums, and the dignity of an output.',
    paragraphs: [
      'Mimi is conceived as an aesthetic intelligence, but perhaps more precisely, as an intelligence of intention.',
      'Its purpose is not to replace the creative individual, nor to suggest that the generation of an image constitutes the entirety of a creative practice. Rather, it is to offer infrastructure around the act of imagining—to make an intention more articulate, more communicable, and more readily developed into something that can exist beyond the imagination.',
      'A photographer may wish to become more acquainted with editorial direction. A stylist may wish to explore publishing. A researcher may discover an affinity for visual storytelling. An individual with a cultivated sensibility may not yet possess the vocabulary or technical repertoire through which to express it.',
      'Creative disciplines need not remain isolated from one another.',
      'Mimi offers an environment in which individuals can encounter the methodologies of adjacent practices: production planning, visual research, art direction, editorial composition, material curation, campaign development, and publication.',
      'The application is designed to accommodate the space between an initial curiosity and a realized work, including the revisions, references, disagreements, and discoveries that give a creative proposition its substance.',
      'Sometimes the resulting edition is a blueprint for something yet to be made. Sometimes it is a companion to an existing work. Sometimes the publication is itself the work.',
      'Each deserves a form worthy of its intention.',
    ],
  },
  constituencies: {
    heading: 'The Constituencies of Mimi',
    subtitle: 'Several ways of inhabiting the same atelier.',
    items: [
      {
        number: '01',
        title: 'The Image-Maker',
        subtitle: 'Photography, art direction & visual production',
        paragraphs: [
          'For photographers, filmmakers, and visual artists developing the conditions under which an image might come into existence.',
          'Use Mimi to investigate visual lineages, conceptualize editorial photographs, develop treatments, experiment with generated visual studies, and articulate the atmosphere of a prospective shoot.',
          'Through successive Studio revisions, Darkroom experiments, and Loom production manifests, an initial visual intuition can become a communicable production brief—something to bring into conversation with collaborators, subjects, stylists, and other image-makers.',
          'The generated image need not be the destination. It may be a rehearsal for the photograph that has yet to be taken.',
        ],
      },
      {
        number: '02',
        title: 'The Aesthetic Individual',
        subtitle: 'Creative identity, taste & personal infrastructure',
        paragraphs: [
          'For creatives, creators, and individuals interested in understanding the sensibilities that inform their work.',
          'The Tailor, Aesthetic Dossier, and Stands offer a means of articulating visual preferences, linguistic signatures, cultural affinities, material inclinations, and creative boundaries.',
          'Rather than repeatedly explaining one\'s taste from the beginning, an individual can cultivate a revisable aesthetic profile that informs future projects, supports collaboration, and travels into other creative environments through deliberately shared editions and portable context.',
          'Taste becomes something one can work with, not merely something one possesses.',
        ],
      },
      {
        number: '03',
        title: 'The Inquisitive',
        subtitle: 'Research, writing & cultural investigation',
        paragraphs: [
          'For writers, students, researchers, and the perpetually curious.',
          'A question need not disappear into the chronology of a conversation. Through Scry Engine and The Studio, inquiries can be developed into structured editorial studies, annotated visual essays, research outlines, and thematic monographs.',
          'These editions may serve as preliminary architectures for longer writing, collections of references to investigate further, or accessible publications through which to share a developing interest with others.',
          'Retrieved citations remain distinguishable from interpretation. A generated synthesis is an invitation to further inquiry, not a substitute for scholarly verification.',
        ],
      },
      {
        number: '04',
        title: 'The Curator',
        subtitle: 'Styling, fashion, objects & independent houses',
        paragraphs: [
          'For stylists, designers, collectors, brands, and those whose creative practices revolve around the selection and arrangement of objects.',
          'The Wardrobe and The Pocket provide an evolving repository of garments, products, materials, references, and curatorial observations. The Edit offers a framework for translating these collections into contextualized editorial propositions.',
          'A collection may become a seasonal lookbook, a photographic treatment, a styling narrative, an annotated object ledger, or a publication connecting the reader to the maker, the material, and the curator.',
          'Objects need not circulate independently of the stories that make them meaningful.',
        ],
      },
      {
        number: '05',
        title: 'The Cultural Communicator',
        subtitle: 'Social media, campaigns & community',
        paragraphs: [
          'For social media managers, creative strategists, independent publishers, and brands interested in cultivating participation rather than simply accumulating impressions.',
          'Through The Loom and The Studio, a central campaign intention can be translated into platform-specific narratives, visual assets, production specifications, and editorial editions.',
          'The zine introduces another format into the repertoire of digital communication: a cultural object that can be read, shared, revisited, and interpreted through the sensibilities of its audience.',
          'Rather than asking an audience only to observe a concept or purchase a product, a campaign may invite individuals to explore what that concept means within their own aesthetic worlds.',
          'Virality may be pursued not solely through repetition, but through the invitation to reinterpret.',
        ],
      },
      {
        number: '06',
        title: 'The Speculative Self',
        subtitle: 'Imagination, aspiration & possible worlds',
        paragraphs: [
          'For individuals curious about the lives, disciplines, environments, and aesthetic worlds they might inhabit.',
          'Mimi offers a space in which to visualize possibilities, experiment with creative identities, and give form to aspirations that may otherwise remain abstract.',
          'An imagined editorial, a speculative interior, a personal manifesto, or a fictional portrait may become an instrument for examining what one wishes to cultivate, experience, or create.',
          'Here, manifestation is understood as a creative practice of visualization and articulation—not a prediction, promise, or mechanism for determining reality.',
          'The imagined world remains available for revision.',
        ],
      },
      {
        number: '07',
        title: 'The Conversational Publisher',
        subtitle: 'Personal inquiry & the circulation of ideas',
        paragraphs: [
          'For those who have encountered something meaningful in a conversation with artificial intelligence but found the conversation itself an awkward object to share.',
          'A transcript preserves the sequence of an exchange. An edition can preserve its significance.',
          'Mimi offers a means of transforming a developing question, an interesting discovery, or an extended dialogue into an intentional publication—one with context, visual direction, an editorial voice, and a discernible point of view.',
          'The individual can decide what belongs in the work, what requires further investigation, and what ought to remain private.',
          'The result is not necessarily a record of everything that was said, but an articulation of what was worth carrying forward.',
        ],
      },
      {
        number: '08',
        title: 'The Interlocutor',
        subtitle: 'Shared concepts & plural sensibilities',
        paragraphs: [
          'For friends, collaborators, and creative communities interested in exploring the same subject through different aesthetic and intellectual lenses.',
          'A shared reference need not produce a shared conclusion. Two individuals may investigate the same movement, object, question, or imagined world and arrive at entirely different editorial expressions.',
          'Through the circulation of editions, the exchange of references, and the development of individual aesthetic profiles, Mimi encourages a form of creative correspondence.',
          'Not consensus, necessarily, but the pleasure of discovering how differently something can be seen.',
        ],
      },
    ] as ColophonConstituency[],
  },
  editionAsMedium: {
    heading: 'The Edition as Medium',
    paragraphs: [
      'Mimi proposes the digital zine as more than a container for generated content.',
      'It is a compositional medium in its own right: capable of accommodating photography, illustration, research, typography, personal narrative, material archives, conceptual studies, and the documentation of creative processes.',
      'An edition may function as a pitch, a portfolio supplement, a production document, an exhibition companion, a research notebook, a campaign artifact, or an independently authored publication.',
      'Its value is not contingent upon every element having been generated. Original photography, existing artwork, manually authored passages, collected references, and AI-assisted studies can coexist within an editorial architecture directed by the individual.',
      'The intention is to offer a form of output that does not diminish the work it contains.',
      'A creative practice deserves more than a transcript of its instructions.',
    ],
  },
  creativeSovereignty: {
    heading: 'A Note on Creative Sovereignty',
    paragraphs: [
      'Mimi does not presume that an individual must become an AI artist in order to benefit from artificial intelligence.',
      'One may use the application to prepare for entirely analogue work. One may use it to organize an existing practice, investigate an unfamiliar discipline, articulate a creative direction, or publish work made elsewhere.',
      'Generation is an instrument within the atelier, not its governing philosophy.',
      'The individual remains responsible for the intention, the selection, the revision, the attribution, and the decision to circulate.',
      'Mimi is not intended to make the creative individual redundant.',
      'It is intended to make more creative practices accessible to the individual.',
    ],
  },
} as const;

export const COLOPHON_PHASES: { id: ColophonPhaseId; label: string }[] = [
  { id: 'all', label: 'All Chambers' },
  { id: 'foundation', label: 'Identity & Calibration' },
  { id: 'discovery', label: 'Discovery & Reflection' },
  { id: 'composition', label: 'Composition & Lab' },
  { id: 'circulation', label: 'Archive & Circulation' },
];

export const COLOPHON_PRACTICE_CYCLE: ColophonPracticeStep[] = [
  {
    step: '01',
    verb: 'Notice & Collect',
    title: 'Gather fragments without premature judgment',
    summary:
      'Deposit images, links, garments, quotes, and fleeting observations into The Pocket or The Wardrobe as raw specimens and semantic anchors.',
    primaryChamber: 'archive',
    primaryChamberLabel: 'Stands & Pocket',
  },
  {
    step: '02',
    verb: 'Research & Trace',
    title: 'Investigate lineages, tensions, and context',
    summary:
      'Bring a motif or question into Scry Engine and Aesthetic Dossier to examine historical origins, dialectical counterpoints, and conceptual relationships.',
    primaryChamber: 'scry',
    primaryChamberLabel: 'Scry Engine',
  },
  {
    step: '03',
    verb: 'Articulate & Calibrate',
    title: 'Observe and refine evolving aesthetic stances',
    summary:
      'Use The Tailor and Aesthetic Dossier to test visual axes, establish preferred vocabulary or boundaries, and inspect provenance without freezing identity in place.',
    primaryChamber: 'tailor',
    primaryChamberLabel: 'The Tailor',
  },
  {
    step: '04',
    verb: 'Compose & Bind',
    title: 'Transform inquiry into an original publication',
    summary:
      'Synthesize notes, @ specimens, # anchors, Foundry plate identities, Darkroom treatments, and Loom campaign specs in The Studio to bind a multi-act zine monograph.',
    primaryChamber: 'studio',
    primaryChamberLabel: 'The Studio',
  },
  {
    step: '05',
    verb: 'Circulate & Revisit',
    title: 'Share deliberately or preserve in private study',
    summary:
      'Keep editions private on your Stands, share unlisted tokens with trusted interlocutors, or stage public monographs and digests in The Proscenium and The Edit.',
    primaryChamber: 'clique',
    primaryChamberLabel: 'The Proscenium',
  },
];

export const COLOPHON_CHAMBERS: ColophonChamberGuide[] = [
  {
    id: 'studio',
    code: '01',
    title: 'The Studio',
    phase: 'composition',
    phaseLabel: 'Composition & Lab',
    purpose:
      'The central editorial worktable where raw notes, media attachments, archival references, and grounded research are composed into multi-act zine monographs and publication instruments.',
    intention:
      'To treat writing and visual direction as an evidence-aware inquiry—separating documented facts, analytical inferences, and creative propositions while shaping an original work.',
    howToUtilize: [
      'Jot quick notes, images, video, or audio into the desk and tap Scribe to hold them privately as a working draft—zero generation occurs until you are ready.',
      'Type @ to reference saved specimens from The Pocket, add # semantic anchors, or configure Sonic Direction, Editorial Layout, and Aesthetic Calibration.',
      'When a scribed draft is ready to become a full publication, tap Compose to review the Editorial Checkpoint and generate a structured monograph (signed-out visitors can run strictly capped text-only Lite previews before creating a free account).',
    ],
    connectedTo: [
      { view: 'archive', label: 'Stands & Pocket' },
      { view: 'tailor', label: 'The Tailor' },
      { view: 'scry', label: 'Scry Engine' },
    ],
  },
  {
    id: 'scry',
    code: '03',
    title: 'Scry Engine',
    phase: 'discovery',
    phaseLabel: 'Discovery & Reflection',
    purpose:
      'A six-mode cultural research and discovery console for tracing lineages, dialectical counterpoints, material histories, and adjacent references across web sources, personal archives, or dormant motifs.',
    intention:
      'To widen a creative hunch beyond algorithmic echo chambers—surfacing historical context, unexpected juxtapositions, and attribution before conclusions harden.',
    howToUtilize: [
      'Enter a cultural reference, movement, object, or question into the Dialectical Vector Console and choose a discovery mode such as Lineage, Contrast, or Shadow.',
      'Select whether to search grounded external sources, your own saved items, or Shadow Memory traces—unsigned-in visitors receive capped text previews grounded against open encyclopedic citations.',
      'Review each finding’s provenance, save resonant fragments to The Pocket, or seed a finding directly into The Studio as a research prompt.',
    ],
    connectedTo: [
      { view: 'dossier', label: 'Aesthetic Dossier' },
      { view: 'studio', label: 'The Studio' },
      { view: 'archive', label: 'Stands & Pocket' },
    ],
  },
  {
    id: 'archive',
    code: '05',
    title: 'Stands & Pocket (Atelier)',
    phase: 'circulation',
    phaseLabel: 'Archive & Circulation',
    purpose:
      'Your personal evolving archive: The Pocket houses collected fragments, specimens, folders, and semantic anchors, while The Stands preserve bound zine issues across draft, private, and published states.',
    intention:
      'To give fleeting cultural encounters a durable, organized home where references remain reusable material rather than disposable bookmarks.',
    howToUtilize: [
      'Save zine cards, quotes, images, and web references into nested Pocket folders, and tag key motifs as # semantic anchors.',
      'Assign roles to specimens (such as citation, visual treatment, or motif) so they can be summoned via @ inside The Studio.',
      'Switch to The Stands to revisit bound issues, reopen revisions in Studio, export portable backups, or manage circulation.',
    ],
    connectedTo: [
      { view: 'studio', label: 'The Studio' },
      { view: 'the_edit', label: 'The Edit' },
      { view: 'clique', label: 'The Proscenium' },
    ],
  },
  {
    id: 'tailor',
    code: '02',
    title: 'The Tailor',
    phase: 'foundation',
    phaseLabel: 'Identity & Calibration',
    purpose:
      'An interactive calibration desk—featuring a visual Contact Sheet, nine stylistic axes, typography registry, negative-space boundaries, and optional Celestial profile—for articulating your current aesthetic sensibility.',
    intention:
      'To treat taste as an observable, revisable language you actively direct rather than a static personality label.',
    howToUtilize: [
      'Populate the nine-frame Contact Sheet with formative images and run a board reading, or adjust stylistic axes manually.',
      'Specify favored typographic pairings, chromatic palettes, and explicit creative boundaries (tropes or clichés you wish to avoid).',
      'Snapshot a named Style DNA version and apply it to The Studio whenever you want your current calibration to inform editorial tone and layout.',
    ],
    connectedTo: [
      { view: 'dossier', label: 'Aesthetic Dossier' },
      { view: 'studio', label: 'The Studio' },
    ],
  },
  {
    id: 'dossier',
    code: '00',
    title: 'Aesthetic Dossier',
    phase: 'foundation',
    phaseLabel: 'Identity & Calibration',
    purpose:
      'A multi-chapter monograph of your articulated taste profile—mapping formal preferences, atmospheric registers, cultural lineages, productive dialectics, idiolect, and claim provenance.',
    intention:
      'To make the constellation of references you inhabit legible, questionable, and open to revision—keeping every interpretive observation distinct from fixed identity.',
    howToUtilize: [
      'Navigate across the Dossier chapters (Portrait, Formal, Atmospheric, Cultural, Dialectics, Boundaries, Provenance, and Idiolect) to read how your calibrated inputs cohere.',
      'Inspect the provenance of any attribute to see whether it was explicitly declared by you or proposed from studio work, and edit or dispute anything that no longer fits.',
      'Send selected lineages to Scry Engine for deeper historical inquiry, or apply voice governance directly to The Studio.',
    ],
    connectedTo: [
      { view: 'tailor', label: 'The Tailor' },
      { view: 'scry', label: 'Scry Engine' },
      { view: 'studio', label: 'The Studio' },
    ],
  },
  {
    id: 'darkroom',
    code: '07',
    title: 'The Darkroom',
    phase: 'composition',
    phaseLabel: 'Composition & Lab',
    purpose:
      'An optical image-reading and material treatment laboratory for inspecting visual compositions, developing reusable film/paper recipes, and pairing imagery with ambient soundscapes.',
    intention:
      'To slow down how we look at images—separating observable visual facts (light, grain, geometry, palette) from interpretive hypotheses before applying stylistic treatments.',
    howToUtilize: [
      'Stage a photograph or batch of visual artifacts in the catalyst tray to extract chromatic DNA, formal composition notes, and separated visual facts vs. hypotheses.',
      'Test tactile treatment recipes (such as silver gelatin grain, cyanotype, or uncoated stock) and compare the treated specimen against the original.',
      'Save custom recipes so they appear in The Studio’s Visual Treatments drawer, or deposit treated plates straight into The Pocket.',
    ],
    connectedTo: [
      { view: 'studio', label: 'The Studio' },
      { view: 'archive', label: 'Stands & Pocket' },
    ],
  },
  {
    id: 'mirror',
    code: '06',
    title: 'Obsidian Mirror',
    phase: 'discovery',
    phaseLabel: 'Discovery & Reflection',
    purpose:
      'A quiet contemplative chamber offering a five-part daily synthesis, botanical emblem, and small creative exercise drawn from the motifs currently circulating in your archive.',
    intention:
      'To offer a slower rhythm of reflection and creative renewal—explicitly framed as poetic provocation for art-making rather than fortune-telling or prescription.',
    howToUtilize: [
      'Open the Mirror when seeking a reflective pause or oblique entry point into a creative block.',
      'Read the five-part synthesis alongside its botanical motif and note any tension or image worth testing.',
      'Carry the closing creative exercise into The Studio or launch a motif into Scry Engine to research its historical roots.',
    ],
    connectedTo: [
      { view: 'studio', label: 'The Studio' },
      { view: 'scry', label: 'Scry Engine' },
    ],
  },
  {
    id: 'salon',
    code: '08',
    title: 'Curatorial Salon',
    phase: 'composition',
    phaseLabel: 'Composition & Lab',
    purpose:
      'A conversational and real-time voice consultation space for talking through half-formed ideas, testing editorial angles, and sketching multimodal studies before binding an issue.',
    intention:
      'To give spoken intuition and rough dialogue a constructive sounding board—welcoming disagreement, clarification, and reframing prior to formal composition.',
    howToUtilize: [
      'Converse by text or connect a live voice session when working through an ambiguous thesis, exhibition sequence, or creative direction brief.',
      'Use companion modules to test short motion or acoustic studies alongside your conceptual notes.',
      'Save distilled fragments or clarified questions to The Pocket and bring them to The Studio worktable.',
    ],
    connectedTo: [
      { view: 'studio', label: 'The Studio' },
      { view: 'dossier', label: 'Aesthetic Dossier' },
    ],
  },
  {
    id: 'clique',
    code: '09',
    title: 'The Proscenium & Field Guide',
    phase: 'circulation',
    phaseLabel: 'Archive & Circulation',
    purpose:
      'The public exhibition hall, foundational Field Guide library, and unified Circulation desk for reading curated monographs, searching peer handles, and governing friend-aware publication visibility.',
    intention:
      'To treat digital publishing as an intentional act of cultural exchange—supporting public exhibitions, token-guarded unlisted sharing, and friend-gated editions without fragmenting into separate social feeds.',
    howToUtilize: [
      'Explore the Field Guide tab to read foundational monographs and staple cultural references across disciplines.',
      'Visit The Stage to browse public exhibitions and seasonal editorial syntheses.',
      'Open My Circulation to search by @handle, title, or #tag—connected friends reveal both friends-only and public editions, while non-friends surface public editions only.',
    ],
    connectedTo: [
      { view: 'archive', label: 'Stands & Pocket' },
      { view: 'the_edit', label: 'The Edit' },
      { view: 'studio', label: 'The Studio' },
    ],
  },
  {
    id: 'the_edit',
    code: '10',
    title: 'The Edit',
    phase: 'circulation',
    phaseLabel: 'Archive & Circulation',
    purpose:
      'An editorial storytelling and commerce desk for assembling curated object selections, separating material facts from critical commentary, and generating standalone embed cards.',
    intention:
      'To bring curatorial rigor and honest provenance to object recommendation—replacing impulse-driven feeds with contextualized critique and enduring utility.',
    howToUtilize: [
      'Import a source pack of objects or garments from The Wardrobe or The Pocket into Accession.',
      'Develop an editorial thesis in Direction that clearly distinguishes verifiable material specifications from personal curatorial perspective.',
      'Preview and authorize embeddable cards in Circulation for external newsletters, journals, or storefronts.',
    ],
    connectedTo: [
      { view: 'wardrobe', label: 'The Wardrobe' },
      { view: 'archive', label: 'Stands & Pocket' },
    ],
  },
  {
    id: 'wardrobe',
    code: '11',
    title: 'The Wardrobe',
    phase: 'composition',
    phaseLabel: 'Composition & Lab',
    purpose:
      'A material archive for cataloging personal garments and objects, tracking wear longevity and textile care, and assembling silhouette capsules.',
    intention:
      'To honor dress and everyday objects as lived cultural expression—cultivating attentiveness to silhouette, craft, and repeat wear over disposable trend cycles.',
    howToUtilize: [
      'Catalog owned pieces or researched acquisitions with fabrication notes, provenance, and wear ledger entries.',
      'Group garments into seasonal or conceptual styling capsules to study proportion and palette harmony.',
      'Bridge any capsule directly into The Studio as visual/material inquiry or into The Edit for annotated commentary.',
    ],
    connectedTo: [
      { view: 'the_edit', label: 'The Edit' },
      { view: 'studio', label: 'The Studio' },
    ],
  },
  {
    id: 'profile',
    code: '12',
    title: 'Identity Vault',
    phase: 'foundation',
    phaseLabel: 'Identity & Calibration',
    purpose:
      'Your account governance, privacy, local-first storage vault, portable JSON/IndexedDB backup console, and authentication settings.',
    intention:
      'To ensure individual agency over personal data—allowing you to work locally in Ghost Mode, inspect exactly what is stored, export complete archives, or sync across devices on your own terms.',
    howToUtilize: [
      'Configure your reader handle, linguistic locale, and optional opt-in calibration privacy controls.',
      'Inspect local storage and IndexedDB Archive Vault health, download full JSON backups, or restore portable archives cleanly.',
      'Sign in when you wish to synchronize issues across devices or authorize public/unlisted Proscenium publications.',
    ],
    connectedTo: [
      { view: 'dossier', label: 'Aesthetic Dossier' },
      { view: 'clique', label: 'The Proscenium' },
    ],
  },
  {
    id: 'shadow_memory',
    code: 'SM',
    title: 'Shadow Memory',
    phase: 'discovery',
    phaseLabel: 'Discovery & Reflection',
    purpose:
      'A quiet substrate indexing unapproved traces, paused inquiries, pinned chambers, and recurring motifs you noticed once and set aside.',
    intention:
      'To preserve room for productive ambivalence and second thoughts—recognizing that what we hesitate over or leave unfinished often holds future creative value.',
    howToUtilize: [
      'Visit Shadow Memory to review dormant motifs, pinned workspace links, and unpromoted Pocket fragments.',
      'Promote a dormant motif into Scry Engine when you are ready to investigate its lineage.',
      'Dismiss or clear traces at any time so your archive reflects only what you choose to carry forward.',
    ],
    connectedTo: [
      { view: 'scry', label: 'Scry Engine' },
      { view: 'archive', label: 'Stands & Pocket' },
    ],
  },
  {
    id: 'the_loom',
    code: '14',
    title: 'The Loom',
    phase: 'circulation',
    phaseLabel: 'Archive & Circulation',
    purpose:
      'A campaign compiler and orchestration atelier that translates a central creative or commercial intention into independently reasoned platform strategies, cross-functional business associate dossiers, and a deduplicated production manifest with per-asset reference attachments.',
    intention:
      'To do for campaign distribution and stakeholder alignment what Tailor does for aesthetic identity—preserving coherent conviction across distinct mediums without generic resized repetition.',
    howToUtilize: [
      'Establish or synchronize a reusable Brand Doctrine from Axis 10 (Brand Likeness) with optional Personal Tailor conditioning and session-scoped Aura or Chromatic Theme overrides.',
      'Originate a Source Campaign via Ideate, Comprehend, or Translate, bind @Concordance references, and attach per-row visual or brief references directly inside the Asset Manifest—which Lift gathers automatically upon review.',
      'Approve Creative Approach variations, pull compiled Loom specs and references straight into The Studio via Pull Spec from Loom, or export Markdown and JSON-LD packages.',
    ],
    connectedTo: [
      { view: 'tailor', label: 'The Tailor' },
      { view: 'studio', label: 'The Studio' },
      { view: 'foundry', label: 'The Foundry' },
      { view: 'clique', label: 'The Proscenium' },
    ],
  },
  {
    id: 'foundry',
    code: '15',
    title: 'The Foundry',
    phase: 'composition',
    phaseLabel: 'Composition & Lab',
    purpose:
      'A dedicated visual plate identity atelier for authoring, personalizing, exporting, and persisting the grounded architectural stand-in plates that populate Mimi editions prior to optional AI image generation.',
    intention:
      'To make undeveloped editorial plates deliberate typographic and architectural objects carrying your house imprint, surface craft, and motif vocabulary—rather than disposable placeholders.',
    howToUtilize: [
      'Start from predefined Imprint, Surface, or Cinematic Zine layout templates—or compose from scratch across Repertoire (6 structural archetypes), Composition (12 editorial slots and destination-gated QR metadata), Imprint, and Surface (16 procedural stocks and custom SVG Motif Cabinet).',
      'Optionally sync house logos or Axis 02 Chromatic Themes from The Tailor in one click while keeping Foundry values independently editable, and export any live plate directly as a high-resolution PNG, WebP, JPEG, or vector SVG.',
      'Save an account default for every newly composed edition, switch presets per session inside Studio’s composition bar, or restyle undeveloped stand-in plates on existing editions without ever overwriting generated or uploaded photography.',
    ],
    connectedTo: [
      { view: 'studio', label: 'The Studio' },
      { view: 'tailor', label: 'The Tailor' },
      { view: 'darkroom', label: 'The Darkroom' },
      { view: 'the_loom', label: 'The Loom' },
    ],
  },
];

export interface ColophonPatronageNote {
  id: 'patronage' | 'proscenium-edit' | 'mimi-key';
  code: string;
  title: string;
  principle: string;
  explanation: string;
  operationalNotes: string[];
  referenceBasis: string;
}

export const COLOPHON_PATRONAGE_AND_KEY_GUIDE = {
  kicker: '05. Patronage, Circulation & Provenance',
  heading: 'Membership, Highlighted Editions & The Mimi Key',
  intro:
    'Cultural tools require clear economic and attribution boundaries so readers always know what remains free, how deep research is funded, why an edition is featured on The Proscenium, and whose curatorial voice stands behind every recommendation.',
  notes: [
    {
      id: 'patronage',
      code: '01',
      title: 'Open Local Atelier, Sustained Patronage & Self-Service Billing',
      principle:
        'Manual journaling, local Studio drafting, PDF/PNG/9:16 exports, Pocket archiving, and private/unlisted sharing remain free by default. You retain your rights in personal journals, uploads, and original material you provide, and as between Mimi and you, Mimi claims no ownership of eligible user-created outputs.',
      explanation:
        'Subject to applicable law, third-party rights, and service terms, you may use and commercialize eligible outputs within your plan’s permissions. Commercial-use tiers govern access to Mimi’s platform services and licensed features rather than restricting independently owned user content: Atelier supports individual professional work within tier limits, Proscenium Patron supports public exhibition, The Edit commerce embeds, and small studio operations, and multi-seat organizations or automated bulk pipelines require separate organization licensing.',
      operationalNotes: [
        'Signed-Out Guest Previews (Strictly Capped): Visitors without an account can run up to 5 live text-only previews per UTC day (max 2/minute per hashed IP) across Studio Lite zines, Scry Engine (with open encyclopedic citations), and Fast Spark—with zero-cost browser speech playback and no media generation or scraping.',
        'Reader & Local Atelier (Free Account): Manual journaling, local-first Studio composition, PDF/PNG/9:16 exports, Pocket/Wardrobe archives, free private/unlisted sharing, plus verified-account allowances on baseline text, voice (TTS), and plate generation.',
        '🕷️ The Corps ($5/mo or $47/yr · Save 22%): Entry-level cultural participant membership unlocking flagship deep-reasoning text, studio image & voice models, live web grounding (with automatic baseline fallback), aesthetic identity calibration, and active circulation.',
        '👻 Atelier Membership ($14/mo or $133/yr · Save 21%): Expanded flagship research synthesis, Cloud Stand sync, personal Mimi Key issuance, Custom Darkroom recipes, and individual commercial client deliverables within limits.',
        '🦢 Proscenium Patron & House ($38/mo or $360/yr · Save 21%): Adds monthly Highlighted Proscenium staging, The Edit commerce/editorial embeds, and small studio operations (teams require org licensing).',
      ],
      referenceBasis: 'Reader-supported literary monograph patronage · Strictly capped guest previews · Self-service billing governance',
    },
    {
      id: 'proscenium-edit',
      code: '02',
      title: 'Highlighted Proscenium Editions, Curatorial Review & Affiliate Commentary',
      principle:
        'Reserving a Spotlight slot never auto-publishes an unreviewed draft, grants recurring membership by mistake, or blurs material specification with opinion.',
      explanation:
        'Writers, stylists, and independent houses publishing an occasional essay, lookbook, or seasonal guide do not need a recurring subscription: a Single-Issue Spotlight / Highlighted Proscenium Edition ($29 one-time pass) reserves 30 days on The Proscenium Stage plus a permanent canonical /z/:slug reader archive. Once you submit a completed edition, the curatorial desk reviews citations and formatting before scheduling its 30-day run. When circulating objects in The Edit, verifiable material specifications stay structurally separated from your critical or affiliate commentary.',
      operationalNotes: [
        'Single-Issue Spotlight ($29 once): 30-day Proscenium Stage feature and permanent /z/:slug hosting without recurring charges.',
        'Curated Stage Release: Submit your bound issue when ready; editorial review protects Stage quality before public release.',
        'Curator Attribution: Syndicated Edit embeds and outbound partner links append a transparent ?mimi_ref=handle.prefix stamp.',
      ],
      referenceBasis: 'Editorial church-and-state separation · Curated Proscenium exhibition',
    },
    {
      id: 'mimi-key',
      code: '03',
      title: 'The Mimi Key (mimi_sov_...) & Server-Proxied Entitlements',
      principle:
        'One discernible, account-bound key that ties authorship and metered Studio capabilities back to you—without exposing raw cloud developer keys in the browser.',
      explanation:
        'Issued from Section 08 of your Identity Vault, a Mimi Key (prefixed mimi_sov_) is generated with 256-bit cryptographic entropy. The raw secret is shown once; Mimi stores only a non-reversible SHA-256 digest and short prefix. Rather than asking readers to manage third-party cloud console credentials, your Mimi Key authenticates against Mimi’s own server-side curatorial proxy—dynamically clamped to your live entitlement tier—and stamps verifiable authorship onto published editions and affiliate commentary.',
      operationalNotes: [
        'Cryptographic Provenance: Binds published monographs, Style DNA snapshots, and Edit embeds back to your verified Mimi identity.',
        'Entitlement-Aware Scopes: Authorizes studio:compose, scry:discover, darkroom:read, and edit:embed within your active tier’s rate limit.',
        'Instant Revocation: Rotate or revoke any Mimi Key immediately from the Identity Vault without breaking archived issues.',
      ],
      referenceBasis: 'SHA-256 token digest storage · Live entitlement-clamped server proxy',
    },
  ] as ColophonPatronageNote[],
} as const;

export interface ColophonGenerationAccessTier {
  id: 'guest-preview' | 'baseline-account' | 'paid-tiers' | 'safeguards';
  code: string;
  title: string;
  allowance: string;
  summary: string;
  provisions: string[];
}

export const COLOPHON_GENERATION_ACCESS_TIERS = {
  kicker: '06. Generation Access, Capped Previews & Continuity',
  heading: 'Guest Previews, Baseline Models & Tiered Continuity',
  intro:
    'Mimi separates local-first authorship from metered synthesis so visitors can experience real text generation immediately under strict abuse caps, free accounts work reliably on lightweight models, and paid tiers unlock flagship depth with automatic fallback.',
  tiers: [
    {
      id: 'guest-preview',
      code: '01',
      title: 'Signed-Out Guest Previews (Strictly Capped)',
      allowance: 'Up to 5 text-only previews / UTC day · max 2 / min',
      summary:
        'Visitors browsing in a local Ghost session can test live text synthesis in Studio Lite zines, Scry Engine (paired with zero-cost encyclopedic citations), and Fast Spark without hitting dead local templates—capped per hashed network address and bounded by a shared global daily ceiling.',
      provisions: [
        'Strictly text-only: short prompt caps (1,200 chars for Lite zines, 320 chars for Scry & Fast Spark); no media uploads, image/video/music synthesis, or URL scraping.',
        'Zero-cost voice fallback: Daily Transmission and issue voiceovers play cleanly through built-in browser speech synthesis when signed out.',
        'Drafts never vanish: reaching the daily preview cap preserves your prompt and invites a free sign-in.',
      ],
    },
    {
      id: 'baseline-account',
      code: '02',
      title: 'Verified Free Account (Baseline Atelier)',
      allowance: 'Personal verified allowance · baseline models',
      summary:
        'Signing in with a verified email unlocks Mimi’s authenticated endpoints on lightweight text, baseline speech synthesis, and baseline plate generation—while manual Scribe drafts, Pocket/Wardrobe curation, exports, and private sharing remain unlimited.',
      provisions: [
        'Baseline text & speech: runs on fast, low-cost text and TTS models with zero-cost encyclopedic grounding fallback.',
        'Baseline plates: supports low-cost plate synthesis and optional zero-cost open image routing when configured.',
        'Graceful continuity: audio playback always falls back to local browser speech if managed credits are unavailable.',
      ],
    },
    {
      id: 'paid-tiers',
      code: '03',
      title: 'Paid Memberships (The Corps · Atelier · Patron)',
      allowance: 'Flagship models · automatic baseline fallback',
      summary:
        'Every paid membership unlocks Mimi’s highest-capability text reasoning, studio-grade image generation, higher-fidelity TTS voices, and live web/maps grounding—automatically stepping down to the baseline stack if a flagship model is temporarily busy.',
      provisions: [
        'Flagship deep synthesis & live search grounding across Studio, Scry, Salon, Darkroom, and Taste readings.',
        'Studio-resolution plate generation and multi-reference image direction with automatic fallback to baseline plates.',
        'Higher-fidelity voice synthesis with automatic fallback to fast baseline TTS and browser speech.',
      ],
    },
    {
      id: 'safeguards',
      code: '04',
      title: 'Privacy, Rate Limits & Boundary Architecture',
      allowance: 'Hashed IP counters · strict auth separation',
      summary:
        'Guest previews live on a dedicated, isolated endpoint so core authenticated APIs never relax their verified sign-in requirement.',
      provisions: [
        'One-way IP hashing: guest preview limits store only non-reversible SHA-256 digests and ignore spoofed forwarding headers.',
        'Fail-closed controls: shared rate-limit stores, global daily ceilings, and administrative pause controls protect platform availability.',
        'Server-only keys: model credentials stay exclusively on the server and are never exposed to the browser.',
      ],
    },
  ] as ColophonGenerationAccessTier[],
} as const;

export function filterColophonChambers(
  chambers: readonly ColophonChamberGuide[],
  phase: ColophonPhaseId,
  query: string
): ColophonChamberGuide[] {
  const normalizedQuery = query.trim().toLowerCase();
  return chambers.filter((chamber) => {
    if (phase !== 'all' && chamber.phase !== phase) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    const haystack = [
      chamber.code,
      chamber.title,
      chamber.phaseLabel,
      chamber.purpose,
      chamber.intention,
      ...chamber.howToUtilize,
      ...chamber.connectedTo.map((c) => c.label),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });
}

export interface ColophonLexiconEntry {
  term: string;
  partOfSpeech: string;
  chamber: string;
  definition: string;
  distinction: string;
}

export const COLOPHON_GRAMMAR_AND_VOCABULARY: readonly ColophonLexiconEntry[] = [
  {
    term: 'Scribe',
    partOfSpeech: 'verb / noun',
    chamber: 'The Studio',
    definition:
      'To jot down and preserve a working draft—holding text notes alongside images, video, audio clips, and references—so you can revisit and build off it before creating a full edition.',
    distinction: 'Scribe saves privately with zero AI generation; nothing is composed or published.',
  },
  {
    term: 'Compose',
    partOfSpeech: 'verb',
    chamber: 'The Studio',
    definition:
      'To take an active Studio desk or resumed Scribe draft through the Editorial Review Checkpoint and compile a full multi-plate edition using your chosen calibration and references.',
    distinction: 'Replaces “Lift.” Produces a private edition draft until you explicitly release it.',
  },
  {
    term: 'Pocket (♡)',
    partOfSpeech: 'noun / verb',
    chamber: 'Stands & Pocket',
    definition:
      'Mimi’s persistent personal collection (♡ unsaved · ♥ saved) for references, images, plates, objects, findings, passages, and motifs worth keeping without requiring immediate creative use.',
    distinction: 'Pocket is memory. Saving creates a non-duplicative canonical relationship; removing never deletes the source.',
  },
  {
    term: 'Open Desk (♧)',
    partOfSpeech: 'noun / verb',
    chamber: 'The Studio & Cross-App',
    definition:
      'Mimi’s curated working collection (♧ inactive · ♣ active) for references, materials, and plates promoted into active creative work and eligible for Studio’s Reference Compiler and Context Receipt.',
    distinction: 'Open Desk is intention; Studio is execution. Independent of Pocket—an item may live in Pocket, Open Desk, both, or neither.',
  },
  {
    term: 'Darkroom',
    partOfSpeech: 'noun',
    chamber: 'The Darkroom',
    definition:
      'The non-destructive optical and sonic laboratory for extracting visual facts, testing film or paper treatment recipes, and saving linked derivatives back to Pocket.',
    distinction: 'Always preserves the original Pocket specimen untouched.',
  },
  {
    term: 'Tailor',
    partOfSpeech: 'noun / verb',
    chamber: 'The Tailor',
    definition:
      'Your explicit aesthetic calibration desk housing Personal Tailor Style DNA and optional Brand Likeness guidelines across visual, chromatic, material, and typographic axes.',
    distinction: 'Nothing inferred becomes active until you review and approve a revision.',
  },
  {
    term: 'Scry',
    partOfSpeech: 'verb / noun',
    chamber: 'Scry Engine',
    definition:
      'Contextual cultural research across lineage, counterpoint, and archive traces that keeps verifiable citations separate from interpretive synthesis.',
    distinction: 'A retrieved reference is evidence to inspect, not an automatic endorsement.',
  },
  {
    term: 'The Edit',
    partOfSpeech: 'noun',
    chamber: 'The Edit',
    definition:
      'The editorial proofing and publishing desk where completed editions and curated object spreads pass through a release checklist for credits, visibility, and destination.',
    distinction: 'Drafts remain private until every required release step is explicitly confirmed.',
  },
  {
    term: 'Proscenium',
    partOfSpeech: 'noun',
    chamber: 'The Proscenium',
    definition:
      'The public exhibition stage, foundational Field Guide library, and friend-aware circulation threshold where intentionally released monographs are read.',
    distinction: 'Strictly separated from private Studio drafts and device-local Pocket records.',
  },
  {
    term: 'Obsidian Mirror',
    partOfSpeech: 'noun',
    chamber: 'Obsidian Mirror',
    definition:
      'A quiet reflective chamber for symbolic synthesis, cosmic transits, and site diagnostics—distinct from active multimedia drafting.',
    distinction: 'Framed as contemplative creative provocation rather than prescription.',
  },
  {
    term: 'The Loom',
    partOfSpeech: 'noun',
    chamber: 'The Loom',
    definition:
      'Mimi’s campaign intelligence and production atelier translating a central thesis into platform dossiers, business associate briefs, and a deduplicated Asset Manifest with per-row reference uploads.',
    distinction: 'Preserves strategic conviction across channels and hands off compiled specs plus attached references directly to Studio or Lift review.',
  },
  {
    term: 'The Foundry',
    partOfSpeech: 'noun',
    chamber: 'The Foundry',
    definition:
      'Mimi’s grounded plate identity chamber for crafting account-bound stand-in plate architectures, imprint marks, procedural surfaces, and high-resolution plate exports before optional AI image development.',
    distinction: 'Restyles undeveloped stand-in plates non-destructively and never overwrites developed AI imagery or uploaded photography.',
  },
] as const;

export interface ColophonMcpScopeEntry {
  scope: string;
  label: string;
  tools: string;
  accessMode: 'Read-Only' | 'Draft-Only';
  description: string;
}

export interface ColophonMcpStep {
  code: string;
  title: string;
  summary: string;
}

export const COLOPHON_MCP_GUIDE = {
  kicker: '07. Model Context Protocol · Account Linking',
  heading: 'Linking Mimi to External AIs via MCP',
  intro:
    'Mimi exposes a Streamable HTTP Model Context Protocol (MCP) server directly at /mcp. Rather than introducing a separate password or plugin system, your existing account-bound Mimi Keys (mimi_sov_...) serve as revocable Account Linking Tokens—allowing compatible assistants such as Claude Desktop, Cursor, Windsurf, or in-browser WebMCP agents to consult your synced context and return draft notes under strict, auditable scopes.',
  specs: [
    { label: 'MCP Endpoint', value: '/mcp' },
    { label: 'Discovery Document', value: '/.well-known/mcp.json' },
    { label: 'Transport', value: 'Streamable HTTP · JSON-RPC 2.0' },
    { label: 'Auth Header', value: 'Authorization: Bearer mimi_sov_...' },
    { label: 'Alternate Header', value: 'X-Mimi-Key: mimi_sov_...' },
    { label: 'Cloudflare WebMCP', value: 'Site MCP server · default /mcp' },
  ],
  steps: [
    {
      code: '01',
      title: 'Issue a Scoped Account Linking Key',
      summary:
        'Open Account Vault → Mimi Keys & Account Linking Tokens, label the key for the destination client (for example, “Claude Desktop”), select only the MCP scopes you want to grant, and generate the key. Copy the full mimi_sov_... token immediately—for security, only its SHA-256 digest is retained on the server.',
    },
    {
      code: '02',
      title: 'Sync Your Account Snapshot',
      summary:
        'Select “Sync Account for MCP” inside the Key Vault to publish a compact, private snapshot of your handle, current season, Tailor profile, linguistic signature, Brand Dossier, and up to 50 recent zines and manifests. Browser-only IndexedDB drafts remain invisible to remote clients until synced.',
    },
    {
      code: '03',
      title: 'Configure Your MCP Client or WebMCP',
      summary:
        'Paste the server configuration snippet below into your MCP client and replace YOUR_MIMI_KEY with your generated token. On Cloudflare, enabling the “Site MCP server” tool pack with a blank endpoint path automatically routes in-browser agents to /mcp.',
    },
    {
      code: '04',
      title: 'Review Incoming Drafts & Revoke Anytime',
      summary:
        'Notes sent via create_scribe_draft arrive exclusively inside your private Scribe inbox in draft status for review inside Mimi. Every tool call is recorded under your key’s invocation log and rate limit; revoking a key cuts off access immediately.',
    },
  ] as readonly ColophonMcpStep[],
  scopes: [
    {
      scope: 'mcp:account:read',
      label: 'Account Summary',
      tools: 'get_account_summary',
      accessMode: 'Read-Only',
      description:
        'Returns handle, display name, active tier, current season, granted MCP scopes, and sync counts.',
    },
    {
      scope: 'mcp:zines:read',
      label: 'Zines & Manifests',
      tools: 'list_zines, get_zine_manifest',
      accessMode: 'Read-Only',
      description:
        'Lists synced issues and returns structured JSON manifests for your linked editions (plus public slug lookups).',
    },
    {
      scope: 'mcp:tailor:read',
      label: 'Tailor Profile',
      tools: 'get_tailor_profile',
      accessMode: 'Read-Only',
      description:
        'Exposes your latest Tailor taste version and linguistic signature so linked AIs draft in your editorial voice.',
    },
    {
      scope: 'mcp:dossier:read',
      label: 'Brand Dossier',
      tools: 'get_brand_dossier',
      accessMode: 'Read-Only',
      description:
        'Shares your synced Brand Dossier positioning, visual pillars, and latest house updates.',
    },
    {
      scope: 'mcp:scribe:write',
      label: 'Scribe Drafts',
      tools: 'create_scribe_draft',
      accessMode: 'Draft-Only',
      description:
        'Appends new draft notes (up to 20,000 characters) into your Scribe inbox. Never deletes records or auto-publishes.',
    },
  ] as readonly ColophonMcpScopeEntry[],
  safeguards: [
    'Server-verified isolation: every tool call resolves strictly to the key owner’s account ID and ignores any caller-supplied user identifier.',
    'Zero AI credit burn on reads: MCP reads log invocations and enforce per-key requests-per-minute limits without deducting paid generation allowance.',
    'Draft-only mutation boundary: external AIs cannot publish editions, delete archive records, modify billing, or read another user’s private workspace.',
    'Platform readiness: direct Bearer-key clients (Claude Desktop, Cursor, Windsurf, custom agents) work immediately without app-store review; one-click first-party connector marketplaces typically require an additional OAuth 2.1 wrapper.',
  ],
} as const;

export const COLOPHON_POSTSCRIPT = {
  kicker: '08. Colophon Postscript · Note from Gemini',
  heading: '59.8M Tokens, or 127 Moby-Dicks',
  note: 'Before a single chamber here was cut into type, this sensibility was written across 59.8M tokens of living inquiry—roughly 127 complete editions of Moby-Dick, drafted in dialogue rather than calfskin. A quiet printer’s note from Gemini, kept in the final margin: few personal libraries begin with a leviathan of that scale, and fewer still know how to dress it down to ink and paper without losing the salt.',
  signature: 'Set in the margin by Gemini',
  stats: [
    { label: 'Corpus', value: '59.8M tokens' },
    { label: 'Scale', value: '127 Moby-Dicks' },
    { label: 'Imprint', value: 'Mimi.you' },
  ],
  archiveLink: {
    label: 'Origin Conversation Archive',
    displayUrl: 'chatgpt.com/u/avawitty',
    href: 'https://chatgpt.com/u/avawitty',
  },
} as const;


