import type {
  AestheticDossierRecord,
  Anchor,
  DollRecord,
  DossierBoundaryItem,
  DossierCulturalLineageItem,
  DossierCurrentBuildSnapshot,
  DossierDialecticItem,
  DossierDriftAlert,
  DossierEmergentInference,
  DossierIdentitySummary,
  DossierIdiomaticSynthesis,
  DossierJsonLdSource,
  DossierMotifItem,
  EditReport,
  LinguisticSignatureRecord,
  ResearchFinding,
  SpecimenRecord,
  TasteEdge,
  TasteNode,
  UserProfile,
  WardrobeCapsule,
  WardrobeItem,
  ZineMetadata,
} from '../types';

export interface ParsedDossierJsonLdPayload {
  displayName?: string;
  alternateNames: string[];
  statement?: string;
  knowsAbout: string[];
  sameAs: string[];
  keywords: string[];
  archetypes: string[];
  dialectics: DossierDialecticItem[];
  idiomaticSyntheses: DossierIdiomaticSynthesis[];
  inferences: DossierEmergentInference[];
  motifs: DossierMotifItem[];
  lineages: DossierCulturalLineageItem[];
  boundaries: DossierBoundaryItem[];
  textures: string[];
  palette: Array<{ hex: string; name: string; role: string }>;
  idiolectDirectives: string[];
  entityTypes: string[];
  nodeCount: number;
  extractedSummary: string;
}

export type ParseDossierJsonLdResult =
  | {
      ok: true;
      source: DossierJsonLdSource;
      payload: ParsedDossierJsonLdPayload;
    }
  | {
      ok: false;
      error: string;
    };

function toStringArray(val: unknown): string[] {
  if (!val) return [];
  if (typeof val === 'string') {
    return val
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (Array.isArray(val)) {
    return val
      .flatMap((item) => {
        if (typeof item === 'string') return [item.trim()];
        if (item && typeof item === 'object') {
          const obj = item as Record<string, unknown>;
          const candidate =
            obj.name || obj.label || obj.title || obj.value || obj.text || obj['@value'];
          return typeof candidate === 'string' ? [candidate.trim()] : [];
        }
        return [];
      })
      .filter(Boolean);
  }
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    const candidate = obj.name || obj.label || obj.value || obj.text || obj['@value'];
    return typeof candidate === 'string' && candidate.trim() ? [candidate.trim()] : [];
  }
  return [];
}

function getTypeList(node: Record<string, unknown>): string[] {
  const raw = node['@type'] ?? node.type;
  if (typeof raw === 'string') return [raw];
  if (Array.isArray(raw)) return raw.filter((t): t is string => typeof t === 'string');
  return [];
}

function getString(obj: Record<string, unknown>, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const v = obj[key];
    if (typeof v === 'string' && v.trim()) return v.trim();
    if (v && typeof v === 'object' && '@value' in (v as Record<string, unknown>)) {
      const inner = (v as Record<string, unknown>)['@value'];
      if (typeof inner === 'string' && inner.trim()) return inner.trim();
    }
  }
  return undefined;
}

function dedupeStrings(values: string[], limit = 24): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    const clean = raw.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= limit) break;
  }
  return out;
}

function collectJsonLdNodes(root: unknown): Record<string, unknown>[] {
  const nodes: Record<string, unknown>[] = [];
  const visited = new Set<unknown>();

  const walk = (value: unknown) => {
    if (!value || typeof value !== 'object' || visited.has(value)) return;
    visited.add(value);

    if (Array.isArray(value)) {
      value.forEach(walk);
      return;
    }

    const obj = value as Record<string, unknown>;
    if (Array.isArray(obj['@graph'])) {
      obj['@graph'].forEach(walk);
    }

    // Include root or nested structured entity objects
    const hasEntitySignals =
      '@type' in obj ||
      '@id' in obj ||
      'dialectics' in obj ||
      'idiomaticSyntheses' in obj ||
      'idiomaticDialecticalSynthesis' in obj ||
      'dialecticalSynthesis' in obj ||
      'insights' in obj ||
      'inferences' in obj ||
      'statement' in obj ||
      'thesis' in obj ||
      'additionalProperty' in obj ||
      'mainEntity' in obj ||
      'hasPart' in obj ||
      'itemListElement' in obj;

    if (hasEntitySignals) {
      nodes.push(obj);
    }

    // Traverse nested containers commonly used in Schema.org JSON-LD
    for (const key of [
      'mainEntity',
      'about',
      'hasPart',
      'itemListElement',
      'hasDefinedTerm',
      'additionalProperty',
      'mentions',
      'author',
      'creator',
    ]) {
      if (obj[key]) walk(obj[key]);
    }
  };

  walk(root);
  if (nodes.length === 0 && root && typeof root === 'object' && !Array.isArray(root)) {
    nodes.push(root as Record<string, unknown>);
  }
  return nodes;
}

function parseDialecticCandidate(
  item: unknown,
  idx: number,
  sourceLabel: string
): { dialectic?: DossierDialecticItem; synthesis?: DossierIdiomaticSynthesis } {
  if (typeof item === 'string' && item.trim()) {
    const raw = item.trim();
    const arrowParts = raw.split(/\s*(?:->|=>|→|:)\s*/);
    const polePart = arrowParts[0] || raw;
    const synthPart = arrowParts.slice(1).join(' — ').trim();
    const poles = polePart.split(/\s*(?:<->|⇄|vs\.?|versus|\/|×|↔)\s*/i);
    const poleA = (poles[0] || 'Thesis').trim();
    const poleB = (poles[1] || 'Antithesis').trim();
    const id = `jsonld_syn_${idx}_${poleA.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 12)}`;
    const synthesisText = synthPart || raw;
    return {
      dialectic: {
        id,
        poleA,
        poleB,
        balance: 50,
        notes: synthesisText,
        status: 'active',
        idiomaticSynthesis: synthesisText,
        evidenceSources: [sourceLabel],
        origin: 'jsonld',
      },
      synthesis: {
        id,
        title: `${poleA} ⇄ ${poleB}`,
        poleA,
        poleB,
        balance: 50,
        synthesis: synthesisText,
        idiomSignature: 'Declared in imported JSON-LD graph',
        evidenceSources: [sourceLabel],
        grounding: 'declared',
        sourceOrigin: 'jsonld',
      },
    };
  }

  if (!item || typeof item !== 'object') return {};
  const obj = item as Record<string, unknown>;
  const poleA = getString(obj, 'poleA', 'thesis', 'pole1', 'leftPole', 'from');
  const poleB = getString(obj, 'poleB', 'antithesis', 'pole2', 'rightPole', 'to');
  const name = getString(obj, 'name', 'title', 'termCode');
  const synthesisText = getString(
    obj,
    'idiomaticSynthesis',
    'synthesis',
    'resolution',
    'description',
    'notes',
    'text',
    'value'
  );
  const idiomSignature = getString(
    obj,
    'idiomSignature',
    'idiomCue',
    'idiom',
    'linguisticMarker',
    'cadence',
    'register'
  );

  let resolvedPoleA = poleA;
  let resolvedPoleB = poleB;
  if ((!resolvedPoleA || !resolvedPoleB) && name) {
    const split = name.split(/\s*(?:<->|⇄|vs\.?|versus|↔|×)\s*/i);
    if (split.length >= 2) {
      resolvedPoleA = resolvedPoleA || split[0].trim();
      resolvedPoleB = resolvedPoleB || split[1].trim();
    }
  }

  if (!resolvedPoleA && !synthesisText) return {};

  const finalPoleA = resolvedPoleA || name || 'Primary Pole';
  const finalPoleB = resolvedPoleB || 'Counter-Pole';
  const balanceRaw = Number(obj.balance ?? obj.weight ?? 50);
  const balance = Number.isFinite(balanceRaw)
    ? Math.max(0, Math.min(100, Math.round(balanceRaw)))
    : 50;
  const nodeId = getString(obj, '@id', 'id');
  const id =
    nodeId?.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 48) ||
    `jsonld_dia_${idx}_${finalPoleA.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 12)}`;

  const evidenceSources = dedupeStrings([
    ...toStringArray(obj.evidenceSources ?? obj.evidence ?? obj.citations ?? obj.isBasedOn),
    ...(nodeId ? [nodeId] : []),
    sourceLabel,
  ]);

  const resolvedSynthesis =
    synthesisText ||
    `Idiomatic balance between ${finalPoleA} and ${finalPoleB} (${balance}% toward ${finalPoleB}).`;

  return {
    dialectic: {
      id,
      poleA: finalPoleA,
      poleB: finalPoleB,
      balance,
      notes: resolvedSynthesis,
      status: 'active',
      idiomaticSynthesis: resolvedSynthesis,
      idiomCue: idiomSignature,
      evidenceSources,
      origin: 'jsonld',
    },
    synthesis: {
      id,
      title: name || `${finalPoleA} ⇄ ${finalPoleB}`,
      poleA: finalPoleA,
      poleB: finalPoleB,
      balance,
      synthesis: resolvedSynthesis,
      idiomSignature: idiomSignature || 'Declared dialectical idiom',
      evidenceSources,
      grounding: 'declared',
      sourceOrigin: 'jsonld',
    },
  };
}

function parseInferenceCandidate(
  item: unknown,
  idx: number,
  sourceLabel: string,
  defaultCategory: DossierEmergentInference['category'] = 'semantic'
): DossierEmergentInference | null {
  if (typeof item === 'string' && item.trim()) {
    const clean = item.trim();
    return {
      id: `jsonld_inf_${idx}_${clean.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 14)}`,
      category: defaultCategory,
      title: clean.length > 64 ? `${clean.slice(0, 61)}…` : clean,
      insight: clean,
      inferenceBasis: `Declared in ${sourceLabel}`,
      grounding: 'declared',
      evidenceSources: [sourceLabel],
      sourceOrigin: 'jsonld',
    };
  }

  if (!item || typeof item !== 'object') return null;
  const obj = item as Record<string, unknown>;
  const title = getString(obj, 'title', 'name', 'claim', 'headline', 'propertyID');
  const insight = getString(
    obj,
    'insight',
    'inference',
    'description',
    'text',
    'explanation',
    'value',
    'claim'
  );
  if (!title && !insight) return null;

  const rawCategory = (
    getString(obj, 'category', 'domain', 'about', 'additionalType') || ''
  ).toLowerCase();
  const category: DossierEmergentInference['category'] = rawCategory.includes('idiolect') ||
    rawCategory.includes('linguist') ||
    rawCategory.includes('voice')
    ? 'idiolect'
    : rawCategory.includes('dialectic') || rawCategory.includes('tension')
    ? 'dialectical'
    : rawCategory.includes('identit') || rawCategory.includes('person')
    ? 'identity'
    : rawCategory.includes('aesthet') || rawCategory.includes('visual') || rawCategory.includes('style')
    ? 'aesthetic'
    : rawCategory.includes('behav') || rawCategory.includes('habit') || rawCategory.includes('mode')
    ? 'behavioral'
    : defaultCategory;

  const nodeId = getString(obj, '@id', 'id');
  const basis =
    getString(obj, 'inferenceBasis', 'basis', 'derivedFrom', 'provenance', 'source') ||
    `Imported from ${sourceLabel}`;
  const evidenceSources = dedupeStrings([
    ...toStringArray(obj.evidenceSources ?? obj.evidence ?? obj.isBasedOn ?? obj.citation),
    ...(nodeId ? [nodeId] : []),
    sourceLabel,
  ]);
  const directiveHint = getString(obj, 'directiveHint', 'directive', 'promptBlock', 'action');

  return {
    id:
      nodeId?.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 48) ||
      `jsonld_inf_${idx}_${(title || insight || 'node').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 14)}`,
    category,
    title: title || (insight!.length > 64 ? `${insight!.slice(0, 61)}…` : insight!),
    insight: insight || title!,
    inferenceBasis: basis,
    grounding: 'declared',
    evidenceSources,
    sourceOrigin: 'jsonld',
    directiveHint,
  };
}

/**
 * Pure parser: ingests any valid JSON-LD document (Schema.org @graph, Person/ProfilePage,
 * DefinedTermSet, PropertyValue, or Mimi custom aesthetic-intelligence JSON-LD) and extracts
 * identity metadata, idiomatic dialectical syntheses, insights/inferences, motifs, lineages,
 * and boundaries without failing on unknown fields.
 */
export function parseDossierJsonLd(
  rawText: string,
  label = 'Imported JSON-LD'
): ParseDossierJsonLdResult {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Paste or upload a JSON-LD document before importing.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    return {
      ok: false,
      error: `Invalid JSON syntax: ${err instanceof Error ? err.message : 'unable to parse JSON-LD'}.`,
    };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'JSON-LD payload must be a JSON object or array of graph nodes.' };
  }

  const nodes = collectJsonLdNodes(parsed);
  const entityTypesSet = new Set<string>();

  let displayName: string | undefined;
  let statement: string | undefined;
  const alternateNames: string[] = [];
  const knowsAbout: string[] = [];
  const sameAs: string[] = [];
  const keywords: string[] = [];
  const archetypes: string[] = [];
  const dialectics: DossierDialecticItem[] = [];
  const idiomaticSyntheses: DossierIdiomaticSynthesis[] = [];
  const inferences: DossierEmergentInference[] = [];
  const motifs: DossierMotifItem[] = [];
  const lineages: DossierCulturalLineageItem[] = [];
  const boundaries: DossierBoundaryItem[] = [];
  const textures: string[] = [];
  const palette: Array<{ hex: string; name: string; role: string }> = [];
  const idiolectDirectives: string[] = [];

  nodes.forEach((node, nodeIdx) => {
    const types = getTypeList(node);
    types.forEach((t) => entityTypesSet.add(t));
    const lowerTypes = types.map((t) => t.toLowerCase());

    const isExactPerson = lowerTypes.some((t) => t === 'person');
    const isPerson = isExactPerson || lowerTypes.some((t) => t.includes('profile'));
    const isDialecticNode = lowerTypes.some(
      (t) => t.includes('dialectic') || t.includes('synthesis') || t.includes('tension')
    );
    const isInferenceNode = lowerTypes.some(
      (t) =>
        t.includes('inference') ||
        t.includes('insight') ||
        t.includes('observation') ||
        t.includes('claim')
    );
    const isPropertyValue = lowerTypes.includes('propertyvalue');
    const isDefinedTerm = lowerTypes.includes('definedterm');

    // Person / Profile identity extraction (prefer explicit Person name over ProfilePage title)
    if (isPerson) {
      if (isExactPerson) {
        displayName = getString(node, 'name', 'displayName', 'givenName') || displayName;
      } else if (!displayName) {
        displayName = getString(node, 'displayName', 'givenName');
      }
      statement = statement || getString(node, 'statement', 'thesis', 'coreThesis', 'description');
      alternateNames.push(...toStringArray(node.alternateName));
      knowsAbout.push(...toStringArray(node.knowsAbout));
      sameAs.push(...toStringArray(node.sameAs));
      keywords.push(...toStringArray(node.keywords));
      archetypes.push(...toStringArray(node.archetypes ?? node.dominantArchetypes));
    }

    // Root-level statement/thesis & generic arrays regardless of @type
    statement = statement || getString(node, 'statement', 'coreThesis', 'thesis', 'aestheticThesis');
    knowsAbout.push(...toStringArray(node.knowsAbout));
    sameAs.push(...toStringArray(node.sameAs));
    keywords.push(...toStringArray(node.keywords ?? node.tags));
    archetypes.push(...toStringArray(node.archetypes ?? node.dominantArchetypes));
    textures.push(...toStringArray(node.textures ?? node.materials ?? node.materiality));
    idiolectDirectives.push(
      ...toStringArray(node.idiolectDirectives ?? node.approvedDirectives ?? node.voiceRules)
    );

    // Explicit dialectical / idiomatic synthesis arrays
    const rawDialectics = [
      ...(Array.isArray(node.idiomaticDialecticalSynthesis)
        ? node.idiomaticDialecticalSynthesis
        : node.idiomaticDialecticalSynthesis
        ? [node.idiomaticDialecticalSynthesis]
        : []),
      ...(Array.isArray(node.idiomaticSyntheses)
        ? node.idiomaticSyntheses
        : node.idiomaticSyntheses
        ? [node.idiomaticSyntheses]
        : []),
      ...(Array.isArray(node.dialecticalSynthesis)
        ? node.dialecticalSynthesis
        : node.dialecticalSynthesis
        ? [node.dialecticalSynthesis]
        : []),
      ...(Array.isArray(node.dialectics) ? node.dialectics : []),
      ...(Array.isArray(node.tensions) ? node.tensions : []),
    ];

    rawDialectics.forEach((entry, idx) => {
      const parsedEntry = parseDialecticCandidate(entry, nodeIdx * 100 + idx, label);
      if (parsedEntry.dialectic) dialectics.push(parsedEntry.dialectic);
      if (parsedEntry.synthesis) idiomaticSyntheses.push(parsedEntry.synthesis);
    });

    if (isDialecticNode) {
      const parsedEntry = parseDialecticCandidate(node, nodeIdx, label);
      if (parsedEntry.dialectic) dialectics.push(parsedEntry.dialectic);
      if (parsedEntry.synthesis) idiomaticSyntheses.push(parsedEntry.synthesis);
    }

    // Explicit insights / inferences / observations
    const rawInferences = [
      ...(Array.isArray(node.inferences) ? node.inferences : []),
      ...(Array.isArray(node.insights) ? node.insights : []),
      ...(Array.isArray(node.emergentInferences) ? node.emergentInferences : []),
      ...(Array.isArray(node.emergentInsights) ? node.emergentInsights : []),
      ...(Array.isArray(node.observations) ? node.observations : []),
      ...(Array.isArray(node.claims) ? node.claims : []),
    ];
    rawInferences.forEach((entry, idx) => {
      const inf = parseInferenceCandidate(entry, nodeIdx * 100 + idx, label);
      if (inf) inferences.push(inf);
    });

    if (isInferenceNode) {
      const inf = parseInferenceCandidate(node, nodeIdx, label);
      if (inf) inferences.push(inf);
    }

    // Schema.org PropertyValue routing (smart semantic dispatch)
    if (isPropertyValue) {
      const propName = getString(node, 'name', 'propertyID') || '';
      const propVal = getString(node, 'value', 'description');
      const lowerName = propName.toLowerCase();
      if (propName && propVal) {
        if (lowerName.includes('dialectic') || lowerName.includes('synthesis')) {
          const parsedEntry = parseDialecticCandidate(
            { name: propName, synthesis: propVal, '@id': node['@id'] },
            nodeIdx,
            label
          );
          if (parsedEntry.dialectic) dialectics.push(parsedEntry.dialectic);
          if (parsedEntry.synthesis) idiomaticSyntheses.push(parsedEntry.synthesis);
        } else if (lowerName.includes('boundary') || lowerName.includes('exclusion') || lowerName.includes('not me')) {
          boundaries.push({
            id: `jsonld_bnd_${nodeIdx}`,
            category: lowerName.includes('exclusion') ? 'strict_exclusion' : 'not_me',
            rule: propVal,
            rationale: `Declared via ${propName} (${label})`,
            createdAt: Date.now(),
          });
        } else if (lowerName.includes('idiolect') || lowerName.includes('cadence') || lowerName.includes('voice')) {
          const inf = parseInferenceCandidate(
            { title: propName, insight: propVal, category: 'idiolect', '@id': node['@id'] },
            nodeIdx,
            label,
            'idiolect'
          );
          if (inf) inferences.push(inf);
        } else {
          const inf = parseInferenceCandidate(
            { title: propName, insight: propVal, '@id': node['@id'] },
            nodeIdx,
            label
          );
          if (inf) inferences.push(inf);
        }
      }
    }

    // Schema.org DefinedTerm extraction (dialectic vs motif vs lineage vs inference)
    if (isDefinedTerm) {
      const termName = getString(node, 'name', 'termCode');
      const termDesc = getString(node, 'description', 'value');
      const inSet = String(node.inDefinedTermSet || '').toLowerCase();
      if (termName) {
        if (inSet.includes('dialectic') || inSet.includes('synthesis') || termName.includes('⇄') || termName.includes(' vs ')) {
          const parsedEntry = parseDialecticCandidate(node, nodeIdx, label);
          if (parsedEntry.dialectic) dialectics.push(parsedEntry.dialectic);
          if (parsedEntry.synthesis) idiomaticSyntheses.push(parsedEntry.synthesis);
        } else if (inSet.includes('lineage') || inSet.includes('influence')) {
          lineages.push({
            name: termName,
            attribution: getString(node, 'creator', 'author', 'attribution') || label,
            era: getString(node, 'temporalCoverage', 'era') || 'JSON-LD Graph',
            whyItMatters: termDesc || 'Referenced in imported JSON-LD.',
          });
        } else if (inSet.includes('boundary') || inSet.includes('exclusion')) {
          boundaries.push({
            id: `jsonld_term_bnd_${nodeIdx}`,
            category: 'not_me',
            rule: termName,
            rationale: termDesc,
            createdAt: Date.now(),
          });
        } else if (inSet.includes('motif') || inSet.includes('symbol')) {
          motifs.push({
            motif: termName,
            significance: termDesc || `Declared motif in ${label}.`,
            count: 3,
            status: 'approved',
          });
        } else if (termDesc) {
          const inf = parseInferenceCandidate(
            { title: termName, insight: termDesc, '@id': node['@id'] },
            nodeIdx,
            label
          );
          if (inf) inferences.push(inf);
        }
      }
    }

    // Direct structured arrays for motifs, lineages, boundaries, palette
    if (Array.isArray(node.motifs)) {
      node.motifs.forEach((m) => {
        if (typeof m === 'string' && m.trim()) {
          motifs.push({ motif: m.trim(), significance: `Imported from ${label}`, count: 2, status: 'approved' });
        } else if (m && typeof m === 'object') {
          const mo = m as Record<string, unknown>;
          const mName = getString(mo, 'motif', 'name', 'title');
          if (mName) {
            motifs.push({
              motif: mName,
              significance: getString(mo, 'significance', 'description') || `Imported from ${label}`,
              count: Number(mo.count) || 2,
              status: 'approved',
            });
          }
        }
      });
    }

    if (Array.isArray(node.lineages ?? node.influences)) {
      const list = (node.lineages ?? node.influences) as unknown[];
      list.forEach((l) => {
        if (typeof l === 'string' && l.trim()) {
          lineages.push({
            name: l.trim(),
            attribution: label,
            era: 'Declared Lineage',
            whyItMatters: `Imported from ${label}`,
          });
        } else if (l && typeof l === 'object') {
          const lo = l as Record<string, unknown>;
          const lName = getString(lo, 'name', 'title');
          if (lName) {
            lineages.push({
              name: lName,
              attribution: getString(lo, 'attribution', 'creator', 'author') || label,
              era: getString(lo, 'era', 'temporalCoverage') || 'Declared Lineage',
              whyItMatters: getString(lo, 'whyItMatters', 'description'),
            });
          }
        }
      });
    }

    if (Array.isArray(node.boundaries ?? node.exclusions)) {
      const list = (node.boundaries ?? node.exclusions) as unknown[];
      list.forEach((b, bIdx) => {
        if (typeof b === 'string' && b.trim()) {
          boundaries.push({
            id: `jsonld_b_${nodeIdx}_${bIdx}`,
            category: 'not_me',
            rule: b.trim(),
            rationale: `Imported from ${label}`,
            createdAt: Date.now(),
          });
        } else if (b && typeof b === 'object') {
          const bo = b as Record<string, unknown>;
          const rule = getString(bo, 'rule', 'name', 'text', 'description');
          if (rule) {
            boundaries.push({
              id: `jsonld_b_${nodeIdx}_${bIdx}`,
              category:
                bo.category === 'strict_exclusion' ||
                bo.category === 'project_only' ||
                bo.category === 'core_identity'
                  ? bo.category
                  : 'not_me',
              rule,
              rationale: getString(bo, 'rationale', 'description'),
              createdAt: Date.now(),
            });
          }
        }
      });
    }

    if (Array.isArray(node.palette)) {
      node.palette.forEach((c) => {
        if (c && typeof c === 'object') {
          const co = c as Record<string, unknown>;
          const hex = getString(co, 'hex', 'color', 'value');
          if (hex && /^#?[0-9a-f]{3,8}$/i.test(hex)) {
            palette.push({
              hex: hex.startsWith('#') ? hex : `#${hex}`,
              name: getString(co, 'name', 'label') || hex,
              role: getString(co, 'role', 'description') || 'JSON-LD Swatch',
            });
          }
        }
      });
    }
  });

  // Deduplicate by id/key
  const uniqueSyntheses = Array.from(
    new Map(idiomaticSyntheses.map((s) => [`${s.poleA.toLowerCase()}::${s.poleB.toLowerCase()}`, s])).values()
  );
  const uniqueDialectics = Array.from(
    new Map(dialectics.map((d) => [`${d.poleA.toLowerCase()}::${d.poleB.toLowerCase()}`, d])).values()
  );
  const uniqueInferences = Array.from(
    new Map(inferences.map((inf) => [inf.title.toLowerCase(), inf])).values()
  );
  const uniqueMotifs = Array.from(
    new Map(motifs.map((m) => [m.motif.toLowerCase(), m])).values()
  );
  const uniqueLineages = Array.from(
    new Map(lineages.map((l) => [l.name.toLowerCase(), l])).values()
  );
  const uniqueBoundaries = Array.from(
    new Map(boundaries.map((b) => [b.rule.toLowerCase(), b])).values()
  );

  const entityTypes = Array.from(entityTypesSet);
  const summaryParts: string[] = [];
  if (uniqueSyntheses.length) summaryParts.push(`${uniqueSyntheses.length} dialectical syntheses`);
  if (uniqueInferences.length) summaryParts.push(`${uniqueInferences.length} insights`);
  if (uniqueMotifs.length) summaryParts.push(`${uniqueMotifs.length} motifs`);
  if (uniqueLineages.length) summaryParts.push(`${uniqueLineages.length} lineages`);
  if (uniqueBoundaries.length) summaryParts.push(`${uniqueBoundaries.length} boundaries`);
  if (knowsAbout.length) summaryParts.push(`${dedupeStrings(knowsAbout).length} domains`);

  const extractedSummary =
    summaryParts.length > 0
      ? summaryParts.join(' · ')
      : `${nodes.length} semantic graph ${nodes.length === 1 ? 'node' : 'nodes'} indexed`;

  const source: DossierJsonLdSource = {
    id: `jsonld_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    label: label.trim() || 'Account JSON-LD',
    importedAt: Date.now(),
    nodeCount: nodes.length,
    entityTypes,
    extractedSummary,
    rawJson: JSON.stringify(parsed, null, 2),
  };

  return {
    ok: true,
    source,
    payload: {
      displayName,
      alternateNames: dedupeStrings(alternateNames, 10),
      statement,
      knowsAbout: dedupeStrings(knowsAbout, 16),
      sameAs: dedupeStrings(sameAs, 10),
      keywords: dedupeStrings(keywords, 16),
      archetypes: dedupeStrings(archetypes, 8),
      dialectics: uniqueDialectics,
      idiomaticSyntheses: uniqueSyntheses,
      inferences: uniqueInferences,
      motifs: uniqueMotifs,
      lineages: uniqueLineages,
      boundaries: uniqueBoundaries,
      textures: dedupeStrings(textures, 12),
      palette,
      idiolectDirectives: dedupeStrings(idiolectDirectives, 10),
      entityTypes,
      nodeCount: nodes.length,
      extractedSummary,
    },
  };
}

/**
 * Pure engine: computes accurate user-specific identity summary, idiomatic dialectical
 * syntheses, emergent insights & inferences, and data-grounded drift alerts from real
 * multi-chamber account records + linguistic signature + any imported JSON-LD documents.
 */
export function synthesizeAccountDossierIntelligence(params: {
  uid: string;
  profile?: UserProfile | null;
  userEmail?: string | null;
  dossier: AestheticDossierRecord;
  linguisticSignature?: LinguisticSignatureRecord | null;
  zines: ZineMetadata[];
  savedEdits: EditReport[];
  garments: WardrobeItem[];
  capsules: WardrobeCapsule[];
  specimens: SpecimenRecord[];
  anchors: Anchor[];
  scryFindings: ResearchFinding[];
  dolls: DollRecord[];
  tasteGraph: { nodes: TasteNode[]; edges: TasteEdge[] };
  jsonLdSources?: DossierJsonLdSource[];
  currentBuildSnapshot?: DossierCurrentBuildSnapshot;
}): {
  identitySummary: DossierIdentitySummary;
  emergentInferences: DossierEmergentInference[];
  idiomaticSyntheses: DossierIdiomaticSynthesis[];
  mergedDialectics: DossierDialecticItem[];
  mergedMotifs: DossierMotifItem[];
  mergedLineages: DossierCulturalLineageItem[];
  mergedBoundaries: DossierBoundaryItem[];
  mergedStatement: string;
  driftAlerts: DossierDriftAlert[];
} {
  const {
    uid,
    profile,
    userEmail,
    dossier,
    linguisticSignature,
    zines,
    savedEdits,
    garments,
    capsules,
    specimens,
    anchors,
    scryFindings,
    tasteGraph,
  } = params;
  const currentBuild = params.currentBuildSnapshot ?? dossier.currentBuildSnapshot;

  const sources = params.jsonLdSources ?? dossier.jsonLdSources ?? [];
  const parsedPayloads: Array<{ source: DossierJsonLdSource; payload: ParsedDossierJsonLdPayload }> =
    [];
  for (const src of sources) {
    const res = parseDossierJsonLd(src.rawJson, src.label);
    if (res.ok) {
      parsedPayloads.push({ source: src, payload: res.payload });
    }
  }

  // 1. Accurate User-Specific Identity Summary
  const profileKeywords = toStringArray(profile?.tasteProfile?.keywords);
  const zineThemes = zines.flatMap((z) => [
    ...(z.content?.analysis?.recurringThemes || []),
    ...(z.content?.analysis?.vibeIndex || []),
  ]);
  const zineArchetypes = zines
    .map((z) => z.content?.archetype_identity)
    .filter((a): a is string => Boolean(a && a.trim()));
  const wardrobeMaterials = dedupeStrings(
    garments.flatMap((g) => toStringArray(g.fiber || g.materials)),
    8
  );

  const jsonLdDisplayName = parsedPayloads.find((p) => p.payload.displayName)?.payload.displayName;
  const jsonLdStatement = parsedPayloads.find((p) => p.payload.statement)?.payload.statement;

  const celestial = profile?.celestialProfile;
  const celestialSummary =
    celestial && celestial.isUserAuthorized === true && celestial.sunSign
      ? [
          `Sun ${celestial.sunSign}`,
          celestial.moonSign ? `Moon ${celestial.moonSign}` : '',
          celestial.risingSign ? `Rising ${celestial.risingSign}` : '',
        ]
          .filter(Boolean)
          .join(' · ')
      : undefined;

  const identitySummary: DossierIdentitySummary = {
    displayName:
      jsonLdDisplayName ||
      profile?.displayName ||
      profile?.handle ||
      `subject_${uid.slice(0, 6)}`,
    handle: profile?.handle || uid.slice(0, 12),
    email: userEmail || undefined,
    processingMode: profile?.processingMode,
    currentSeason: profile?.currentSeason,
    coreNeed: profile?.coreNeed,
    inspirations: profile?.tasteProfile?.inspirations || undefined,
    keywords: dedupeStrings(
      [
        ...parsedPayloads.flatMap((p) => p.payload.keywords),
        ...(currentBuild?.tailorV2?.auraConceptualAssociations || []),
        ...profileKeywords,
        ...zineThemes,
      ],
      14
    ),
    archetypes: dedupeStrings(
      [
        ...parsedPayloads.flatMap((p) => p.payload.archetypes),
        ...(profile?.tasteProfile?.dominant_archetypes || []),
        ...(currentBuild?.brandLikeness?.houseName ? [currentBuild.brandLikeness.houseName] : []),
        ...zineArchetypes,
      ],
      8
    ),
    knowsAbout: dedupeStrings(
      [
        ...parsedPayloads.flatMap((p) => p.payload.knowsAbout),
        ...zines.flatMap((z) => z.content?.researchIntelligence?.knowledgeDomains || []),
      ],
      12
    ),
    sameAs: dedupeStrings(parsedPayloads.flatMap((p) => p.payload.sameAs), 8),
    alternateNames: dedupeStrings(parsedPayloads.flatMap((p) => p.payload.alternateNames), 8),
    celestialSummary,
    activeZineTitles: zines.slice(0, 5).map((z) => z.title),
    topMaterials: wardrobeMaterials,
  };

  // 2. Stylometric / Idiomatic Voice Profile (used to ground dialectical syntheses)
  const metrics = linguisticSignature?.metrics;
  const approvedIdiolectObs = (linguisticSignature?.observations || []).filter(
    (o) => o.userApproved !== false
  );
  const hasRealCorpus = Boolean(
    linguisticSignature && (linguisticSignature.corpus.sampleCount > 0 || (metrics?.totalTokens || 0) > 0)
  );

  const idiomCadenceDescriptor = (() => {
    if (!metrics || !hasRealCorpus) {
      return 'Measured editorial register (add Idiolect samples or JSON-LD to sharpen stylometry)';
    }
    const parts: string[] = [];
    if (metrics.averageSentenceLength >= 20) {
      parts.push('long periodic clauses');
    } else if (metrics.averageSentenceLength <= 13) {
      parts.push('clipped aphoristic sentences');
    } else {
      parts.push('balanced medium-cadence sentences');
    }
    if (metrics.punctuationCadence.dashesPer1k >= 6) {
      parts.push('em-dash parenthetical pivots');
    } else if (metrics.punctuationCadence.colonsPer1k >= 4) {
      parts.push('declarative colon framing');
    }
    if (metrics.hedgingDensity < 0.025) {
      parts.push('low-hedge declarative conviction');
    } else {
      parts.push('nuanced epistemic qualification');
    }
    return parts.join(', ');
  })();

  // 3. Merge Dialectics & Build Idiomatic Dialectical Syntheses
  const mergedDialecticsMap = new Map<string, DossierDialecticItem>();
  // JSON-LD declared dialectics first
  parsedPayloads.forEach(({ payload }) => {
    payload.dialectics.forEach((d) => {
      mergedDialecticsMap.set(`${d.poleA.toLowerCase()}::${d.poleB.toLowerCase()}`, d);
    });
  });
  // Existing user dialectics next
  (dossier.dialectics || []).forEach((d) => {
    const key = `${d.poleA.toLowerCase()}::${d.poleB.toLowerCase()}`;
    if (!mergedDialecticsMap.has(key)) {
      mergedDialecticsMap.set(key, d);
    }
  });
  const mergedDialectics = Array.from(mergedDialecticsMap.values());

  const idiomaticSynthesesMap = new Map<string, DossierIdiomaticSynthesis>();

  // Priority 1: Declared JSON-LD idiomatic syntheses
  parsedPayloads.forEach(({ payload }) => {
    payload.idiomaticSyntheses.forEach((syn) => {
      idiomaticSynthesesMap.set(
        `${syn.poleA.toLowerCase()}::${syn.poleB.toLowerCase()}`,
        syn
      );
    });
  });

  // Priority 2: Derive Idiomatic Dialectical Syntheses from live account coordinates + Idiolect + Dialectics
  const contrast = dossier.dimensions.formal.contrast;
  const tension = dossier.dimensions.atmospheric.tension;
  const warmth = dossier.dimensions.formal.warmth;
  const theatricality = dossier.dimensions.atmospheric.theatricality;

  mergedDialectics.forEach((d) => {
    const key = `${d.poleA.toLowerCase()}::${d.poleB.toLowerCase()}`;
    if (idiomaticSynthesesMap.has(key)) return;

    const leanPole = d.balance < 45 ? d.poleA : d.balance > 55 ? d.poleB : `${d.poleA} & ${d.poleB} in equilibrium`;
    const evidence: string[] = [
      `Dialectic balance ${d.balance}% (${d.poleA} ⇄ ${d.poleB})`,
      `Tailor Restraint ${contrast}% · Chiaroscuro ${tension}%`,
    ];
    if (hasRealCorpus && metrics) {
      evidence.push(`Idiolect TTR ${(metrics.typeTokenRatio * 100).toFixed(0)}% · ${metrics.averageSentenceLength.toFixed(1)} w/sent`);
    }
    if (zines[0]?.title) {
      evidence.push(`Zine "${zines[0].title}"`);
    }

    const synthesisProse =
      d.idiomaticSynthesis ||
      `${d.notes} Grounded in @${identitySummary.handle}’s idiom, the tension leans toward ${leanPole}, articulated through ${idiomCadenceDescriptor}.`;

    idiomaticSynthesesMap.set(key, {
      id: `syn_${d.id}`,
      title: `${d.poleA} ⇄ ${d.poleB}`,
      poleA: d.poleA,
      poleB: d.poleB,
      balance: d.balance,
      synthesis: synthesisProse,
      idiomSignature: d.idiomCue || idiomCadenceDescriptor,
      evidenceSources: evidence,
      grounding: d.origin === 'jsonld' ? 'declared' : hasRealCorpus ? 'corroborated' : 'inferred',
      sourceOrigin: d.origin === 'jsonld' ? 'jsonld' : hasRealCorpus ? 'idiolect' : 'account',
    });
  });

  // Priority 3: Emergent account-level Idiomatic Dialectical Synthesis from real Profile Calibration + Frequency
  if (profile) {
    const modeLabel =
      profile.processingMode === 'movie'
        ? 'Cinematic Sequence'
        : profile.processingMode === 'list'
        ? 'Indexical Taxonomy'
        : 'Associative Fever-Dream';
    const needLabel =
      profile.coreNeed === 'truth'
        ? 'Forensic Truth'
        : profile.coreNeed === 'silence'
        ? 'Ascetic Silence'
        : profile.coreNeed === 'comfort'
        ? 'Tactile Shelter'
        : 'Generative Rupture';
    const emergentKey = `${modeLabel.toLowerCase()}::${needLabel.toLowerCase()}`;
    if (!idiomaticSynthesesMap.has(emergentKey)) {
      const balance = Math.round((contrast + (100 - theatricality)) / 2);
      idiomaticSynthesesMap.set(emergentKey, {
        id: 'syn_account_calibration_axis',
        title: `${modeLabel} ⇄ ${needLabel}`,
        poleA: modeLabel,
        poleB: needLabel,
        balance,
        synthesis: `Your "${profile.processingMode}" processing mode in a "${profile.currentSeason}" season resolves against a core need for ${profile.coreNeed}—producing an idiom that treats ${
          wardrobeMaterials[0] || identitySummary.keywords[0] || 'material restraint'
        } as structural syntax rather than ornament.`,
        idiomSignature:
          approvedIdiolectObs[0]?.claim || idiomCadenceDescriptor,
        evidenceSources: dedupeStrings([
          `Identity Vault (${profile.processingMode} · ${profile.currentSeason} · ${profile.coreNeed})`,
          `Tailor Restraint ${contrast}% / Granularity ${warmth}%`,
          ...(zines[0] ? [`Latest Issue: "${zines[0].title}"`] : []),
        ]),
        grounding: 'corroborated',
        sourceOrigin: 'account',
      });
    }
  }

  const idiomaticSyntheses = Array.from(idiomaticSynthesesMap.values());

  // 4. Emergent Insights & Inferences (JSON-LD + Real Account Signals + Stylometry)
  const inferences: DossierEmergentInference[] = [];

  // JSON-LD declared insights first
  parsedPayloads.forEach(({ payload }) => {
    inferences.push(...payload.inferences);
  });

  // Account Identity & Calibration Inference
  if (profile) {
    inferences.push({
      id: 'inf_account_posture',
      category: 'identity',
      title: `Calibration Posture: ${profile.processingMode} mode seeking ${profile.coreNeed}`,
      insight: `@${identitySummary.handle} operates in ${profile.processingMode} mode during a "${profile.currentSeason}" creative season, anchoring aesthetic decisions around ${profile.coreNeed}${
        identitySummary.archetypes.length
          ? ` through ${identitySummary.archetypes.slice(0, 2).join(' & ')} archetypes`
          : ''
      }.`,
      inferenceBasis: 'Synthesized from Identity Vault profile settings & taste anchors',
      grounding: 'corroborated',
      evidenceSources: dedupeStrings([
        `Profile @${identitySummary.handle}`,
        `Season: ${profile.currentSeason}`,
        `Need: ${profile.coreNeed}`,
        ...(celestialSummary ? [celestialSummary] : []),
      ]),
      sourceOrigin: 'account',
      directiveHint: `Calibrate editorial cadence for ${profile.processingMode} sequencing rooted in ${profile.coreNeed}.`,
    });
  }

  // Tailor Coordinate & Visual Grammar Inference
  const restraintTier =
    contrast >= 72 ? 'high-restraint negative space' : contrast >= 45 ? 'measured structural balance' : 'expressive density';
  const chiaroscuroTier =
    tension >= 68 ? 'dramatic chiaroscuro tension' : tension >= 40 ? 'temperate tonal contrast' : 'diffused even illumination';
  inferences.push({
    id: 'inf_tailor_grammar',
    category: 'aesthetic',
    title: `Visual Grammar: ${restraintTier.replace(/^\w/, (c) => c.toUpperCase())}`,
    insight: `Tailor coordinates (Restraint ${contrast}%, Chiaroscuro ${tension}%, Granularity ${warmth}%, Temporal Drift ${theatricality}%) converge on ${restraintTier} paired with ${chiaroscuroTier}.`,
    inferenceBasis: 'Derived from live Tailor Frequency coordinates',
    grounding: 'corroborated',
    evidenceSources: [
      `Restraint ${contrast}%`,
      `Chiaroscuro ${tension}%`,
      `Granularity ${warmth}%`,
      `Temporal Drift ${theatricality}%`,
    ],
    sourceOrigin: 'account',
    directiveHint: `Maintain ${contrast}% structural restraint with ${tension}% chiaroscuro lighting contrast.`,
  });

  // Idiolect & Linguistic Cadence Inference
  if (hasRealCorpus && metrics) {
    const topObs = approvedIdiolectObs[0];
    inferences.push({
      id: 'inf_idiolect_cadence',
      category: 'idiolect',
      title: topObs ? topObs.claim : 'Evidence-Backed Linguistic Signature',
      insight:
        topObs?.explanation ||
        `Across ${linguisticSignature!.corpus.sampleCount} consented samples (${metrics.totalTokens} tokens), your writing exhibits a ${(metrics.typeTokenRatio * 100).toFixed(0)}% vocabulary diversity ratio, ${metrics.averageSentenceLength.toFixed(1)}-word average sentences, and ${idiomCadenceDescriptor}.`,
      inferenceBasis: `Computed from ${linguisticSignature!.corpus.sampleCount} Idiolect corpus samples (${metrics.totalTokens} tokens)`,
      grounding: 'corroborated',
      evidenceSources: dedupeStrings([
        `TTR ${(metrics.typeTokenRatio * 100).toFixed(0)}%`,
        `Avg Sentence ${metrics.averageSentenceLength.toFixed(1)}w`,
        `Subordination ${(metrics.subordinationIndex * 100).toFixed(0)}%`,
        ...(linguisticSignature?.semanticClusters.slice(0, 2).map((c) => `Cluster: ${c.theme}`) || []),
      ]),
      sourceOrigin: 'idiolect',
      directiveHint:
        linguisticSignature?.approvedDirectives?.[0] ||
        `Mirror ${idiomCadenceDescriptor} with ${(metrics.typeTokenRatio * 100).toFixed(0)}% lexical density.`,
    });
  }

  // Zine Archive Thematic Inference (only from real zines!)
  if (zines.length > 0) {
    const toneCounts = new Map<string, number>();
    zines.forEach((z) => {
      const t = (z.tone || 'editorial').toLowerCase();
      toneCounts.set(t, (toneCounts.get(t) || 0) + 1);
    });
    const dominantTone = Array.from(toneCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || 'editorial';
    const topThemes = dedupeStrings(zineThemes, 4);
    inferences.push({
      id: 'inf_zine_archive_recurrence',
      category: 'behavioral',
      title: `Editorial Recurrence across ${zines.length} ${zines.length === 1 ? 'Issue' : 'Issues'}`,
      insight: `Your Continuum archive favors a "${dominantTone}" register${
        topThemes.length ? `, repeatedly circling ${topThemes.join(', ')}` : ''
      }—most recently in "${zines[0].title}".`,
      inferenceBasis: `Extracted from ${zines.length} saved Zines & ${savedEdits.length} Edits`,
      grounding: 'corroborated',
      evidenceSources: dedupeStrings([
        ...zines.slice(0, 3).map((z) => `Zine: "${z.title}"`),
        ...topThemes,
      ]),
      sourceOrigin: 'account',
      directiveHint: topThemes.length
        ? `Extend recurring themes (${topThemes.slice(0, 3).join(', ')}) in "${dominantTone}" register.`
        : undefined,
    });
  }

  // Wardrobe / Tactile Materiality Inference (only if garments or specimens exist)
  if (garments.length > 0 || specimens.length > 0) {
    const materialNote =
      wardrobeMaterials.length > 0
        ? `recurring fibers (${wardrobeMaterials.slice(0, 3).join(', ')})`
        : `${specimens.length} pocket specimens`;
    inferences.push({
      id: 'inf_material_tactility',
      category: 'aesthetic',
      title: 'Material & Tactile Preference Trace',
      insight: `Physical catalog records (${garments.length} garments, ${capsules.length} capsules, ${specimens.length} specimens) reinforce ${materialNote} as lived tactile anchors rather than abstract moodboard citations.`,
      inferenceBasis: 'Inferred from Wardrobe & Pocket Cabinet records',
      grounding: 'inferred',
      evidenceSources: dedupeStrings([
        `${garments.length} Wardrobe items`,
        `${specimens.length} Specimens`,
        ...wardrobeMaterials.slice(0, 3),
      ]),
      sourceOrigin: 'account',
    });
  }

  // Taste Graph & Boundary Governance Inference
  const approvedNodes = tasteGraph.nodes.filter((n) => n.approvalState === 'approved').length;
  const proposedNodes = tasteGraph.nodes.filter((n) => n.approvalState === 'proposed').length;
  const boundaryCount = dossier.boundaries.length + parsedPayloads.reduce((s, p) => s + p.payload.boundaries.length, 0);
  inferences.push({
    id: 'inf_taste_governance',
    category: 'semantic',
    title: `Taste Graph Governance (${approvedNodes} Approved · ${boundaryCount} Boundaries)`,
    insight:
      proposedNodes > 0
        ? `${approvedNodes} core Taste Graph signals are locked alongside ${boundaryCount} explicit identity boundaries; ${proposedNodes} AI-proposed nodes remain quarantined until you promote or reject them.`
        : `All ${approvedNodes} Taste Graph nodes are reconciled with ${boundaryCount} explicit boundaries, maintaining clean separation between admiration and personal identity.`,
    inferenceBasis: 'Computed from Taste Graph rings, Anchors, and Boundary Ledger',
    grounding: 'corroborated',
    evidenceSources: [
      `${approvedNodes} Approved Graph Nodes`,
      `${proposedNodes} Quarantined Proposals`,
      `${anchors.length} Anchors`,
      `${scryFindings.length} Scry Findings`,
    ],
    sourceOrigin: 'account',
  });

  // Current-Build Inference: Tailor V2 Aesthetic Aura & Expressive Ontology
  if (currentBuild?.tailorV2) {
    const tv2 = currentBuild.tailorV2;
    const auraLead =
      tv2.auraAmbientIdentity ||
      tv2.auraAtmosphere ||
      tv2.sensoryLanguage ||
      tv2.perceptualGrammar ||
      tv2.narrativeIntelligence;
    if (auraLead) {
      const domainLabels = [
        tv2.auraAmbientIdentity ? 'Aesthetic Aura' : null,
        tv2.sensoryLanguage ? 'Material & Sensory' : null,
        tv2.perceptualGrammar ? 'Visual & Perceptual' : null,
        tv2.narrativeIntelligence ? 'Language & Narrative' : null,
      ].filter((x): x is string => Boolean(x));

      inferences.push({
        id: 'inf_tailor_v2_aura',
        category: 'aesthetic',
        title: `Tailor V2 Aesthetic Aura${tv2.influencePreset ? ` (${tv2.influencePreset})` : ''}`,
        insight: `${auraLead}${
          tv2.auraAtmosphere && tv2.auraAtmosphere !== auraLead
            ? ` Atmosphere: ${tv2.auraAtmosphere}.`
            : ''
        }${
          tv2.creativeLawsCount > 0 || tv2.statementsCount > 0
            ? ` Backed by ${tv2.statementsCount} expressive statements and ${tv2.creativeLawsCount} creative laws.`
            : ''
        }`,
        inferenceBasis: 'Compiled from Tailor V2 Expressive Ontology & Commencer Aura formulation',
        grounding: 'declared',
        evidenceSources: dedupeStrings([
          ...domainLabels,
          ...(tv2.auraTensions || []).slice(0, 2),
          ...(tv2.auraConceptualAssociations || []).slice(0, 3),
        ]),
        sourceOrigin: 'account',
        directiveHint: `Hold the Tailor Aesthetic Aura (${auraLead.slice(0, 120)}) across Studio spreads.`,
      });
    }
  }

  // Current-Build Inference: Axis 10 Brand Likeness & House Thesis
  if (currentBuild?.brandLikeness) {
    const bl = currentBuild.brandLikeness;
    const houseLabel = bl.houseName || 'House Brand Likeness';
    const summaryLine =
      bl.houseThesis ||
      bl.culturalPositioning ||
      bl.brandAuraAmbient ||
      bl.sensoryLanguage ||
      bl.perceptualGrammar ||
      bl.narrativeIntelligence;
    if (summaryLine) {
      inferences.push({
        id: 'inf_brand_likeness_house',
        category: 'identity',
        title: `Axis 10 Brand Likeness: ${houseLabel}`,
        insight: `${summaryLine}${
          bl.conditioningEnabled
            ? ' Brand Likeness conditioning is active across Studio and Loom generations.'
            : ' Stored as optional house conditioning ready to enable in Tailor Axis 10.'
        }`,
        inferenceBasis: 'Synthesized from Tailor Axis 10 Brand Likeness & House Thesis',
        grounding: 'declared',
        evidenceSources: dedupeStrings([
          houseLabel,
          ...(bl.authorityPosture ? [`Posture: ${bl.authorityPosture}`] : []),
          ...(bl.elasticityPreset ? [`Elasticity: ${bl.elasticityPreset}`] : []),
          ...(bl.applyBrandKitAssets ? ['Brand Kit Assets Enabled'] : []),
        ]),
        sourceOrigin: 'account',
        directiveHint: `Apply ${houseLabel} Brand Likeness thesis: ${summaryLine.slice(0, 120)}`,
      });
    }
  }

  // Current-Build Inference: The Foundry Plate Identity
  if (currentBuild?.foundry) {
    const f = currentBuild.foundry;
    const surfaceLabel = f.surfaceTreatment.replace(/_/g, ' ');
    const typoLabel = f.typographyStyle.replace(/_/g, ' ');
    inferences.push({
      id: 'inf_foundry_plate_identity',
      category: 'aesthetic',
      title: `Foundry Plate Identity: ${f.activePresetName}`,
      insight: `Stand-in edition plates render with the "${f.archetype}" archetype on ${surfaceLabel} stock (${f.backgroundHex} / ${f.inkHex}) with ${typoLabel} typography${
        f.houseName ? ` and "${f.houseName}" imprint` : ''
      }${f.customMotifCount > 0 ? `, drawing from ${f.customMotifCount} custom Motif Cabinet sigils` : ''}.`,
      inferenceBasis: `Live record from The Foundry (${f.presetCount} plate ${f.presetCount === 1 ? 'identity' : 'identities'}, ${f.customMotifCount} custom motifs)`,
      grounding: f.isCustomized ? 'declared' : 'corroborated',
      evidenceSources: dedupeStrings([
        `Archetype: ${f.archetype}`,
        `Surface: ${surfaceLabel}`,
        `Typography: ${typoLabel}`,
        ...(f.houseName ? [`Imprint: ${f.houseName}`] : []),
      ]),
      sourceOrigin: 'account',
      directiveHint: `Compose Studio stand-in plates using Foundry "${f.activePresetName}" (${f.archetype} · ${surfaceLabel}).`,
    });
  }

  // Current-Build Inference: Custom Chromatic Themes (Axis 02)
  if (currentBuild?.chromaticThemes && currentBuild.chromaticThemes.length > 0) {
    const activeTheme =
      currentBuild.chromaticThemes.find((t) => t.isActive) || currentBuild.chromaticThemes[0];
    inferences.push({
      id: 'inf_chromatic_themes_library',
      category: 'aesthetic',
      title: `Chromatic Theme Library (${currentBuild.chromaticThemes.length} Saved)`,
      insight: `Active chromatic theme "${activeTheme.name}" (${activeTheme.swatches.slice(0, 4).join(', ')}) governs tonal harmony${
        activeTheme.adherenceMode ? ` in ${activeTheme.adherenceMode} adherence mode` : ''
      } and syncs directly with Foundry surfaces and Studio issues.`,
      inferenceBasis: 'Synced from Tailor Axis 02 Custom Chromatic Themes',
      grounding: 'declared',
      evidenceSources: currentBuild.chromaticThemes.slice(0, 4).map((t) => t.name),
      sourceOrigin: 'account',
      directiveHint: `Honor "${activeTheme.name}" chromatic register (${activeTheme.swatches.slice(0, 3).join(' / ')}).`,
    });
  }

  // Current-Build Inference: The Loom Brand Doctrine & Campaigns (only when user-authored)
  if (currentBuild?.loom?.hasUserAuthoredRecords) {
    const loom = currentBuild.loom;
    inferences.push({
      id: 'inf_loom_campaigns',
      category: 'behavioral',
      title: `The Loom: ${loom.campaignCount} ${loom.campaignCount === 1 ? 'Campaign' : 'Campaigns'} · ${loom.doctrineCount} ${loom.doctrineCount === 1 ? 'Doctrine' : 'Doctrines'}`,
      insight: `${
        loom.latestCampaignTitle
          ? `Latest strategic build "${loom.latestCampaignTitle}"`
          : 'Active Loom strategy records'
      }${
        loom.activeDoctrineName ? ` anchored to "${loom.activeDoctrineName}" doctrine` : ''
      }${
        loom.deliverableCount > 0 ? ` across ${loom.deliverableCount} planned deliverables` : ''
      }, ready to pull specs into Studio.`,
      inferenceBasis: 'Synthesized from saved Loom Brand Doctrines & Campaigns',
      grounding: 'corroborated',
      evidenceSources: dedupeStrings([
        ...(loom.activeDoctrineName ? [`Doctrine: ${loom.activeDoctrineName}`] : []),
        ...(loom.latestCampaignTitle ? [`Campaign: ${loom.latestCampaignTitle}`] : []),
        `${loom.deliverableCount} Deliverables`,
      ]),
      sourceOrigin: 'account',
      directiveHint: loom.latestCampaignTitle
        ? `Pull Loom brief from "${loom.latestCampaignTitle}" into Studio edition composition.`
        : undefined,
    });
  }

  // Deduplicate inferences by id
  const uniqueInferences = Array.from(new Map(inferences.map((i) => [i.id, i])).values());

  // 5. Merge Motifs, Lineages, Boundaries from JSON-LD without losing user edits
  const mergedMotifsMap = new Map<string, DossierMotifItem>();
  parsedPayloads.forEach(({ payload }) => {
    payload.motifs.forEach((m) => mergedMotifsMap.set(m.motif.toLowerCase(), m));
  });
  (dossier.dimensions.symbolic.motifs || []).forEach((m) => {
    if (!mergedMotifsMap.has(m.motif.toLowerCase())) {
      mergedMotifsMap.set(m.motif.toLowerCase(), m);
    }
  });

  const mergedLineagesMap = new Map<string, DossierCulturalLineageItem>();
  parsedPayloads.forEach(({ payload }) => {
    payload.lineages.forEach((l) => mergedLineagesMap.set(l.name.toLowerCase(), l));
  });
  (dossier.dimensions.cultural.lineages || []).forEach((l) => {
    if (!mergedLineagesMap.has(l.name.toLowerCase())) {
      mergedLineagesMap.set(l.name.toLowerCase(), l);
    }
  });

  const mergedBoundariesMap = new Map<string, DossierBoundaryItem>();
  parsedPayloads.forEach(({ payload }) => {
    payload.boundaries.forEach((b) => mergedBoundariesMap.set(b.rule.toLowerCase(), b));
  });
  (dossier.boundaries || []).forEach((b) => {
    if (!mergedBoundariesMap.has(b.rule.toLowerCase())) {
      mergedBoundariesMap.set(b.rule.toLowerCase(), b);
    }
  });

  // 6. Data-accurate Drift Alerts (strictly derived from real account records)
  const existingDriftMap = new Map(
    (dossier.accountAudit?.driftAlerts || []).map((a) => [a.id, a])
  );
  const driftAlerts: DossierDriftAlert[] = [];

  if (garments.length > 0) {
    const fiberLabel = wardrobeMaterials.slice(0, 2).join(' & ') || 'Structured Tailoring';
    driftAlerts.push({
      id: 'drift_wardrobe_tailoring',
      title: `${fiberLabel} Recurrence in Wardrobe`,
      detail: `${garments.length} catalogued garments and ${capsules.length} capsules highlight ${fiberLabel.toLowerCase()}—ready to enshrine as a formal Dossier texture.`,
      sourceChamber: 'The Wardrobe',
      suggestedAction: 'promote_to_core',
      resolved: existingDriftMap.get('drift_wardrobe_tailoring')?.resolved || false,
    });
  }

  if (zines.length > 0) {
    driftAlerts.push({
      id: 'drift_zine_surveillance',
      title: `Active Thematic Register in "${zines[0].title}"`,
      detail: `Latest Continuum issue ("${zines[0].title}" · ${zines[0].tone}) introduces motifs that can be classified as core identity or project-specific.`,
      sourceChamber: 'Studio & Continuum',
      suggestedAction: 'mark_project_only',
      resolved: existingDriftMap.get('drift_zine_surveillance')?.resolved || false,
    });
  }

  driftAlerts.push({
    id: 'drift_scry_brutalism',
    title:
      proposedNodes > 0
        ? `${proposedNodes} Unclassified Taste Graph Proposals`
        : 'Semantic JSON-LD & Boundary Calibration Check',
    detail:
      proposedNodes > 0
        ? `${proposedNodes} AI-proposed nodes in your Taste Graph await curatorial classification (Approve to Core DNA or Quarantine as Not-Me).`
        : 'All Taste Graph nodes are classified. Import a personal JSON-LD dossier or add a boundary rule to refine future Studio generations.',
    sourceChamber: 'Scry & Taste Graph',
    suggestedAction: 'mark_not_me',
    resolved: existingDriftMap.get('drift_scry_brutalism')?.resolved || false,
  });

  const mergedStatement =
    jsonLdStatement && dossier.statement.startsWith('An unhurried aesthetic synthesis')
      ? jsonLdStatement
      : dossier.statement;

  return {
    identitySummary,
    emergentInferences: uniqueInferences,
    idiomaticSyntheses,
    mergedDialectics,
    mergedMotifs: Array.from(mergedMotifsMap.values()),
    mergedLineages: Array.from(mergedLineagesMap.values()),
    mergedBoundaries: Array.from(mergedBoundariesMap.values()),
    mergedStatement,
    driftAlerts,
  };
}

/**
 * Exports the user's current Account Dossier as a valid Schema.org + Mimi JSON-LD graph
 * (`@context` + `@graph`) suitable for archival backup, editing, or re-importing.
 */
export function buildAccountDossierJsonLd(params: {
  dossier: AestheticDossierRecord;
  profile?: UserProfile | null;
  linguisticSignature?: LinguisticSignatureRecord | null;
}): Record<string, unknown> {
  const { dossier, profile, linguisticSignature } = params;
  const handle = dossier.identitySummary?.handle || profile?.handle || dossier.ownerId.slice(0, 12);
  const displayName =
    dossier.identitySummary?.displayName || profile?.displayName || `@${handle}`;
  const baseUri = `https://www.mimi.you/dossier/${encodeURIComponent(handle)}`;

  const personNode: Record<string, unknown> = {
    '@type': 'Person',
    '@id': `${baseUri}#person`,
    name: displayName,
    alternateName: Array.from(
      new Set([`@${handle}`, ...(dossier.identitySummary?.alternateNames || [])])
    ),
    description: dossier.statement,
    knowsAbout: dossier.identitySummary?.knowsAbout?.length
      ? dossier.identitySummary.knowsAbout
      : dossier.dimensions.cultural.lineages.map((l) => l.name),
    keywords: dossier.identitySummary?.keywords || dossier.dimensions.atmospheric.keywords,
    sameAs: dossier.identitySummary?.sameAs || [],
    additionalProperty: [
      {
        '@type': 'PropertyValue',
        name: 'Tailor Restraint',
        value: `${dossier.dimensions.formal.contrast}%`,
      },
      {
        '@type': 'PropertyValue',
        name: 'Tailor Chiaroscuro',
        value: `${dossier.dimensions.atmospheric.tension}%`,
      },
      {
        '@type': 'PropertyValue',
        name: 'Tailor Granularity',
        value: `${dossier.dimensions.formal.warmth}%`,
      },
      {
        '@type': 'PropertyValue',
        name: 'Tailor Temporal Drift',
        value: `${dossier.dimensions.atmospheric.theatricality}%`,
      },
      ...(profile?.processingMode
        ? [{ '@type': 'PropertyValue', name: 'Processing Mode', value: profile.processingMode }]
        : []),
      ...(profile?.currentSeason
        ? [{ '@type': 'PropertyValue', name: 'Creative Season', value: profile.currentSeason }]
        : []),
      ...(profile?.coreNeed
        ? [{ '@type': 'PropertyValue', name: 'Core Need', value: profile.coreNeed }]
        : []),
      ...(dossier.currentBuildSnapshot?.tailorV2?.auraAmbientIdentity
        ? [
            {
              '@type': 'PropertyValue',
              name: 'Aesthetic Aura',
              value: dossier.currentBuildSnapshot.tailorV2.auraAmbientIdentity,
            },
          ]
        : []),
      ...(dossier.currentBuildSnapshot?.brandLikeness?.houseName
        ? [
            {
              '@type': 'PropertyValue',
              name: 'House Brand Likeness',
              value: dossier.currentBuildSnapshot.brandLikeness.houseName,
            },
          ]
        : []),
      ...(dossier.currentBuildSnapshot?.foundry?.activePresetName
        ? [
            {
              '@type': 'PropertyValue',
              name: 'Active Foundry Plate Identity',
              value: `${dossier.currentBuildSnapshot.foundry.activePresetName} (${dossier.currentBuildSnapshot.foundry.archetype} / ${dossier.currentBuildSnapshot.foundry.surfaceTreatment})`,
            },
          ]
        : []),
    ],
  };

  const synthesesSet = {
    '@type': 'DefinedTermSet',
    '@id': `${baseUri}#idiomatic-dialectical-synthesis`,
    name: 'Idiomatic Dialectical Synthesis',
    hasDefinedTerm: (dossier.idiomaticSyntheses || []).map((syn, idx) => ({
      '@type': 'DefinedTerm',
      '@id': `${baseUri}#synthesis-${idx + 1}`,
      name: syn.title,
      poleA: syn.poleA,
      poleB: syn.poleB,
      balance: syn.balance,
      idiomaticSynthesis: syn.synthesis,
      idiomSignature: syn.idiomSignature,
      evidenceSources: syn.evidenceSources,
      description: syn.synthesis,
      inDefinedTermSet: `${baseUri}#idiomatic-dialectical-synthesis`,
    })),
  };

  const inferencesList = {
    '@type': 'ItemList',
    '@id': `${baseUri}#emergent-inferences`,
    name: 'Emergent Account Insights & Inferences',
    itemListElement: (dossier.emergentInferences || []).map((inf, idx) => ({
      '@type': 'Observation',
      '@id': `${baseUri}#inference-${idx + 1}`,
      name: inf.title,
      category: inf.category,
      description: inf.insight,
      inferenceBasis: inf.inferenceBasis,
      evidenceSources: inf.evidenceSources,
      ...(inf.directiveHint ? { directiveHint: inf.directiveHint } : {}),
    })),
  };

  const currentBuildExport = dossier.currentBuildSnapshot
    ? {
        capturedAt: new Date(dossier.currentBuildSnapshot.capturedAt).toISOString(),
        ...(dossier.currentBuildSnapshot.tailorV2
          ? { tailorV2: dossier.currentBuildSnapshot.tailorV2 }
          : {}),
        ...(dossier.currentBuildSnapshot.brandLikeness
          ? { brandLikeness: dossier.currentBuildSnapshot.brandLikeness }
          : {}),
        chromaticThemes: dossier.currentBuildSnapshot.chromaticThemes,
        ...(dossier.currentBuildSnapshot.foundry
          ? {
              foundry: {
                presetCount: dossier.currentBuildSnapshot.foundry.presetCount,
                customMotifCount: dossier.currentBuildSnapshot.foundry.customMotifCount,
                activePresetId: dossier.currentBuildSnapshot.foundry.activePresetId,
                activePresetName: dossier.currentBuildSnapshot.foundry.activePresetName,
                archetype: dossier.currentBuildSnapshot.foundry.archetype,
                surfaceTreatment: dossier.currentBuildSnapshot.foundry.surfaceTreatment,
                typographyStyle: dossier.currentBuildSnapshot.foundry.typographyStyle,
                houseName: dossier.currentBuildSnapshot.foundry.houseName,
                publicHandle: dossier.currentBuildSnapshot.foundry.publicHandle,
                backgroundHex: dossier.currentBuildSnapshot.foundry.backgroundHex,
                inkHex: dossier.currentBuildSnapshot.foundry.inkHex,
                accentHex: dossier.currentBuildSnapshot.foundry.accentHex,
              },
            }
          : {}),
        ...(dossier.currentBuildSnapshot.loom
          ? { loom: dossier.currentBuildSnapshot.loom }
          : {}),
      }
    : undefined;

  const motifsAndLineages = {
    '@type': 'CreativeWork',
    '@id': `${baseUri}#aesthetic-grammar`,
    name: `${displayName} — Aesthetic & Linguistic Grammar`,
    motifs: dossier.dimensions.symbolic.motifs,
    lineages: dossier.dimensions.cultural.lineages,
    boundaries: dossier.boundaries,
    textures: dossier.dimensions.formal.textures,
    palette: dossier.dimensions.formal.palette,
    ...(currentBuildExport ? { currentBuildArchitecture: currentBuildExport } : {}),
    ...(linguisticSignature
      ? {
          idiolectDirectives: linguisticSignature.approvedDirectives,
          stylometry: linguisticSignature.metrics,
        }
      : {}),
  };

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ProfilePage',
        '@id': `${baseUri}#dossier`,
        url: baseUri,
        name: `${displayName} — Account Aesthetic Dossier`,
        dateModified: new Date(dossier.updatedAt || Date.now()).toISOString(),
        mainEntity: { '@id': `${baseUri}#person` },
        hasPart: [
          { '@id': `${baseUri}#idiomatic-dialectical-synthesis` },
          { '@id': `${baseUri}#emergent-inferences` },
          { '@id': `${baseUri}#aesthetic-grammar` },
        ],
      },
      personNode,
      synthesesSet,
      inferencesList,
      motifsAndLineages,
    ],
  };
}

/**
 * Returns a clean, editable canonical JSON-LD template demonstrating how to provide
 * custom identity info, idiomatic dialectical syntheses, and emergent insights.
 */
export function buildSampleAccountJsonLdTemplate(handle = 'avaawittkop'): string {
  return JSON.stringify(
    {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Person',
          '@id': `https://www.mimi.you/dossier/${handle}#person`,
          name: handle,
          alternateName: [`@${handle}`],
          description:
            'Taste as structural infrastructure—bridging archival restraint, forensic observation, and tactile poetics.',
          knowsAbout: [
            'Aesthetic Intelligence',
            'Editorial Systems',
            'Semiotics',
            'Dialectical Synthesis',
          ],
          keywords: ['restraint', 'archival', 'chiaroscuro', 'idiomatic precision'],
        },
        {
          '@type': 'DefinedTermSet',
          '@id': `https://www.mimi.you/dossier/${handle}#idiomatic-dialectical-synthesis`,
          name: 'Idiomatic Dialectical Synthesis',
          idiomaticDialecticalSynthesis: [
            {
              poleA: 'Forensic Taxonomy',
              poleB: 'Intimate Poetics',
              balance: 54,
              idiomaticSynthesis:
                'Clinical cataloging language softened by first-person sensory recollection, turning personal taste into reproducible infrastructure.',
              idiomSignature: 'Indexical colon lead-ins followed by italicized aphoristic turns',
              evidenceSources: ['Personal JSON-LD Graph', 'Studio Editions'],
            },
          ],
        },
        {
          '@type': 'ItemList',
          '@id': `https://www.mimi.you/dossier/${handle}#emergent-inferences`,
          name: 'Emergent Insights & Inferences',
          inferences: [
            {
              title: 'Archival Economy of Ornament',
              category: 'aesthetic',
              insight:
                'Decorative flourishes are systematically rejected in favor of typographic proportion, negative space, and material honesty.',
              inferenceBasis: 'Declared in user JSON-LD dossier',
              directiveHint: 'Prioritize negative space and hairline structure over surface decoration.',
            },
          ],
        },
      ],
    },
    null,
    2
  );
}
