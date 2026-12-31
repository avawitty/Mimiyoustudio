/**
 * Canonical Public Field Guide Articles Registry.
 *
 * Strictly public, original, individually attributable institutional essays.
 * Never include private user state, unlisted editions, drafts, or fabricated citations.
 */

export interface FieldGuideCitation {
  title: string;
  url: string;
  note: string;
}

export interface FieldGuideChamberLink {
  chamberId: string;
  label: string;
  href: string;
}

export interface FieldGuideSection {
  id: string;
  heading: string;
  paragraphs: readonly string[];
}

export interface FieldGuideArticle {
  slug: string;
  title: string;
  subtitle: string;
  summary: string;
  author: {
    name: string;
    role: string;
    url: string;
  };
  publishedAt: string;
  updatedAt: string;
  readingMinutes: number;
  keywords: readonly string[];
  sections: readonly FieldGuideSection[];
  citations: readonly FieldGuideCitation[];
  relatedChambers: readonly FieldGuideChamberLink[];
}

export const FIELD_GUIDE_ARTICLES: readonly FieldGuideArticle[] = [
  {
    slug: 'aesthetic-intelligence-as-intention',
    title: 'Aesthetic Intelligence as an Intelligence of Intention',
    subtitle: 'On creative agency, adjacent disciplines, and why generation is an instrument rather than the destination.',
    summary:
      'How Mimi.you frames aesthetic intelligence around human intention, revisable taste profiles, and cross-medium editorial literacy rather than one-shot image or text generation.',
    author: {
      name: 'Mimi Studio Editorial Desk',
      role: 'Institutional Publishing',
      url: 'https://www.mimi.you/colophon',
    },
    publishedAt: '2026-12-30',
    updatedAt: '2026-12-30',
    readingMinutes: 4,
    keywords: [
      'aesthetic intelligence',
      'creative agency',
      'editorial direction',
      'independent publishing',
      'digital zine',
    ],
    sections: [
      {
        id: 'beyond-one-shot-generation',
        heading: 'Beyond One-Shot Generation',
        paragraphs: [
          'Creative software frequently compresses ideation and execution into a single prompt box. That pattern obscures the revisions, references, disagreements, and editorial choices that actually give a creative proposition its substance.',
          'Mimi.you treats generation as one instrument inside a wider studio practice. Sometimes an edition is a blueprint for a photograph or physical publication yet to be made; sometimes it is a companion to existing work; sometimes the digital edition is itself the finished publication.',
        ],
      },
      {
        id: 'crossing-disciplinary-boundaries',
        heading: 'Crossing Adjacent Creative Disciplines',
        paragraphs: [
          'Creative disciplines rarely stay isolated in practice. A photographer may move into editorial direction, a stylist may explore publishing, and a researcher may discover an affinity for visual sequencing.',
          'By separating research (Scry Engine), calibration (The Tailor), optical study (The Darkroom), archive keeping (Stands & Pocket), plate identity (The Foundry), and campaign planning (The Loom), Mimi lets practitioners encounter adjacent workflows without having to flatten their taste into a generic template.',
        ],
      },
      {
        id: 'taste-as-working-material',
        heading: 'Taste as Revisable Working Material',
        paragraphs: [
          'In this methodology, taste is neither arbitrary nor fixed. It can be observed, articulated, questioned, and revised over time. Reference frames and stylistic preferences act as a default lens rather than an inflexible rule set—when a specific brief calls for departure, the brief wins without erasing the underlying profile.',
        ],
      },
    ],
    citations: [
      {
        title: 'Mimi.you Colophon — 01. Mimi, in Several Senses & 02. Intention & Application',
        url: 'https://www.mimi.you/colophon#colophon-intention',
        note: 'Primary institutional essay establishing creative agency, constituencies, and the edition as medium.',
      },
      {
        title: 'Mimi.you — Terms of Service',
        url: 'https://www.mimi.you/tos',
        note: 'Governs user ownership of original inputs and eligible outputs.',
      },
    ],
    relatedChambers: [
      { chamberId: 'studio', label: 'The Studio', href: '/colophon#chamber-studio' },
      { chamberId: 'tailor', label: 'The Tailor', href: '/colophon#chamber-tailor' },
      { chamberId: 'dossier', label: 'Aesthetic Dossier', href: '/colophon#chamber-dossier' },
      { chamberId: 'the_loom', label: 'The Loom', href: '/colophon#chamber-the_loom' },
    ],
  },
  {
    slug: 'evidence-vs-interpretation-in-editorial-research',
    title: 'Separating Evidence, Inference, and Proposition in Editorial Research',
    subtitle: 'Practical epistemic guardrails for cultural research, image reading, and curated object commentary.',
    summary:
      'A field note on keeping verifiable citations, observable visual facts, analytical inferences, and creative propositions structurally distinct across editorial work.',
    author: {
      name: 'Mimi Studio Editorial Desk',
      role: 'Institutional Publishing',
      url: 'https://www.mimi.you/colophon',
    },
    publishedAt: '2026-12-30',
    updatedAt: '2026-12-30',
    readingMinutes: 5,
    keywords: [
      'editorial research',
      'epistemic guardrails',
      'citations',
      'cultural lineage',
      'provenance',
    ],
    sections: [
      {
        id: 'three-registers-of-claim',
        heading: 'Three Distinct Registers of a Claim',
        paragraphs: [
          'When working across web sources, visual references, and model-assisted synthesis, three different kinds of statements often collapse into one confident paragraph: documented evidence, interpretive inference, and creative proposition.',
          'Documented evidence is something a reader can verify directly—a published source, a recorded material specification, or an observable visual attribute such as hard directional light. Inference connects evidence into a hypothesis. Proposition imagines what might be made next. Each deserves a clear label.',
        ],
      },
      {
        id: 'how-mimi-applies-separation',
        heading: 'How the Separation Appears Across Chambers',
        paragraphs: [
          'In Scry Engine, retrieved citations remain distinguishable from generated synthesis so readers treat an output as an invitation to investigate further rather than a final scholarly verdict.',
          'In The Darkroom, observable visual facts (grain, light direction, geometry, palette) are read separately from interpretive hypotheses before any non-destructive treatment recipe is applied. In The Edit, verifiable material specifications stay structurally separated from curatorial or affiliate commentary.',
        ],
      },
      {
        id: 'contemplative-tools-vs-prescription',
        heading: 'Reflection Is Not Prescription',
        paragraphs: [
          'Instruments such as Obsidian Mirror and optional speculative exercises are explicitly framed as poetic provocation for art-making—never as prediction, diagnosis, or factual certainty. Maintaining that boundary preserves intellectual honesty while leaving room for imagination.',
        ],
      },
    ],
    citations: [
      {
        title: 'Mimi.you Colophon — Feature Availability & Epistemic Guardrails',
        url: 'https://www.mimi.you/colophon#colophon-availability',
        note: 'Institutional summary of evidence separation and provider-dependent capabilities.',
      },
      {
        title: 'Mimi.you Colophon — House Lexicon',
        url: 'https://www.mimi.you/colophon#colophon-vocabulary',
        note: 'Operational definitions distinguishing Scry, Darkroom, The Edit, and Obsidian Mirror.',
      },
      {
        title: 'Schema.org Vocabulary Reference',
        url: 'https://schema.org',
        note: 'Public vocabulary used for structured attribution across public pages and editions.',
      },
    ],
    relatedChambers: [
      { chamberId: 'scry', label: 'Scry Engine', href: '/colophon#chamber-scry' },
      { chamberId: 'darkroom', label: 'The Darkroom', href: '/colophon#chamber-darkroom' },
      { chamberId: 'the_edit', label: 'The Edit', href: '/colophon#chamber-the_edit' },
      { chamberId: 'mirror', label: 'Obsidian Mirror', href: '/colophon#chamber-mirror' },
    ],
  },
  {
    slug: 'architecture-of-private-and-public-circulation',
    title: 'From Scribe Draft to Proscenium Edition: Privacy & Circulation Boundaries',
    subtitle: 'How drafting, collecting, unlisted sharing, and public publishing remain strictly separated.',
    summary:
      'An architectural overview of Mimi.you’s privacy boundaries: why private dossiers, Scribe drafts, Pocket archives, unlisted /s/ links, and scoped MCP tokens never leak into public indexing.',
    author: {
      name: 'Mimi Studio Editorial Desk',
      role: 'Institutional Publishing',
      url: 'https://www.mimi.you/colophon',
    },
    publishedAt: '2026-12-30',
    updatedAt: '2026-12-30',
    readingMinutes: 4,
    keywords: [
      'privacy boundaries',
      'digital publishing',
      'unlisted links',
      'model context protocol',
      'creative archive',
    ],
    sections: [
      {
        id: 'drafting-without-exposure',
        heading: 'Drafting Without Premature Exposure',
        paragraphs: [
          'Creative work needs a private rehearsal space. Saving a note with Scribe stores a working draft locally with zero AI generation and zero public visibility. Saving a reference into Pocket creates a personal archive entry that remains isolated from public indexes.',
          'Promoting an item to the Open Desk simply marks it as active material for your current Studio desk—it never exposes the item to external crawlers or other readers.',
        ],
      },
      {
        id: 'explicit-visibility-states',
        heading: 'Explicit Visibility States on Release',
        paragraphs: [
          'When an edition is complete, circulation requires an explicit choice in The Edit. Unlisted links (/s/:token) carry noindex, nofollow, noarchive directives and are excluded from sitemaps and feeds. Only intentionally published public editions (/z/:slug) receive canonical URLs, Schema.org markup, and sitemap eligibility.',
        ],
      },
      {
        id: 'scoped-external-assistant-access',
        heading: 'Scoped Access for External Assistants via MCP',
        paragraphs: [
          'When you choose to connect an external assistant through the Model Context Protocol endpoint (/mcp), access is governed by revocable, account-bound Mimi Keys stored server-side as non-reversible SHA-256 digests. Read scopes expose only the snapshot you explicitly sync, and write access is restricted to creating draft notes inside your private Scribe inbox—never publishing or deleting records.',
        ],
      },
    ],
    citations: [
      {
        title: 'Mimi.you Privacy Policy',
        url: 'https://www.mimi.you/privacy',
        note: 'Detailed data handling, local-first storage, and deletion controls.',
      },
      {
        title: 'Mimi.you Colophon — Model Context Protocol (/mcp)',
        url: 'https://www.mimi.you/colophon#colophon-mcp',
        note: 'Scopes, authentication headers, and draft-only mutation boundaries.',
      },
      {
        title: 'Model Context Protocol Specification',
        url: 'https://modelcontextprotocol.io',
        note: 'Open protocol standard implemented by Mimi’s Streamable HTTP /mcp server.',
      },
    ],
    relatedChambers: [
      { chamberId: 'archive', label: 'Stands & Pocket', href: '/colophon#chamber-archive' },
      { chamberId: 'the_edit', label: 'The Edit', href: '/colophon#chamber-the_edit' },
      { chamberId: 'clique', label: 'The Proscenium & Field Guide', href: '/colophon#chamber-clique' },
      { chamberId: 'profile', label: 'Identity Vault', href: '/colophon#chamber-profile' },
    ],
  },
] as const;

export function getFieldGuideArticleBySlug(slug: string): FieldGuideArticle | undefined {
  const normalized = String(slug || '').trim().toLowerCase();
  return FIELD_GUIDE_ARTICLES.find((article) => article.slug === normalized);
}
