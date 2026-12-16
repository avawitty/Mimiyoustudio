import type {
  ResearchFinding,
  ScryDialecticPole,
  ScryEmergentThemeCluster,
  ScryTrackedDefinitionVector,
  ScryTrackedVectorKind,
  ZineMetadata,
} from '../types';
import {
  buildEditionFootnotes,
  type EditorialFootnote,
} from './editorialFootnotes';
import {
  computeDeterministicSemanticVector,
  cosineSimilarity,
  EMBEDDING_DIMENSIONS,
  toResonancePercent,
} from './scryTelemetryAndVectors';
import {
  getLocalScryFindings,
  recordLocalTasteDecision,
  saveLocalScryFindings,
} from '../services/localArchive';
import { notifyScryFindingsUpdated } from './scryLineageBridge';

const EXPOSURE_TERMS = [
  'exposure', 'exposed', 'visible', 'visibility', 'proscenium', 'spectacle',
  'public', 'broadcast', 'transparent', 'glass', 'aperture', 'spotlight',
  'flash', 'strobe', 'specular', 'gloss', 'mirror', 'stage', 'manifest',
  'open', 'reveal', 'revealed', 'clear', 'front', 'facade', 'sunlight',
  'confession', 'display', 'vitrine', 'exhibition', 'raw', 'unfiltered',
];

const CONCEALMENT_TERMS = [
  'concealment', 'concealed', 'veiled', 'veil', 'shadow', 'hidden', 'opaque',
  'monastic', 'private', 'restraint', 'recessed', 'subterranean', 'cryptic',
  'cipher', 'silence', 'silent', 'void', 'enclosure', 'enclose', 'mask',
  'masked', 'nocturne', 'nocturnal', 'archive', 'vault', 'interior', 'shroud',
  'drape', 'draped', 'matte', 'mist', 'fog', 'obsidian', 'withheld', 'threshold',
];

function countTermHits(lower: string, terms: string[]): number {
  let hits = 0;
  for (const term of terms) {
    if (lower.includes(term)) hits += 1;
  }
  return hits;
}

/**
 * Computes a deterministic [-1, +1] score along the Exposure (+1) vs. Concealment (-1)
 * dialectical axis from editorial prose, linked definitions, or highlighted excerpts.
 */
export function scoreExposureVsConcealment(text: string): {
  score: number;
  pole: ScryDialecticPole;
} {
  const lower = String(text || '').toLowerCase();
  if (!lower.trim()) {
    return { score: 0, pole: 'balanced' };
  }
  const expHits = countTermHits(lower, EXPOSURE_TERMS);
  const conHits = countTermHits(lower, CONCEALMENT_TERMS);
  if (expHits === 0 && conHits === 0) {
    return { score: 0, pole: 'balanced' };
  }
  const raw = (expHits - conHits) / Math.max(2, expHits + conHits);
  const clamped = Number(Math.max(-1, Math.min(1, raw)).toFixed(2));
  const pole: ScryDialecticPole =
    clamped >= 0.2 ? 'exposure' : clamped <= -0.2 ? 'concealment' : 'balanced';
  return { score: clamped, pole };
}

export function formatDialecticPoleLabel(pole: ScryDialecticPole): string {
  if (pole === 'exposure') return 'Exposure';
  if (pole === 'concealment') return 'Concealment';
  return 'Balanced';
}

function mapFootnoteCategoryToKind(
  category: EditorialFootnote['category']
): ScryTrackedVectorKind {
  switch (category) {
    case 'Lexicon':
      return 'Lexicon';
    case 'Object':
      return 'Object';
    case 'Biosemiotics':
      return 'Biosemiotics';
    case 'Mirror':
      return 'Mirror';
    case 'Inquiry':
      return 'Inquiry';
    case 'Source':
      return 'Source';
    default:
      return 'Lexicon';
  }
}

/**
 * Extracts a deduplicated composite of tracked vectors surfacing across the user's Zines:
 * 1) Linked inline definitions (Lexicon, Semiotic Objects, Biosemiotics, Mirror, Inquiries, Sources)
 * 2) Bound *star-tag specimen definitions from `referenceManifest`
 * 3) Explicitly saved Zine highlights & saved definitions in Scry (`scryFindings`)
 */
export function extractTrackedZineDefinitionVectors(params: {
  zines: ZineMetadata[];
  scryFindings: ResearchFinding[];
  centroidVector: number[];
}): ScryTrackedDefinitionVector[] {
  const { zines = [], scryFindings = [], centroidVector } = params;

  interface Acc {
    id: string;
    term: string;
    definition: string;
    kind: ScryTrackedVectorKind;
    meta?: string;
    sourceZineIds: Set<string>;
    sourceZineTitles: Set<string>;
    occurrenceCount: number;
    savedToScry: boolean;
    lastSeenAt: number;
    url?: string;
  }

  const byKey = new Map<string, Acc>();

  const upsert = (entry: {
    key: string;
    id: string;
    term: string;
    definition: string;
    kind: ScryTrackedVectorKind;
    meta?: string;
    zineId?: string;
    zineTitle?: string;
    savedToScry?: boolean;
    timestamp?: number;
    url?: string;
  }) => {
    const cleanTerm = entry.term.replace(/\s+/g, ' ').trim();
    const cleanDef = entry.definition.replace(/\s+/g, ' ').trim();
    if (!cleanTerm || !cleanDef) return;

    const normKey = entry.key.toLowerCase();
    const existing = byKey.get(normKey);
    if (existing) {
      existing.occurrenceCount += 1;
      if (entry.zineId) existing.sourceZineIds.add(entry.zineId);
      if (entry.zineTitle) existing.sourceZineTitles.add(entry.zineTitle);
      if (entry.savedToScry) existing.savedToScry = true;
      if (cleanDef.length > existing.definition.length) {
        existing.definition = cleanDef;
      }
      if (entry.meta && !existing.meta) existing.meta = entry.meta;
      if (entry.url && !existing.url) existing.url = entry.url;
      if (entry.timestamp && entry.timestamp > existing.lastSeenAt) {
        existing.lastSeenAt = entry.timestamp;
      }
      return;
    }

    const zIds = new Set<string>();
    const zTitles = new Set<string>();
    if (entry.zineId) zIds.add(entry.zineId);
    if (entry.zineTitle) zTitles.add(entry.zineTitle);

    byKey.set(normKey, {
      id: entry.id,
      term: cleanTerm,
      definition: cleanDef,
      kind: entry.kind,
      meta: entry.meta,
      sourceZineIds: zIds,
      sourceZineTitles: zTitles,
      occurrenceCount: 1,
      savedToScry: Boolean(entry.savedToScry),
      lastSeenAt: entry.timestamp || 0,
      url: entry.url,
    });
  };

  // 1. Saved-to-Scry highlights & linked definitions first (explicit user intent)
  for (const f of scryFindings) {
    if (f.approvalState === 'rejected') continue;
    const isSavedHighlight =
      f.savedKind === 'highlight' || f.category === 'Zine Highlight';
    const isSavedDef =
      f.savedKind === 'linked_definition' || f.category === 'Linked Definition';
    if (!isSavedHighlight && !isSavedDef) continue;

    const term = f.title || (f.savedHighlightExcerpt || '').slice(0, 64);
    const definition =
      f.linkedDefinition ||
      f.savedHighlightExcerpt ||
      f.retrievedEvidence ||
      f.modelInterpretation;
    upsert({
      key: `${isSavedHighlight ? 'hl' : 'def'}:${term}`,
      id: f.id,
      term,
      definition,
      kind: isSavedHighlight ? 'Highlight' : 'Lexicon',
      meta: f.sourceZineTitle
        ? `Saved from ${f.sourceZineTitle}`
        : f.creatorOrEra || 'Saved to Scry',
      zineId: f.sourceZineId,
      zineTitle: f.sourceZineTitle,
      savedToScry: true,
      timestamp: f.updatedAt || f.createdAt,
      url: f.sourceUri && !f.sourceUri.startsWith('#') ? f.sourceUri : undefined,
    });
  }

  // 2. Tracked Linked Definitions from every Zine via buildEditionFootnotes + referenceManifest
  const sortedZines = [...zines].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  for (const zine of sortedZines) {
    const zTitle = zine.title || 'Untitled Zine';
    const footnotes = buildEditionFootnotes(zine);
    for (const fn of footnotes) {
      if (fn.category === 'Colophon') continue;
      upsert({
        key: `def:${fn.title}`,
        id: `zdef_${zine.id}_${fn.id}`,
        term: fn.title,
        definition: fn.body,
        kind: mapFootnoteCategoryToKind(fn.category),
        meta: fn.meta,
        zineId: zine.id,
        zineTitle: zTitle,
        timestamp: zine.timestamp,
        url: fn.url,
      });
    }

    // Track *star-tag specimen definitions attached in referenceManifest
    const manifest = zine.referenceManifest || zine.content?.referenceManifest || [];
    for (const snap of manifest) {
      const defBody = [snap.materialNotes, snap.conceptualBrief, snap.directive]
        .filter(Boolean)
        .join(' — ');
      if (!snap.starTag || !defBody) continue;
      upsert({
        key: `star:${snap.starTag}`,
        id: `zstar_${snap.id}`,
        term: `${snap.starTag} · ${snap.title}`,
        definition: defBody,
        kind: 'StarTag',
        meta: [snap.sourceType?.toUpperCase(), snap.category].filter(Boolean).join(' · '),
        zineId: zine.id,
        zineTitle: zTitle,
        timestamp: zine.timestamp,
        url: snap.visibility?.showOutboundProductLink ? snap.productUrl : undefined,
      });
    }
  }

  const results: ScryTrackedDefinitionVector[] = Array.from(byKey.values()).map((acc) => {
    const corpus = `${acc.term} ${acc.definition} ${acc.meta || ''}`;
    const vec = computeDeterministicSemanticVector(corpus, EMBEDDING_DIMENSIONS);
    const tasteAffinity = toResonancePercent(cosineSimilarity(vec, centroidVector));
    const { score, pole } = scoreExposureVsConcealment(corpus);

    return {
      id: acc.id,
      term: acc.term,
      definition: acc.definition,
      kind: acc.kind,
      meta: acc.meta,
      sourceZineIds: Array.from(acc.sourceZineIds),
      sourceZineTitles: Array.from(acc.sourceZineTitles),
      occurrenceCount: acc.occurrenceCount,
      tasteAffinity,
      exposureConcealmentScore: score,
      dialecticPole: pole,
      savedToScry: acc.savedToScry,
      lastSeenAt: acc.lastSeenAt || undefined,
      url: acc.url,
    };
  });

  // Sort: explicitly saved to Scry first, then multi-zine recurring definitions, then taste affinity
  return results
    .sort((a, b) => {
      if (a.savedToScry !== b.savedToScry) return a.savedToScry ? -1 : 1;
      if (b.occurrenceCount !== a.occurrenceCount) return b.occurrenceCount - a.occurrenceCount;
      return b.tasteAffinity - a.tasteAffinity;
    })
    .slice(0, 32);
}

/**
 * Summarizes the aggregate Exposure vs. Concealment balance across tracked definitions & highlights.
 */
export function computeExposureConcealmentSummary(
  tracked: ScryTrackedDefinitionVector[]
): {
  score: number;
  label: 'Exposure-leaning' | 'Balanced Tension' | 'Concealment-leaning';
  exposureCount: number;
  concealmentCount: number;
  balancedCount: number;
} {
  let exposureCount = 0;
  let concealmentCount = 0;
  let balancedCount = 0;
  let sum = 0;

  for (const item of tracked) {
    sum += item.exposureConcealmentScore;
    if (item.dialecticPole === 'exposure') exposureCount += 1;
    else if (item.dialecticPole === 'concealment') concealmentCount += 1;
    else balancedCount += 1;
  }

  const avg = tracked.length > 0 ? Number((sum / tracked.length).toFixed(2)) : 0;
  const label =
    avg >= 0.15
      ? 'Exposure-leaning'
      : avg <= -0.15
      ? 'Concealment-leaning'
      : 'Balanced Tension';

  return {
    score: avg,
    label,
    exposureCount,
    concealmentCount,
    balancedCount,
  };
}

/**
 * Enriches Emergent Zine Theme Clusters with real linked definitions surfaced in the user's Zines
 * and scores each cluster on the Exposure vs. Concealment dialectic.
 */
export function enrichClustersWithLinkedDefinitions(
  baseClusters: ScryEmergentThemeCluster[],
  trackedDefinitions: ScryTrackedDefinitionVector[],
  centroidVector: number[]
): ScryEmergentThemeCluster[] {
  if (trackedDefinitions.length === 0) {
    return baseClusters.map((c) => {
      const { score, pole } = scoreExposureVsConcealment(
        `${c.title} ${c.subtitle} ${c.keywords.join(' ')}`
      );
      return {
        ...c,
        linkedDefinitions: [],
        dialecticPole: pole,
        exposureConcealmentScore: score,
      };
    });
  }

  const usedDefIds = new Set<string>();

  const enriched = baseClusters.map((cluster) => {
    const clusterVec = computeDeterministicSemanticVector(
      `${cluster.title} ${cluster.subtitle} ${cluster.keywords.join(' ')}`,
      EMBEDDING_DIMENSIONS
    );

    const rankedDefs = trackedDefinitions
      .map((def) => {
        const defVec = computeDeterministicSemanticVector(
          `${def.term} ${def.definition}`,
          EMBEDDING_DIMENSIONS
        );
        const zineOverlap = def.sourceZineTitles.some((zt) =>
          cluster.sourceZineTitles.includes(zt)
        )
          ? 0.18
          : 0;
        const sim = cosineSimilarity(clusterVec, defVec) + zineOverlap;
        return { def, sim };
      })
      .sort((a, b) => b.sim - a.sim);

    const picked: ScryTrackedDefinitionVector[] = [];
    for (const candidate of rankedDefs) {
      if (picked.length >= 3) break;
      if (usedDefIds.has(candidate.def.id) && rankedDefs.length > 4) continue;
      picked.push(candidate.def);
      usedDefIds.add(candidate.def.id);
    }

    const mergedZines = Array.from(
      new Set([
        ...picked.flatMap((d) => d.sourceZineTitles),
        ...cluster.sourceZineTitles,
      ])
    ).slice(0, 3);

    const corpus = [
      cluster.title,
      cluster.subtitle,
      ...cluster.keywords,
      ...picked.map((d) => `${d.term} ${d.definition}`),
    ].join(' ');
    const { score, pole } = scoreExposureVsConcealment(corpus);

    const pairA = picked[0]?.term || cluster.dialecticalPair[0];
    const pairB = picked[1]?.term || cluster.dialecticalPair[1];
    const updatedResonance = picked.length > 0
      ? Math.round(
          cluster.resonanceScore * 0.6 +
            (picked.reduce((s, d) => s + d.tasteAffinity, 0) / picked.length) * 0.4
        )
      : cluster.resonanceScore;

    return {
      ...cluster,
      sourceZineTitles: mergedZines.length > 0 ? mergedZines : cluster.sourceZineTitles,
      linkedDefinitions: picked,
      dialecticPole: pole,
      exposureConcealmentScore: score,
      resonanceScore: Math.max(18, Math.min(99, updatedResonance)),
      dialecticalPair: [pairA, pairB] as [string, string],
    };
  });

  // If the user has saved highlights or rich linked definitions not yet represented, surface a dedicated
  // "Tracked Linked Definitions & Saved Excerpts" constellation at the top
  const savedOrRecurring = trackedDefinitions.filter(
    (d) => d.savedToScry || d.occurrenceCount >= 2
  );
  if (savedOrRecurring.length >= 2) {
    const topDefs = savedOrRecurring.slice(0, 4);
    const corpus = topDefs.map((d) => `${d.term} ${d.definition}`).join(' ');
    const vec = computeDeterministicSemanticVector(corpus, EMBEDDING_DIMENSIONS);
    const resScore = toResonancePercent(cosineSimilarity(vec, centroidVector));
    const { score, pole } = scoreExposureVsConcealment(corpus);
    const zineTitles = Array.from(
      new Set(topDefs.flatMap((d) => d.sourceZineTitles))
    ).slice(0, 3);

    const liveCluster: ScryEmergentThemeCluster = {
      id: 'cluster_tracked_linked_definitions',
      title: 'Tracked Linked Definitions & Saved Excerpts',
      subtitle:
        'Live constellation assembled directly from your Zine definitions and Save-to-Scry highlights',
      keywords: topDefs.map((d) => d.term).slice(0, 4),
      sourceZineTitles: zineTitles.length > 0 ? zineTitles : ['Active Scry Archive'],
      pocketCount: topDefs.filter((d) => d.savedToScry).length,
      resonanceScore: resScore,
      dialecticalPair: [topDefs[0].term, topDefs[1].term],
      linkedDefinitions: topDefs,
      dialecticPole: pole,
      exposureConcealmentScore: score,
      suggestedSeedPrompt: `Editorial inquiry weaving tracked definitions (${topDefs
        .map((d) => d.term)
        .join(', ')}) along the Exposure vs. Concealment axis.`,
    };
    return [liveCluster, ...enriched];
  }

  return enriched;
}

/**
 * Applies the active Contextual Inquiry pole (Exposure vs. Concealment) as an explicit
 * semantic steering lens when running a Scry search or computing the active query vector.
 */
export function buildContextualInquiryQuery(
  rawInputs: string[],
  pole: ScryDialecticPole,
  dialecticAxisLabel: string = 'Exposure vs. Concealment'
): {
  vectorInputs: string[];
  queryString: string;
  poleCue: string;
} {
  const clean = rawInputs.map((s) => s.trim()).filter(Boolean);
  const poleCue =
    pole === 'exposure'
      ? 'Exposure — visible aperture, proscenium clarity, unshielded material reveal'
      : pole === 'concealment'
      ? 'Concealment — veiled interiority, shadow restraint, monastic enclosure'
      : `${dialecticAxisLabel} — held tension between reveal and veil`;

  if (clean.length === 0) {
    const defaultPair =
      pole === 'exposure'
        ? ['Exposure', 'Proscenium Visibility']
        : pole === 'concealment'
        ? ['Concealment', 'Monastic Shadow']
        : ['Exposure', 'Concealment'];
    return {
      vectorInputs: defaultPair,
      queryString: defaultPair.join(' :: '),
      poleCue,
    };
  }

  const poleToken =
    pole === 'exposure'
      ? 'Exposure'
      : pole === 'concealment'
      ? 'Concealment'
      : '';

  const hasPoleAlready =
    !poleToken ||
    clean.some((s) => s.toLowerCase().includes(poleToken.toLowerCase()));

  const vectorInputs = hasPoleAlready ? clean : [...clean, poleToken];
  return {
    vectorInputs,
    queryString: vectorInputs.join(' :: '),
    poleCue,
  };
}

function buildCompactTitleFromExcerpt(excerpt: string): string {
  const clean = excerpt.replace(/^[“"'\s]+|[”"'\s]+$/g, '').replace(/\s+/g, ' ').trim();
  if (clean.length <= 58) return clean;
  const cut = clean.slice(0, 56);
  const lastSpace = cut.lastIndexOf(' ');
  return `${lastSpace > 24 ? cut.slice(0, lastSpace) : cut}…`;
}

/**
 * Persists a highlighted Zine passage directly into Scry as an approved tracked vector
 * + ResearchFinding, updating the Composite Taste Vector Centroid and dispatching live events.
 */
export function saveHighlightToScry(params: {
  uid: string;
  excerpt: string;
  zineId?: string;
  zineTitle?: string;
  noteLabel?: string;
}): { finding: ResearchFinding; alreadySaved: boolean } {
  const uid = params.uid || 'ghost_user';
  const cleanExcerpt = params.excerpt.replace(/\s+/g, ' ').trim();
  const now = Date.now();
  const title = params.noteLabel?.trim() || buildCompactTitleFromExcerpt(cleanExcerpt);
  const { pole } = scoreExposureVsConcealment(cleanExcerpt);

  const existing = getLocalScryFindings(uid);
  const duplicate = existing.find(
    (f) =>
      f.savedKind === 'highlight' &&
      (f.savedHighlightExcerpt || f.retrievedEvidence || '').trim().toLowerCase() ===
        cleanExcerpt.toLowerCase()
  );
  if (duplicate) {
    return { finding: duplicate, alreadySaved: true };
  }

  const finding: ResearchFinding = {
    id: `scry_hl_${now}_${Math.random().toString(36).slice(2, 6)}`,
    ownerId: uid,
    createdAt: now,
    updatedAt: now,
    schemaVersion: 2,
    source: 'user_stated',
    approvalState: 'approved',
    visibility: 'private',
    mode: 'Direct Search',
    query: title,
    title,
    creatorOrEra: params.zineTitle ? `Highlight · ${params.zineTitle}` : 'Zine Highlight',
    category: 'Zine Highlight',
    retrievedEvidence: cleanExcerpt,
    modelInterpretation: `Highlighted passage captured from ${params.zineTitle || 'Zine'} (${formatDialecticPoleLabel(pole)} register) and indexed into your Composite Taste Vector.`,
    whyItConnects: `Explicitly saved to Scry from ${params.zineTitle || 'your reading session'} to anchor future contextual inquiries.`,
    sourceTitle: params.zineTitle || 'Zine Highlight',
    sourceUri: params.zineId ? `#zine-${params.zineId}` : '#scry-highlight',
    sourceChamber: 'zine',
    grounded: true,
    savedKind: 'highlight',
    savedHighlightExcerpt: cleanExcerpt,
    sourceZineId: params.zineId,
    sourceZineTitle: params.zineTitle,
    dialecticPole: pole,
  };

  const next = [finding, ...existing].slice(0, 48);
  saveLocalScryFindings(next, uid);
  recordLocalTasteDecision(
    {
      id: `dec_scry_hl_${now}`,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      targetType: 'research_finding',
      targetId: finding.id,
      decision: 'approved',
      note: `Saved Zine highlight to Scry: ${title}`,
    },
    uid
  );
  notifyScryFindingsUpdated(uid);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('mimi:intelligence-invalidated', { detail: { ownerId: uid } })
    );
  }
  return { finding, alreadySaved: false };
}

/**
 * Persists an inline Zine linked definition (footnote / lexicon / semiotic touchpoint)
 * directly into Scry so it surfaces with high priority in the Composite Taste Vector Centroid
 * and Scry Results & Reference Findings.
 */
export function saveLinkedDefinitionToScry(params: {
  uid: string;
  footnote: EditorialFootnote;
  zineId?: string;
  zineTitle?: string;
}): { finding: ResearchFinding; alreadySaved: boolean } {
  const uid = params.uid || 'ghost_user';
  const { footnote } = params;
  const now = Date.now();
  const corpus = `${footnote.title} ${footnote.body} ${footnote.meta || ''}`;
  const { pole } = scoreExposureVsConcealment(corpus);

  const existing = getLocalScryFindings(uid);
  const duplicate = existing.find(
    (f) =>
      f.savedKind === 'linked_definition' &&
      f.title.trim().toLowerCase() === footnote.title.trim().toLowerCase()
  );
  if (duplicate) {
    return { finding: duplicate, alreadySaved: true };
  }

  const finding: ResearchFinding = {
    id: `scry_def_${now}_${Math.random().toString(36).slice(2, 6)}`,
    ownerId: uid,
    createdAt: now,
    updatedAt: now,
    schemaVersion: 2,
    source: 'user_stated',
    approvalState: 'approved',
    visibility: 'private',
    mode: 'Historical Lineage',
    query: footnote.title,
    title: footnote.title,
    creatorOrEra: [
      footnote.category,
      footnote.meta,
      params.zineTitle ? `in ${params.zineTitle}` : undefined,
    ]
      .filter(Boolean)
      .join(' · '),
    category: 'Linked Definition',
    retrievedEvidence: footnote.body,
    modelInterpretation: `Linked ${footnote.category.toLowerCase()} definition archived from ${params.zineTitle || 'Zine'} (${formatDialecticPoleLabel(pole)} orientation) to reinforce your Composite Taste Vector.`,
    whyItConnects: `Explicitly saved linked definition surfacing across your Zine archive.`,
    sourceTitle: params.zineTitle
      ? `${params.zineTitle} · Note ${String(footnote.index).padStart(2, '0')}`
      : `Linked Definition · ${footnote.category}`,
    sourceUri: footnote.url || (params.zineId ? `#zine-${params.zineId}` : '#scry-definition'),
    sourceChamber: 'zine',
    grounded: true,
    savedKind: 'linked_definition',
    linkedDefinition: footnote.body,
    sourceZineId: params.zineId,
    sourceZineTitle: params.zineTitle,
    dialecticPole: pole,
  };

  const next = [finding, ...existing].slice(0, 48);
  saveLocalScryFindings(next, uid);
  recordLocalTasteDecision(
    {
      id: `dec_scry_def_${now}`,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      targetType: 'research_finding',
      targetId: finding.id,
      decision: 'approved',
      note: `Saved linked definition to Scry: ${footnote.title}`,
    },
    uid
  );
  notifyScryFindingsUpdated(uid);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('mimi:intelligence-invalidated', { detail: { ownerId: uid } })
    );
  }
  return { finding, alreadySaved: false };
}
