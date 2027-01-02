import type { ViewMode } from '../components/NavigationMenu';

/** Spatial metadata, not a second artifact schema or an intelligence pipeline. */
export const INTERIOR_TYPOLOGIES = {
  atelier: { name: 'Atelier', measure: '88rem', operation: 'A working surface with contextual instruments' },
  cabinet: { name: 'Cabinet', measure: '80rem', operation: 'An indexed collection with inspectable objects' },
  observatory: { name: 'Observatory', measure: '88rem', operation: 'A field of relationships with a contextual reading' },
  folio: { name: 'Folio', measure: '72rem', operation: 'A sequential, revisable editorial document' },
  interior: { name: 'Interior', measure: '64rem', operation: 'A focused private encounter' },
  institution: { name: 'Institution', measure: '80rem', operation: 'A public-facing exhibition or institutional guide' },
} as const;

export type InteriorTypology = keyof typeof INTERIOR_TYPOLOGIES;
export type InteriorChamberId = Exclude<ViewMode, 'proscenium' | 'shadow_memory'>;

interface ChamberArchitecture {
  typology: InteriorTypology;
  operation: string;
  output: string;
  independent: string;
}

export const CHAMBER_ARCHITECTURE = {
  studio: { typology: 'atelier', operation: 'Compose an edition', output: 'Session draft, issue and revision checkpoints', independent: 'Write, bind local references, restore drafts and explicitly create a local template without AI.' },
  darkroom: { typology: 'atelier', operation: 'Investigate and treat visual material', output: 'Treatment recipes and visual derivatives', independent: 'Inspect saved recipes and use supported local treatment controls; synthesis and image reading require AI.' },
  wardrobe: { typology: 'cabinet', operation: 'Accession and assemble material collections', output: 'Garment records, capsules and look drafts', independent: 'Manage objects, observations and capsules without AI.' },
  scry: { typology: 'observatory', operation: 'Discover and interpret references', output: 'Findings, inquiry history and approved directives', independent: 'Browse saved findings and use local archive retrieval; external discovery and embeddings need their services.' },
  mirror: { typology: 'interior', operation: 'Reflect in private', output: 'Saved contemplative readings', independent: 'Read cached reflections and inspect deterministic schema and celestial views without new AI calls.' },
  clique: { typology: 'institution', operation: 'Exhibit and circulate approved work', output: 'Audience-scoped editions and circulation entries', independent: 'Browse available exhibitions and saved work; network publication remains service-dependent.' },
  archive: { typology: 'cabinet', operation: 'Preserve and retrieve references', output: 'Pocket items, folders, specimens, anchors and characters', independent: 'Retrieve and organize saved material; local analysis does not require a provider.' },
  dossier: { typology: 'folio', operation: 'Synthesize your aesthetic identity', output: 'Dossier, snapshots and approved or excluded signals', independent: 'Edit statements, boundaries and evidence; inspect and export existing intelligence without AI.' },
  tailor: { typology: 'folio', operation: 'Calibrate and approve preferences', output: 'Working calibration and approved versions', independent: 'Edit, save and approve manual calibration without AI.' },
  graph: { typology: 'observatory', operation: 'Inspect relationships in taste', output: 'Owner-scoped nodes, edges and approval decisions', independent: 'Explore, reconcile and manually connect existing signals without new embeddings.' },
  salon: { typology: 'interior', operation: 'Work through ideas in conversation', output: 'Explicitly pinned Pocket artifacts', independent: 'Compose text and inspect the current session; replies, live voice and new media require AI. Unpinned conversation is not durable.' },
  the_edit: { typology: 'folio', operation: 'Compile, direct and prepare circulation', output: 'Object dossiers, compilations, reports and approved observations', independent: 'Accession sources, edit a thesis, save compilations and export supported local renditions without AI.' },
  profile: { typology: 'interior', operation: 'Maintain your sovereign registry', output: 'Account profile, consent settings and archive exports', independent: 'Manage locally available profile and archive data; authentication and billing still require their services.' },
  colophon: { typology: 'institution', operation: 'Understand the institution and its chambers', output: 'Read-only guide and chamber navigation', independent: 'Read the guide and search its chamber directory without AI.' },
  the_loom: { typology: 'atelier', operation: 'Compile campaign intelligence and context-specific dossiers', output: 'Brand doctrines, campaign theses, platform/associate dossiers, deduplicated manifests and JSON-LD exports', independent: 'Author doctrines, compile deterministic dossiers, deduplicate master assets, approve via Lift and export Markdown/JSON-LD without AI; optional synthesis uses Gemini.' },
  foundry: { typology: 'atelier', operation: 'Design grounded stand-in plate architecture and imprint signatures', output: 'Account-scoped Foundry plate presets, custom vector motifs and restyled edition plates', independent: 'Author architectural archetypes, typography, imprint marks, surface treatments and restyle stand-in plates deterministically without AI.' },
  moodboard: { typology: 'atelier', operation: 'Arrange spatial moodboards with uploaded media, Pocket captures and cross-chamber artifact references', output: 'Infinite-canvas moodboards, visual threads, pinned Refraction Reports, PNG/JSON exports and unlisted shareable links', independent: 'Pan, zoom, drag, connect, reference local artifacts and export PNG/JSON without AI; Refraction Reports use Gemini when available with deterministic fallback.' },
  omni_loop: { typology: 'interior', operation: 'Translate Doll Passports, archives and zines into a playable miniature world', output: 'Authored 4-room 2D world, Biofragment Merge artifact, mounted Playable Zine exhibition and revokable Spectator/Guest invitations', independent: 'Complete the Onboarding Trilogy, explore all four rooms, inspect local artifacts and mount Playable Zines entirely in-browser without AI.' },
} as const satisfies Record<InteriorChamberId, ChamberArchitecture>;
