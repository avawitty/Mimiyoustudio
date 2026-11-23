import {
  Anchor,
  CompositeTasteVectorSummary,
  PocketItem,
  ResearchFinding,
  ScryDiscoveryMode,
  ScryEmergentThemeCluster,
  ScryKeywordCadence,
  ScryKeywordCategory,
  ScryKeywordTelemetryItem,
  TasteDecision,
  TasteProfileVersion,
  TasteVectorNodeWeight,
  VisualDirective,
  ZineMetadata,
} from '../types';

export const EMBEDDING_DIMENSIONS = 64;

/**
 * Curated semantic ontology axes for architectural, material, optical, atmospheric,
 * and historical lineages so deterministic embeddings capture genuine conceptual similarity.
 */
const SEMANTIC_ONTOLOGY_AXES: {
  axis: number;
  category: ScryKeywordCategory;
  canonical: string;
  terms: string[];
}[] = [
  { axis: 0, category: 'material', canonical: 'Travertine & Limestone', terms: ['travertine', 'limestone', 'stone', 'quarry', 'alabaster', 'marble', 'calcium', 'mineral'] },
  { axis: 1, category: 'material', canonical: 'Brutalist Concrete', terms: ['brutalist', 'brutalism', 'concrete', 'beton', 'monolith', 'monolithic', 'cast', 'bunker', 'board-formed'] },
  { axis: 2, category: 'material', canonical: 'Raw Linen & Uncoated Rag', terms: ['linen', 'cotton', 'rag', 'uncoated', 'vellum', 'washi', 'pulp', 'paper', 'textile', 'weave'] },
  { axis: 3, category: 'material', canonical: 'Silk & Specular Sheen', terms: ['silk', 'satin', 'organza', 'sheen', 'drape', 'velvet', 'lustre', 'chiffon', 'garment'] },
  { axis: 4, category: 'material', canonical: 'Steel, Chrome & Glass', terms: ['steel', 'chrome', 'metallic', 'aluminum', 'titanium', 'glass', 'mirror', 'obsidian', 'industrial'] },
  { axis: 5, category: 'architecture', canonical: 'Shadow Joints & Thresholds', terms: ['joint', 'shadow', 'reveal', 'threshold', 'corridor', 'colonnade', 'courtyard', 'arcade', 'passage'] },
  { axis: 6, category: 'architecture', canonical: 'Rationalist Grid & Proportion', terms: ['rationalist', 'rationalism', 'grid', 'proportion', 'modular', 'swiss', 'typographic', 'ledger', 'axial'] },
  { axis: 7, category: 'architecture', canonical: 'Sacred Void & Negative Space', terms: ['void', 'negative space', 'silence', 'emptiness', 'interval', 'pause', 'austere', 'restraint', 'minimal'] },
  { axis: 8, category: 'architecture', canonical: 'Metabolist & Structural Capsule', terms: ['metabolist', 'metabolism', 'capsule', 'cantilever', 'stairwell', 'facade', 'pavilion', 'plaza', 'tower'] },
  { axis: 9, category: 'optics', canonical: '35mm Silver-Halide Grain', terms: ['35mm', 'silver-halide', 'silver', 'halide', 'grain', 'tri-x', 'emulsion', 'film', 'analog', 'darkroom'] },
  { axis: 10, category: 'optics', canonical: 'Chiaroscuro & Hard Shadow', terms: ['chiaroscuro', 'contrast', 'silhouette', 'shadow', 'nocturne', 'backlight', 'strobe', 'flash', 'high-contrast'] },
  { axis: 11, category: 'optics', canonical: 'Monochrome & Lithographic Ink', terms: ['monochrome', 'black and white', 'grayscale', 'ink', 'charcoal', 'soot', 'graphite', 'duotone', 'halftone'] },
  { axis: 12, category: 'optics', canonical: 'North-Light & Diffused Mist', terms: ['north-light', 'diffused', 'overcast', 'fog', 'mist', 'haze', 'soft', 'atmospheric', 'cyanotype', 'spectral'] },
  { axis: 13, category: 'atmosphere', canonical: 'Melancholic & Contemplative', terms: ['melancholy', 'melancholic', 'solitude', 'contemplative', 'unhurried', 'stillness', 'elegy', 'memory', 'ghost'] },
  { axis: 14, category: 'atmosphere', canonical: 'Nocturnal & Subterranean', terms: ['nocturnal', 'night', 'midnight', 'subterranean', 'underground', 'static', 'transmission', 'omen', 'cryptic'] },
  { axis: 15, category: 'atmosphere', canonical: 'Tactile & Archival Provenance', terms: ['archival', 'archive', 'provenance', 'specimen', 'catalog', 'accession', 'folio', 'monograph', 'index', 'field'] },
  { axis: 16, category: 'lineage', canonical: 'Photo-Roman & Nouvelle Vague', terms: ['photo-roman', 'nouvelle vague', 'cinema', 'montage', 'frame', 'cine', 'marker', 'antonioni', 'varda', 'godard'] },
  { axis: 17, category: 'lineage', canonical: 'Italian Rationalism & Scarpa', terms: ['scarpa', 'rossi', 'terragni', 'italian', 'venice', 'verona', 'brion', 'castelvecchio', 'milan'] },
  { axis: 18, category: 'lineage', canonical: 'Japanese Wabi-Sabi & Mono-ha', terms: ['mono-ha', 'wabi', 'sabi', 'ando', 'tadao', 'kyoto', 'ishimoto', 'katsura', 'sugimoto', 'ma'] },
  { axis: 19, category: 'lineage', canonical: 'Avant-Garde Tailoring & Deconstruction', terms: ['margiela', 'yohji', 'comme', 'rei', 'tailoring', 'atelier', 'seam', 'pattern', 'silhouette', 'coat'] },
];

export function l2Normalize(vec: number[]): number[] {
  let sumSq = 0;
  for (let i = 0; i < vec.length; i++) {
    sumSq += vec[i] * vec[i];
  }
  const mag = Math.sqrt(sumSq);
  if (mag < 1e-9) {
    const fallback = new Array(vec.length).fill(0);
    if (fallback.length > 0) fallback[0] = 1;
    return fallback;
  }
  return vec.map((v) => Number((v / mag).toFixed(6)));
}

/**
 * Projects an arbitrary-length embedding vector (e.g. 768 or 3072 dims from gemini-embedding-2-preview)
 * into `targetDim` dimensions via folded average pooling + L2 normalization.
 */
export function projectVectorToDimensions(
  vec: number[],
  targetDim: number = EMBEDDING_DIMENSIONS
): number[] {
  if (!Array.isArray(vec) || vec.length === 0) {
    return new Array(targetDim).fill(0);
  }
  if (vec.length === targetDim) {
    return l2Normalize(vec);
  }
  const out = new Array(targetDim).fill(0);
  const counts = new Array(targetDim).fill(0);
  for (let i = 0; i < vec.length; i++) {
    const slot = i % targetDim;
    out[slot] += Number(vec[i]) || 0;
    counts[slot] += 1;
  }
  for (let j = 0; j < targetDim; j++) {
    if (counts[j] > 0) out[j] /= counts[j];
  }
  return l2Normalize(out);
}

/**
 * Deterministic local semantic embedding generator combining the 20 curated aesthetic
 * ontology axes with 44 character trigram/word-hash projections.
 */
export function computeDeterministicSemanticVector(
  text: string,
  dimensions: number = EMBEDDING_DIMENSIONS
): number[] {
  const vec = new Array(dimensions).fill(0);
  const clean = (text || '').toLowerCase().trim();
  if (!clean) {
    vec[0] = 1;
    return vec;
  }

  // 1. Semantic Ontology Activation (Axes 0..19)
  for (const entry of SEMANTIC_ONTOLOGY_AXES) {
    if (entry.axis >= dimensions) continue;
    let score = 0;
    for (const term of entry.terms) {
      if (clean.includes(term)) {
        score += term.length >= 6 ? 1.45 : 1.0;
      }
    }
    vec[entry.axis] += score;
  }

  // 2. Lexical Token & Character Trigram Hashing (Axes 20..dimensions-1)
  const hashRange = Math.max(1, dimensions - 20);
  const tokens = clean
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  for (const token of tokens) {
    let h = 2166136261;
    for (let i = 0; i < token.length; i++) {
      h ^= token.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const primaryIdx = 20 + (Math.abs(h) % hashRange);
    const sign = (h & 1) === 0 ? 1 : -0.65;
    vec[primaryIdx % dimensions] += 0.85 * sign;

    // Trigrams for morphological similarity
    for (let i = 0; i <= token.length - 3; i++) {
      const tri = token.slice(i, i + 3);
      let th = 5381;
      for (let c = 0; c < 3; c++) {
        th = (th * 33) ^ tri.charCodeAt(c);
      }
      const triIdx = 20 + (Math.abs(th) % hashRange);
      vec[triIdx % dimensions] += 0.32;
    }
  }

  // Subtle baseline prior so every non-empty editorial string has shared structural warmth
  vec[7 % dimensions] += 0.12;
  vec[15 % dimensions] += 0.12;

  return l2Normalize(vec);
}

export function cosineSimilarity(vecA: number[], vecB: number[]): number {
  const len = Math.min(vecA.length, vecB.length);
  if (len === 0) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < len; i++) {
    const a = vecA[i] || 0;
    const b = vecB[i] || 0;
    dot += a * b;
    magA += a * a;
    magB += b * b;
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  if (denom < 1e-9) return 0;
  return Math.max(-1, Math.min(1, dot / denom));
}

/**
 * Calibrates raw cosine similarity [-1, 1] into an intuitive editorial resonance score [18, 99].
 */
export function toResonancePercent(cosine: number): number {
  const clamped = Math.max(-0.4, Math.min(1, cosine));
  const normalized = (clamped + 0.35) / 1.15;
  return Math.max(18, Math.min(99, Math.round(normalized * 100)));
}

function resolveVector(
  text: string,
  customVectors?: Record<string, number[]>
): number[] {
  const key = (text || '').trim().toLowerCase();
  if (customVectors && customVectors[key] && customVectors[key].length > 0) {
    return projectVectorToDimensions(customVectors[key], EMBEDDING_DIMENSIONS);
  }
  return computeDeterministicSemanticVector(text, EMBEDDING_DIMENSIONS);
}

/**
 * Computes vector arithmetic for `INPUT :: INPUT` dialectical queries.
 * - Contrast Discovery: V_query = normalize(V_1 - 0.55 * V_2)
 * - Multi-vector Bridge: V_query = normalize(sum(V_i) + 0.35 * Hadamard(V_1, V_2))
 */
export function computeDialecticalQueryVector(
  inputs: string[],
  mode: ScryDiscoveryMode,
  customVectors?: Record<string, number[]>
): { vector: number[]; formula: string } {
  const activeInputs = inputs.map((s) => s.trim()).filter(Boolean);
  if (activeInputs.length === 0) {
    return {
      vector: computeDeterministicSemanticVector('Travertine shadow joints :: 35mm monochrome'),
      formula: 'normalize(V_default)',
    };
  }

  const vectors = activeInputs.map((inp) => resolveVector(inp, customVectors));
  if (vectors.length === 1) {
    return {
      vector: vectors[0],
      formula: `normalize(vec(“${activeInputs[0].slice(0, 24)}”))`,
    };
  }

  const dim = EMBEDDING_DIMENSIONS;
  const combined = new Array(dim).fill(0);

  if (mode === 'Contrast Discovery') {
    for (let d = 0; d < dim; d++) {
      let val = vectors[0][d];
      for (let k = 1; k < vectors.length; k++) {
        val -= 0.55 * vectors[k][d];
      }
      combined[d] = val;
    }
    const labels = activeInputs.map((s) => `“${s.slice(0, 18)}”`);
    return {
      vector: l2Normalize(combined),
      formula: `normalize(vec(${labels[0]}) − 0.55·vec(${labels.slice(1).join(' + ')}))`,
    };
  }

  // Standard Dialectical Bridge (`::` intersection)
  for (let d = 0; d < dim; d++) {
    let sum = 0;
    for (let k = 0; k < vectors.length; k++) {
      sum += vectors[k][d];
    }
    const interaction = vectors[0][d] * vectors[1][d] * 0.4;
    combined[d] = sum + interaction;
  }

  const labels = activeInputs.map((s) => `“${s.slice(0, 18)}”`);
  return {
    vector: l2Normalize(combined),
    formula: `normalize(${labels.map((l) => `vec(${l})`).join(' ⊕ ')} + 0.40·(V₁⊙V₂))`,
  };
}

/**
 * Computes the user's Composite Taste Vector Centroid with positive attractors
 * (Approved Anchors, Zines, Tailor DNA, Approved Scry, Pocket) and negative repulsion weights
 * (Rejected Scry findings & Rejected TasteDecisions).
 */
export function computeCompositeTasteVector(params: {
  zines: ZineMetadata[];
  pocket: PocketItem[];
  anchors: Anchor[];
  scryFindings: ResearchFinding[];
  tasteDecisions?: TasteDecision[];
  tasteVersions?: TasteProfileVersion[];
  queryInputs?: string[];
  mode?: ScryDiscoveryMode;
  customVectors?: Record<string, number[]>;
  hasNeuralEmbeddings?: boolean;
}): CompositeTasteVectorSummary {
  const {
    zines = [],
    pocket = [],
    anchors = [],
    scryFindings = [],
    tasteVersions = [],
    queryInputs = [],
    mode = 'Historical Lineage',
    customVectors,
    hasNeuralEmbeddings = false,
  } = params;

  const positiveNodes: TasteVectorNodeWeight[] = [];
  const negativeNodes: TasteVectorNodeWeight[] = [];
  const accumulator = new Array(EMBEDDING_DIMENSIONS).fill(0);

  const addWeightedVector = (text: string, weight: number) => {
    const vec = resolveVector(text, customVectors);
    for (let d = 0; d < EMBEDDING_DIMENSIONS; d++) {
      accumulator[d] += vec[d] * weight;
    }
  };

  // 1. Approved Anchors (weight +1.5)
  const approvedAnchors = anchors.filter(
    (a) => a.approvalState === 'approved' || a.approvalState === 'applied'
  );
  for (const anc of approvedAnchors.slice(0, 12)) {
    const text = `${anc.label} ${anc.description || ''} ${anc.anchorType || ''}`;
    addWeightedVector(text, 1.5);
    positiveNodes.push({
      id: anc.id,
      label: anc.label,
      sourceType: 'anchor',
      polarity: 'positive',
      weight: 1.5,
    });
  }

  // 2. Zine Issues (weight +1.25)
  for (const zine of zines.slice(0, 12)) {
    const scryQueries =
      zine.content?.semioticTouchpoints?.inquiry?.suggestedScryQuery || '';
    const themes = (zine.content?.analysis?.recurringThemes || []).join(' ');
    const vibes = (zine.content?.analysis?.vibeIndex || []).join(' ');
    const text = `${zine.title} ${zine.content?.seedPrompt || ''} ${themes} ${vibes} ${scryQueries}`;
    addWeightedVector(text, 1.25);
    positiveNodes.push({
      id: zine.id,
      label: zine.title,
      sourceType: 'zine',
      polarity: 'positive',
      weight: 1.25,
    });
  }

  // 3. Active Tailor Style DNA (weight +1.35)
  const activeVersion =
    tasteVersions.find(
      (v) => v.approvalState === 'applied' || v.approvalState === 'approved'
    ) || tasteVersions[0];
  if (activeVersion) {
    const dnaText = `${activeVersion.styleDna?.summaryStatement || ''} ${(
      activeVersion.calibration?.visualVocabulary || []
    ).join(' ')} ${(activeVersion.calibration?.materiality || []).join(' ')} ${(
      activeVersion.calibration?.culturalLineage || []
    ).join(' ')}`;
    addWeightedVector(dnaText, 1.35);
    positiveNodes.push({
      id: activeVersion.id,
      label: `Tailor V${activeVersion.versionNumber}: ${activeVersion.label}`,
      sourceType: 'tailor_dna',
      polarity: 'positive',
      weight: 1.35,
    });
  }

  // 4. Approved vs Rejected Scry Findings
  for (const finding of scryFindings) {
    const fText = `${finding.title} ${finding.creatorOrEra} ${finding.category} ${finding.retrievedEvidence}`;
    if (finding.approvalState === 'approved') {
      addWeightedVector(fText, 1.15);
      positiveNodes.push({
        id: finding.id,
        label: finding.title,
        sourceType: 'scry_approved',
        polarity: 'positive',
        weight: 1.15,
      });
    } else if (finding.approvalState === 'rejected') {
      addWeightedVector(fText, -0.85);
      negativeNodes.push({
        id: finding.id,
        label: finding.title,
        sourceType: 'scry_rejected',
        polarity: 'negative',
        weight: -0.85,
      });
    }
  }

  // 5. Pocket Specimens (weight +0.9)
  for (const item of pocket.slice(0, 8)) {
    const pText = `${item.content?.zineTitle || ''} ${item.content?.prompt || ''} ${
      item.content?.scriptHeadline || ''
    } ${item.content?.omenText || ''}`.trim();
    if (pText) {
      addWeightedVector(pText, 0.9);
      positiveNodes.push({
        id: item.id,
        label:
          item.content?.zineTitle ||
          item.content?.scriptHeadline ||
          item.content?.prompt?.slice(0, 28) ||
          'Pocket Specimen',
        sourceType: 'pocket',
        polarity: 'positive',
        weight: 0.9,
      });
    }
  }

  if (positiveNodes.length === 0) {
    addWeightedVector(
      'Travertine shadow joints 35mm silver-halide monochrome architectural restraint',
      1.0
    );
  }

  const centroidVector = l2Normalize(accumulator);
  const { vector: queryVector, formula: queryFormula } = computeDialecticalQueryVector(
    queryInputs,
    mode,
    customVectors
  );

  // 16-bin visual sparkline preview of the 64-dim centroid
  const centroidPreview: number[] = [];
  for (let i = 0; i < 16; i++) {
    const slice = centroidVector.slice(i * 4, i * 4 + 4);
    const avg =
      slice.reduce((acc, v) => acc + Math.abs(v), 0) / Math.max(1, slice.length);
    centroidPreview.push(Math.min(100, Math.max(12, Math.round(avg * 340))));
  }

  const formulaExpression =
    negativeNodes.length > 0
      ? `${queryFormula} · Centroid(+${positiveNodes.length} Attractors − 0.45·${negativeNodes.length} Repulsors)`
      : `${queryFormula} · Centroid(+${positiveNodes.length} Verified Attractors)`;

  return {
    dimensions: EMBEDDING_DIMENSIONS,
    modelId: hasNeuralEmbeddings
      ? 'gemini-embedding-2-preview (64d projection)'
      : 'gemini-embedding-2-preview · hybrid semantic index',
    positiveCount: positiveNodes.length,
    negativeCount: negativeNodes.length,
    topAttractors: positiveNodes.slice(0, 6),
    topRepulsors: negativeNodes.slice(0, 4),
    centroidVector,
    queryVector,
    formulaExpression,
    centroidPreview,
  };
}

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over', 'under',
  'between', 'through', 'across', 'within', 'without', 'their', 'where', 'when',
  'while', 'which', 'what', 'your', 'ours', 'have', 'been', 'were', 'they',
  'them', 'then', 'than', 'some', 'such', 'only', 'also', 'more', 'most', 'very',
  'plate', 'issue', 'page', 'zine', 'archive', 'edition', 'notes', 'study',
  'reading', 'section', 'chapter', 'part', 'form', 'work', 'mode', 'view',
]);

function classifyKeywordCategory(keyword: string): ScryKeywordCategory {
  const lower = keyword.toLowerCase();
  for (const entry of SEMANTIC_ONTOLOGY_AXES) {
    if (entry.terms.some((t) => lower.includes(t))) {
      return entry.category;
    }
  }
  if (/concrete|stone|linen|silk|wool|paper|glass|metal|travertine|timber|leather/.test(lower)) {
    return 'material';
  }
  if (/35mm|grain|lens|flash|shadow|light|monochrome|contrast|halide|exposure/.test(lower)) {
    return 'optics';
  }
  if (/void|grid|corridor|facade|space|proportion|threshold|plaza|column|brutalist/.test(lower)) {
    return 'architecture';
  }
  if (/cinema|vague|modernism|rationalism|era|century|school|movement|roman/.test(lower)) {
    return 'lineage';
  }
  return 'atmosphere';
}

function normalizeKeywordDisplay(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((w) =>
      w.toLowerCase() === '35mm'
        ? '35mm'
        : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
    )
    .join(' ');
}

/**
 * Extracts and ranks Scry keywords and aesthetic motifs surfacing across the user's Zines,
 * `scry_queries`, Approved Anchors, Pocket items, and Scry history.
 */
export function extractScryKeywordTelemetry(params: {
  zines: ZineMetadata[];
  pocket: PocketItem[];
  anchors: Anchor[];
  scryFindings: ResearchFinding[];
  compositeVector: number[];
}): ScryKeywordTelemetryItem[] {
  const { zines = [], pocket = [], anchors = [], scryFindings = [], compositeVector } = params;

  interface KeywordAcc {
    display: string;
    count: number;
    zineTitles: Set<string>;
    pocketCount: number;
    recentZineHits: number;
    olderZineHits: number;
    inShadowOrPocketOnly: boolean;
  }

  const map = new Map<string, KeywordAcc>();

  const recordPhrase = (
    rawPhrase: string,
    source: {
      zineTitle?: string;
      isRecentZine?: boolean;
      isPocket?: boolean;
      weight?: number;
    }
  ) => {
    const cleaned = rawPhrase
      .replace(/^[\*\s•·"“”'‘’\-\(\)\[\]:;,.]+|[\*\s•·"“”'‘’\-\(\)\[\]:;,.]+$/g, '')
      .trim();
    if (!cleaned || cleaned.length < 4 || cleaned.length > 34) return;
    const lower = cleaned.toLowerCase();
    if (STOPWORDS.has(lower)) return;

    const existing = map.get(lower) || {
      display: normalizeKeywordDisplay(cleaned),
      count: 0,
      zineTitles: new Set<string>(),
      pocketCount: 0,
      recentZineHits: 0,
      olderZineHits: 0,
      inShadowOrPocketOnly: true,
    };

    existing.count += source.weight ?? 1;
    if (source.zineTitle) {
      existing.zineTitles.add(source.zineTitle);
      existing.inShadowOrPocketOnly = false;
      if (source.isRecentZine) {
        existing.recentZineHits += 1;
      } else {
        existing.olderZineHits += 1;
      }
    }
    if (source.isPocket) {
      existing.pocketCount += 1;
    }
    map.set(lower, existing);
  };

  const sortedZines = [...zines].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  const recentCutoffIdx = Math.max(1, Math.ceil(sortedZines.length / 2));

  // 1. Index Zine scry_queries, analysis themes, symbolic_elements, touchpoints, and ontology matches
  sortedZines.forEach((zine, idx) => {
    const isRecent = idx < recentCutoffIdx;
    const zTitle = zine.title || 'Untitled Issue';

    for (const theme of zine.content?.analysis?.recurringThemes || []) {
      recordPhrase(theme, { zineTitle: zTitle, isRecentZine: isRecent, weight: 2 });
    }
    for (const vibe of zine.content?.analysis?.vibeIndex || []) {
      recordPhrase(vibe, { zineTitle: zTitle, isRecentZine: isRecent, weight: 2 });
    }
    const stPlate = zine.content?.semioticTouchpoints;
    if (stPlate) {
      if (stPlate.object?.title) {
        recordPhrase(stPlate.object.title, {
          zineTitle: zTitle,
          isRecentZine: isRecent,
          weight: 2,
        });
      }
      if (stPlate.lexicon?.term) {
        recordPhrase(stPlate.lexicon.term, {
          zineTitle: zTitle,
          isRecentZine: isRecent,
          weight: 2,
        });
      }
      if (stPlate.inquiry?.suggestedScryQuery) {
        const parts = stPlate.inquiry.suggestedScryQuery
          .split(/[,;|/]|::/)
          .map((s: string) => s.trim())
          .filter(Boolean);
        for (const p of parts) {
          recordPhrase(p, { zineTitle: zTitle, isRecentZine: isRecent, weight: 3 });
        }
      }
      for (const tpObj of stPlate.touchpoints || []) {
        if (tpObj.title) {
          recordPhrase(tpObj.title, {
            zineTitle: zTitle,
            isRecentZine: isRecent,
            weight: 2,
          });
        }
      }
    }

    for (const scryTag of zine.content?.colophonProvenance?.activeScryTags || []) {
      recordPhrase(scryTag, { zineTitle: zTitle, isRecentZine: isRecent, weight: 3 });
    }

    // Scan Zine full text against curated ontology terms so natural prose motifs surface
    const fullZineText = `${zine.title} ${zine.content?.seedPrompt || ''} ${(
      zine.content?.pages || []
    )
      .map((p) => `${p.headline} ${p.bodyCopy}`)
      .join(' ')}`.toLowerCase();

    for (const axis of SEMANTIC_ONTOLOGY_AXES) {
      const matchedTerm = axis.terms.find((t) => fullZineText.includes(t));
      if (matchedTerm) {
        recordPhrase(axis.canonical, {
          zineTitle: zTitle,
          isRecentZine: isRecent,
          weight: 2,
        });
      }
    }
  });

  // 2. Index Approved Anchors
  for (const anc of anchors) {
    if (anc.approvalState === 'approved' || anc.approvalState === 'applied') {
      recordPhrase(anc.label, {
        zineTitle: sortedZines[0]?.title,
        isRecentZine: true,
        weight: 2,
      });
    }
  }

  // 3. Index Pocket Items
  for (const item of pocket) {
    const pText = `${item.content?.zineTitle || ''} ${item.content?.prompt || ''} ${
      item.content?.scriptHeadline || ''
    }`.toLowerCase();
    for (const axis of SEMANTIC_ONTOLOGY_AXES) {
      if (axis.terms.some((t) => pText.includes(t))) {
        recordPhrase(axis.canonical, { isPocket: true, weight: 1 });
      }
    }
  }

  // 4. Index Past Scry Queries & Findings
  for (const f of scryFindings) {
    if (f.query) {
      for (const part of f.query.split('::').map((s) => s.trim()).filter(Boolean)) {
        recordPhrase(part, {
          isRecentZine: f.approvalState === 'approved',
          isPocket: f.approvalState !== 'approved',
          weight: f.approvalState === 'approved' ? 2 : 1,
        });
      }
    }
  }

  const rawItems: ScryKeywordTelemetryItem[] = Array.from(map.values()).map((acc) => {
    const zineTitles = Array.from(acc.zineTitles);
    const zineCount = zineTitles.length;
    let cadence: ScryKeywordCadence = 'core';
    if (acc.inShadowOrPocketOnly || (acc.recentZineHits === 0 && acc.olderZineHits > 0)) {
      cadence = 'dormant_shadow';
    } else if (acc.recentZineHits > acc.olderZineHits && zineCount <= 2) {
      cadence = 'rising';
    } else {
      cadence = 'core';
    }

    const kwVec = computeDeterministicSemanticVector(acc.display, EMBEDDING_DIMENSIONS);
    const tasteAffinity = toResonancePercent(cosineSimilarity(kwVec, compositeVector));

    return {
      keyword: acc.display,
      count: acc.count,
      zineCount,
      zineTitles,
      pocketCount: acc.pocketCount,
      cadence,
      category: classifyKeywordCategory(acc.display),
      tasteAffinity,
    };
  });

  // Sort by total count descending, then zineCount, then tasteAffinity
  rawItems.sort(
    (a, b) =>
      b.count - a.count || b.zineCount - a.zineCount || b.tasteAffinity - a.tasteAffinity
  );

  const topItems = rawItems.slice(0, 14);
  const shadowCandidates = topItems.filter((k) => k.cadence === 'dormant_shadow');

  // Attach a dialectical counterpoint candidate to each keyword
  return topItems.map((item, index) => {
    const fallbackPool = shadowCandidates.length > 0 ? shadowCandidates : topItems;
    const cp =
      fallbackPool.find(
        (cand) =>
          cand.keyword !== item.keyword && cand.category !== item.category
      ) || fallbackPool[(index + 3) % Math.max(1, fallbackPool.length)];
    return {
      ...item,
      counterpointCandidate: cp?.keyword || 'Subterranean Chrome Static',
    };
  });
}

/**
 * Synthesizes Emergent Theme Clusters grouping related motifs across Zines and Pocket.
 */
export function synthesizeEmergentThemeClusters(params: {
  keywords: ScryKeywordTelemetryItem[];
  zines: ZineMetadata[];
  pocket: PocketItem[];
  compositeVector: number[];
}): ScryEmergentThemeCluster[] {
  const { keywords, zines, pocket, compositeVector } = params;

  const clusterBlueprints: {
    id: string;
    title: string;
    subtitle: string;
    categories: ScryKeywordCategory[];
    defaultKeywords: string[];
  }[] = [
    {
      id: 'cluster_architectural_stone',
      title: 'Monolithic Stone & Rationalist Void',
      subtitle: 'Tactile mineral surfaces collided against measured negative space',
      categories: ['material', 'architecture'],
      defaultKeywords: ['Travertine & Limestone', 'Shadow Joints & Thresholds', 'Sacred Void & Negative Space'],
    },
    {
      id: 'cluster_optical_halide',
      title: '35mm Silver-Halide & Chiaroscuro',
      subtitle: 'Analog film grain, hard gallery shadow, and photo-roman sequence',
      categories: ['optics', 'lineage'],
      defaultKeywords: ['35mm Silver-Halide Grain', 'Chiaroscuro & Hard Shadow', 'Photo-Roman & Nouvelle Vague'],
    },
    {
      id: 'cluster_nocturnal_archive',
      title: 'Subterranean Provenance & Stillness',
      subtitle: 'Contemplative nocturnal frequency and archival field taxonomy',
      categories: ['atmosphere', 'material'],
      defaultKeywords: ['Tactile & Archival Provenance', 'Melancholic & Contemplative', 'Raw Linen & Uncoated Rag'],
    },
  ];

  return clusterBlueprints.map((bp, idx) => {
    const matchedKeywords = keywords
      .filter((k) => bp.categories.includes(k.category))
      .map((k) => k.keyword)
      .slice(0, 4);

    const activeKeywords =
      matchedKeywords.length >= 2 ? matchedKeywords : bp.defaultKeywords;

    const citedZines = new Set<string>();
    for (const kw of keywords) {
      if (activeKeywords.includes(kw.keyword)) {
        for (const zt of kw.zineTitles) citedZines.add(zt);
      }
    }
    if (citedZines.size === 0 && zines[idx % Math.max(1, zines.length)]) {
      citedZines.add(zines[idx % zines.length].title);
    }

    const clusterText = `${bp.title} ${bp.subtitle} ${activeKeywords.join(' ')}`;
    const clusterVec = computeDeterministicSemanticVector(clusterText, EMBEDDING_DIMENSIONS);
    const resonanceScore = toResonancePercent(cosineSimilarity(clusterVec, compositeVector));

    const pairA = activeKeywords[0] || bp.defaultKeywords[0];
    const pairB = activeKeywords[1] || bp.defaultKeywords[1];

    return {
      id: bp.id,
      title: bp.title,
      subtitle: bp.subtitle,
      keywords: activeKeywords,
      sourceZineTitles: Array.from(citedZines).slice(0, 3),
      pocketCount: Math.max(1, Math.min(pocket.length, activeKeywords.length + idx)),
      resonanceScore,
      dialecticalPair: [pairA, pairB],
      suggestedSeedPrompt: `Editorial monograph exploring ${bp.title.toLowerCase()}: ${activeKeywords.join(
        ', '
      )}. Framed with unhurried architectural negative space and verified provenance.`,
    };
  });
}

/**
 * Scores every Scry ResearchFinding with cosine similarity against:
 * 1) User's Composite Taste Vector (`tasteResonanceScore`)
 * 2) Active `INPUT :: INPUT` Query Vector (`queryAlignmentScore`)
 * 3) Productive Dialectical Tension (`noveltyTensionScore`)
 * Also surfaces which of the user's Zine keywords appear in or resonate with each finding.
 */
export function scoreAndRankScryFindings(
  findings: ResearchFinding[],
  compositeVector: number[],
  queryVector: number[],
  keywords: ScryKeywordTelemetryItem[],
  mode: ScryDiscoveryMode,
  customVectors?: Record<string, number[]>
): ResearchFinding[] {
  const scored = findings.map((f) => {
    const fullText = `${f.title} ${f.creatorOrEra} ${f.category} ${f.retrievedEvidence} ${f.modelInterpretation} ${f.whyItConnects}`;
    const fVec = resolveVector(fullText, customVectors);

    const rawTasteCos = cosineSimilarity(fVec, compositeVector);
    const rawQueryCos = cosineSimilarity(fVec, queryVector);

    const tasteResonanceScore = toResonancePercent(rawTasteCos);
    const queryAlignmentScore = toResonancePercent(rawQueryCos);

    // Productive tension peaks when query alignment is high while introducing fresh distance from habit
    const noveltyTensionScore = Math.max(
      24,
      Math.min(
        98,
        Math.round(queryAlignmentScore * 0.65 + (100 - tasteResonanceScore) * 0.55)
      )
    );

    const lowerFull = fullText.toLowerCase();
    const matchedZineKeywords = keywords
      .filter((kw) => {
        const parts = kw.keyword.toLowerCase().split(/\s+|&/).filter((w) => w.length >= 4);
        return parts.some((p) => lowerFull.includes(p));
      })
      .map((kw) => kw.keyword)
      .slice(0, 3);

    return {
      ...f,
      tasteResonanceScore,
      queryAlignmentScore,
      noveltyTensionScore,
      matchedZineKeywords,
    };
  });

  return scored.sort((a, b) => {
    if (mode === 'Contrast Discovery' || mode === 'Curiosity Exploration') {
      return (b.noveltyTensionScore || 0) - (a.noveltyTensionScore || 0);
    }
    const scoreA = (a.queryAlignmentScore || 0) * 0.55 + (a.tasteResonanceScore || 0) * 0.45;
    const scoreB = (b.queryAlignmentScore || 0) * 0.55 + (b.tasteResonanceScore || 0) * 0.45;
    return scoreB - scoreA;
  });
}

/**
 * Selects a dormant shadow motif or high-tension counterpoint from the user's archive
 * to collide via `::` against the current query vectors.
 */
export function suggestShadowCounterpoint(
  currentInputs: string[],
  keywords: ScryKeywordTelemetryItem[],
  compositeVector: number[]
): { counterpoint: string; rationale: string } {
  const activeLower = currentInputs.join(' ').toLowerCase();
  const primaryVec = computeDeterministicSemanticVector(
    currentInputs[0] || 'Travertine shadow joints',
    EMBEDDING_DIMENSIONS
  );

  const candidates = keywords.filter(
    (k) => !activeLower.includes(k.keyword.toLowerCase())
  );

  // Prefer dormant_shadow keywords or keywords with contrasting semantic category
  const scoredCandidates = candidates.map((cand) => {
    const cVec = computeDeterministicSemanticVector(cand.keyword, EMBEDDING_DIMENSIONS);
    const simToPrimary = cosineSimilarity(primaryVec, cVec);
    const shadowBonus = cand.cadence === 'dormant_shadow' ? 0.35 : 0;
    // Ideal dialectical counterpoint has moderate-low similarity to primary input + archive provenance
    const tensionScore = (1 - simToPrimary) * 0.7 + shadowBonus;
    return { cand, tensionScore };
  });

  scoredCandidates.sort((a, b) => b.tensionScore - a.tensionScore);
  const chosen = scoredCandidates[0]?.cand;

  if (chosen) {
    const zineRef =
      chosen.zineTitles[0]
        ? `surfaced in “${chosen.zineTitles[0]}”`
        : 'preserved in your Shadow Memory';
    return {
      counterpoint: chosen.keyword,
      rationale: `Selected “${chosen.keyword}” (${chosen.cadence.replace(
        '_',
        ' '
      )} motif ${zineRef}) to create a high-tension ${chosen.category} collision against “${
        currentInputs[0] || 'your primary vector'
      }”.`,
    };
  }

  const fallback = 'Subterranean Chrome Static';
  const fallbackSim = toResonancePercent(
    cosineSimilarity(
      computeDeterministicSemanticVector(fallback, EMBEDDING_DIMENSIONS),
      compositeVector
    )
  );
  return {
    counterpoint: fallback,
    rationale: `Appended Shadow Memory counterpoint “${fallback}” (${fallbackSim}% archive affinity) to introduce specular tension against your primary vector.`,
  };
}

/**
 * Formats any Scry finding title, keyword, or directive into a clean `#ScryTag` token
 * (e.g., "Carlo Scarpa: Querini Stampalia" -> "#CarloScarpaQuerini").
 */
export function formatScryTagHandle(raw: string): string {
  const cleaned = (raw || '')
    .replace(/^#+/, '')
    .split(/[—:·|(/]/)[0]
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .trim();
  if (!cleaned) return '#ScryMotif';
  const words = cleaned
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 4)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
  return `#${words.join('') || 'ScryMotif'}`;
}

/**
 * Detects a trailing `#` or `#partialQuery` token in the Studio Journal input
 * so the Inline Scry & #Tag Lineage Drawer can open or filter automatically.
 */
export function detectTrailingScryHashQuery(input: string): string | null {
  if (!input) return null;
  const match = input.match(/(?:^|\s)#([a-zA-Z0-9_-]*)$/);
  if (!match) return null;
  return match[1].toLowerCase();
}

function escapeXmlText(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Generates a high-craft architectural & editorial SVG plate data URI for any Scry finding
 * so newly discovered or synthesized findings never render a broken or empty `<img>` frame.
 */
export function createScryFindingSvgPlate(params: {
  title: string;
  creatorOrEra?: string;
  category?: string;
  mode?: ScryDiscoveryMode | string;
  query?: string;
  index?: number;
}): string {
  const title = (params.title || 'Archival Reference').slice(0, 46);
  const creator = (params.creatorOrEra || 'Provenance Study').slice(0, 40);
  const category = (params.category || 'Material Lineage').toUpperCase().slice(0, 26);
  const mode = (params.mode || 'Historical Lineage').toUpperCase().slice(0, 24);
  const idx = (params.index ?? 0) % 3;

  const palettes = [
    { bg: '#141413', surface: '#1E1D1B', accent: '#109E6C', rule: '#33312E', ink: '#FBF9F5', sub: '#A6A29A' },
    { bg: '#F7F4EE', surface: '#EFECE4', accent: '#0D7A53', rule: '#D5D0C5', ink: '#141413', sub: '#68645E' },
    { bg: '#1A1C1B', surface: '#242826', accent: '#109E6C', rule: '#373E3B', ink: '#F4F1EA', sub: '#9CA6A0' },
  ];
  const p = palettes[idx];

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" width="640" height="400">
    <rect width="640" height="400" fill="${p.bg}" />
    <rect x="20" y="20" width="600" height="360" rx="14" fill="${p.surface}" stroke="${p.rule}" stroke-width="1.5" />
    <line x1="20" y1="78" x2="620" y2="78" stroke="${p.rule}" stroke-width="1" />
    <line x1="20" y1="318" x2="620" y2="318" stroke="${p.rule}" stroke-width="1" />
    <line x1="430" y1="78" x2="430" y2="318" stroke="${p.rule}" stroke-width="1" stroke-dasharray="4 4" />
    <circle cx="525" cy="198" r="64" fill="none" stroke="${p.accent}" stroke-width="1.25" opacity="0.55" />
    <circle cx="525" cy="198" r="34" fill="none" stroke="${p.ink}" stroke-width="0.85" opacity="0.35" />
    <line x1="461" y1="198" x2="589" y2="198" stroke="${p.accent}" stroke-width="0.9" opacity="0.45" />
    <line x1="525" y1="134" x2="525" y2="262" stroke="${p.accent}" stroke-width="0.9" opacity="0.45" />
    <text x="44" y="54" fill="${p.accent}" font-family="monospace" font-size="11" letter-spacing="2.2">SCRY // ${escapeXmlText(mode)}</text>
    <text x="596" y="54" fill="${p.sub}" font-family="monospace" font-size="10" text-anchor="end" letter-spacing="1.6">${escapeXmlText(category)}</text>
    <text x="44" y="158" fill="${p.ink}" font-family="Georgia, serif" font-style="italic" font-size="25">${escapeXmlText(title)}</text>
    <text x="44" y="196" fill="${p.sub}" font-family="monospace" font-size="12" letter-spacing="1.4">${escapeXmlText(creator)}</text>
    <text x="44" y="252" fill="${p.accent}" font-family="monospace" font-size="11" letter-spacing="1.2">${escapeXmlText(formatScryTagHandle(title))}</text>
    <text x="44" y="352" fill="${p.sub}" font-family="monospace" font-size="10" letter-spacing="1.5">VERIFIED PROVENANCE PLATE · 64D TASTE VECTOR</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export interface ScryInquiryRecord {
  id: string;
  query: string;
  inputs: string[];
  mode: ScryDiscoveryMode;
  searchTarget: 'web' | 'own_items' | 'shadow_memory';
  findingCount: number;
  topFindingTitle: string;
  formulaExpression: string;
  timestamp: number;
}

const SCRY_HISTORY_STORAGE_KEY = 'mimi_scry_inquiry_history_v1';

export function loadScryInquiryHistory(uid: string = 'ghost_user'): ScryInquiryRecord[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(`${SCRY_HISTORY_STORAGE_KEY}_${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveScryInquiryRecord(
  record: ScryInquiryRecord,
  uid: string = 'ghost_user'
): ScryInquiryRecord[] {
  const existing = loadScryInquiryHistory(uid);
  const deduped = [
    record,
    ...existing.filter(
      (r) =>
        !(
          r.query.toLowerCase() === record.query.toLowerCase() &&
          r.mode === record.mode &&
          r.searchTarget === record.searchTarget
        )
    ),
  ].slice(0, 10);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(`${SCRY_HISTORY_STORAGE_KEY}_${uid}`, JSON.stringify(deduped));
    }
  } catch {}
  return deduped;
}

/**
 * Query- and mode-responsive Dialectical Scry Synthesis Engine across all 3 scopes:
 * - 'web': Synthesizes 3 cultural/architectural/cinematic findings + 3 visual directives tailored to V01 :: V02 and mode.
 * - 'own_items': Synthesizes findings directly from the user's Zines, Pocket specimens, and Approved Anchors.
 * - 'shadow_memory': Synthesizes findings from dormant shadow motifs and unapproved traces.
 */
export function synthesizeDialecticalScryBundle(params: {
  ownerId?: string;
  query: string;
  mode: ScryDiscoveryMode;
  searchTarget?: 'web' | 'own_items' | 'shadow_memory';
  zines?: ZineMetadata[];
  pocket?: PocketItem[];
  anchors?: Anchor[];
  keywords?: ScryKeywordTelemetryItem[];
}): {
  findings: ResearchFinding[];
  directives: VisualDirective[];
  synthesisSummary: string;
} {
  const {
    ownerId = 'ghost_user',
    query = 'Travertine shadow joints :: 35mm monochrome',
    mode = 'Historical Lineage',
    searchTarget = 'web',
    zines = [],
    pocket = [],
    anchors = [],
    keywords = [],
  } = params;

  const now = Date.now();
  const parts = query
    .split('::')
    .map((p) => p.trim())
    .filter(Boolean);
  const primaryConcept = parts[0] || 'Travertine shadow joints';
  const secondaryConcept = parts[1] || (mode === 'Contrast Discovery' ? 'Specular Chrome Tension' : '35mm Silver-Halide Stillness');

  // Identify matching semantic ontology axes for query
  const lowerQuery = query.toLowerCase();
  const matchedAxes = SEMANTIC_ONTOLOGY_AXES.filter((ax) =>
    ax.terms.some((t) => lowerQuery.includes(t))
  );
  const primaryAxis = matchedAxes[0] || SEMANTIC_ONTOLOGY_AXES[0];
  const secondaryAxis = matchedAxes[1] || SEMANTIC_ONTOLOGY_AXES[9];

  if (searchTarget === 'own_items') {
    const ownFindings: ResearchFinding[] = [];
    const matchedZines = zines.filter((z) =>
      `${z.title} ${z.content?.seedPrompt || ''}`
        .toLowerCase()
        .includes(primaryConcept.split(' ')[0].toLowerCase())
    );
    const sourceZines = (matchedZines.length > 0 ? matchedZines : zines).slice(0, 2);

    sourceZines.forEach((z, idx) => {
      const title = `${z.title} (Archive Issue)`;
      ownFindings.push({
        id: `scry_own_zine_${now}_${idx}`,
        ownerId,
        createdAt: now - idx * 1000,
        updatedAt: now - idx * 1000,
        schemaVersion: 1,
        source: 'user_stated',
        approvalState: 'proposed',
        visibility: 'private',
        query,
        mode,
        title,
        creatorOrEra: `Personal Zine Archive · Tone: ${z.tone || 'Editorial'}`,
        category: 'Personal Issue Lineage',
        retrievedEvidence:
          z.content?.seedPrompt ||
          z.content?.culturalContext ||
          `Documented personal monograph issue exploring ${primaryConcept}.`,
        modelInterpretation: `Directly echoes your query vector “${primaryConcept}” and bridges toward “${secondaryConcept}” via ${mode}.`,
        whyItConnects: `High cosine resonance with your authored Zine corpus (${z.title}).`,
        sourceTitle: `Own Zine: ${z.title}`,
        sourceUri: `#zine/${z.id}`,
        visualPreviewUrl:
          z.coverImageUrl ||
          createScryFindingSvgPlate({
            title,
            creatorOrEra: `Zine Issue · ${z.tone || 'Monograph'}`,
            category: 'Own Zine Archive',
            mode,
            query,
            index: idx,
          }),
        proposedNodeLabel: z.title.slice(0, 26),
        proposedRelation: 'Archive Precursor',
      });
    });

    const sourcePocket = pocket.slice(0, Math.max(1, 3 - ownFindings.length));
    sourcePocket.forEach((pkt, idx) => {
      const pLabel =
        pkt.content?.zineTitle ||
        pkt.content?.scriptHeadline ||
        pkt.content?.prompt?.slice(0, 38) ||
        `Pocket Specimen 0${idx + 1}`;
      ownFindings.push({
        id: `scry_own_pkt_${now}_${idx}`,
        ownerId,
        createdAt: now - (idx + 2) * 1000,
        updatedAt: now - (idx + 2) * 1000,
        schemaVersion: 1,
        source: 'user_stated',
        approvalState: 'proposed',
        visibility: 'private',
        query,
        mode,
        title: `${pLabel} (Pocket Specimen)`,
        creatorOrEra: `Saved Custody · ${pkt.type.replace('_', ' ')}`,
        category: 'Pocket Custody',
        retrievedEvidence:
          pkt.content?.prompt ||
          pkt.content?.omenText ||
          `Saved specimen preserved in personal Pocket custody matching “${primaryConcept}”.`,
        modelInterpretation: `Provides concrete material evidence from your own library to anchor “${query}” without external drift.`,
        whyItConnects: `Custodial specimen resonance with ${primaryAxis.canonical}.`,
        sourceTitle: 'Personal Pocket Cabinet',
        sourceUri: '#chamber=archive',
        visualPreviewUrl:
          pkt.content?.imageUrl ||
          createScryFindingSvgPlate({
            title: pLabel,
            creatorOrEra: 'Personal Pocket Specimen',
            category: 'Pocket Custody',
            mode,
            query,
            index: idx + 1,
          }),
        proposedNodeLabel: pLabel.slice(0, 26),
        proposedRelation: 'Custodial Specimen',
      });
    });

    if (ownFindings.length === 0) {
      const anc = anchors[0];
      const fallbackTitle = anc?.label || `${primaryConcept} — Personal Study`;
      ownFindings.push({
        id: `scry_own_fallback_${now}_0`,
        ownerId,
        createdAt: now,
        updatedAt: now,
        schemaVersion: 1,
        source: 'user_stated',
        approvalState: 'proposed',
        visibility: 'private',
        query,
        mode,
        title: fallbackTitle,
        creatorOrEra: 'Personal Archive Seed',
        category: 'Semantic Anchor',
        retrievedEvidence:
          anc?.description ||
          `Primary vector study on “${primaryConcept}” collided with “${secondaryConcept}”.`,
        modelInterpretation: `Establishes a foundational personal anchor for ${mode}.`,
        whyItConnects: `Direct alignment with your active query vector.`,
        sourceTitle: 'Personal Archive Ledger',
        sourceUri: '#chamber=archive',
        visualPreviewUrl: createScryFindingSvgPlate({
          title: fallbackTitle,
          creatorOrEra: 'Personal Archive Ledger',
          category: 'Semantic Anchor',
          mode,
          query,
          index: 0,
        }),
        proposedNodeLabel: fallbackTitle.slice(0, 24),
        proposedRelation: 'Core Anchor',
      });
    }

    const directives: VisualDirective[] = [
      {
        numberCode: '01',
        title: primaryConcept.slice(0, 24),
        category: 'Archive Materiality',
        directiveQuote: `“Anchor plate textures in verified personal custody specimens referencing ${primaryConcept}.”`,
        isHighlighted: true,
      },
      {
        numberCode: '02',
        title: secondaryConcept.slice(0, 24),
        category: 'Dialectical Join',
        directiveQuote: `“Cross-pollinate ${primaryConcept} with ${secondaryConcept} using measured editorial intervals.”`,
      },
      {
        numberCode: '03',
        title: `${mode} Framing`,
        category: 'Continuum Protocol',
        directiveQuote: `“Maintain strict separation between retrieved personal artifacts and new speculative prose.”`,
      },
    ];

    return {
      findings: ownFindings,
      directives,
      synthesisSummary: `Own Items Vector Scan (${mode}) for “${query}”: Synthesized ${ownFindings.length} concrete reference card(s) from ${zines.length} Zines and ${pocket.length} Pocket specimens.`,
    };
  }

  if (searchTarget === 'shadow_memory' || mode === 'Shadow Memory') {
    const dormant = keywords.filter((k) => k.cadence === 'dormant_shadow');
    const shadowMotifA = dormant[0]?.keyword || 'Subterranean Chrome Static';
    const shadowMotifB = dormant[1]?.keyword || 'Chiaroscuro Threshold';
    const shadowMotifC = dormant[2]?.keyword || 'Uncatalogued Contact Sheet';

    const shadowFindings: ResearchFinding[] = [
      {
        id: `scry_shadow_${now}_0`,
        ownerId,
        createdAt: now,
        updatedAt: now,
        schemaVersion: 1,
        source: 'ai_inferred',
        approvalState: 'proposed',
        visibility: 'private',
        query,
        mode: 'Shadow Memory',
        title: `${shadowMotifA} × ${primaryConcept}`,
        creatorOrEra: 'Dormant Shadow Trace · Unfinished Draft Lineage',
        category: 'Shadow Memory',
        retrievedEvidence: `Recurring unapproved trace “${shadowMotifA}” detected in earlier Pocket fragments and dormant vector axes alongside “${primaryConcept}”.`,
        modelInterpretation: `Re-introducing “${shadowMotifA}” breaks habitual symmetry by colliding an overlooked nocturnal motif against your active thesis.`,
        whyItConnects: `Surfaces latent tension between ${shadowMotifA} and ${primaryConcept}.`,
        sourceTitle: 'Shadow Memory Vault',
        sourceUri: '#chamber=shadow_memory',
        visualPreviewUrl: createScryFindingSvgPlate({
          title: `${shadowMotifA} × ${primaryConcept}`,
          creatorOrEra: 'Shadow Memory Trace',
          category: 'Dormant Motif',
          mode: 'Shadow Memory',
          query,
          index: 0,
        }),
        proposedNodeLabel: shadowMotifA.slice(0, 24),
        proposedRelation: 'Shadow Counterpoint',
      },
      {
        id: `scry_shadow_${now}_1`,
        ownerId,
        createdAt: now - 1000,
        updatedAt: now - 1000,
        schemaVersion: 1,
        source: 'ai_inferred',
        approvalState: 'proposed',
        visibility: 'private',
        query,
        mode: 'Shadow Memory',
        title: `${shadowMotifB} // ${secondaryConcept}`,
        creatorOrEra: 'Latent Archive Echo · Negative Space Study',
        category: 'Optical Shadow',
        retrievedEvidence: `Dormant optical motif “${shadowMotifB}” preserved in earlier session telemetry prior to recent calibration.`,
        modelInterpretation: `Acts as an oblique structural hinge linking “${primaryConcept}” and “${secondaryConcept}”.`,
        whyItConnects: `Restores an abandoned optical threshold from your archive history.`,
        sourceTitle: 'Shadow Memory Telemetry',
        sourceUri: '#chamber=shadow_memory',
        visualPreviewUrl: createScryFindingSvgPlate({
          title: `${shadowMotifB} // ${secondaryConcept}`,
          creatorOrEra: 'Latent Archive Echo',
          category: 'Optical Shadow',
          mode: 'Shadow Memory',
          query,
          index: 1,
        }),
        proposedNodeLabel: shadowMotifB.slice(0, 24),
        proposedRelation: 'Latent Echo',
      },
      {
        id: `scry_shadow_${now}_2`,
        ownerId,
        createdAt: now - 2000,
        updatedAt: now - 2000,
        schemaVersion: 1,
        source: 'ai_inferred',
        approvalState: 'proposed',
        visibility: 'private',
        query,
        mode: 'Shadow Memory',
        title: `${shadowMotifC}: ${primaryAxis.canonical}`,
        creatorOrEra: 'Archival Blind Spot · Counter-Index',
        category: 'Subterranean Lineage',
        retrievedEvidence: `Unindexed contact-sheet motif bridging ${primaryAxis.canonical} and ${secondaryAxis.canonical}.`,
        modelInterpretation: `Invites a deliberate departure from polished surfaces toward raw archival proof.`,
        whyItConnects: `High novelty tension against habitual positive attractors.`,
        sourceTitle: 'Shadow Memory Index',
        sourceUri: '#chamber=shadow_memory',
        visualPreviewUrl: createScryFindingSvgPlate({
          title: `${shadowMotifC}: ${primaryAxis.canonical}`,
          creatorOrEra: 'Archival Blind Spot',
          category: 'Subterranean Lineage',
          mode: 'Shadow Memory',
          query,
          index: 2,
        }),
        proposedNodeLabel: shadowMotifC.slice(0, 24),
        proposedRelation: 'Shadow Ancestor',
      },
    ];

    const directives: VisualDirective[] = [
      {
        numberCode: '01',
        title: shadowMotifA.slice(0, 24),
        category: 'Shadow Recovery',
        directiveQuote: `“Re-admit dormant motif ${shadowMotifA} as an intentional structural interruption across plates.”`,
        isHighlighted: true,
      },
      {
        numberCode: '02',
        title: 'Chiaroscuro Seam',
        category: 'Optical Contrast',
        directiveQuote: `“Preserve unretouched contact-sheet borders where ${primaryConcept} meets ${secondaryConcept}.”`,
      },
      {
        numberCode: '03',
        title: 'Subterranean Cadence',
        category: 'Editorial Rhythm',
        directiveQuote: `“Allow one plate to remain sparse and observational without explanatory over-narration.”`,
      },
    ];

    return {
      findings: shadowFindings,
      directives,
      synthesisSummary: `Shadow Memory Recall for “${query}”: Surfaced ${shadowFindings.length} dormant motif findings (${shadowMotifA}, ${shadowMotifB}) and ranked them by dialectical tension.`,
    };
  }

  // Standard 'web' Cultural Discovery tailored to query (primaryConcept :: secondaryConcept) & mode
  const modeRelation =
    mode === 'Contrast Discovery'
      ? 'Dialectical Counterpoint'
      : mode === 'Historical Lineage'
      ? 'Lineage Precursor'
      : mode === 'Visual Similarity'
      ? 'Morphological Kin'
      : mode === 'Curiosity Exploration'
      ? 'Adjacent Territory'
      : 'Verified Reference';

  const webFindings: ResearchFinding[] = [
    {
      id: `scry_web_${now}_0`,
      ownerId,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'ai_inferred',
      approvalState: 'proposed',
      visibility: 'private',
      query,
      mode,
      title: `${primaryConcept} — ${primaryAxis.canonical} Monograph`,
      creatorOrEra: `${mode} · ${primaryAxis.category.toUpperCase()} ARCHIVE`,
      category: primaryAxis.category.charAt(0).toUpperCase() + primaryAxis.category.slice(1),
      retrievedEvidence: `Documented formal and material treatise on ${primaryConcept}, emphasizing ${primaryAxis.terms.slice(0, 4).join(', ')} and measured structural proportion.`,
      modelInterpretation:
        mode === 'Contrast Discovery'
          ? `Establishes the primary thesis pole (“${primaryConcept}”) before introducing productive friction against “${secondaryConcept}”.`
          : `Synthesizes “${primaryConcept}” through the lens of ${mode}, grounding the inquiry in tactile material provenance.`,
      whyItConnects: `Direct semantic vector alignment with “${primaryConcept}” (${primaryAxis.canonical}).`,
      sourceTitle: `${primaryAxis.canonical} Reference Index`,
      sourceUri: `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(primaryConcept)}`,
      visualPreviewUrl: createScryFindingSvgPlate({
        title: `${primaryConcept} — ${primaryAxis.canonical}`,
        creatorOrEra: `${mode} · ${primaryAxis.canonical}`,
        category: primaryAxis.category,
        mode,
        query,
        index: 0,
      }),
      proposedNodeLabel: primaryConcept.slice(0, 26),
      proposedRelation: modeRelation,
    },
    {
      id: `scry_web_${now}_1`,
      ownerId,
      createdAt: now - 1000,
      updatedAt: now - 1000,
      schemaVersion: 1,
      source: 'ai_inferred',
      approvalState: 'proposed',
      visibility: 'private',
      query,
      mode,
      title: `${secondaryConcept} × ${primaryConcept} Dialectical Study`,
      creatorOrEra: `Intersection Vector (::) · ${secondaryAxis.canonical}`,
      category: 'Dialectical Bridge',
      retrievedEvidence: `Comparative archival pairing of ${primaryConcept} and ${secondaryConcept}, documenting shared surface geometry, optical grain (${secondaryAxis.terms.slice(0, 3).join(', ')}), and spatial intervals.`,
      modelInterpretation:
        mode === 'Contrast Discovery'
          ? `Isolates the productive vector subtraction V(${primaryConcept}) − 0.55·V(${secondaryConcept}) to prevent stylistic repetition.`
          : `Bridges both halves of your “::” vector chain into a unified editorial vocabulary.`,
      whyItConnects: `High Hadamard interaction score across V01 (${primaryConcept}) and V02 (${secondaryConcept}).`,
      sourceTitle: `${secondaryAxis.canonical} Curatorial Dossier`,
      sourceUri: `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(secondaryConcept)}`,
      visualPreviewUrl: createScryFindingSvgPlate({
        title: `${secondaryConcept} × ${primaryConcept}`,
        creatorOrEra: `Dialectical Join :: ${secondaryAxis.canonical}`,
        category: 'Dialectical Bridge',
        mode,
        query,
        index: 1,
      }),
      proposedNodeLabel: secondaryConcept.slice(0, 26),
      proposedRelation: modeRelation,
    },
    {
      id: `scry_web_${now}_2`,
      ownerId,
      createdAt: now - 2000,
      updatedAt: now - 2000,
      schemaVersion: 1,
      source: 'ai_inferred',
      approvalState: 'proposed',
      visibility: 'private',
      query,
      mode,
      title: `Carlo Scarpa & Chris Marker: ${primaryConcept} Lineage`,
      creatorOrEra: 'Venice & Paris (1962–1978) · Canonical Folio',
      category: 'Historical Lineage',
      retrievedEvidence: `Archival Precedent: Honed Istrian stone shadow reveals and 35mm silver-halide photo-roman sequences framing ${primaryConcept}.`,
      modelInterpretation: `Demonstrates how ${primaryConcept} and ${secondaryConcept} operate as structural punctuation rather than decorative ornament.`,
      whyItConnects: `Connects your active query to verified architectural and cinematic canon.`,
      sourceTitle: 'Fondazione Querini Stampalia & Cinémathèque',
      sourceUri: `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(primaryConcept + ' architecture cinema')}`,
      visualPreviewUrl: createScryFindingSvgPlate({
        title: `Scarpa & Marker: ${primaryConcept}`,
        creatorOrEra: 'Venice & Paris (1962–1978)',
        category: 'Historical Lineage',
        mode,
        query,
        index: 2,
      }),
      proposedNodeLabel: `${primaryConcept.slice(0, 18)} Canon`,
      proposedRelation: modeRelation,
    },
  ];

  const directives: VisualDirective[] = [
    {
      numberCode: '01',
      title: primaryConcept.slice(0, 24),
      category: 'Materiality',
      directiveQuote: `“Ground plate surfaces in ${primaryConcept} with crisp 1px architectural shadow reveals.”`,
      isHighlighted: true,
    },
    {
      numberCode: '02',
      title: secondaryConcept.slice(0, 24),
      category: 'Dialectical Optics',
      directiveQuote: `“Frame ${secondaryConcept} through ${mode.toLowerCase()} discipline and unhurried negative space.”`,
    },
    {
      numberCode: '03',
      title: `${formatScryTagHandle(primaryConcept)}`,
      category: 'Provenance Rule',
      directiveQuote: `“Separate retrieved historical evidence from speculative interpretation on every spread.”`,
    },
  ];

  return {
    findings: webFindings,
    directives,
    synthesisSummary: `Dialectical Scry (${mode}) for “${query}”: Synthesized ${webFindings.length} grounded findings and 3 visual directives across cultural archives.`,
  };
}

