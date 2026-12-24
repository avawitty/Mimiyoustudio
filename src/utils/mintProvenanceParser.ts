/**
 * Pure client/server-safe parser for Mimi Mint embedded SVG provenance manifests
 * (`<metadata id="mimi-provenance-manifest" data-mimi-urn="...">`).
 *
 * Strictly extracts JSON via bounded regex + XML entity unescaping + allowlisted
 * fields — zero DOM injection, zero external entity expansion.
 */

export interface ParsedMintProvenanceManifest {
  found: boolean;
  valid: boolean;
  assetUrn?: string;
  editionId?: string;
  editionSlug?: string;
  editionLabel?: string;
  creatorHandle?: string;
  creatorCredit?: string;
  mintKind?: string;
  category?: string;
  componentId?: string;
  componentRevision?: string;
  approvedByteDigest?: string;
  canonicalUrl?: string;
  licenseType?: string;
  c2paAssertion?: {
    label?: string;
    instanceId?: string;
    relationship?: string;
  };
  issuedAtIso?: string;
  provenanceNotice?: string;
  error?: string;
}

const MAX_SVG_BYTES = 5 * 1024 * 1024;
const MAX_MANIFEST_CHARS = 64_000;

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

function asCleanString(value: unknown, maxLen = 240): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLen);
}

function asSafeUrl(value: unknown): string | undefined {
  const str = asCleanString(value, 512);
  if (!str) return undefined;
  if (str.startsWith('/') || str.startsWith('https://') || str.startsWith('http://localhost')) {
    return str;
  }
  return undefined;
}

/**
 * Extracts and validates the Mimi provenance manifest from raw SVG text.
 */
export function parseSvgProvenanceManifest(svgText: string): ParsedMintProvenanceManifest {
  if (typeof svgText !== 'string' || !svgText.trim()) {
    return { found: false, valid: false, error: 'Empty SVG content.' };
  }
  if (svgText.length > MAX_SVG_BYTES) {
    return { found: false, valid: false, error: 'SVG exceeds the 5 MB inspection limit.' };
  }
  if (!/<svg[\s>]/i.test(svgText)) {
    return { found: false, valid: false, error: 'That file does not appear to be an SVG.' };
  }

  const metaMatch = svgText.match(
    /<metadata\b[^>]*\bid=["']mimi-provenance-manifest["'][^>]*>([\s\S]*?)<\/metadata>/i
  );
  if (!metaMatch) {
    return {
      found: false,
      valid: false,
      error: 'No embedded Mimi Mint provenance manifest was found in this SVG.',
    };
  }

  const attrUrnMatch = metaMatch[0].match(/\bdata-mimi-urn=["']([^"']+)["']/i);
  const attrEditionMatch = metaMatch[0].match(/\bdata-mimi-edition=["']([^"']+)["']/i);
  const attrRevMatch = metaMatch[0].match(/\bdata-mimi-rev=["']([^"']+)["']/i);
  const attrUrn = attrUrnMatch ? asCleanString(decodeXmlEntities(attrUrnMatch[1]), 160) : undefined;
  const attrEdition = attrEditionMatch ? asCleanString(decodeXmlEntities(attrEditionMatch[1]), 128) : undefined;
  const attrRev = attrRevMatch ? asCleanString(decodeXmlEntities(attrRevMatch[1]), 40) : undefined;

  let inner = metaMatch[1].trim();
  if (inner.startsWith('<![CDATA[') && inner.endsWith(']]>')) {
    inner = inner.slice(9, -3).trim();
  } else {
    inner = decodeXmlEntities(inner);
  }

  if (inner.length > MAX_MANIFEST_CHARS) {
    return { found: true, valid: false, assetUrn: attrUrn, error: 'Embedded manifest is too large.' };
  }

  let parsed: Record<string, unknown>;
  try {
    const raw = JSON.parse(inner);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error('Manifest root must be an object.');
    }
    parsed = raw as Record<string, unknown>;
  } catch {
    return {
      found: true,
      valid: false,
      assetUrn: attrUrn,
      error: 'Embedded Mimi provenance metadata could not be parsed as valid JSON.',
    };
  }

  const rawC2pa =
    parsed.c2paAssertion && typeof parsed.c2paAssertion === 'object'
      ? (parsed.c2paAssertion as Record<string, unknown>)
      : parsed.c2pa && typeof parsed.c2pa === 'object'
        ? (parsed.c2pa as Record<string, unknown>)
        : undefined;
  const c2paMappingStr = asCleanString(parsed.c2paCompatibleMapping, 80);

  const rawOriginalCreator =
    parsed.originalCreator && typeof parsed.originalCreator === 'object' && !Array.isArray(parsed.originalCreator)
      ? (parsed.originalCreator as Record<string, unknown>)
      : undefined;

  const assetUrn = asCleanString(parsed.assetUrn || parsed.urn || attrUrn, 160);
  const editionId = asCleanString(parsed.editionId || attrEdition, 128);
  const componentRevision = asCleanString(parsed.componentRevision || attrRev, 40);

  return {
    found: true,
    valid: Boolean(assetUrn || editionId || parsed.editionSlug || parsed.slug),
    assetUrn,
    editionId,
    editionSlug: asCleanString(parsed.slug || parsed.editionSlug, 128),
    editionLabel: asCleanString(parsed.editionLabel || parsed.title || parsed.name, 160),
    creatorHandle: asCleanString(rawOriginalCreator?.handle || parsed.creatorHandle, 80),
    creatorCredit: asCleanString(
      rawOriginalCreator?.name || rawOriginalCreator?.displayName || parsed.creatorCredit || parsed.creator,
      120
    ),
    mintKind: asCleanString(parsed.mintKind, 40),
    category: asCleanString(parsed.category, 60),
    componentId: asCleanString(parsed.componentId, 80),
    componentRevision,
    approvedByteDigest: asCleanString(parsed.approvedByteDigest, 128),
    canonicalUrl: asSafeUrl(parsed.canonicalUrl || parsed.canonicalRecord || parsed.editionUrl),
    licenseType: asCleanString(parsed.licenseType, 80),
    c2paAssertion: rawC2pa
      ? {
          label: asCleanString(rawC2pa.label, 80) || c2paMappingStr,
          instanceId: asCleanString(rawC2pa.instanceId, 128),
          relationship: asCleanString(rawC2pa.relationship, 60),
        }
      : c2paMappingStr
        ? { label: c2paMappingStr }
        : undefined,
    issuedAtIso: asCleanString(parsed.issuedAtIso || parsed.issuedAt, 64),
    provenanceNotice:
      asCleanString(parsed.provenanceNotice || parsed.attributionNote, 400) ||
      'Embedded provenance records authorship and authorized lineage on Mimi. It does not alone establish legal ownership or infringement.',
  };
}

/**
 * Extracts a lookup slug from a Mimi asset URN (`mimi:character:celeste-doll-001`) or plain slug.
 */
export function extractSlugFromUrnOrInput(input: string): string {
  const clean = String(input || '').trim();
  if (!clean) return '';
  if (clean.startsWith('mimi:')) {
    const parts = clean.split(':');
    return (parts[parts.length - 1] || '').trim().toLowerCase();
  }
  return clean.replace(/^\/?(?:editions|mints)\//i, '').trim();
}
