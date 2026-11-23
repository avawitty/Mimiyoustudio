import { CANONICAL_MIMI_ORIGIN, CANONICAL_SITE_IDS } from './semanticGraph';
import type { MirrorReading } from '../types';

/**
 * The Silvered Schema — Deterministic Semantic Observatory for Obsidian Mirror
 *
 * Establishes three strictly separated readings:
 * 1. The Declaration   — What Mimi explicitly publishes in JSON-LD.
 * 2. The Reflection    — Entities, properties, relationships, and structural validation
 *                        deterministically extracted by a parser (zero generative AI).
 * 3. The Interpretation — Explicitly bounded, non-authoritative synthesis (never conflated
 *                        with declared metadata or deterministic parser extraction).
 *
 * Principle: Declaration ≠ Extraction ≠ Interpretation.
 */

export const DETERMINISTIC_MIRROR_EPIGRAPH =
  'The mirror does not invent what stands before it.';

export const PRINCIPAL_SITE_ENTITY_TYPES = [
  'WebSite',
  'WebApplication',
  'Organization',
] as const;

export const SUPPORTED_SCHEMA_TYPES = new Set<string>([
  'WebSite',
  'WebApplication',
  'Organization',
  'Periodical',
  'PublicationIssue',
  'WebPage',
  'Thing',
  'Person',
  'Review',
  'Product',
  'Brand',
  'ItemList',
  'ListItem',
  'CreativeWork',
]);

export interface SilveredEntityProperty {
  key: string;
  value: string;
  valueKind: 'scalar' | 'list' | 'reference' | 'embedded';
}

export interface SilveredExtractedEntity {
  id: string | null;
  types: string[];
  primaryType: string;
  name: string;
  url: string | null;
  description: string | null;
  isPrincipalSiteEntity: boolean;
  properties: SilveredEntityProperty[];
  outgoingRelationshipCount: number;
  incomingRelationshipCount: number;
}

export interface SilveredExtractedRelationship {
  sourceId: string;
  sourceLabel: string;
  predicate: string;
  targetId: string;
  targetResolved: boolean;
  targetType: string | null;
  targetLabel: string | null;
}

export type SilveredValidationSeverity = 'error' | 'warning' | 'info';

export interface SilveredValidationFinding {
  id: string;
  severity: SilveredValidationSeverity;
  code:
    | 'INVALID_JSON'
    | 'MISSING_CONTEXT'
    | 'MISSING_ID'
    | 'MISSING_TYPE'
    | 'DUPLICATE_ID'
    | 'UNRESOLVED_REFERENCE'
    | 'UNSUPPORTED_TYPE'
    | 'NON_CANONICAL_URI'
    | 'DECLARATION_EXTRACTION_GAP';
  entityId: string | null;
  message: string;
}

export interface SilveredSchemaReport {
  sourceLabel: string;
  sourceKind: 'site-graph' | 'semantic-edition' | 'custom';
  inspectedAt: string;
  /** Reading 01: The Declaration */
  declaration: {
    rawJson: string;
    context: string | Record<string, unknown> | null;
    declaredNodeCount: number;
    topLevelKeys: string[];
  };
  /** Reading 02: The Reflection (deterministic parser output only) */
  reflection: {
    epigraph: typeof DETERMINISTIC_MIRROR_EPIGRAPH;
    deterministic: true;
    extractedNodeCount: number;
    entities: SilveredExtractedEntity[];
    principalEntities: SilveredExtractedEntity[];
    relationships: SilveredExtractedRelationship[];
    findings: SilveredValidationFinding[];
    valid: boolean;
    errorCount: number;
    warningCount: number;
    graphDigest: string;
  };
  /** Reading 03: The Interpretation boundary (never auto-invoked) */
  interpretation: {
    authoritative: false;
    boundaryStatement: string;
    requiresExplicitInvocation: true;
  };
}

export interface SilveredReflectionDiff {
  addedEntityIds: string[];
  removedEntityIds: string[];
  changedEntityIds: string[];
  addedRelationships: string[];
  removedRelationships: string[];
  unchanged: boolean;
}

/**
 * Canonical fallback copy of `public/mimi-you.jsonld` used only when running
 * offline or in non-HTTP test environments; live browser sessions fetch `/mimi-you.jsonld`.
 */
export const CANONICAL_SITE_JSONLD_FALLBACK: Record<string, unknown> = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': CANONICAL_SITE_IDS.website,
      url: `${CANONICAL_MIMI_ORIGIN}/`,
      name: 'mimi::you',
      alternateName: 'Mimi.you',
      description:
        'An AI-assisted editorial studio for transforming references, ideas, and aesthetic signals into zines, visual direction, and creative identity artifacts.',
      inLanguage: 'en',
      about: [
        { '@id': CANONICAL_SITE_IDS.application },
        { '@id': CANONICAL_SITE_IDS.aestheticIntelligence },
      ],
      publisher: { '@id': CANONICAL_SITE_IDS.organization },
    },
    {
      '@type': 'WebApplication',
      '@id': CANONICAL_SITE_IDS.application,
      name: 'mimi::you',
      alternateName: 'Mimi.you',
      url: `${CANONICAL_MIMI_ORIGIN}/`,
      applicationCategory: 'DesignApplication',
      operatingSystem: 'Web',
      description:
        'An AI-assisted creative studio and zine publishing engine for editorial composition, taste exploration, and visual storytelling.',
      publisher: { '@id': CANONICAL_SITE_IDS.organization },
    },
    {
      '@type': 'Organization',
      '@id': CANONICAL_SITE_IDS.organization,
      name: 'Mimi Studio',
      url: `${CANONICAL_MIMI_ORIGIN}/`,
    },
    {
      '@type': 'Periodical',
      '@id': CANONICAL_SITE_IDS.periodical,
      name: 'mimi::you Proscenium',
      url: `${CANONICAL_MIMI_ORIGIN}/`,
      description:
        'Public editorial monographs, visual zines, and curatorial issues published through mimi::you Proscenium.',
      inLanguage: 'en',
      isPartOf: { '@id': CANONICAL_SITE_IDS.website },
      publisher: { '@id': CANONICAL_SITE_IDS.organization },
    },
    {
      '@type': 'WebPage',
      '@id': CANONICAL_SITE_IDS.webpage,
      url: `${CANONICAL_MIMI_ORIGIN}/`,
      name: 'mimi::you — Taste is infrastructure.',
      isPartOf: { '@id': CANONICAL_SITE_IDS.website },
      about: { '@id': CANONICAL_SITE_IDS.aestheticIntelligence },
    },
    {
      '@type': 'Thing',
      '@id': CANONICAL_SITE_IDS.aestheticIntelligence,
      name: 'Aesthetic Intelligence',
      description:
        'The capacity to perceive, interpret, and evaluate aesthetic choices and understand how they shape experience and culture.',
    },
  ],
};

function computeStableDigest(payload: string): string {
  // Deterministic 32-bit FNV-1a hex digest for structural identity verification
  let hash = 0x811c9dc5;
  for (let i = 0; i < payload.length; i += 1) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `fnv1a-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

function asArray<T>(value: T | T[] | undefined | null): T[] {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function extractTypes(node: Record<string, unknown>): string[] {
  const raw = node['@type'];
  return asArray(raw)
    .map((t) => String(t || '').trim())
    .filter(Boolean);
}

function summarizeNodeName(node: Record<string, unknown>, fallbackId: string | null): string {
  const candidate = node.name ?? node.headline ?? node.alternateName;
  if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
  if (fallbackId) {
    const hashIdx = fallbackId.lastIndexOf('#');
    if (hashIdx >= 0 && hashIdx < fallbackId.length - 1) {
      return `#${fallbackId.slice(hashIdx + 1)}`;
    }
    return fallbackId;
  }
  return 'Unnamed Entity';
}

function formatPropertyValue(val: unknown): { text: string; kind: SilveredEntityProperty['valueKind'] } {
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return { text: String(val), kind: 'scalar' };
  }
  if (Array.isArray(val)) {
    const parts = val.map((item) => {
      if (isPlainRecord(item) && typeof item['@id'] === 'string') return item['@id'];
      if (isPlainRecord(item) && typeof item.name === 'string') return item.name;
      return String(item);
    });
    const allRefs = val.length > 0 && val.every((item) => isPlainRecord(item) && typeof item['@id'] === 'string');
    return { text: parts.join(', '), kind: allRefs ? 'reference' : 'list' };
  }
  if (isPlainRecord(val)) {
    if (typeof val['@id'] === 'string' && Object.keys(val).length === 1) {
      return { text: val['@id'], kind: 'reference' };
    }
    const label =
      typeof val.name === 'string'
        ? val.name
        : typeof val['@type'] === 'string'
        ? `${val['@type']} (${typeof val['@id'] === 'string' ? val['@id'] : 'embedded'})`
        : JSON.stringify(val);
    return { text: label, kind: 'embedded' };
  }
  return { text: String(val), kind: 'scalar' };
}

/**
 * Deterministically inspects a JSON-LD document (string or parsed object) and
 * produces the Silvered Schema report without any generative AI inference.
 */
export function inspectSilveredSchema(
  input: string | Record<string, unknown>,
  options?: {
    sourceLabel?: string;
    sourceKind?: 'site-graph' | 'semantic-edition' | 'custom';
  }
): SilveredSchemaReport {
  const sourceLabel = options?.sourceLabel || 'Site Graph · public/mimi-you.jsonld';
  const sourceKind = options?.sourceKind || 'site-graph';
  const inspectedAt = new Date().toISOString();
  const findings: SilveredValidationFinding[] = [];

  let parsed: unknown = null;
  let rawJson: string;

  if (typeof input === 'string') {
    rawJson = input;
    try {
      parsed = JSON.parse(input);
    } catch (err) {
      findings.push({
        id: 'finding_invalid_json',
        severity: 'error',
        code: 'INVALID_JSON',
        entityId: null,
        message: `Declared JSON-LD could not be parsed: ${err instanceof Error ? err.message : 'Malformed JSON syntax.'}`,
      });
    }
  } else {
    parsed = input;
    rawJson = JSON.stringify(input, null, 2);
  }

  if (!isPlainRecord(parsed)) {
    return {
      sourceLabel,
      sourceKind,
      inspectedAt,
      declaration: {
        rawJson,
        context: null,
        declaredNodeCount: 0,
        topLevelKeys: [],
      },
      reflection: {
        epigraph: DETERMINISTIC_MIRROR_EPIGRAPH,
        deterministic: true,
        extractedNodeCount: 0,
        entities: [],
        principalEntities: [],
        relationships: [],
        findings:
          findings.length > 0
            ? findings
            : [
                {
                  id: 'finding_root_object',
                  severity: 'error',
                  code: 'INVALID_JSON',
                  entityId: null,
                  message: 'JSON-LD root must be a JSON object.',
                },
              ],
        valid: false,
        errorCount: Math.max(1, findings.filter((f) => f.severity === 'error').length),
        warningCount: 0,
        graphDigest: computeStableDigest(rawJson),
      },
      interpretation: {
        authoritative: false,
        boundaryStatement:
          'Mimi is an instrument of interpretation, not an authority on the interpreted. Any contemplative reading is strictly separate from declared JSON-LD and deterministic parser extraction.',
        requiresExplicitInvocation: true,
      },
    };
  }

  const contextVal = parsed['@context'];
  const normalizedContext =
    typeof contextVal === 'string' || isPlainRecord(contextVal) ? contextVal : null;

  if (!normalizedContext) {
    findings.push({
      id: 'finding_missing_context',
      severity: 'error',
      code: 'MISSING_CONTEXT',
      entityId: null,
      message: 'Document is missing a top-level @context declaration (expected https://schema.org).',
    });
  }

  const rawGraphNodes: unknown[] = Array.isArray(parsed['@graph'])
    ? parsed['@graph']
    : [parsed];
  const declaredNodeCount = rawGraphNodes.length;

  const validNodes: Array<Record<string, unknown>> = [];
  rawGraphNodes.forEach((candidate, idx) => {
    if (isPlainRecord(candidate)) {
      validNodes.push(candidate);
    } else {
      findings.push({
        id: `finding_non_object_node_${idx}`,
        severity: 'error',
        code: 'DECLARATION_EXTRACTION_GAP',
        entityId: null,
        message: `Graph entry at index ${idx} is not an entity object and was omitted by the parser.`,
      });
    }
  });

  // First pass: register entity index & validate ids/types
  const entityById = new Map<string, { type: string; name: string }>();
  const seenIds = new Set<string>();

  validNodes.forEach((node, idx) => {
    const id = typeof node['@id'] === 'string' && node['@id'].trim() ? node['@id'].trim() : null;
    const types = extractTypes(node);
    const primaryType = types[0] || 'Unknown';
    const name = summarizeNodeName(node, id);

    if (!id) {
      findings.push({
        id: `finding_missing_id_${idx}`,
        severity: 'warning',
        code: 'MISSING_ID',
        entityId: null,
        message: `Entity "${name}" (${primaryType}) has no @id IRI, preventing stable cross-entity linking.`,
      });
    } else {
      if (seenIds.has(id)) {
        findings.push({
          id: `finding_duplicate_id_${idx}`,
          severity: 'error',
          code: 'DUPLICATE_ID',
          entityId: id,
          message: `Duplicate @id detected: ${id}. Each graph node should declare a unique canonical identifier.`,
        });
      }
      seenIds.add(id);
      entityById.set(id, { type: primaryType, name });

      if (!/^https?:\/\//i.test(id)) {
        findings.push({
          id: `finding_non_canonical_id_${idx}`,
          severity: 'warning',
          code: 'NON_CANONICAL_URI',
          entityId: id,
          message: `Identifier "${id}" is not an absolute HTTP(S) URI.`,
        });
      }
    }

    if (types.length === 0) {
      findings.push({
        id: `finding_missing_type_${idx}`,
        severity: 'error',
        code: 'MISSING_TYPE',
        entityId: id,
        message: `Entity "${id || name}" is missing an @type declaration.`,
      });
    } else {
      for (const t of types) {
        if (!SUPPORTED_SCHEMA_TYPES.has(t)) {
          findings.push({
            id: `finding_unsupported_type_${idx}_${t}`,
            severity: 'warning',
            code: 'UNSUPPORTED_TYPE',
            entityId: id,
            message: `Type "${t}" on "${name}" is outside Mimi's curated Schema.org verification vocabulary.`,
          });
        }
      }
    }
  });

  // Second pass: extract relationships & properties
  const relationships: SilveredExtractedRelationship[] = [];
  const outgoingCounts = new Map<string, number>();
  const incomingCounts = new Map<string, number>();

  const entities: SilveredExtractedEntity[] = validNodes.map((node, idx) => {
    const id = typeof node['@id'] === 'string' && node['@id'].trim() ? node['@id'].trim() : null;
    const types = extractTypes(node);
    const primaryType = types[0] || 'Unknown';
    const name = summarizeNodeName(node, id);
    const sourceKey = id || `anonymous_node_${idx}`;
    const properties: SilveredEntityProperty[] = [];

    for (const [key, value] of Object.entries(node)) {
      if (key === '@context' || key === '@id' || key === '@type') continue;
      const formatted = formatPropertyValue(value);
      properties.push({ key, value: formatted.text, valueKind: formatted.kind });

      // Detect directed @id reference edges
      const items = asArray(value);
      for (const item of items) {
        if (isPlainRecord(item) && typeof item['@id'] === 'string' && item['@id'].trim()) {
          const targetId = item['@id'].trim();
          const resolvedTarget = entityById.get(targetId);
          const targetResolved = Boolean(resolvedTarget);

          relationships.push({
            sourceId: sourceKey,
            sourceLabel: name,
            predicate: key,
            targetId,
            targetResolved,
            targetType:
              resolvedTarget?.type ||
              (typeof item['@type'] === 'string' ? item['@type'] : null),
            targetLabel:
              resolvedTarget?.name ||
              (typeof item.name === 'string' ? item.name : null),
          });

          outgoingCounts.set(sourceKey, (outgoingCounts.get(sourceKey) || 0) + 1);
          incomingCounts.set(targetId, (incomingCounts.get(targetId) || 0) + 1);

          if (!targetResolved) {
            findings.push({
              id: `finding_unresolved_${sourceKey}_${key}_${targetId}`,
              severity: 'warning',
              code: 'UNRESOLVED_REFERENCE',
              entityId: id,
              message: `Property "${key}" on "${name}" points to "${targetId}", which is not declared inside this graph document.`,
            });
          }
        }
      }
    }

    return {
      id,
      types,
      primaryType,
      name,
      url: typeof node.url === 'string' ? node.url : null,
      description:
        typeof node.description === 'string'
          ? node.description
          : typeof node.abstract === 'string'
          ? node.abstract
          : null,
      isPrincipalSiteEntity: PRINCIPAL_SITE_ENTITY_TYPES.includes(
        primaryType as (typeof PRINCIPAL_SITE_ENTITY_TYPES)[number]
      ),
      properties,
      outgoingRelationshipCount: 0,
      incomingRelationshipCount: 0,
    };
  });

  // Backfill degree counts
  entities.forEach((entity, idx) => {
    const key = entity.id || `anonymous_node_${idx}`;
    entity.outgoingRelationshipCount = outgoingCounts.get(key) || 0;
    entity.incomingRelationshipCount = entity.id ? incomingCounts.get(entity.id) || 0 : 0;
  });

  const principalEntities = PRINCIPAL_SITE_ENTITY_TYPES.map((typeName) =>
    entities.find((e) => e.types.includes(typeName))
  ).filter((e): e is SilveredExtractedEntity => Boolean(e));

  const errorCount = findings.filter((f) => f.severity === 'error').length;
  const warningCount = findings.filter((f) => f.severity === 'warning').length;

  // Deterministic structural digest (sorted entity IDs, types, and relationships)
  const canonicalFingerprint = JSON.stringify({
    entities: entities
      .map((e) => ({
        id: e.id,
        types: e.types,
        name: e.name,
        url: e.url,
        props: e.properties.map((p) => [p.key, p.value]).sort(),
      }))
      .sort((a, b) => String(a.id || a.name).localeCompare(String(b.id || b.name))),
    relationships: relationships
      .map((r) => `${r.sourceId}|${r.predicate}|${r.targetId}`)
      .sort(),
  });

  return {
    sourceLabel,
    sourceKind,
    inspectedAt,
    declaration: {
      rawJson,
      context: normalizedContext,
      declaredNodeCount,
      topLevelKeys: Object.keys(parsed),
    },
    reflection: {
      epigraph: DETERMINISTIC_MIRROR_EPIGRAPH,
      deterministic: true,
      extractedNodeCount: entities.length,
      entities,
      principalEntities,
      relationships,
      findings,
      valid: errorCount === 0,
      errorCount,
      warningCount,
      graphDigest: computeStableDigest(canonicalFingerprint),
    },
    interpretation: {
      authoritative: false,
      boundaryStatement:
        'Mimi is an instrument of interpretation, not an authority on the interpreted. Contemplative readings are explicitly bounded syntheses and never overwrite declared JSON-LD or parser extraction.',
      requiresExplicitInvocation: true,
    },
  };
}

/**
 * Projects an Obsidian Mirror contemplative reading into a clean, inspectable
 * JSON-LD document linked to Mimi's canonical site entities while explicitly
 * declaring its non-authoritative interpretive role.
 */
export function buildMirrorReadingJsonLd(reading: MirrorReading): Record<string, unknown> {
  const safeId = encodeURIComponent(String(reading.id || reading.dateKey || 'reading'));
  return {
    '@context': {
      '@vocab': 'https://schema.org/',
      mimi: 'https://www.mimi.you/ontology/',
    },
    '@type': 'CreativeWork',
    '@id': `${CANONICAL_MIMI_ORIGIN}/obsidian-mirror/readings/${safeId}`,
    additionalType: 'https://www.mimi.you/ontology/ObsidianMirrorReading',
    name: reading.todaysMotif.title,
    headline: reading.todaysMotif.title,
    abstract: reading.todaysMotif.summary,
    text: reading.reflectiveInterpretation,
    dateCreated: reading.dateKey,
    inLanguage: 'en',
    isPartOf: { '@id': CANONICAL_SITE_IDS.website },
    creator: { '@id': CANONICAL_SITE_IDS.application },
    publisher: { '@id': CANONICAL_SITE_IDS.organization },
    'mimi:epistemicRole': 'non-authoritative-interpretation',
    'mimi:attributedTo': reading.todaysMotif.attributedTo,
    'mimi:personalizationEnabled': Boolean(reading.personalizationEnabled),
    'mimi:qualitativeAlignment': reading.qualitativeAlignment || 'calibrated',
    'mimi:creativeTension': {
      poles: reading.recurringCreativeTension.poles,
      description: reading.recurringCreativeTension.description,
    },
    'mimi:associatedReference': {
      title: reading.associatedReference.title,
      sourceType: reading.associatedReference.sourceType,
      context: reading.associatedReference.context,
    },
    'mimi:optionalExercise': reading.optionalCreativeExercise,
  };
}

/**
 * Compares two Silvered Schema reflections to surface ontology evolution
 * between archived and current semantic graphs.
 */
export function diffSilveredReflections(
  previous: SilveredSchemaReport,
  current: SilveredSchemaReport
): SilveredReflectionDiff {
  const prevEntities = new Map(
    previous.reflection.entities
      .filter((e): e is SilveredExtractedEntity & { id: string } => Boolean(e.id))
      .map((e) => [e.id, e])
  );
  const currEntities = new Map(
    current.reflection.entities
      .filter((e): e is SilveredExtractedEntity & { id: string } => Boolean(e.id))
      .map((e) => [e.id, e])
  );

  const addedEntityIds: string[] = [];
  const removedEntityIds: string[] = [];
  const changedEntityIds: string[] = [];

  for (const [id, curr] of currEntities.entries()) {
    const prev = prevEntities.get(id);
    if (!prev) {
      addedEntityIds.push(id);
    } else if (
      JSON.stringify(prev.properties) !== JSON.stringify(curr.properties) ||
      prev.primaryType !== curr.primaryType
    ) {
      changedEntityIds.push(id);
    }
  }

  for (const id of prevEntities.keys()) {
    if (!currEntities.has(id)) {
      removedEntityIds.push(id);
    }
  }

  const prevRels = new Set(
    previous.reflection.relationships.map((r) => `${r.sourceId} --${r.predicate}--> ${r.targetId}`)
  );
  const currRels = new Set(
    current.reflection.relationships.map((r) => `${r.sourceId} --${r.predicate}--> ${r.targetId}`)
  );

  const addedRelationships = [...currRels].filter((r) => !prevRels.has(r));
  const removedRelationships = [...prevRels].filter((r) => !currRels.has(r));

  return {
    addedEntityIds,
    removedEntityIds,
    changedEntityIds,
    addedRelationships,
    removedRelationships,
    unchanged:
      addedEntityIds.length === 0 &&
      removedEntityIds.length === 0 &&
      changedEntityIds.length === 0 &&
      addedRelationships.length === 0 &&
      removedRelationships.length === 0,
  };
}

export type SiteGraphChamberTarget = 'studio' | 'tailor' | 'proscenium' | 'colophon';

export interface SiteGraphEntityLink {
  label: string;
  subtitle: string;
  kind: 'article' | 'chamber' | 'external';
  articleSlug?: string;
  chamber?: SiteGraphChamberTarget;
  href?: string;
}

export interface SiteGraphEntityGuide {
  entityId: string;
  shortFragment: string;
  definition: string;
  definitionSource: 'declared-jsonld' | 'editorial-glossary';
  editorialNote?: string;
  links: SiteGraphEntityLink[];
  outgoing: SilveredExtractedRelationship[];
  incoming: SilveredExtractedRelationship[];
}

const CANONICAL_ENTITY_ENRICHMENT: Record<
  string,
  {
    fallbackDefinition: string;
    editorialNote?: string;
    links: SiteGraphEntityLink[];
  }
> = {
  'https://www.mimi.you/#aesthetic-intelligence': {
    fallbackDefinition:
      'The capacity to perceive, interpret, and evaluate aesthetic choices and understand how they shape experience and culture.',
    editorialNote:
      'In Mimi::you, aesthetic intelligence treats taste as structured, legible infrastructure—separating lived sensibility, authored visual grammar, and machine-readable traces.',
    links: [
      {
        label: 'Mimi::you — Taste Is Infrastructure',
        subtitle: 'Foundational Folio I · /z/mimi-you',
        kind: 'article',
        articleSlug: 'mimi-you',
      },
      {
        label: 'Psyche and The Feed',
        subtitle: 'Foundational Folio II · /z/psyche-and-the-feed',
        kind: 'article',
        articleSlug: 'psyche-and-the-feed',
      },
      {
        label: 'The Colophon',
        subtitle: 'Origin, methodology & definitions',
        kind: 'chamber',
        chamber: 'colophon',
      },
    ],
  },
  'https://www.mimi.you/#website': {
    fallbackDefinition:
      'An AI-assisted editorial studio for transforming references, ideas, and aesthetic signals into zines, visual direction, and creative identity artifacts.',
    editorialNote:
      'Root web property uniting Mimi’s private editorial studio, taste calibration chambers, and public monographs.',
    links: [
      {
        label: 'Mimi::you — Taste Is Infrastructure',
        subtitle: 'Foundational Folio I · /z/mimi-you',
        kind: 'article',
        articleSlug: 'mimi-you',
      },
      {
        label: 'The Colophon',
        subtitle: 'Site architecture & chamber guide',
        kind: 'chamber',
        chamber: 'colophon',
      },
    ],
  },
  'https://www.mimi.you/#application': {
    fallbackDefinition:
      'An AI-assisted creative studio and zine publishing engine for editorial composition, taste exploration, and visual storytelling.',
    editorialNote:
      'The active software environment where references, treatments, anchors, specimens, and lenses compile into finished editions.',
    links: [
      {
        label: 'The Studio',
        subtitle: 'Editorial composition workbench',
        kind: 'chamber',
        chamber: 'studio',
      },
      {
        label: 'The Tailor',
        subtitle: 'Interactive taste calibration & grammar',
        kind: 'chamber',
        chamber: 'tailor',
      },
      {
        label: 'Mimi::you — Taste Is Infrastructure',
        subtitle: 'Foundational Folio I · /z/mimi-you',
        kind: 'article',
        articleSlug: 'mimi-you',
      },
    ],
  },
  'https://www.mimi.you/#organization': {
    fallbackDefinition:
      'Independent editorial atelier and research studio behind mimi::you, publishing foundational monographs and creative infrastructure.',
    links: [
      {
        label: 'The Colophon',
        subtitle: 'Studio provenance & methodology',
        kind: 'chamber',
        chamber: 'colophon',
      },
      {
        label: 'The Proscenium',
        subtitle: 'Published monographs & exhibitions',
        kind: 'chamber',
        chamber: 'proscenium',
      },
    ],
  },
  'https://www.mimi.you/#periodical': {
    fallbackDefinition:
      'Public editorial monographs, visual zines, and curatorial issues published through mimi::you Proscenium.',
    links: [
      {
        label: 'The Proscenium',
        subtitle: 'Browse published issues & field guide',
        kind: 'chamber',
        chamber: 'proscenium',
      },
      {
        label: 'Mimi::you — Taste Is Infrastructure',
        subtitle: 'Foundational Folio I · /z/mimi-you',
        kind: 'article',
        articleSlug: 'mimi-you',
      },
      {
        label: 'Psyche and The Feed',
        subtitle: 'Foundational Folio II · /z/psyche-and-the-feed',
        kind: 'article',
        articleSlug: 'psyche-and-the-feed',
      },
      {
        label: 'Solitairia',
        subtitle: 'Foundational Folio III · /z/solitairia',
        kind: 'article',
        articleSlug: 'solitairia',
      },
    ],
  },
  'https://www.mimi.you/#webpage': {
    fallbackDefinition:
      'Primary entry folio establishing Mimi::you’s foundational thesis that taste is structured creative infrastructure.',
    links: [
      {
        label: 'Mimi::you — Taste Is Infrastructure',
        subtitle: 'Foundational Folio I · /z/mimi-you',
        kind: 'article',
        articleSlug: 'mimi-you',
      },
      {
        label: 'The Studio',
        subtitle: 'Return to primary workspace',
        kind: 'chamber',
        chamber: 'studio',
      },
    ],
  },
};

/**
 * Resolves a deterministic, inspectable guide for any extracted Site Graph entity,
 * combining its declared JSON-LD definition and relationships with associated
 * Mimi articles, definitions, and chambers.
 */
export function resolveSiteGraphEntityGuide(
  entity: SilveredExtractedEntity,
  relationships: SilveredExtractedRelationship[]
): SiteGraphEntityGuide {
  const entityId = entity.id || entity.name;
  const hashIndex = entityId.indexOf('#');
  const shortFragment =
    hashIndex >= 0 ? entityId.slice(hashIndex) : entityId.replace(CANONICAL_MIMI_ORIGIN, '') || entity.name;

  const enrichment = entity.id ? CANONICAL_ENTITY_ENRICHMENT[entity.id] : undefined;
  const declaredDescription = (entity.description || '').trim();
  const hasDeclaredDefinition = declaredDescription.length > 0;

  const definition = hasDeclaredDefinition
    ? declaredDescription
    : enrichment?.fallbackDefinition ||
      `${entity.primaryType} node declared within Mimi::you’s canonical semantic graph.`;

  const outgoing = relationships.filter((rel) => rel.sourceId === entityId);
  const incoming = relationships.filter((rel) => rel.targetId === entityId);

  const links: SiteGraphEntityLink[] = [...(enrichment?.links || [])];
  if (entity.url && !links.some((l) => l.href === entity.url)) {
    links.push({
      label: entity.url.replace(/^https?:\/\//, ''),
      subtitle: 'Declared canonical URL',
      kind: 'external',
      href: entity.url,
    });
  }

  return {
    entityId,
    shortFragment,
    definition,
    definitionSource: hasDeclaredDefinition ? 'declared-jsonld' : 'editorial-glossary',
    editorialNote: enrichment?.editorialNote,
    links,
    outgoing,
    incoming,
  };
}

