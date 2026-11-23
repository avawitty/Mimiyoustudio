import type {
  LexicalRecord,
  PublicationEditionManifest,
  SovereignManuscriptAssetEntry,
  SovereignManuscriptExcludedItem,
  SovereignManuscriptPackage,
  SovereignManuscriptPrivacyAudit,
  SovereignPresentationProfile,
  ZineMetadata,
} from '../types';
import { filterMaterialIndexForPublicExport } from './materialReferenceResolver';
import { filterConcordanceManifestForPublicExport } from './universalReferenceCompiler';

const FORBIDDEN_SECRET_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'GitHub personal access token', regex: /\bgh[pousr]_[A-Za-z0-9_]{16,}\b/ },
  { label: 'Bearer authorization header', regex: /\bBearer\s+[A-Za-z0-9\-._~+/]+=*\b/i },
  { label: 'API key field', regex: /"(?:apiKey|api_key|secretKey|privateKey|accessToken|refreshToken)"\s*:/i },
  { label: 'Private email address', regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/ },
  { label: 'Firebase UID field', regex: /"(?:userId|ownerId|uid|userEmail)"\s*:/i },
];

/**
 * Automated privacy & credential boundary audit on a serialized Sovereign Manuscript.
 * Verifies zero private account metadata, emails, UIDs, or credentials leak into the export.
 */
export function verifySovereignManuscriptPrivacy(
  pkg: Omit<SovereignManuscriptPackage, 'privacyAudit'>,
  excludedCount: number
): SovereignManuscriptPrivacyAudit {
  const serialized = JSON.stringify(pkg);
  const violations: string[] = [];

  for (const rule of FORBIDDEN_SECRET_PATTERNS) {
    if (rule.regex.test(serialized)) {
      violations.push(`Detected ${rule.label}`);
    }
  }

  return {
    passed: violations.length === 0,
    checkedAt: new Date().toISOString(),
    violations,
    excludedCount,
  };
}

/**
 * Pure builder: constructs a portable, creator-owned Sovereign Manuscript package
 * containing:
 *  - manifest.jsonld (Schema.org semantic identity)
 *  - manuscript.json (approved editable content)
 *  - presentation.json (decoupled layout & typography treatment)
 *  - provenance.json (permitted revision & citation history)
 *  - assets (explicit separation of included assets, external dependencies, and excluded private material)
 */
export function buildSovereignManuscriptPackage(params: {
  zine: ZineMetadata;
  manifest: PublicationEditionManifest;
  presentationProfile?: SovereignPresentationProfile;
  adoptedLexicon?: LexicalRecord[];
  includeEmbeddedDataAssets?: boolean;
}): SovereignManuscriptPackage {
  const {
    zine,
    manifest,
    presentationProfile = 'archival_folio',
    adoptedLexicon = [],
    includeEmbeddedDataAssets = true,
  } = params;

  const exportedAt = new Date().toISOString();
  const slug = manifest.slug || zine.slug || zine.id.replace(/[^a-z0-9_-]+/gi, '-').toLowerCase();
  const editionId = manifest.editionId || `ed_${zine.id}`;
  const provenanceCode = manifest.provenanceCode || `NM-${zine.id.slice(-4).toUpperCase()}`;
  const canonicalUrl = `https://www.mimi.you/z/${encodeURIComponent(slug)}`;

  const included: SovereignManuscriptAssetEntry[] = [];
  const externalDependencies: SovereignManuscriptAssetEntry[] = [];
  const excludedPrivateMaterial: SovereignManuscriptExcludedItem[] = [
    {
      field: 'account.email / account.uid',
      reason: 'Private account identity withheld from portable publication package',
    },
    {
      field: 'auth.tokens / session.credentials',
      reason: 'Credentials and API tokens are never serialized into manuscripts',
    },
    {
      field: 'private.draftNotes / unapprovedTasteProposals',
      reason: 'Unratified research and private draft scratchpads excluded by default',
    },
  ];

  const plates = (manifest.plates || []).map((plate, idx) => {
    const uri = plate.imageUrl || '';
    if (uri) {
      const isDataUri = uri.startsWith('data:');
      if (isDataUri && includeEmbeddedDataAssets) {
        included.push({
          id: `asset_${idx + 1}`,
          plateCode: plate.plateCode || `P${String(idx + 1).padStart(2, '0')}`,
          role: idx === 0 ? 'cover' : 'plate',
          uri,
          inclusion: 'included_embedded',
          mimeType: uri.slice(5, uri.indexOf(';')) || 'image/png',
        });
      } else if (isDataUri && !includeEmbeddedDataAssets) {
        excludedPrivateMaterial.push({
          field: `assets.${plate.plateCode || `P${idx + 1}`}`,
          reason: 'Embedded data URI excluded by creator asset setting',
        });
      } else {
        externalDependencies.push({
          id: `asset_${idx + 1}`,
          plateCode: plate.plateCode || `P${String(idx + 1).padStart(2, '0')}`,
          role: idx === 0 ? 'cover' : 'plate',
          uri,
          inclusion: 'external_dependency',
        });
      }
    }

    return {
      plateNumber: plate.plateNumber || idx + 1,
      plateCode: plate.plateCode || `P${String(idx + 1).padStart(2, '0')}`,
      headline: plate.headline || `Plate ${idx + 1}`,
      subhead: plate.subhead,
      bodyCopy: plate.bodyCopy || '',
      epistemicSummary: plate.epistemicSummary,
    };
  });

  // Match any adopted lexicon callbacks referenced in the zine prose
  const fullProse = `${zine.title} ${plates.map((p) => `${p.headline} ${p.bodyCopy}`).join(' ')}`.toLowerCase();
  const lexiconCallbacks = adoptedLexicon
    .filter(
      (rec) =>
        (rec.adoptionState === 'adopted' || rec.adoptionState === 'applied') &&
        fullProse.includes(rec.term.toLowerCase())
    )
    .map((rec) => ({
      term: rec.term,
      studioMeaning: rec.studioMeaning,
      externalDefinition: rec.externalDefinition,
    }));

  // Public/Private boundary for Wardrobe & Edit Material References
  const filteredMaterials = filterMaterialIndexForPublicExport(
    zine.content?.materialIndex
  );
  for (const withheld of filteredMaterials.withheldReasons) {
    excludedPrivateMaterial.push({
      field: `materialIndex.${withheld.catalogueCode}`,
      reason: `${withheld.title}: ${withheld.reason}`,
    });
  }

  const filteredConcordance = filterConcordanceManifestForPublicExport(
    zine.content?.concordanceManifest
  );
  if (filteredConcordance.withheldCount > 0) {
    excludedPrivateMaterial.push({
      field: 'concordanceManifest',
      reason: `${filteredConcordance.withheldCount} private or unauthorized Concordance reference/note field(s) withheld from public export.`,
    });
  }

  const permittedCitations = Array.from(
    new Set(
      (manifest.plates || [])
        .flatMap((p) =>
          (p.groundingCitations || [])
            .map((c) => c.sourceTitle || c.pageOrUrl || c.citationText || '')
            .filter(Boolean)
        )
    )
  ).slice(0, 16);

  const manifestJsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'PublicationIssue',
    '@id': `${canonicalUrl}#sovereign-manuscript`,
    identifier: editionId,
    url: canonicalUrl,
    name: manifest.title || zine.title,
    datePublished: exportedAt,
    isPartOf: {
      '@type': 'Periodical',
      name: 'Mimi::you',
      url: 'https://www.mimi.you',
    },
    hasPart: plates.map((p) => ({
      '@type': 'CreativeWork',
      position: p.plateNumber,
      identifier: p.plateCode,
      headline: p.headline,
      abstract: p.bodyCopy.slice(0, 180),
    })),
  };

  const typographyByProfile: Record<
    SovereignPresentationProfile,
    { displayFace: string; bodyFace: string; monoFace: string }
  > = {
    archival_folio: {
      displayFace: 'Cormorant Garamond',
      bodyFace: 'Cormorant Garamond',
      monoFace: 'JetBrains Mono',
    },
    stark_monograph: {
      displayFace: 'Playfair Display',
      bodyFace: 'Plus Jakarta Sans',
      monoFace: 'IBM Plex Mono',
    },
    plaintext_reader: {
      displayFace: 'Georgia',
      bodyFace: 'Georgia',
      monoFace: 'ui-monospace',
    },
  };

  const basePackage: Omit<SovereignManuscriptPackage, 'privacyAudit'> = {
    schemaVersion: '1.0.0',
    packageFormat: 'mimi.sovereign.manuscript',
    exportedAt,
    editionIdentity: {
      editionId,
      slug,
      revisionNumber: zine.revisionNumber || 1,
      provenanceCode,
      visibility: manifest.visibility || 'private',
    },
    files: {
      'manifest.jsonld': manifestJsonLd,
      'manuscript.json': {
        title: manifest.title || zine.title,
        subtitle: zine.content?.archetype_identity || undefined,
        tone: zine.tone || 'editorial',
        archetypeIdentity: zine.content?.archetype_identity,
        statement: zine.content?.oracular_mirror || undefined,
        plates,
        ...(lexiconCallbacks.length > 0 ? { lexiconCallbacks } : {}),
        ...(filteredMaterials.publicEntries.length > 0
          ? { materialIndex: filteredMaterials.publicEntries }
          : {}),
        ...(filteredConcordance.publicEntries.length > 0
          ? { concordanceManifest: filteredConcordance.publicEntries }
          : {}),
      },
      'presentation.json': {
        profile: presentationProfile,
        typography: typographyByProfile[presentationProfile],
        palette: zine.content?.analysis?.visualPalette?.slice(0, 5) || ['#FAF8F5', '#141413', '#0D7A53'],
        plateLayouts: (manifest.plates || []).map((p, idx) => ({
          plateCode: p.plateCode || `P${String(idx + 1).padStart(2, '0')}`,
          layoutType: p.layoutType || 'editorial-plate',
        })),
      },
      'provenance.json': {
        editionId,
        provenanceCode,
        revisionNumber: zine.revisionNumber || 1,
        createdAt: Number.isFinite(zine.timestamp)
          ? new Date(zine.timestamp).toISOString()
          : exportedAt,
        exportedAt,
        permittedCitations,
        visibility: manifest.visibility || 'private',
      },
      assets: {
        included,
        externalDependencies,
        excludedPrivateMaterial,
      },
    },
  };

  const privacyAudit = verifySovereignManuscriptPrivacy(
    basePackage,
    excludedPrivateMaterial.length
  );

  return {
    ...basePackage,
    privacyAudit,
  };
}

export interface ReconstructedManuscriptView {
  ok: true;
  editionId: string;
  provenanceCode: string;
  appliedProfile: SovereignPresentationProfile;
  title: string;
  tone: string;
  statement?: string;
  plateCount: number;
  plates: Array<{
    plateNumber: number;
    plateCode: string;
    headline: string;
    bodyCopy: string;
    assetUri?: string;
  }>;
  privacyPassed: boolean;
}

/**
 * Independent test reconstructor: parses a serialized Sovereign Manuscript package
 * and reconstructs its editorial content + asset references under any chosen
 * presentation profile without regenerating the manuscript or losing edition identity.
 */
export function reconstructSovereignManuscript(
  rawJson: string,
  overrideProfile?: SovereignPresentationProfile
): ReconstructedManuscriptView | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    return {
      ok: false,
      error: `Invalid manuscript JSON: ${err instanceof Error ? err.message : 'parse failed'}`,
    };
  }

  if (
    !parsed ||
    typeof parsed !== 'object' ||
    (parsed as SovereignManuscriptPackage).packageFormat !== 'mimi.sovereign.manuscript'
  ) {
    return {
      ok: false,
      error: 'Package is not a valid mimi.sovereign.manuscript artifact.',
    };
  }

  const pkg = parsed as SovereignManuscriptPackage;
  const manuscript = pkg.files?.['manuscript.json'];
  const presentation = pkg.files?.['presentation.json'];
  const assets = pkg.files?.assets;
  if (!manuscript || !Array.isArray(manuscript.plates)) {
    return { ok: false, error: 'Manuscript payload is missing manuscript.json plates.' };
  }

  const assetByCode = new Map<string, string>();
  [...(assets?.included || []), ...(assets?.externalDependencies || [])].forEach((a) => {
    assetByCode.set(a.plateCode, a.uri);
  });

  const audit = verifySovereignManuscriptPrivacy(
    {
      schemaVersion: pkg.schemaVersion,
      packageFormat: pkg.packageFormat,
      exportedAt: pkg.exportedAt,
      editionIdentity: pkg.editionIdentity,
      files: pkg.files,
    },
    assets?.excludedPrivateMaterial?.length || 0
  );

  return {
    ok: true,
    editionId: pkg.editionIdentity.editionId,
    provenanceCode: pkg.editionIdentity.provenanceCode,
    appliedProfile: overrideProfile || presentation?.profile || 'archival_folio',
    title: manuscript.title,
    tone: manuscript.tone,
    statement: manuscript.statement,
    plateCount: manuscript.plates.length,
    plates: manuscript.plates.map((p) => ({
      plateNumber: p.plateNumber,
      plateCode: p.plateCode,
      headline: p.headline,
      bodyCopy: p.bodyCopy,
      assetUri: assetByCode.get(p.plateCode),
    })),
    privacyPassed: audit.passed,
  };
}
