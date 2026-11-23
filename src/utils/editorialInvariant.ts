import type { ZineMetadata } from '../types';
import {
  applyEditorialPreset,
  EditorialPresentation,
  resolveEditorialPresentationTokens,
} from './editorialPresentation';
import {
  buildCanonicalPublicationId,
  buildPublicPublicationJsonLd,
  evaluateSemanticEditionEligibility,
} from './semanticGraph';
import { inspectSilveredSchema } from './silveredSchema';

/**
 * The Editorial Invariant
 *
 * Formal contract separating an approved publication's immutable identity
 * (approved narrative, source references, asset identities, and canonical semantic @id)
 * from its visual presentation grammar (Genesis · Editorial · Ethereal).
 *
 * Principle: Change the composition without rewriting the work.
 */

export type ArchivalGrammarId = 'genesis' | 'editorial' | 'ethereal';

export interface ArchivalGrammarDefinition {
  id: ArchivalGrammarId;
  name: string;
  eraLabel: string;
  description: string;
  surfaceNote: string;
  presentation: EditorialPresentation;
}

export const ARCHIVAL_PRESENTATION_GRAMMARS: Record<
  ArchivalGrammarId,
  ArchivalGrammarDefinition
> = {
  genesis: {
    id: 'genesis',
    name: 'Genesis',
    eraLabel: 'Archival Indexical Broadsheet',
    description:
      'High-structure analytical columns, disciplined indexical rules, compact density, and crisp accession metadata.',
    surfaceNote: 'Structured archival broadsheet · essay-led rhythm',
    presentation: {
      ...applyEditorialPreset('dossier-broadsheet', {
        source: 'reader-restyle',
        preserveReadingMode: 'scroll',
      }),
      typography: 'archival-mono',
      spacing: 'compact',
      symmetry: 42,
      imageToTextRatio: 40,
    },
  },
  editorial: {
    id: 'editorial',
    name: 'Editorial',
    eraLabel: 'Asymmetric Monograph',
    description:
      'Quiet-luxury 70/30 gallery rhythm with alternating visual plates, serif prose measure, and generous porcelain paperspace.',
    surfaceNote: 'Exhibition monograph · cinematic alternating plates',
    presentation: {
      ...applyEditorialPreset('asymmetric-monograph', {
        source: 'reader-restyle',
        preserveReadingMode: 'scroll',
      }),
      typography: 'editorial-serif',
      spacing: 'generous',
      symmetry: 34,
      imageToTextRatio: 64,
    },
  },
  ethereal: {
    id: 'ethereal',
    name: 'Ethereal',
    eraLabel: 'Luminous Exhibition Spread',
    description:
      'Image-forward museum-matted exhibition spreads, open breathing margins, and contemplative pacing.',
    surfaceNote: 'Cinematic spread grammar · plate-led cadence',
    presentation: {
      ...applyEditorialPreset('gallery-plate', {
        source: 'reader-restyle',
        preserveReadingMode: 'spread',
      }),
      typography: 'book-serif',
      spacing: 'generous',
      symmetry: 56,
      imageToTextRatio: 76,
    },
  },
};

export const ORDERED_ARCHIVAL_GRAMMARS: ArchivalGrammarDefinition[] = [
  ARCHIVAL_PRESENTATION_GRAMMARS.genesis,
  ARCHIVAL_PRESENTATION_GRAMMARS.editorial,
  ARCHIVAL_PRESENTATION_GRAMMARS.ethereal,
];

export interface CanonicalPublicationIdentity {
  zineId: string;
  slug: string | null;
  canonicalPublicationId: string | null;
  title: string;
  subtitle: string | null;
  abstract: string | null;
  authorCredit: string | null;
  approvedNarrativeDigest: string;
  approvedPagesCount: number;
  sourceReferences: string[];
  assetIdentities: string[];
  semanticGraphDigest: string | null;
}

export interface EditorialInvariantCheck {
  id: 'approved-text' | 'source-references' | 'asset-identities' | 'semantic-identity' | 'presentation-distinct';
  label: string;
  passed: boolean;
  detail: string;
}

export interface EditorialInvariantReport {
  zineId: string;
  title: string;
  grammarA: ArchivalGrammarId;
  grammarB: ArchivalGrammarId;
  invariantPreserved: boolean;
  identityA: CanonicalPublicationIdentity;
  identityB: CanonicalPublicationIdentity;
  presentationTokensA: ReturnType<typeof resolveEditorialPresentationTokens>;
  presentationTokensB: ReturnType<typeof resolveEditorialPresentationTokens>;
  checks: EditorialInvariantCheck[];
}

function stableHash(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `inv-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

function dedupeClean(values: Array<string | undefined | null>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const val of values) {
    const trimmed = String(val || '').trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      out.push(trimmed);
    }
  }
  return out;
}

/**
 * Applies an archival presentation grammar to a publication without mutating
 * or regenerating any approved narrative, source references, assets, or semantic IDs.
 */
export function applyArchivalGrammarToPublication(
  zine: ZineMetadata,
  grammarId: ArchivalGrammarId
): ZineMetadata {
  const grammar = ARCHIVAL_PRESENTATION_GRAMMARS[grammarId];
  return {
    ...zine,
    editorialPresentation: {
      ...grammar.presentation,
      source: 'reader-restyle',
    },
    content: zine.content
      ? {
          ...zine.content,
          editorialPresentation: {
            ...grammar.presentation,
            source: 'reader-restyle',
          },
        }
      : zine.content,
  };
}

/**
 * Projects the immutable canonical identity of an approved publication,
 * intentionally excluding layout/presentation properties.
 */
export function extractCanonicalPublicationIdentity(
  zine: ZineMetadata
): CanonicalPublicationIdentity {
  const pages = Array.isArray(zine.content?.pages) ? zine.content.pages : [];
  const narrativePayload = JSON.stringify({
    title: zine.title || '',
    subtitle: zine.subtitle || '',
    abstract: zine.abstract || '',
    conceptualThesis: zine.conceptualThesis || '',
    expandedReflection: zine.content?.expanded_reflection || '',
    oracularMirror: zine.content?.oracular_mirror || '',
    structuralConclusion: zine.content?.structuralConclusion || '',
    pages: pages.map((p) => ({
      pageNumber: p.pageNumber,
      headline: p.headline,
      subhead: p.subhead || '',
      bodyCopy: p.bodyCopy,
    })),
    screenwriteDialogue: (zine.content?.screenwritePlate?.dialogue || []).map((d) => ({
      character: d.character,
      line: d.line,
    })),
  });

  const sourceReferences = dedupeClean([
    ...(zine.externalLinks || []).map((l) => `${l.label}::${l.url}`),
    zine.content?.tombstone?.source,
    ...(zine.content?.researchIntelligence?.sources || []).map((s) => `${s.title}::${s.uri || ''}`),
  ]);

  const assetIdentities = dedupeClean([
    zine.coverImageUrl,
    zine.content?.coverMediaUrl,
    zine.mediaBindings?.coverPlateUrl,
    zine.mediaBindings?.specimenStillUrl,
    zine.mediaBindings?.audioEmbedUrl,
    zine.content?.screenwritePlate?.imageUrl,
    ...pages.map((p) => p.originalMediaUrl),
  ]);

  const eligibility = evaluateSemanticEditionEligibility({
    visibility: zine.visibility || (zine.isPublic ? 'public' : 'private'),
    slug: zine.slug,
    isPersisted: Boolean(zine.edition === 'foundational' || zine.edition === 'staple' || zine.isPublic),
    title: zine.title,
  });

  let semanticGraphDigest: string | null = null;
  let canonicalPublicationId: string | null = eligibility.publicationId;
  if (eligibility.eligible && eligibility.canonicalSlug) {
    canonicalPublicationId = buildCanonicalPublicationId(eligibility.canonicalSlug);
    const jsonLd = buildPublicPublicationJsonLd({
      zine,
      visibility: 'public',
      isPersisted: true,
      slug: eligibility.canonicalSlug,
      publishedAt: zine.publicationDate || zine.timestamp,
    });
    const reflection = inspectSilveredSchema(jsonLd as unknown as Record<string, unknown>, {
      sourceLabel: `Semantic Edition · /z/${eligibility.canonicalSlug}`,
      sourceKind: 'semantic-edition',
    });
    semanticGraphDigest = reflection.reflection.graphDigest;
  }

  return {
    zineId: zine.id,
    slug: zine.slug || null,
    canonicalPublicationId,
    title: zine.title,
    subtitle: zine.subtitle || null,
    abstract: zine.abstract || null,
    authorCredit: zine.authorCredit || null,
    approvedNarrativeDigest: stableHash(narrativePayload),
    approvedPagesCount: pages.length,
    sourceReferences,
    assetIdentities,
    semanticGraphDigest,
  };
}

/**
 * Verifies the Editorial Invariant across two presentation grammars for a single
 * publication: approved text, sources, asset identities, and canonical semantic
 * identifiers remain identical while layout grammar genuinely transforms.
 */
export function verifyEditorialInvariant(
  zine: ZineMetadata,
  grammarA: ArchivalGrammarId = 'editorial',
  grammarB: ArchivalGrammarId = 'ethereal'
): EditorialInvariantReport {
  const variantA = applyArchivalGrammarToPublication(zine, grammarA);
  const variantB = applyArchivalGrammarToPublication(zine, grammarB);

  const identityA = extractCanonicalPublicationIdentity(variantA);
  const identityB = extractCanonicalPublicationIdentity(variantB);

  const tokensA = resolveEditorialPresentationTokens(variantA.editorialPresentation);
  const tokensB = resolveEditorialPresentationTokens(variantB.editorialPresentation);

  const textMatch =
    identityA.approvedNarrativeDigest === identityB.approvedNarrativeDigest &&
    identityA.approvedPagesCount === identityB.approvedPagesCount;

  const sourcesMatch =
    JSON.stringify(identityA.sourceReferences) === JSON.stringify(identityB.sourceReferences);

  const assetsMatch =
    JSON.stringify(identityA.assetIdentities) === JSON.stringify(identityB.assetIdentities);

  const semanticMatch =
    identityA.canonicalPublicationId === identityB.canonicalPublicationId &&
    identityA.semanticGraphDigest === identityB.semanticGraphDigest;

  const presentationDistinct =
    grammarA === grammarB ||
    tokensA.presentation.preset !== tokensB.presentation.preset ||
    tokensA.presentation.typography !== tokensB.presentation.typography ||
    tokensA.presentation.readingMode !== tokensB.presentation.readingMode;

  const checks: EditorialInvariantCheck[] = [
    {
      id: 'approved-text',
      label: 'Approved Narrative & Plates',
      passed: textMatch,
      detail: textMatch
        ? `${identityA.approvedPagesCount} plates · digest ${identityA.approvedNarrativeDigest} unchanged`
        : 'Narrative digest diverged between presentations.',
    },
    {
      id: 'source-references',
      label: 'Source References',
      passed: sourcesMatch,
      detail: sourcesMatch
        ? `${identityA.sourceReferences.length} disclosed references preserved`
        : 'Source references diverged between presentations.',
    },
    {
      id: 'asset-identities',
      label: 'Asset Identities',
      passed: assetsMatch,
      detail: assetsMatch
        ? `${identityA.assetIdentities.length} media assets preserved`
        : 'Asset URLs diverged between presentations.',
    },
    {
      id: 'semantic-identity',
      label: 'Semantic Publication Identity',
      passed: semanticMatch,
      detail: semanticMatch
        ? `${identityA.canonicalPublicationId || 'Private draft'} · graph ${identityA.semanticGraphDigest || 'n/a'} unchanged`
        : 'Canonical JSON-LD publication identity changed.',
    },
    {
      id: 'presentation-distinct',
      label: 'Independent Visual Grammar',
      passed: presentationDistinct,
      detail: `${ARCHIVAL_PRESENTATION_GRAMMARS[grammarA].name} (${tokensA.presentation.preset}) ↔ ${ARCHIVAL_PRESENTATION_GRAMMARS[grammarB].name} (${tokensB.presentation.preset})`,
    },
  ];

  return {
    zineId: zine.id,
    title: zine.title,
    grammarA,
    grammarB,
    invariantPreserved: checks.every((c) => c.passed),
    identityA,
    identityB,
    presentationTokensA: tokensA,
    presentationTokensB: tokensB,
    checks,
  };
}
