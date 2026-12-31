/**
 * Canonical Public Knowledge Registry for Mimi.you.
 *
 * Single source of truth driving:
 * - Server-rendered /colophon semantic HTML & metadata
 * - Schema.org JSON-LD graphs (Organization, WebApplication, WebPage, Article, DefinedTermSet, BreadcrumbList)
 * - /llms.txt and /llms-full.txt machine-readable documentation
 * - Public documentation URL inventory
 *
 * PRIVACY BOUNDARY: Never import user state, account stores, tokens, or browser-only modules here.
 */

import {
  COLOPHON_CHAMBERS,
  COLOPHON_ESSAY,
  COLOPHON_GENERATION_ACCESS_TIERS,
  COLOPHON_GRAMMAR_AND_VOCABULARY,
  COLOPHON_INTENTION_AND_APPLICATION,
  COLOPHON_MCP_GUIDE,
  COLOPHON_PATRONAGE_AND_KEY_GUIDE,
  COLOPHON_POSTSCRIPT,
  COLOPHON_PRACTICE_CYCLE,
} from './colophonData';
import { FIELD_GUIDE_ARTICLES } from './fieldGuideArticles';

export type CapabilityAvailability =
  | 'implemented'
  | 'provider-dependent'
  | 'opt-in-or-planned';

export interface RegistryChamberEntry {
  id: string;
  anchorId: string;
  code: string;
  title: string;
  phaseLabel: string;
  purpose: string;
  intention: string;
  howToUtilize: readonly string[];
  connectedTo: readonly { view: string; label: string }[];
  availability: CapabilityAvailability;
  availabilityNote: string;
}

export interface RegistryLexiconEntry {
  slug: string;
  anchorId: string;
  term: string;
  partOfSpeech: string;
  chamber: string;
  definition: string;
  distinction: string;
}

export interface RegistryFeatureAvailabilityItem {
  capability: string;
  status: CapabilityAvailability;
  statusLabel: string;
  detail: string;
}

export interface RegistryUseCase {
  title: string;
  audience: string;
  description: string;
  path: string;
}

export interface RegistryPublicDocument {
  path: string;
  title: string;
  category: 'institutional' | 'field-guide' | 'discovery' | 'legal' | 'machine-readable';
  indexable: boolean;
  description: string;
}

export const PUBLIC_KNOWLEDGE_ORIGIN = 'https://www.mimi.you';
export const PUBLIC_KNOWLEDGE_VERSION = '2026-12-30';
export const PUBLIC_KNOWLEDGE_PUBLISHED_AT = '2026-12-30';
export const PUBLIC_KNOWLEDGE_OG_IMAGE = `${PUBLIC_KNOWLEDGE_ORIGIN}/opengraph.png`;
export const PUBLIC_KNOWLEDGE_LOGO = `${PUBLIC_KNOWLEDGE_ORIGIN}/mimi-logo.png`;

export const COLOPHON_SEO_META = {
  path: '/colophon',
  canonicalUrl: `${PUBLIC_KNOWLEDGE_ORIGIN}/colophon`,
  title: 'Mimi Studio — Aesthetic Intelligence, Intention & Methodology',
  description:
    'Discover Mimi’s creative philosophy, aesthetic profiling, cultural research, editorial production planning, and AI-assisted publishing for independent creatives.',
  ogImage: PUBLIC_KNOWLEDGE_OG_IMAGE,
  ogImageWidth: 2400,
  ogImageHeight: 1260,
  ogImageAlt: 'Mimi Studio Colophon — Aesthetic intelligence, intention, and editorial methodology.',
} as const;

export const FIELD_GUIDE_SEO_META = {
  path: '/field-guide',
  canonicalUrl: `${PUBLIC_KNOWLEDGE_ORIGIN}/field-guide`,
  title: 'Field Guide — Essays on Aesthetic Intelligence & Publishing | Mimi::you',
  description:
    'Original, attributable field notes from Mimi Studio on aesthetic intelligence, editorial research methodology, and privacy-preserving digital publishing.',
  ogImage: PUBLIC_KNOWLEDGE_OG_IMAGE,
  ogImageWidth: 2400,
  ogImageHeight: 1260,
  ogImageAlt: 'Mimi.you Field Guide — Essays on aesthetic intelligence and publishing.',
} as const;

export function toLexiconSlug(term: string): string {
  return term
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const CHAMBER_AVAILABILITY: Record<
  string,
  { availability: CapabilityAvailability; note: string }
> = {
  studio: {
    availability: 'implemented',
    note: 'Local Scribe drafting, @ specimen referencing, layout, and exports work immediately; AI composition and media synthesis depend on server-configured model providers and account tier.',
  },
  scry: {
    availability: 'provider-dependent',
    note: 'Live research synthesis and web grounding depend on configured model/search providers; capped text previews with open encyclopedic citations are available when signed out.',
  },
  archive: {
    availability: 'implemented',
    note: 'Local Pocket collections, folders, and Stands work in-browser without an account; cross-device sync and public hosting require sign-in.',
  },
  tailor: {
    availability: 'implemented',
    note: 'Manual calibration, house style axes, typography, and reference board management work locally; optional vision analysis requires provider access.',
  },
  dossier: {
    availability: 'implemented',
    note: 'Renders and edits articulated taste attributes and provenance locally; AI synthesis passages require configured provider access.',
  },
  darkroom: {
    availability: 'provider-dependent',
    note: 'Local optical staging and recipe management work in-browser; AI visual analysis, image development, and ambient audio synthesis depend on provider access and account tier.',
  },
  mirror: {
    availability: 'provider-dependent',
    note: 'Reflective framing and local exercise structure are implemented; generated daily synthesis passages depend on configured model providers.',
  },
  salon: {
    availability: 'provider-dependent',
    note: 'Text consultation, live voice sessions, and motion/acoustic studies require configured real-time AI providers and authenticated access.',
  },
  clique: {
    availability: 'implemented',
    note: 'Public Field Guide, foundational Proscenium editions, and circulation controls are implemented; friend-gated visibility requires signed-in accounts.',
  },
  the_edit: {
    availability: 'implemented',
    note: 'Curatorial structuring, spec-vs-commentary separation, and embed cards are implemented; commerce/highlight tiers depend on configured billing.',
  },
  wardrobe: {
    availability: 'implemented',
    note: 'Personal garment cataloging, capsules, and wear tracking work locally with optional cloud sync for signed-in users.',
  },
  profile: {
    availability: 'implemented',
    note: 'Local Ghost Mode, IndexedDB vault inspection, and JSON export/restore are implemented; cloud sync, billing, and Mimi Keys require sign-in.',
  },
  shadow_memory: {
    availability: 'implemented',
    note: 'Local motif indexing and dormant trace review operate privately within your workspace.',
  },
  the_loom: {
    availability: 'provider-dependent',
    note: 'Manifest compilation and exports are implemented; AI campaign ideation and translation depend on configured providers and account tier.',
  },
  foundry: {
    availability: 'implemented',
    note: 'Procedural stand-in plate design, motif editing, and PNG/WebP/JPEG/SVG exports work locally without calling image generation APIs.',
  },
};

export const PUBLIC_KNOWLEDGE_REGISTRY = {
  version: PUBLIC_KNOWLEDGE_VERSION,
  publishedAt: PUBLIC_KNOWLEDGE_PUBLISHED_AT,
  updatedAt: PUBLIC_KNOWLEDGE_VERSION,
  origin: PUBLIC_KNOWLEDGE_ORIGIN,
  organization: {
    id: `${PUBLIC_KNOWLEDGE_ORIGIN}/#organization`,
    name: 'Mimi Studio',
    alternateName: ['mimi::you', 'Mimi.you'],
    url: `${PUBLIC_KNOWLEDGE_ORIGIN}/`,
    logo: PUBLIC_KNOWLEDGE_LOGO,
    description:
      'Independent editorial software studio building Mimi.you, an aesthetic intelligence and publishing environment for independent creatives.',
  },
  application: {
    id: `${PUBLIC_KNOWLEDGE_ORIGIN}/#application`,
    name: 'mimi::you',
    alternateName: 'Mimi.you',
    url: `${PUBLIC_KNOWLEDGE_ORIGIN}/`,
    applicationCategory: 'DesignApplication',
    operatingSystem: 'Web',
    description:
      'An aesthetic intelligence and editorial studio—an intelligence of intention—supporting creative research, revisable taste profiling, production planning, campaign architecture, and AI-assisted digital zine publishing.',
    positioningStatement:
      'Mimi is conceived as an aesthetic intelligence, more precisely as an intelligence of intention: infrastructure around the act of imagining that keeps the creative individual responsible for intention, selection, revision, attribution, and circulation.',
  },
  creativePhilosophy: {
    essay: COLOPHON_ESSAY,
    intentionAndApplication: COLOPHON_INTENTION_AND_APPLICATION,
    practiceCycle: COLOPHON_PRACTICE_CYCLE,
    postscript: COLOPHON_POSTSCRIPT,
  },
  intendedAudiences: COLOPHON_INTENTION_AND_APPLICATION.constituencies.items,
  houseLexicon: COLOPHON_GRAMMAR_AND_VOCABULARY.map(
    (entry): RegistryLexiconEntry => {
      const slug = toLexiconSlug(entry.term);
      return {
        slug,
        anchorId: `term-${slug}`,
        term: entry.term,
        partOfSpeech: entry.partOfSpeech,
        chamber: entry.chamber,
        definition: entry.definition,
        distinction: entry.distinction,
      };
    }
  ),
  chambers: COLOPHON_CHAMBERS.map(
    (chamber): RegistryChamberEntry => {
      const status = CHAMBER_AVAILABILITY[chamber.id] || {
        availability: 'implemented' as CapabilityAvailability,
        note: 'Available inside the Mimi.you web application.',
      };
      return {
        id: chamber.id,
        anchorId: `chamber-${chamber.id}`,
        code: chamber.code,
        title: chamber.title,
        phaseLabel: chamber.phaseLabel,
        purpose: chamber.purpose,
        intention: chamber.intention,
        howToUtilize: chamber.howToUtilize,
        connectedTo: chamber.connectedTo,
        availability: status.availability,
        availabilityNote: status.note,
      };
    }
  ),
  useCases: [
    {
      title: 'Digital Zine & Monograph Publishing',
      audience: 'Independent publishers, writers, and artists',
      description: 'Sequence essays, photography, citations, and stand-in or generated plates into multi-act digital zines exported as PDF/PNG or published to canonical /z/:slug URLs.',
      path: '/ai-zine-maker',
    },
    {
      title: 'Editorial Direction & Visual Production Planning',
      audience: 'Photographers, filmmakers, and art directors',
      description: 'Develop visual treatments, test reference light and palette relationships in The Tailor and Darkroom, and compile production manifests in The Loom.',
      path: '/editorial-design',
    },
    {
      title: 'Cultural Research with Attributed Sources',
      audience: 'Writers, students, and researchers',
      description: 'Trace cultural lineages and counterpoints in Scry Engine while keeping retrieved citations distinct from interpretive synthesis.',
      path: '/journal',
    },
    {
      title: 'Object & Fashion Curation',
      audience: 'Stylists, designers, collectors, and independent houses',
      description: 'Catalog garments and materials in The Wardrobe and The Pocket and compose annotated object stories in The Edit.',
      path: '/fashion-zine-maker',
    },
    {
      title: 'Brand Identity & House Style Calibration',
      audience: 'Creative strategists and small studios',
      description: 'Articulate a revisable Personal Tailor house style and optional Brand Likeness guidelines separately from Workspace theme settings.',
      path: '/brand-identity-generator',
    },
    {
      title: 'Visual Moodboards & Photo Sequencing',
      audience: 'Image-makers and visual journalists',
      description: 'Assemble reference boards, inspect observable photographic facts, and sequence photo stories before sharing.',
      path: '/photo-zine-maker',
    },
  ] as readonly RegistryUseCase[],
  featureAvailability: [
    {
      capability: 'Local-first drafting, Scribe notes, Pocket/Wardrobe curation, Foundry stand-in plates, and PDF/PNG/SVG exports',
      status: 'implemented',
      statusLabel: 'Implemented (Local / Core)',
      detail: 'Available without paid generation calls. Works in browser storage (Ghost Mode) or synced after sign-in.',
    },
    {
      capability: 'Public Colophon, Field Guide, foundational editions, and standalone discovery guides',
      status: 'implemented',
      statusLabel: 'Implemented (Public)',
      detail: 'Accessible without authentication, account state, or provider credentials.',
    },
    {
      capability: 'Public /z/:slug monographs, unlisted /s/:token links, and /@:handle Stands',
      status: 'implemented',
      statusLabel: 'Implemented (Account-Gated Publishing)',
      detail: 'Requires explicit creator release. Unlisted links are excluded from sitemaps and marked noindex, nofollow, noarchive.',
    },
    {
      capability: 'Streamable HTTP MCP server (/mcp) with scoped Bearer Mimi Keys (mimi_sov_...)',
      status: 'implemented',
      statusLabel: 'Implemented (Opt-In Account Linking)',
      detail: 'Supports direct Bearer-key MCP clients (read-only synced context and draft-only Scribe creation).',
    },
    {
      capability: 'AI zine composition, vision analysis, live search grounding, image generation, TTS, and Salon voice',
      status: 'provider-dependent',
      statusLabel: 'Provider-Dependent / Metered',
      detail: 'Depends on server-configured AI model providers and tier entitlements. Signed-out visitors receive strictly capped text-only previews.',
    },
    {
      capability: 'One-click third-party OAuth 2.1 connector marketplace integrations',
      status: 'opt-in-or-planned',
      statusLabel: 'Not Yet Bundled (Planned Ecosystem Layer)',
      detail: 'Direct Bearer-key MCP clients work today; first-party connector marketplaces generally require an additional OAuth 2.1 wrapper.',
    },
  ] as readonly RegistryFeatureAvailabilityItem[],
  epistemicGuardrails: [
    'A reference is not a verdict; a pattern is not a prescription; an interpretation is not automatically a fact.',
    'Retrieved citations remain structurally distinguishable from interpretive synthesis and creative propositions.',
    'Observable visual facts (light, grain, geometry, palette) are separated from interpretive hypotheses in The Darkroom.',
    'Verifiable material specifications remain separated from critical or affiliate commentary in The Edit.',
    'Speculative or contemplative tools (such as Obsidian Mirror) are framed as creative provocation, never as prediction, fortune-telling, or factual advice.',
    'House style profiles act as a default lens rather than rigid law; an individual issue brief can override the profile without rewriting it.',
  ] as readonly string[],
  privacyBoundaries: {
    publiclyDiscoverable: [
      'Institutional documentation (/colophon, /field-guide, /field-guide/:slug, /about, /journal, /explore, and public discovery guides)',
      'Intentionally published public Proscenium editions (/z/:slug) where visibility is public and search indexing is enabled',
      'Public legal notices (/privacy, /tos)',
      'Machine-readable public summaries (/llms.txt, /llms-full.txt, /mimi-you.jsonld, /sitemap.xml, /robots.txt)',
    ],
    neverExposedPublicly: [
      'Private Aesthetic Dossiers and Taste Graph records',
      'Personal Tailor profiles, Brand Likeness kits, and reference uploads',
      'Pocket collections, Wardrobe ledgers, and Shadow Memory traces',
      'Scribe working drafts and private Studio workspaces',
      'Unlisted editions (/s/:token) and friend-gated publications',
      'API keys, OAuth tokens, Mimi Keys (mimi_sov_...), and authenticated MCP context',
    ],
  },
  patronage: COLOPHON_PATRONAGE_AND_KEY_GUIDE,
  generationAccess: COLOPHON_GENERATION_ACCESS_TIERS,
  mcp: COLOPHON_MCP_GUIDE,
  fieldGuideArticles: FIELD_GUIDE_ARTICLES,
  publicDocuments: [
    { path: '/', title: 'Mimi::you — Aesthetic AI Studio', category: 'discovery', indexable: true, description: 'Primary application entry point and studio overview.' },
    { path: '/colophon', title: COLOPHON_SEO_META.title, category: 'institutional', indexable: true, description: COLOPHON_SEO_META.description },
    { path: '/field-guide', title: FIELD_GUIDE_SEO_META.title, category: 'field-guide', indexable: true, description: FIELD_GUIDE_SEO_META.description },
    ...FIELD_GUIDE_ARTICLES.map((article): RegistryPublicDocument => ({
      path: `/field-guide/${article.slug}`,
      title: article.title,
      category: 'field-guide',
      indexable: true,
      description: article.summary,
    })),
    { path: '/about', title: 'About Mimi::you', category: 'discovery', indexable: true, description: 'Overview of Mimi Studio and core concepts.' },
    { path: '/explore', title: 'Explore', category: 'discovery', indexable: true, description: 'Curated public editions from Mimi Studio.' },
    { path: '/journal', title: 'The Mimi Index', category: 'discovery', indexable: true, description: 'Field notes on independent publishing and visual culture.' },
    { path: '/ai-zine-maker', title: 'AI zine maker', category: 'discovery', indexable: true, description: 'Build a cover, two acts, and a closing page around a core idea.' },
    { path: '/digital-magazine-maker', title: 'Digital magazine maker', category: 'discovery', indexable: true, description: 'Edit a collection of ideas into a coherent issue.' },
    { path: '/ai-moodboard-generator', title: 'AI moodboard generator', category: 'discovery', indexable: true, description: 'Turn references into communicable visual direction.' },
    { path: '/visual-journal', title: 'Visual journal', category: 'discovery', indexable: true, description: 'Pair observations with photography and reflection.' },
    { path: '/brand-identity-generator', title: 'AI brand identity generator', category: 'discovery', indexable: true, description: 'Translate visual references into an Axis 10 style sheet.' },
    { path: '/photo-zine-maker', title: 'Photo zine maker', category: 'discovery', indexable: true, description: 'Sequence photographs into a visual story.' },
    { path: '/fashion-zine-maker', title: 'Fashion zine maker', category: 'discovery', indexable: true, description: 'Build fashion stories around silhouette, fabric, and movement.' },
    { path: '/editorial-design', title: 'AI editorial design studio', category: 'discovery', indexable: true, description: 'Shape digital publications through scale, contrast, and space.' },
    { path: '/examples', title: 'Digital zine examples', category: 'discovery', indexable: true, description: 'Compare foundational studio editions.' },
    { path: '/how-to-make-a-zine', title: 'How to make a digital zine in five steps', category: 'discovery', indexable: true, description: 'Step-by-step workflow from note to reviewed edition.' },
    { path: '/privacy', title: 'Privacy Policy', category: 'legal', indexable: true, description: 'Data handling, local-first storage, and privacy boundaries.' },
    { path: '/tos', title: 'Terms of Service', category: 'legal', indexable: true, description: 'Service terms, ownership rights, and usage permissions.' },
    { path: '/llms.txt', title: 'LLMs Summary', category: 'machine-readable', indexable: false, description: 'Concise machine-readable index derived from this registry.' },
    { path: '/llms-full.txt', title: 'LLMs Full Reference', category: 'machine-readable', indexable: false, description: 'Expanded plain-text institutional reference derived from this registry.' },
    { path: '/mimi-you.jsonld', title: 'Site JSON-LD Graph', category: 'machine-readable', indexable: false, description: 'Canonical Schema.org site graph artifact.' },
    { path: '/sitemap.xml', title: 'XML Sitemap', category: 'machine-readable', indexable: false, description: 'Public discovery URL sitemap.' },
    { path: '/robots.txt', title: 'Robots Directives', category: 'machine-readable', indexable: false, description: 'Crawler access and sitemap reference directives.' },
  ] as readonly RegistryPublicDocument[],
} as const;
