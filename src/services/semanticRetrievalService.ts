/**
 * MIMI.YOU — Hybrid Semantic Retrieval Service
 *
 * Replaces substring matching and fixed relevance scores (95/70) with:
 * 1. Exact creator preferences & explicit authored directives
 * 2. Deterministic 64D semantic vector similarity (reusing scryTelemetryAndVectors.ts)
 * 3. Structured 11-dimension aesthetic attribute overlap
 * 4. Graph relationship proximity (Taste Graph spine)
 * 5. Active project context alignment
 * 6. Temporal recency decay
 * 7. Creator feedback weighting
 *
 * Fail-closed guarantees:
 * - Zero positive floor for unrelated evidence (returns empty when below threshold)
 * - Strict owner, consent, lifecycle, scope, exclusion, revocation, and demo filtering
 * - Deduplicates repeated copies/crops/saves of the same underlying source
 */

import type { MimiIntelligenceObject } from '../types/mimiIntelligence';
import type {
  AestheticAttribute,
  AestheticDimension,
  RetrievedSemanticEvidence,
  SemanticIndexMetadata,
} from '../types/aestheticIntelligence';
import {
  computeDeterministicSemanticVector,
  cosineSimilarity,
  EMBEDDING_DIMENSIONS,
} from '../utils/scryTelemetryAndVectors';
import {
  computeSourceFingerprint,
  evaluateMioEligibility,
  getIntelligenceStorageKeys,
  loadActiveSuppressions,
  loadRevokedEvidenceIds,
  normalizeCanonicalKey,
  writeOwnerScopedJson,
} from '../utils/intelligencePrivacy';

export interface AestheticLexiconEntry {
  dimension: AestheticDimension;
  canonicalKey: string;
  label: string;
  terms: string[];
  /** True for cultural references that require explicit user/verified provenance */
  requiresProvenance?: boolean;
}

export const AESTHETIC_DIMENSION_LEXICON: AestheticLexiconEntry[] = [
  // 1. Material
  { dimension: 'material', canonicalKey: 'travertine_stone', label: 'Travertine & carved stone', terms: ['travertine', 'limestone', 'marble', 'alabaster', 'quarry', 'carved stone', 'plinth', 'mineral'] },
  { dimension: 'material', canonicalKey: 'raw_concrete', label: 'Cast concrete & monoliths', terms: ['concrete', 'brutalist', 'beton', 'monolith', 'board-formed', 'plaster', 'mortar'] },
  { dimension: 'material', canonicalKey: 'translucent_textiles', label: 'Translucent textiles', terms: ['translucent', 'organza', 'chiffon', 'voile', 'sheer', 'gauze', 'veil', 'silk'] },
  { dimension: 'material', canonicalKey: 'raw_linen_paper', label: 'Raw linen & uncoated paper', terms: ['linen', 'cotton', 'rag', 'uncoated', 'vellum', 'washi', 'canvas', 'weave', 'wool'] },
  { dimension: 'material', canonicalKey: 'reflective_metal_glass', label: 'Reflective surfaces & glass', terms: ['reflective', 'mirror', 'chrome', 'steel', 'aluminum', 'pewter', 'obsidian', 'glass', 'acrylic', 'specular'] },
  { dimension: 'material', canonicalKey: 'ceramic_porcelain', label: 'Porcelain & glazed ceramic', terms: ['porcelain', 'ceramic', 'stoneware', 'clay', 'terracotta', 'enamel', 'lacquer'] },

  // 2. Colour
  { dimension: 'colour', canonicalKey: 'monochrome_graphite', label: 'Monochrome & ink tones', terms: ['monochrome', 'black and white', 'grayscale', 'charcoal', 'graphite', 'soot', 'obsidian', 'ivory', 'bone'] },
  { dimension: 'colour', canonicalKey: 'muted_mineral', label: 'Muted mineral neutrals', terms: ['ochre', 'chalk', 'putty', 'sandstone', 'taupe', 'ecru', 'parchment', 'ash', 'slate'] },
  { dimension: 'colour', canonicalKey: 'oxidized_accents', label: 'Oxidized & bruised accents', terms: ['oxblood', 'burgundy', 'verdigris', 'cobalt', 'ultramarine', 'saffron', 'carmine', 'crimson'] },
  { dimension: 'colour', canonicalKey: 'clinical_whites', label: 'Clinical & fluorescent whites', terms: ['clinical white', 'sterile white', 'bleach', 'hospital white', 'chalk white', 'cold white'] },

  // 3. Lighting
  { dimension: 'lighting', canonicalKey: 'hard_chiaroscuro', label: 'Hard chiaroscuro & shadow joints', terms: ['chiaroscuro', 'shadow joint', 'hard shadow', 'raking light', 'silhouette', 'oblique light', 'direct flash', 'strobe'] },
  { dimension: 'lighting', canonicalKey: 'north_diffused', label: 'Diffused north light & mist', terms: ['north-light', 'north light', 'diffused', 'overcast', 'mist', 'haze', 'soft light', 'morning light', 'pale light'] },
  { dimension: 'lighting', canonicalKey: 'nocturnal_glow', label: 'Nocturnal & low-key illumination', terms: ['nocturnal', 'dusk', 'twilight', 'midnight', 'low-key', 'fluorescent', 'sodium', 'dim'] },

  // 4. Composition
  { dimension: 'composition', canonicalKey: 'rationalist_grid', label: 'Measured grids & axial balance', terms: ['grid', 'axial', 'symmetry', 'modular', 'proportion', 'swiss', 'ledger', 'columns', 'structured'] },
  { dimension: 'composition', canonicalKey: 'negative_space', label: 'Generous negative space', terms: ['negative space', 'void', 'margin', 'silence', 'sparse', 'restraint', 'minimal', 'interval', 'empty'] },
  { dimension: 'composition', canonicalKey: 'collage_fragment', label: 'Fragmented & layered framing', terms: ['collage', 'fragment', 'montage', 'juxtaposition', 'cropped', 'asymmetric', 'layered', 'diptych'] },

  // 5. Typography
  { dimension: 'typography', canonicalKey: 'editorial_serif', label: 'Editorial serif & literary bookcraft', terms: ['serif', 'garamond', 'baskerville', 'bodoni', 'roman', 'italic', 'colophon', 'monograph', 'footnote'] },
  { dimension: 'typography', canonicalKey: 'archival_mono', label: 'Technical mono & specimen labels', terms: ['monospace', 'mono', 'typewriter', 'accession', 'catalog', 'tabular', 'index', 'specimen'] },
  { dimension: 'typography', canonicalKey: 'swiss_grotesk', label: 'Neutral grotesk & neo-swiss sans', terms: ['grotesk', 'helvetica', 'sans-serif', 'akzidenz', 'poster type', 'display type'] },

  // 6. Texture
  { dimension: 'texture', canonicalKey: 'analog_grain', label: 'Analog film grain & patina', terms: ['35mm', 'grain', 'silver-halide', 'halide', 'tri-x', 'emulsion', 'patina', 'weathered', 'raw', 'tactile', 'textured'] },
  { dimension: 'texture', canonicalKey: 'glossy_smooth', label: 'Sleek, clinical & polished finishes', terms: ['polished', 'glossy', 'smooth', 'sterile', 'clinical', 'sleek', 'lacquered', 'seamless', 'vinyl'] },

  // 7. Atmosphere
  { dimension: 'atmosphere', canonicalKey: 'contemplative_stillness', label: 'Contemplative stillness', terms: ['stillness', 'quiet', 'contemplative', 'solitude', 'unhurried', 'melancholic', 'melancholy', 'hushed', 'serene'] },
  { dimension: 'atmosphere', canonicalKey: 'clinical_tension', label: 'Clinical & analytical coolness', terms: ['clinical', 'forensic', 'laboratory', 'sterile', 'cold', 'detached', 'surgical', 'precise'] },
  { dimension: 'atmosphere', canonicalKey: 'subterranean_mystery', label: 'Subterranean & cryptic mood', terms: ['subterranean', 'cryptic', 'nocturne', 'uncanny', 'haunted', 'eerie', 'shadowy', 'secretive'] },
  { dimension: 'atmosphere', canonicalKey: 'warm_intimate', label: 'Domestic warmth & intimacy', terms: ['intimate', 'warmth', 'domestic', 'tender', 'lived-in', 'softness', 'nostalgic', 'hearth'] },

  // 8. Cultural Reference (provenance-guarded)
  { dimension: 'cultural_reference', canonicalKey: 'italian_rationalism', label: 'Italian Rationalism & Scarpa', terms: ['scarpa', 'rossi', 'terragni', 'venice', 'brion', 'castelvecchio', 'italian rationalism'], requiresProvenance: true },
  { dimension: 'cultural_reference', canonicalKey: 'japanese_monoha', label: 'Mono-ha & Japanese minimalism', terms: ['mono-ha', 'wabi-sabi', 'tadao ando', 'katsura', 'sugimoto', 'ishimoto', 'kyoto'], requiresProvenance: true },
  { dimension: 'cultural_reference', canonicalKey: 'nouvelle_vague', label: 'Photo-roman & Nouvelle Vague', terms: ['photo-roman', 'nouvelle vague', 'antonioni', 'chris marker', 'varda', 'godard', 'cinema'], requiresProvenance: true },
  { dimension: 'cultural_reference', canonicalKey: 'avant_garde_atelier', label: 'Deconstructed tailoring & atelier', terms: ['margiela', 'yohji', 'comme des garcons', 'rei kawakubo', 'deconstruction', 'atelier'], requiresProvenance: true },

  // 9. Spatial Quality
  { dimension: 'spatial_quality', canonicalKey: 'clinical_interiors', label: 'Clinical & austere interiors', terms: ['clinical interior', 'clinical interiors', 'corridor', 'threshold', 'stairwell', 'pavilion', 'colonnade', 'courtyard', 'hallway', 'interior'] },
  { dimension: 'spatial_quality', canonicalKey: 'enclosure_concealment', label: 'Enclosure & concealment', terms: ['enclosure', 'concealment', 'veiled', 'hidden', 'recessed', 'alcove', 'sanctuary', 'interiority'] },
  { dimension: 'spatial_quality', canonicalKey: 'exposure_openness', label: 'Exposure & open vantage', terms: ['exposure', 'exposed', 'transparent', 'openness', 'vitrine', 'panoramic', 'window', 'glass wall'] },

  // 10. Emotional Quality
  { dimension: 'emotional_quality', canonicalKey: 'restraint_poise', label: 'Restraint & poised tension', terms: ['restraint', 'poise', 'composed', 'austere', 'disciplined', 'tension', 'guarded'] },
  { dimension: 'emotional_quality', canonicalKey: 'vulnerability_raw', label: 'Vulnerability & unguarded expression', terms: ['vulnerable', 'unguarded', 'confessional', 'raw', 'exposed', 'intimate', 'fragile'] },
  { dimension: 'emotional_quality', canonicalKey: 'playful_maximal', label: 'Exuberant & irreverent play', terms: ['playful', 'camp', 'maximal', 'baroque', 'ornate', 'eclectic', 'unhinged', 'chaotic'] },

  // 11. Editorial Behavior
  { dimension: 'editorial_behavior', canonicalKey: 'archival_sequence', label: 'Archival cataloging & annotation', terms: ['archival', 'catalog', 'annotated', 'dossier', 'bibliography', 'provenance', 'caption', 'ledger', 'margin note'] },
  { dimension: 'editorial_behavior', canonicalKey: 'cinematic_pacing', label: 'Cinematic sequence & pacing', terms: ['sequence', 'pacing', 'rhythm', 'storyboard', 'act', 'spread', 'folio', 'editorial'] },
];

function matchesTerm(lowerText: string, term: string): boolean {
  if (!lowerText || !term) return false;
  if (term.length <= 4 && !term.includes(' ')) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`).test(lowerText);
  }
  return lowerText.includes(term);
}

/**
 * Extracts structured aesthetic attributes across the 11 dimensions.
 * Cultural references are only attached when explicitly mentioned in source text.
 */
export function extractAestheticAttributes(
  text: string,
  options?: { isVerifiedSource?: boolean }
): AestheticAttribute[] {
  const lower = (text || '').toLowerCase().trim();
  if (!lower) return [];

  const found: AestheticAttribute[] = [];
  const seenKeys = new Set<string>();

  for (const entry of AESTHETIC_DIMENSION_LEXICON) {
    const matchedTerm = entry.terms.find((t) => matchesTerm(lower, t));
    if (!matchedTerm) continue;
    if (seenKeys.has(entry.canonicalKey)) continue;
    seenKeys.add(entry.canonicalKey);

    found.push({
      dimension: entry.dimension,
      label: entry.label,
      canonicalKey: entry.canonicalKey,
      sourceQuote: matchedTerm,
      isVerifiedProvenance: entry.requiresProvenance
        ? Boolean(options?.isVerifiedSource ?? true)
        : true,
    });
  }

  return found;
}

function tokenizeQuery(text: string): string[] {
  const stop = new Set([
    'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over', 'under',
    'about', 'your', 'mine', 'have', 'been', 'were', 'they', 'some', 'like', 'more',
    'very', 'just', 'only', 'also', 'when', 'what', 'which', 'where',
  ]);
  return Array.from(
    new Set(
      (text || '')
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, ' ')
        .split(/\s+/)
        .filter((t) => t.length >= 3 && !stop.has(t))
    )
  );
}

function buildMioDocumentText(mio: MimiIntelligenceObject): string {
  const structured = (mio.content?.structured || {}) as Record<string, unknown>;
  const tags = Array.isArray(structured.tags) ? (structured.tags as string[]) : [];
  const title = typeof structured.title === 'string' ? structured.title : '';
  const chamberOrigin =
    typeof structured.chamberOrigin === 'string' ? structured.chamberOrigin : '';
  const extractedLabels = Array.isArray(structured.extractedAttributes)
    ? (structured.extractedAttributes as Array<{ label?: string }>)
        .map((a) => a?.label || '')
        .filter(Boolean)
    : [];
  const parts: string[] = [
    title,
    mio.content?.text || '',
    ...tags,
    ...extractedLabels,
    chamberOrigin,
    mio.type || '',
  ];
  return parts.filter(Boolean).join(' ').trim();
}

function computeRecencyScore(isoDate: string | undefined, nowMs: number): number {
  if (!isoDate) return 0.5;
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return 0.5;
  const ageDays = Math.max(0, (nowMs - ts) / (1000 * 60 * 60 * 24));
  // Smooth decay: 1.0 today -> ~0.72 at 30d -> ~0.45 at 90d -> floor 0.25
  return Math.max(0.25, Math.min(1, 0.25 + 0.75 * Math.pow(0.5, ageDays / 45)));
}

export interface HybridRetrievalOptions {
  ownerId: string;
  query: string;
  mios: MimiIntelligenceObject[];
  activeProjectId?: string;
  relatedGraphLabels?: string[];
  excludedKeys?: Set<string>;
  confirmedObservationKeys?: Set<string>;
  includeProposed?: boolean;
  minRelevanceThreshold?: number;
  limit?: number;
  nowMs?: number;
}

/**
 * Hybrid Semantic Retrieval Engine.
 *
 * Strictly fail-closed:
 * - Never leaks records from other owners, demo samples, revoked, rejected, or unconsented MIOs.
 * - Never assigns a positive floor to unrelated evidence (when query is non-empty and
 *   no lexical, attribute, or meaningful semantic match exists, returns empty).
 */
export function retrieveHybridSemanticEvidence(
  options: HybridRetrievalOptions
): RetrievedSemanticEvidence[] {
  const {
    ownerId,
    query,
    mios,
    activeProjectId,
    relatedGraphLabels = [],
    excludedKeys,
    confirmedObservationKeys,
    includeProposed = false,
    minRelevanceThreshold = 0.22,
    limit = 20,
    nowMs = Date.now(),
  } = options;

  if (!ownerId || !Array.isArray(mios) || mios.length === 0) {
    return [];
  }

  const cleanQuery = (query || '').trim();
  const queryLower = cleanQuery.toLowerCase();
  const queryTokens = tokenizeQuery(cleanQuery);
  const queryAttributes = extractAestheticAttributes(cleanQuery);
  const queryAttrKeys = new Set(queryAttributes.map((a) => a.canonicalKey));
  const queryDimSet = new Set(queryAttributes.map((a) => a.dimension));
  const queryVector = cleanQuery
    ? computeDeterministicSemanticVector(cleanQuery, EMBEDDING_DIMENSIONS)
    : null;

  const revokedIds = loadRevokedEvidenceIds(ownerId);
  const suppressions = loadActiveSuppressions(ownerId, nowMs);
  const mergedExclusions = new Set<string>(excludedKeys ? Array.from(excludedKeys) : []);
  for (const sup of suppressions) {
    if (!sup.expiresAt) {
      mergedExclusions.add(sup.targetKey);
      mergedExclusions.add(normalizeCanonicalKey(sup.label));
    }
  }

  const graphLabelsLower = relatedGraphLabels.map((l) => l.toLowerCase().trim()).filter(Boolean);

  // Deduplicate by sourceFingerprint, keeping the highest-authority/most-relevant entry
  const bestByFingerprint = new Map<string, RetrievedSemanticEvidence>();

  for (const mio of mios) {
    const elig = evaluateMioEligibility(mio, {
      ownerId,
      activeProjectId,
      requireReuseConsent: true,
      includeProposed,
      excludedKeys: mergedExclusions,
      revokedIds,
    });
    if (!elig.eligible) continue;

    const structured = (mio.content?.structured || {}) as Record<string, unknown>;
    const mioProjectId =
      typeof structured.projectId === 'string' ? structured.projectId : undefined;
    const mioTitle =
      typeof structured.title === 'string' ? structured.title : undefined;
    const mioMediaUrl =
      typeof structured.url === 'string'
        ? structured.url
        : mio.content?.mediaIds?.[0];
    const parentMioId =
      mio.provenance?.parentIds && mio.provenance.parentIds.length > 0
        ? mio.provenance.parentIds[0]
        : undefined;

    const docText = buildMioDocumentText(mio);
    const docLower = docText.toLowerCase();
    const docAttributes = extractAestheticAttributes(docText, {
      isVerifiedSource:
        mio.epistemicStatus === 'user_statement' || mio.lifecycle === 'approved',
    });

    const fingerprint = computeSourceFingerprint({
      id: mio.id,
      mediaUrl: mioMediaUrl,
      title: mioTitle,
      text: mio.content?.text,
      parentMioId,
      projectId: mioProjectId,
    });

    // 1. Exact preference / explicit directive match
    const isExplicitCreatorPreference =
      mio.lifecycle === 'approved' &&
      (mio.epistemicStatus === 'user_statement' ||
        mio.memoryScope === 'taste' ||
        mio.type === 'memory');

    let tokenHits = 0;
    for (const tok of queryTokens) {
      if (docLower.includes(tok)) tokenHits += 1;
    }
    const lexicalRatio = queryTokens.length > 0 ? tokenHits / queryTokens.length : 0;
    const exactPhraseHit = cleanQuery.length >= 3 && docLower.includes(queryLower);

    // 2. Semantic attribute overlap across 11 dimensions
    const matchedAttrs = docAttributes.filter((a) => queryAttrKeys.has(a.canonicalKey));
    const matchedDimAttrs = docAttributes.filter((a) => queryDimSet.has(a.dimension));
    const attributeOverlap =
      queryAttributes.length > 0
        ? Math.min(
            1,
            (matchedAttrs.length * 1.0 + Math.max(0, matchedDimAttrs.length - matchedAttrs.length) * 0.35) /
              queryAttributes.length
          )
        : 0;

    // 3. Deterministic 64D semantic vector cosine similarity
    let rawCosine = 0;
    let vectorSimilarity = 0;
    if (queryVector && docText) {
      const docVector = computeDeterministicSemanticVector(docText, EMBEDDING_DIMENSIONS);
      rawCosine = cosineSimilarity(queryVector, docVector);
      // Separate curated ontology-axis alignment (axes 0..19) from trigram hash background noise (axes 20..63)
      let ontologyDot = 0;
      for (let i = 0; i < 20 && i < queryVector.length && i < docVector.length; i++) {
        ontologyDot += queryVector[i] * docVector[i];
      }
      const baseline = ontologyDot > 0.05 ? 0.14 : 0.48;
      vectorSimilarity = Math.max(0, Math.min(1, (rawCosine - baseline) / (1 - baseline)));
    }

    // 4. Graph relationship proximity
    let graphProximity = 0;
    if (graphLabelsLower.length > 0) {
      const graphMatches = graphLabelsLower.filter((gl) => gl.length >= 3 && docLower.includes(gl));
      graphProximity = Math.min(1, graphMatches.length * 0.5);
    }

    // 5. Active project context alignment
    const projectContext =
      activeProjectId && mioProjectId && mioProjectId === activeProjectId
        ? 1
        : mio.memoryScope === 'taste'
        ? 0.35
        : 0.1;

    // 6. Temporal recency
    const recency = computeRecencyScore(mio.updatedAt || mio.provenance?.createdAt, nowMs);

    // 7. Creator feedback boost
    const confirmedHit =
      confirmedObservationKeys &&
      docAttributes.some((a) => confirmedObservationKeys.has(a.canonicalKey));
    const feedbackBoost = isExplicitCreatorPreference
      ? 1.0
      : confirmedHit
      ? 0.8
      : mio.lifecycle === 'approved'
      ? 0.6
      : 0.25;

    // Compute normalized 0..1 relevance
    let relevanceScore = 0;
    if (!cleanQuery) {
      // Empty query retrieves top eligible context ranked by explicit preference, project & recency
      relevanceScore =
        feedbackBoost * 0.40 +
        projectContext * 0.30 +
        recency * 0.20 +
        graphProximity * 0.10;
    } else {
      // Non-empty query: ZERO positive floor if completely unrelated!
      const semanticEvidence = Math.max(
        exactPhraseHit ? 1 : 0,
        lexicalRatio,
        attributeOverlap,
        vectorSimilarity
      );
      if (semanticEvidence < 0.16 && graphProximity === 0) {
        continue; // Unrelated evidence must never be given a positive score floor
      }

      const exactPrefSignal = exactPhraseHit
        ? 1.0
        : Math.min(1, lexicalRatio * 0.85 + (isExplicitCreatorPreference && lexicalRatio > 0 ? 0.15 : 0));

      relevanceScore =
        exactPrefSignal * 0.30 +
        vectorSimilarity * 0.25 +
        attributeOverlap * 0.18 +
        graphProximity * 0.08 +
        projectContext * 0.07 +
        recency * 0.05 +
        feedbackBoost * 0.07;

      // Boost exact explicit creator directives that directly match the query
      if (isExplicitCreatorPreference && (exactPhraseHit || lexicalRatio >= 0.5 || matchedAttrs.length > 0)) {
        relevanceScore = Math.min(1, relevanceScore + 0.12);
      }
    }

    relevanceScore = Number(Math.max(0, Math.min(1, relevanceScore)).toFixed(4));
    if (cleanQuery && relevanceScore < minRelevanceThreshold) {
      continue;
    }

    const matchedDimensions = Array.from(
      new Set((matchedAttrs.length > 0 ? matchedAttrs : docAttributes).map((a) => a.dimension))
    );
    const matchedAttrLabels = (matchedAttrs.length > 0 ? matchedAttrs : docAttributes)
      .map((a) => a.label)
      .slice(0, 3);

    const reasons: string[] = [];
    if (exactPhraseHit) reasons.push('direct match to creator phrasing');
    else if (lexicalRatio >= 0.4) reasons.push('shared terms');
    if (matchedAttrs.length > 0) {
      reasons.push(`shared ${matchedAttrs.map((a) => a.dimension.replace('_', ' ')).slice(0, 2).join(' & ')}`);
    }
    if (isExplicitCreatorPreference) reasons.push('confirmed creator preference');
    if (activeProjectId && mioProjectId === activeProjectId) reasons.push('active project context');
    if (graphProximity > 0) reasons.push('connected in Taste Graph');
    if (reasons.length === 0 && vectorSimilarity > 0.2) reasons.push('semantic similarity');

    const entry: RetrievedSemanticEvidence = {
      mio,
      relevanceScore,
      legacyScore: Math.round(relevanceScore * 100),
      signals: {
        exactPreference: Number((exactPhraseHit ? 1 : lexicalRatio).toFixed(3)),
        vectorSimilarity: Number(vectorSimilarity.toFixed(3)),
        attributeOverlap: Number(attributeOverlap.toFixed(3)),
        graphProximity: Number(graphProximity.toFixed(3)),
        projectContext: Number(projectContext.toFixed(3)),
        recency: Number(recency.toFixed(3)),
        feedbackBoost: Number(feedbackBoost.toFixed(3)),
      },
      matchedDimensions,
      matchedAttributes: matchedAttrLabels,
      whyRelevant: reasons.length > 0 ? reasons.join(' · ') : 'eligible creator evidence',
      sourceFingerprint: fingerprint,
    };

    const existing = bestByFingerprint.get(fingerprint);
    if (!existing || entry.relevanceScore > existing.relevanceScore) {
      bestByFingerprint.set(fingerprint, entry);
    }
  }

  const results = Array.from(bestByFingerprint.values())
    .sort((a, b) => b.relevanceScore - a.relevanceScore)
    .slice(0, limit);

  // Record semantic index metadata for diagnostics/cache coherence
  const meta: SemanticIndexMetadata = {
    ownerId,
    version: 2,
    indexedItemCount: mios.filter((m) => m.ownerId === ownerId).length,
    evidenceRevisionHash: `${mios.length}:${results.length}`,
    lastIndexedAt: new Date(nowMs).toISOString(),
    embeddingModel: 'mimi-hybrid-semantic-v2 (64d-deterministic + 11d-attributes)',
  };
  writeOwnerScopedJson(getIntelligenceStorageKeys(ownerId).semanticMeta, meta);

  return results;
}
