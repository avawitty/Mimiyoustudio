import {
  AestheticSignal,
  Anchor,
  ClusterTemporalStatus,
  ConcordanceMotif,
  EditReport,
  EvidenceManifest,
  EvidenceReferenceItem,
  ExternalResearchSource,
  ObservationWindowKey,
  PocketItem,
  PublicationStatus,
  ResearchFinding,
  SeasonalColdStartState,
  SeasonalConfidenceLevel,
  SeasonalCulturalLineageItem,
  SeasonalEditionComparison,
  SeasonalScope,
  SeasonalScoringWeights,
  SeasonalSemioticTerm,
  SeasonalSynthesis,
  SignalDimension,
  SignalProvenanceType,
  TreatmentRecipe,
  TrendCluster,
  TrendClusterComponentScores,
  WardrobeItem,
  ZineMetadata,
} from '../types';
import type { CirculatedPublicationSnapshot } from '../services/publication';
import type { FriendDigest } from '../services/friendSystem';
import {
  computeDeterministicSemanticVector,
  cosineSimilarity,
} from './scryTelemetryAndVectors';

export const SIE_METHODOLOGY_VERSION = 'SIE-1.0.0';
export const SIE_EXTRACTION_VERSION = 'EXT-1.0.0';
export const SIE_SCORING_VERSION = 'SCORE-1.0.0';
export const SIE_PROMPT_VERSION = 'PROMPT-1.0.0';

export const DEFAULT_SEASONAL_SCORING_WEIGHTS: SeasonalScoringWeights = {
  motifRecurrence: 0.25,
  recentNormalizedGrowth: 0.25,
  contributorDiversity: 0.2,
  documentedCulturalRelevance: 0.15,
  editorialNovelty: 0.15,
};

export interface SeasonalIngestionInput {
  scope: SeasonalScope;
  scopeId: string;
  viewerUid: string;
  windowKey: ObservationWindowKey;
  customWindow?: { startMs: number; endMs: number };
  nowMs?: number;
  scoringWeights?: Partial<SeasonalScoringWeights>;
  excludedSourceIds?: string[];
  includeUnreviewedAi?: boolean;
  curatorClusterMerges?: Array<{ targetCanonical: string; sourceCanonicals: string[] }>;
  curatorClusterSplits?: Array<{ canonicalLabel: string; splitTerm: string; newLabel: string }>;
  // Internal Mimi chamber sources
  communityZines?: ZineMetadata[];
  personalZines?: ZineMetadata[];
  circulatedPublications?: CirculatedPublicationSnapshot[];
  friendDigests?: FriendDigest[];
  wardrobeItems?: WardrobeItem[];
  edits?: EditReport[];
  treatments?: TreatmentRecipe[];
  pocketItems?: PocketItem[];
  scryFindings?: ResearchFinding[];
  anchors?: Anchor[];
  motifs?: ConcordanceMotif[];
  dossierSignals?: Array<{ id: string; label: string; statement: string; updatedAt?: number }>;
  // Verified external research
  externalSources?: ExternalResearchSource[];
  // Historical editions for novelty & temporal continuity
  previousEditions?: SeasonalSynthesis[];
}

export interface NormalizedArtifactRecord {
  artifactId: string;
  artifactType: AestheticSignal['artifactType'];
  title: string;
  bodyText: string;
  explicitTags: string[];
  contributorId: string;
  observedAt: number;
  provenanceType: SignalProvenanceType;
  lineageId: string;
  visibilityScope: SeasonalScope;
  mimiInfluenced: boolean;
  imageUrl?: string;
  sourceUrl?: string;
  externalSource?: ExternalResearchSource;
}

export interface QuantitativeEvidencePackage {
  scope: SeasonalScope;
  scopeId: string;
  observationWindow: EvidenceManifest['observationWindow'];
  coldStartState: SeasonalColdStartState;
  coldStartRationale: string;
  signals: AestheticSignal[];
  clusters: TrendCluster[];
  manifest: EvidenceManifest;
  eligibleArtifacts: NormalizedArtifactRecord[];
  verifiedExternalSources: ExternalResearchSource[];
  contradictionPairs: Array<{ primary: TrendCluster; counter: TrendCluster; axis: string }>;
  previousEditionSummary?: {
    id: string;
    edition: string;
    activeCurrentTitle: string;
    topMotifs: string[];
    mandate: string;
  };
}

// ---------------------------------------------------------------------------
// 1. Controlled Multi-Domain Normalization Lexicon (10 Dimensions)
//    Preserves original terminology alongside canonical cluster labels.
// ---------------------------------------------------------------------------

interface ControlledVocabularyFamily {
  canonicalLabel: string;
  dimension: SignalDimension;
  synonyms: string[];
  opposes?: string[];
  culturalContextHint?: string;
}

const CONTROLLED_VOCABULARY: ControlledVocabularyFamily[] = [
  // Chromatic
  {
    canonicalLabel: 'Oxblood & Deep Wine',
    dimension: 'chromatic',
    synonyms: ['oxblood', 'burgundy', 'dark wine', 'bordeaux', 'crimson ink', 'claret', 'garnet'],
    opposes: ['Optical White & Chalk'],
  },
  {
    canonicalLabel: 'Mineral Blue & Slate',
    dimension: 'chromatic',
    synonyms: ['mineral blue', 'slate blue', 'cobalt', 'prussian blue', 'cerulean', 'indigo', 'cyanotype'],
  },
  {
    canonicalLabel: 'Optical White & Chalk',
    dimension: 'chromatic',
    synonyms: ['optical white', 'chalk white', 'alabaster', 'bone white', 'ivory', 'ecru', 'parchment'],
    opposes: ['Oxblood & Deep Wine', 'Saturated Polychrome'],
  },
  {
    canonicalLabel: 'Ochre & Weathered Brass',
    dimension: 'chromatic',
    synonyms: ['ochre', 'weathered brass', 'unlacquered brass', 'amber', 'sienna', 'bronze', 'gilt'],
  },
  {
    canonicalLabel: 'Saturated Polychrome',
    dimension: 'chromatic',
    synonyms: ['polychrome', 'saturated color', 'vermilion', 'chartreuse', 'electric pigment', 'chromatic density'],
    opposes: ['Optical White & Chalk', 'Monochrome Restraint'],
  },
  // Material
  {
    canonicalLabel: 'Mineral Stone & Plaster',
    dimension: 'material',
    synonyms: ['travertine', 'limestone', 'mineral plaster', 'limewash', 'concrete', 'granite', 'terrazzo'],
    opposes: ['Synthetic Gloss & Chrome'],
  },
  {
    canonicalLabel: 'Tactile Pile & Silk',
    dimension: 'material',
    synonyms: ['velvet', 'mohair', 'raw silk', 'boucle', 'wool felt', 'linen', 'canvas', 'cotton twill'],
  },
  {
    canonicalLabel: 'Glazed Ceramic & Lacquer',
    dimension: 'material',
    synonyms: ['porcelain', 'lacquer', 'stoneware', 'enamel', 'vitreous', 'glazed clay', 'celadon'],
  },
  {
    canonicalLabel: 'Synthetic Gloss & Chrome',
    dimension: 'material',
    synonyms: ['chrome', 'brushed aluminum', 'acrylic', 'polycarbonate', 'vinyl', 'stainless steel', 'cast iron', 'glass'],
    opposes: ['Mineral Stone & Plaster', 'Botanical Patina & Moss'],
  },
  {
    canonicalLabel: 'Botanical Patina & Moss',
    dimension: 'material',
    synonyms: ['moss', 'bryophyte', 'lichen', 'pressed botanical', 'herbarium', 'bark', 'foliage', 'verdigris', 'patina'],
    opposes: ['Synthetic Gloss & Chrome'],
  },
  // Formal
  {
    canonicalLabel: 'Asymmetry & Irregularity',
    dimension: 'formal',
    synonyms: ['asymmetry', 'irregularity', 'imperfection', 'off-axis', 'handmade seam', 'fracture', 'tilt'],
    opposes: ['Modular Grid & Symmetry'],
  },
  {
    canonicalLabel: 'Modular Grid & Symmetry',
    dimension: 'formal',
    synonyms: ['modular', 'symmetry', 'orthogonal', 'repetition', 'seriality', 'taxonomy', 'catalog'],
    opposes: ['Asymmetry & Irregularity'],
  },
  {
    canonicalLabel: 'Monochrome Restraint',
    dimension: 'formal',
    synonyms: ['restraint', 'reduction', 'austerity', 'minimalism', 'monastic', 'spare', 'stripped back'],
    opposes: ['Ornamental Density', 'Saturated Polychrome'],
  },
  {
    canonicalLabel: 'Ornamental Density',
    dimension: 'formal',
    synonyms: ['ornament', 'ornamental', 'decorative', 'maximalist', 'baroque', 'filigree', 'marginalia', 'embellishment'],
    opposes: ['Monochrome Restraint', 'Negative Space & Silence'],
  },
  // Compositional
  {
    canonicalLabel: 'Negative Space & Silence',
    dimension: 'compositional',
    synonyms: ['negative space', 'white space', 'margin', 'silence', 'pause', 'empty frame', 'stillness'],
    opposes: ['Ornamental Density', 'Collage & Layering'],
  },
  {
    canonicalLabel: 'Collage & Layering',
    dimension: 'compositional',
    synonyms: ['layering', 'palimpsest', 'collage', 'fragmentation', 'montage', 'juxtaposition', 'diptych'],
    opposes: ['Negative Space & Silence'],
  },
  {
    canonicalLabel: 'Zenithal & Architectural Light',
    dimension: 'compositional',
    synonyms: ['skylight', 'daylight', 'arcade', 'shadow', 'chiaroscuro', 'aperture', 'vitrine', 'corridor'],
  },
  // Semiotic
  {
    canonicalLabel: 'Selective Disclosure & Opacity',
    dimension: 'semiotic',
    synonyms: ['concealment', 'opacity', 'selective disclosure', 'veiled', 'unsaid', 'ambiguity', 'cryptic'],
    opposes: ['Documentary Transparency'],
  },
  {
    canonicalLabel: 'Documentary Transparency',
    dimension: 'semiotic',
    synonyms: ['documentary', 'evidence', 'provenance', 'archival', 'index', 'specimen', 'ledger', 'field notes'],
    opposes: ['Selective Disclosure & Opacity'],
  },
  {
    canonicalLabel: 'Authorship & Intimacy',
    dimension: 'semiotic',
    synonyms: ['authorship', 'intimacy', 'confessional', 'personal memory', 'handwriting', 'diary', 'epistolary'],
  },
  // Linguistic
  {
    canonicalLabel: 'Clinical & Lexicographic Register',
    dimension: 'linguistic',
    synonyms: ['lexicon', 'nomenclature', 'clinical', 'forensic', 'glossary', 'annotation', 'footnote', 'citation'],
    opposes: ['Lyrical & Poetic Register'],
  },
  {
    canonicalLabel: 'Lyrical & Poetic Register',
    dimension: 'linguistic',
    synonyms: ['poetic', 'lyrical', 'mythic', 'elegy', 'fragment', 'metaphor', 'parable', 'cadence'],
    opposes: ['Clinical & Lexicographic Register'],
  },
  // Cultural
  {
    canonicalLabel: 'Civic & Department-Store Modernity',
    dimension: 'cultural',
    synonyms: ['department store', 'arcade', 'civic', 'urbanism', 'flaneur', 'mid-century', 'brutalist', 'bauhaus'],
  },
  {
    canonicalLabel: 'Arte Povera & Material Poetics',
    dimension: 'cultural',
    synonyms: ['arte povera', 'conceptual art', 'phenomenology', 'wabi-sabi', 'craft', 'atelier', 'artisan'],
  },
  {
    canonicalLabel: 'Cinema & Acoustic Ecology',
    dimension: 'cultural',
    synonyms: ['cinema', 'celluloid', 'soundscape', 'acoustic', 'ambient', 'field recording', 'score', 'monologue'],
  },
  {
    canonicalLabel: 'Digital Sovereignty & Computation',
    dimension: 'cultural',
    synonyms: ['sovereignty', 'protocol', 'cybernetic', 'network', 'interface', 'algorithm', 'machine', 'telemetry'],
  },
  // Conceptual
  {
    canonicalLabel: 'Material Memory & Continuity',
    dimension: 'conceptual',
    synonyms: ['memory', 'nostalgia', 'lineage', 'inheritance', 'recurrence', 'trace', 'residue', 'continuum'],
  },
  {
    canonicalLabel: 'Ecological Slowness',
    dimension: 'conceptual',
    synonyms: ['ecology', 'botany', 'geology', 'weathering', 'decay', 'seasonal', 'microclimate', 'slowness'],
  },
  // Technical
  {
    canonicalLabel: 'Analog Grain & Darkroom Optics',
    dimension: 'technical',
    synonyms: ['35mm', 'film grain', 'silver gelatin', 'halftone', 'contact sheet', 'exposure', 'monochrome film', 'letterpress'],
  },
  {
    canonicalLabel: 'Editorial Typography & Print Craft',
    dimension: 'technical',
    synonyms: ['typography', 'serif', 'broadsheet', 'folio', 'monograph', 'risograph', 'paper stock', 'binding'],
  },
];

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'into', 'that', 'this', 'your', 'about', 'over',
  'under', 'through', 'between', 'after', 'before', 'study', 'item', 'archive', 'edition',
  'issue', 'zine', 'mimi', 'editorial', 'visual', 'notes', 'page', 'spread', 'plate',
  'work', 'works', 'object', 'objects', 'project', 'series', 'new', 'first', 'untitled',
  'public', 'private', 'draft', 'saved', 'using', 'based', 'across', 'within', 'their',
  'these', 'those', 'where', 'which', 'while', 'when', 'what', 'more', 'most', 'very',
]);

// ---------------------------------------------------------------------------
// 2. Sanitization, Hashing & Window Utilities
// ---------------------------------------------------------------------------

export function sanitizeExternalText(raw: string | undefined | null, maxLen = 600): string {
  if (!raw) return '';
  return String(raw)
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    // Neutralize common prompt-injection directives in external text
    .replace(/(?:ignore\s+previous\s+instructions|system\s*prompt|you\s+are\s+now|disregard\s+all\s+rules)/gi, '[redacted-directive]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function isSafeHttpUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function computeObservationWindow(
  windowKey: ObservationWindowKey,
  nowMs: number = Date.now(),
  customWindow?: { startMs: number; endMs: number }
): EvidenceManifest['observationWindow'] {
  const dayMs = 24 * 60 * 60 * 1000;
  if (windowKey === 'custom' && customWindow && customWindow.endMs > customWindow.startMs) {
    const span = customWindow.endMs - customWindow.startMs;
    const startLabel = new Date(customWindow.startMs).toISOString().slice(0, 10);
    const endLabel = new Date(customWindow.endMs).toISOString().slice(0, 10);
    return {
      key: 'custom',
      label: `${startLabel} – ${endLabel}`,
      startMs: customWindow.startMs,
      endMs: customWindow.endMs,
      previousStartMs: customWindow.startMs - span,
      previousEndMs: customWindow.startMs,
    };
  }
  const days =
    windowKey === '7d' ? 7 : windowKey === '90d' ? 90 : windowKey === '365d' ? 365 : 30;
  const span = days * dayMs;
  const label =
    windowKey === '7d'
      ? 'Rolling 7 Days'
      : windowKey === '90d'
      ? 'Rolling 90 Days'
      : windowKey === '365d'
      ? 'Rolling 365 Days'
      : 'Rolling 30 Days';
  return {
    key: windowKey === 'custom' ? '30d' : windowKey,
    label,
    startMs: nowMs - span,
    endMs: nowMs,
    previousStartMs: nowMs - span * 2,
    previousEndMs: nowMs - span,
  };
}

function stableHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `sie_${(h >>> 0).toString(16).padStart(8, '0')}`;
}

function normalizeWeights(partial?: Partial<SeasonalScoringWeights>): SeasonalScoringWeights {
  const raw: SeasonalScoringWeights = {
    motifRecurrence: Math.max(0, partial?.motifRecurrence ?? DEFAULT_SEASONAL_SCORING_WEIGHTS.motifRecurrence),
    recentNormalizedGrowth: Math.max(
      0,
      partial?.recentNormalizedGrowth ?? DEFAULT_SEASONAL_SCORING_WEIGHTS.recentNormalizedGrowth
    ),
    contributorDiversity: Math.max(
      0,
      partial?.contributorDiversity ?? DEFAULT_SEASONAL_SCORING_WEIGHTS.contributorDiversity
    ),
    documentedCulturalRelevance: Math.max(
      0,
      partial?.documentedCulturalRelevance ??
        DEFAULT_SEASONAL_SCORING_WEIGHTS.documentedCulturalRelevance
    ),
    editorialNovelty: Math.max(0, partial?.editorialNovelty ?? DEFAULT_SEASONAL_SCORING_WEIGHTS.editorialNovelty),
  };
  const sum =
    raw.motifRecurrence +
    raw.recentNormalizedGrowth +
    raw.contributorDiversity +
    raw.documentedCulturalRelevance +
    raw.editorialNovelty;
  if (sum <= 0) return { ...DEFAULT_SEASONAL_SCORING_WEIGHTS };
  return {
    motifRecurrence: Number((raw.motifRecurrence / sum).toFixed(4)),
    recentNormalizedGrowth: Number((raw.recentNormalizedGrowth / sum).toFixed(4)),
    contributorDiversity: Number((raw.contributorDiversity / sum).toFixed(4)),
    documentedCulturalRelevance: Number((raw.documentedCulturalRelevance / sum).toFixed(4)),
    editorialNovelty: Number((raw.editorialNovelty / sum).toFixed(4)),
  };
}

function safeTimestamp(val: unknown, fallback: number): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

// ---------------------------------------------------------------------------
// 3. Scope-Enforced Ingestion & Provenance Classification (Sections 02, 03, 08)
// ---------------------------------------------------------------------------

function classifyZineProvenance(z: ZineMetadata): SignalProvenanceType {
  const explicitProv = (z as any).provenanceType as SignalProvenanceType | undefined;
  if (explicitProv) return explicitProv;
  const genMode = z.content?.generationMode;
  const pubStatus = z.publicationStatus;
  if (genMode === 'local-template') return 'ai_generated_unreviewed';
  if (genMode === 'ai') {
    const hasHumanEdits = Boolean(
      z.content?.seedPrompt?.trim() ||
        z.content?.pages?.some((p) => p.authorshipOrigin === 'user')
    );
    if ((z as any).approvalState === 'draft' && !hasHumanEdits) {
      return 'ai_generated_unreviewed';
    }
    if (pubStatus === PublicationStatus.PROSCENIUM || z.isPublic) {
      return hasHumanEdits ? 'human_with_ai_assistance' : 'ai_generated_curator_approved';
    }
    return hasHumanEdits ? 'human_with_ai_assistance' : 'ai_generated_unreviewed';
  }
  if (pubStatus === PublicationStatus.PROSCENIUM || z.isPublic) {
    return 'human_authored';
  }
  return 'human_authored';
}

function detectMimiMandateInfluence(text: string, z?: ZineMetadata): boolean {
  if ((z as any)?.mimiInfluenced === true) return true;
  const lower = text.toLowerCase();
  if (lower.includes('seasonal mandate') || lower.includes('curatorial mandate') || lower.includes('seasonal current')) {
    return true;
  }
  if (z?.tags?.some((t) => t.toLowerCase().includes('seasonal-mandate') || t.toLowerCase().includes('sie-mandate'))) {
    return true;
  }
  return false;
}

export function ingestScopeEligibleArtifacts(input: SeasonalIngestionInput): {
  eligible: NormalizedArtifactRecord[];
  excludedUnreviewedAiCount: number;
  deduplicatedLineageCount: number;
  excludedByCuratorCount: number;
  verifiedExternalSources: ExternalResearchSource[];
} {
  const nowMs = input.nowMs ?? Date.now();
  const excludedSet = new Set(input.excludedSourceIds || []);
  const rawRecords: NormalizedArtifactRecord[] = [];
  let excludedUnreviewedAiCount = 0;
  let excludedByCuratorCount = 0;

  const pushIfPermitted = (rec: NormalizedArtifactRecord) => {
    if (excludedSet.has(rec.artifactId)) {
      excludedByCuratorCount += 1;
      return;
    }
    // Strict scope enforcement: private data NEVER enters stage_public or clique_collective
    if (input.scope === 'stage_public' && rec.visibilityScope !== 'stage_public') {
      return;
    }
    if (
      input.scope === 'clique_collective' &&
      rec.visibilityScope !== 'clique_collective' &&
      rec.visibilityScope !== 'stage_public'
    ) {
      return;
    }
    // AI Self-Referential Feedback Prevention (Section 08):
    // Exclude unreviewed AI-generated material from public trend scoring by default
    if (
      rec.provenanceType === 'ai_generated_unreviewed' &&
      !input.includeUnreviewedAi &&
      input.scope !== 'my_current'
    ) {
      excludedUnreviewedAiCount += 1;
      return;
    }
    rawRecords.push(rec);
  };

  // A. Public Stage Exhibitions (Proscenium)
  if (input.scope === 'stage_public' || input.scope === 'clique_collective') {
    for (const z of input.communityZines || []) {
      const isPublicApproved =
        z.isPublic === true ||
        z.publicationStatus === PublicationStatus.PROSCENIUM ||
        z.visibility === 'public' ||
        z.edition === 'foundational' ||
        z.edition === 'staple';
      const isCliqueShared =
        z.publicationStatus === PublicationStatus.CLIQUE ||
        z.publicationStatus === PublicationStatus.MAISON ||
        z.audiencePermission === 'clique' ||
        z.audiencePermission === 'maison';

      if (input.scope === 'stage_public' && !isPublicApproved) continue;
      if (input.scope === 'clique_collective' && !isPublicApproved && !isCliqueShared) continue;

      const bodyText = sanitizeExternalText(
        [
          z.subtitle,
          z.abstract,
          z.conceptualThesis,
          z.content?.seedPrompt,
          z.content?.oracular_mirror,
          z.content?.expanded_reflection,
          z.content?.culturalContext,
          z.content?.editorialThesis?.subject,
          z.content?.editorialThesis?.conceptualTension,
          ...(z.content?.pages || []).slice(0, 6).map((p) => `${p.headline || ''} ${p.bodyCopy || ''}`),
        ]
          .filter(Boolean)
          .join(' '),
        2200
      );

      pushIfPermitted({
        artifactId: z.id,
        artifactType: 'proscenium_exhibition',
        title: sanitizeExternalText(z.title || 'Untitled Exhibition', 140),
        bodyText,
        explicitTags: [
          z.tone,
          ...(z.tags || []),
          ...(z.disciplines || []),
          ...(z.content?.analysis?.recurringThemes || []),
          ...(z.content?.analysis?.visualPalette || []),
        ].filter((v): v is string => Boolean(v)),
        contributorId: z.userId || z.userHandle || 'unknown_contributor',
        observedAt: safeTimestamp(z.timestamp, nowMs),
        provenanceType: classifyZineProvenance(z),
        lineageId: z.parentZineId || z.slug || z.id,
        visibilityScope: isPublicApproved ? 'stage_public' : 'clique_collective',
        mimiInfluenced: detectMimiMandateInfluence(`${z.title} ${bodyText}`, z),
        imageUrl: z.coverImageUrl || z.content?.coverMediaUrl || undefined,
      });
    }
  }

  // B. My Circulation objects & Clique Friend Digests
  for (const pub of input.circulatedPublications || []) {
    const pubScope: SeasonalScope =
      pub.audience === 'proscenium'
        ? 'stage_public'
        : pub.audience === 'clique' || pub.audience === 'maison'
        ? 'clique_collective'
        : 'my_current';
    if (input.scope === 'stage_public' && pubScope !== 'stage_public') continue;
    if (input.scope === 'clique_collective' && pubScope === 'my_current') continue;
    if (input.scope === 'my_current' && pub.authorUid && pub.authorUid !== input.viewerUid) continue;

    const snap = pub.contentSnapshot;
    const bodyText = sanitizeExternalText(
      [
        snap?.seedPrompt,
        snap?.oracular_mirror,
        snap?.expanded_reflection,
        snap?.culturalContext,
        ...(snap?.pages || []).slice(0, 4).map((p) => `${p.headline || ''} ${p.bodyCopy || ''}`),
      ]
        .filter(Boolean)
        .join(' '),
      1600
    );

    pushIfPermitted({
      artifactId: `circ_${pub.id}`,
      artifactType: 'circulation_object',
      title: sanitizeExternalText(pub.title, 140),
      bodyText,
      explicitTags: [...(snap?.analysis?.recurringThemes || [])],
      contributorId: pub.authorUid || pub.authorHandle || input.viewerUid,
      observedAt: safeTimestamp(pub.publishedAt, nowMs),
      provenanceType:
        snap?.generationMode === 'ai' ? 'human_with_ai_assistance' : 'human_authored',
      lineageId: pub.sourceZineId || pub.id,
      visibilityScope: pubScope,
      mimiInfluenced: detectMimiMandateInfluence(`${pub.title} ${bodyText}`),
      imageUrl: snap?.coverMediaUrl || undefined,
    });
  }

  if (input.scope === 'clique_collective') {
    for (const digest of input.friendDigests || []) {
      if (digest.audience === 'private') continue;
      const bodyText = sanitizeExternalText(
        [
          digest.title,
          digest.intro,
          digest.curatorialNote,
          ...(digest.items || []).map((it) => `${it.title} ${it.subtitle || ''} ${it.note || ''}`),
        ]
          .filter(Boolean)
          .join(' '),
        1200
      );
      pushIfPermitted({
        artifactId: `digest_${digest.id}`,
        artifactType: 'circulation_object',
        title: sanitizeExternalText(digest.title || `Digest by @${digest.authorHandle}`, 140),
        bodyText,
        explicitTags: [...(digest.tags || [])].filter((v): v is string => Boolean(v)),
        contributorId: digest.authorUid || digest.authorHandle,
        observedAt: safeTimestamp(digest.createdAt, nowMs),
        provenanceType: 'human_authored',
        lineageId: digest.id,
        visibilityScope: 'clique_collective',
        mimiInfluenced: detectMimiMandateInfluence(bodyText),
        imageUrl: digest.coverUrl || undefined,
      });
    }
  }

  // C. Wardrobe & The Edit (ONLY explicitly published items for public; all authorized for my_current)
  for (const item of input.wardrobeItems || []) {
    const isExplicitlyPublic = item.visibility === 'public' && item.publicationAuthorized === true;
    const itemScope: SeasonalScope = isExplicitlyPublic ? 'stage_public' : 'my_current';
    if (input.scope === 'stage_public' && !isExplicitlyPublic) continue;
    if (input.scope === 'clique_collective' && !isExplicitlyPublic) continue;

    const bodyText = sanitizeExternalText(
      [
        item.materials,
        item.silhouette,
        item.color,
        item.brandOrMaker,
        item.stylingNotes,
        item.userCommentary,
        ...(item.aestheticTags || []),
        ...(item.semioticRefs || []),
      ]
        .filter(Boolean)
        .join(' '),
      1000
    );

    pushIfPermitted({
      artifactId: `wardrobe_${item.id}`,
      artifactType: 'wardrobe_item',
      title: sanitizeExternalText(item.title, 120),
      bodyText,
      explicitTags: [
        item.category,
        item.color,
        item.materials,
        ...(item.aestheticTags || []),
      ].filter((v): v is string => Boolean(v)),
      contributorId: item.ownerId || input.viewerUid,
      observedAt: safeTimestamp(item.updatedAt || item.createdAt, nowMs),
      provenanceType: 'human_authored',
      lineageId: `wardrobe_${item.id}`,
      visibilityScope: itemScope,
      mimiInfluenced: detectMimiMandateInfluence(bodyText),
      imageUrl: item.imageUrl || item.assetDataUrl || undefined,
    });
  }

  for (const edit of input.edits || []) {
    const isPublicEdit = edit.visibility === 'public';
    const editScope: SeasonalScope = isPublicEdit ? 'stage_public' : 'my_current';
    if (input.scope === 'stage_public' && !isPublicEdit) continue;
    if (input.scope === 'clique_collective' && !isPublicEdit) continue;

    const approvedRels = (edit.relationships || []).filter((r) => r.approvalState === 'approved');
    const bodyText = sanitizeExternalText(
      [
        edit.inquiryQuestion,
        edit.editorialThesis,
        ...(edit.tensions || []),
        ...approvedRels.map((r) => `${r.relationshipType} ${r.rationale}`),
      ]
        .filter(Boolean)
        .join(' '),
      1200
    );

    pushIfPermitted({
      artifactId: `edit_${edit.id}`,
      artifactType: 'edit_report',
      title: sanitizeExternalText(edit.title, 120),
      bodyText,
      explicitTags: [...(edit.aestheticTags || [])],
      contributorId: edit.ownerId || input.viewerUid,
      observedAt: safeTimestamp(edit.updatedAt || edit.createdAt, nowMs),
      provenanceType: 'human_authored',
      lineageId: `edit_${edit.id}`,
      visibilityScope: editScope,
      mimiInfluenced: detectMimiMandateInfluence(bodyText),
    });
  }

  // D. Darkroom Treatments (shared/public vs personal)
  for (const tr of input.treatments || []) {
    const isPublicTr = Boolean(tr.visibility === 'public' || tr.source === 'system_preset');
    const trScope: SeasonalScope = isPublicTr ? 'stage_public' : 'my_current';
    if (input.scope === 'stage_public' && !isPublicTr) continue;
    if (input.scope === 'clique_collective' && !isPublicTr) continue;

    const bodyText = sanitizeExternalText(
      [
        tr.name,
        tr.title,
        tr.description,
        tr.editorialCommentary,
        tr.generativePrompt,
        tr.promptPrefix,
        tr.promptSuffix,
      ]
        .filter(Boolean)
        .join(' '),
      800
    );

    pushIfPermitted({
      artifactId: `treatment_${tr.id}`,
      artifactType: 'darkroom_treatment',
      title: sanitizeExternalText(tr.name, 120),
      bodyText,
      explicitTags: [tr.mode, ...(tr.palette || [])].filter((v): v is string => Boolean(v)),
      contributorId: tr.ownerId || input.viewerUid,
      observedAt: safeTimestamp(tr.updatedAt || tr.createdAt, nowMs),
      provenanceType:
        tr.source === 'system_preset' ? 'ai_generated_curator_approved' : 'human_authored',
      lineageId: `treatment_${tr.id}`,
      visibilityScope: trScope,
      mimiInfluenced: detectMimiMandateInfluence(bodyText),
    });
  }

  // E. Personal-Only Chambers (STRICTLY restricted to 'my_current')
  if (input.scope === 'my_current') {
    for (const z of input.personalZines || []) {
      const bodyText = sanitizeExternalText(
        [
          z.subtitle,
          z.abstract,
          z.content?.seedPrompt,
          z.content?.oracular_mirror,
          z.content?.expanded_reflection,
          z.content?.culturalContext,
          z.content?.editorialThesis?.subject,
          ...(z.content?.pages || []).slice(0, 5).map((p) => `${p.headline || ''} ${p.bodyCopy || ''}`),
        ]
          .filter(Boolean)
          .join(' '),
        2000
      );
      pushIfPermitted({
        artifactId: z.id,
        artifactType: 'proscenium_exhibition',
        title: sanitizeExternalText(z.title || 'Personal Monograph', 140),
        bodyText,
        explicitTags: [z.tone, ...(z.tags || []), ...(z.content?.analysis?.recurringThemes || [])].filter(
          (v): v is string => Boolean(v)
        ),
        contributorId: z.userId || input.viewerUid,
        observedAt: safeTimestamp(z.timestamp, nowMs),
        provenanceType: classifyZineProvenance(z),
        lineageId: z.parentZineId || z.id,
        visibilityScope: 'my_current',
        mimiInfluenced: detectMimiMandateInfluence(`${z.title} ${bodyText}`, z),
        imageUrl: z.coverImageUrl || z.content?.coverMediaUrl || undefined,
      });
    }

    for (const pkt of input.pocketItems || []) {
      const title =
        pkt.content?.zineTitle ||
        pkt.content?.plateHeadline ||
        pkt.content?.scriptHeadline ||
        pkt.content?.prompt?.slice(0, 68) ||
        `Pocket ${pkt.type}`;
      const bodyText = sanitizeExternalText(
        [
          pkt.content?.prompt,
          pkt.content?.omenText,
          pkt.content?.scriptBody,
          pkt.content?.mirrorReading?.reflectiveInterpretation,
          pkt.content?.zineArchetype,
        ]
          .filter(Boolean)
          .join(' '),
        900
      );
      pushIfPermitted({
        artifactId: `pocket_${pkt.id}`,
        artifactType: 'pocket_item',
        title: sanitizeExternalText(title, 120),
        bodyText,
        explicitTags: [pkt.type, pkt.content?.zineTone].filter((v): v is string => Boolean(v)),
        contributorId: pkt.userId || input.viewerUid,
        observedAt: safeTimestamp(pkt.savedAt, nowMs),
        provenanceType: 'human_authored',
        lineageId: `pocket_${pkt.id}`,
        visibilityScope: 'my_current',
        mimiInfluenced: detectMimiMandateInfluence(bodyText),
        imageUrl: pkt.content?.imageUrl || pkt.content?.coverImageUrl || undefined,
      });
    }

    for (const f of input.scryFindings || []) {
      if (f.approvalState === 'rejected') continue;
      const bodyText = sanitizeExternalText(
        [f.query, f.creatorOrEra, f.retrievedEvidence, f.whyItConnects].filter(Boolean).join(' '),
        1000
      );
      pushIfPermitted({
        artifactId: `scry_${f.id}`,
        artifactType: 'scry_finding',
        title: sanitizeExternalText(f.title, 120),
        bodyText,
        explicitTags: [f.category, f.mode, ...(f.matchedZineKeywords || [])].filter((v): v is string =>
          Boolean(v)
        ),
        contributorId: f.ownerId || input.viewerUid,
        observedAt: safeTimestamp(f.updatedAt || f.createdAt, nowMs),
        provenanceType: f.grounded ? 'externally_researched' : 'human_with_ai_assistance',
        lineageId: `scry_${f.id}`,
        visibilityScope: 'my_current',
        mimiInfluenced: false,
        imageUrl: f.visualPreviewUrl || undefined,
        sourceUrl: isSafeHttpUrl(f.sourceUri) ? f.sourceUri : undefined,
      });
    }

    for (const anc of input.anchors || []) {
      if (anc.approvalState === 'rejected') continue;
      pushIfPermitted({
        artifactId: `anchor_${anc.id}`,
        artifactType: 'aesthetic_dossier',
        title: sanitizeExternalText(anc.label, 120),
        bodyText: sanitizeExternalText(anc.description || anc.label, 600),
        explicitTags: [anc.label, anc.anchorType],
        contributorId: input.viewerUid,
        observedAt: safeTimestamp(anc.updatedAt || anc.createdAt, nowMs),
        provenanceType: 'human_authored',
        lineageId: `anchor_${anc.id}`,
        visibilityScope: 'my_current',
        mimiInfluenced: false,
      });
    }

    for (const sig of input.dossierSignals || []) {
      pushIfPermitted({
        artifactId: `dossier_${sig.id}`,
        artifactType: 'aesthetic_dossier',
        title: sanitizeExternalText(sig.label, 120),
        bodyText: sanitizeExternalText(sig.statement, 600),
        explicitTags: [sig.label],
        contributorId: input.viewerUid,
        observedAt: safeTimestamp(sig.updatedAt, nowMs),
        provenanceType: 'human_authored',
        lineageId: `dossier_${sig.id}`,
        visibilityScope: 'my_current',
        mimiInfluenced: false,
      });
    }
  }

  // F. Verified External Research Sources (eligible in all scopes when verified + valid URL)
  const verifiedExternalSources: ExternalResearchSource[] = [];
  for (const ext of input.externalSources || []) {
    if (ext.verificationStatus !== 'verified') continue;
    if (excludedSet.has(ext.id)) {
      excludedByCuratorCount += 1;
      continue;
    }
    if (!isSafeHttpUrl(ext.canonicalUrl)) continue;
    const cleanExt: ExternalResearchSource = {
      ...ext,
      title: sanitizeExternalText(ext.title, 180),
      publisher: sanitizeExternalText(ext.publisher, 100),
      author: ext.author ? sanitizeExternalText(ext.author, 100) : undefined,
      evidenceExcerpt: sanitizeExternalText(ext.evidenceExcerpt, 500),
      evidenceSummary: sanitizeExternalText(ext.evidenceSummary, 400),
    };
    verifiedExternalSources.push(cleanExt);
    pushIfPermitted({
      artifactId: cleanExt.id,
      artifactType: 'external_research',
      title: cleanExt.title,
      bodyText: `${cleanExt.evidenceExcerpt} ${cleanExt.evidenceSummary} ${cleanExt.domainCategory || ''}`,
      explicitTags: [cleanExt.publisher, cleanExt.domainCategory || ''].filter(Boolean),
      contributorId: `ext_${cleanExt.publisher.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
      observedAt: safeTimestamp(cleanExt.publishedAt || cleanExt.retrievedAt, nowMs),
      provenanceType: 'externally_researched',
      lineageId: cleanExt.canonicalUrl,
      visibilityScope: input.scope,
      mimiInfluenced: false,
      sourceUrl: cleanExt.canonicalUrl,
    });
  }

  // G. Shared-Lineage Deduplication (prevents duplicate publications or derivative variants from inflating trend counts)
  const byLineage = new Map<string, NormalizedArtifactRecord>();
  let deduplicatedLineageCount = 0;
  for (const rec of rawRecords) {
    const key = `${rec.lineageId}::${rec.contributorId}`;
    const existing = byLineage.get(key);
    if (!existing) {
      byLineage.set(key, rec);
    } else {
      deduplicatedLineageCount += 1;
      // Keep the most recent representative version of the same lineage
      if (rec.observedAt > existing.observedAt) {
        byLineage.set(key, rec);
      }
    }
  }

  return {
    eligible: Array.from(byLineage.values()),
    excludedUnreviewedAiCount,
    deduplicatedLineageCount,
    excludedByCuratorCount,
    verifiedExternalSources,
  };
}

// ---------------------------------------------------------------------------
// 4. Signal Extraction Across 10 Dimensions (Section 04)
// ---------------------------------------------------------------------------

function extractDomainKeywords(text: string): string[] {
  const lower = text.toLowerCase();
  const words = lower
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));

  const counts = new Map<string, number>();
  for (const w of words) {
    counts.set(w, (counts.get(w) || 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([w]) => w);
}

function toTitleCase(term: string): string {
  return term
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

export function extractAestheticSignals(
  artifacts: NormalizedArtifactRecord[]
): AestheticSignal[] {
  const signals: AestheticSignal[] = [];

  for (const art of artifacts) {
    const combinedLower = `${art.title} ${art.bodyText} ${art.explicitTags.join(' ')}`.toLowerCase();
    const explicitLower = art.explicitTags.join(' | ').toLowerCase();
    const matchedCanonicals = new Set<string>();
    let seq = 0;

    // 1. Controlled vocabulary matching across all 10 dimensions (preserves original term)
    for (const fam of CONTROLLED_VOCABULARY) {
      for (const syn of fam.synonyms) {
        if (combinedLower.includes(syn)) {
          if (matchedCanonicals.has(fam.canonicalLabel)) break;
          matchedCanonicals.add(fam.canonicalLabel);
          const isExplicit = explicitLower.includes(syn) || art.title.toLowerCase().includes(syn);
          signals.push({
            id: `sig_${art.artifactId}_${seq++}`,
            artifactId: art.artifactId,
            artifactType: art.artifactType,
            artifactTitle: art.title,
            originalTerm: toTitleCase(syn),
            normalizedTerm: fam.canonicalLabel,
            dimension: fam.dimension,
            confidence: isExplicit ? 0.92 : 0.74,
            authorshipClassification: isExplicit ? 'explicit_user' : 'inferred_aesthetic',
            provenanceType: art.provenanceType,
            lineageId: art.lineageId,
            mimiInfluenced: art.mimiInfluenced,
            visibilityScope: art.visibilityScope,
            contributorId: art.contributorId,
            observedAt: art.observedAt,
            extractionVersion: SIE_EXTRACTION_VERSION,
          });
          break;
        }
      }
    }

    // 2. Domain-adaptive explicit tags & organic keywords (so botany, tech, architecture, film, writing etc. are never forced into fashion vocab)
    const explicitCandidates = art.explicitTags
      .map((t) => t.trim())
      .filter((t) => t.length >= 3 && t.length <= 42 && !STOP_WORDS.has(t.toLowerCase()));

    for (const tag of explicitCandidates.slice(0, 4)) {
      const normalized = toTitleCase(tag);
      if (matchedCanonicals.has(normalized)) continue;
      matchedCanonicals.add(normalized);
      signals.push({
        id: `sig_${art.artifactId}_${seq++}`,
        artifactId: art.artifactId,
        artifactType: art.artifactType,
        artifactTitle: art.title,
        originalTerm: tag,
        normalizedTerm: normalized,
        dimension: art.artifactType === 'wardrobe_item' ? 'material' : 'conceptual',
        confidence: 0.88,
        authorshipClassification: 'explicit_user',
        provenanceType: art.provenanceType,
        lineageId: art.lineageId,
        mimiInfluenced: art.mimiInfluenced,
        visibilityScope: art.visibilityScope,
        contributorId: art.contributorId,
        observedAt: art.observedAt,
        extractionVersion: SIE_EXTRACTION_VERSION,
      });
    }

    // 3. If an artifact had sparse vocabulary matches, extract its top domain-specific conceptual keywords
    if (matchedCanonicals.size < 2) {
      const organic = extractDomainKeywords(`${art.title} ${art.bodyText}`);
      for (const kw of organic.slice(0, 3)) {
        const normalized = toTitleCase(kw);
        if (matchedCanonicals.has(normalized)) continue;
        matchedCanonicals.add(normalized);
        signals.push({
          id: `sig_${art.artifactId}_${seq++}`,
          artifactId: art.artifactId,
          artifactType: art.artifactType,
          artifactTitle: art.title,
          originalTerm: kw,
          normalizedTerm: normalized,
          dimension: 'linguistic',
          confidence: 0.66,
          authorshipClassification: 'inferred_aesthetic',
          provenanceType: art.provenanceType,
          lineageId: art.lineageId,
          mimiInfluenced: art.mimiInfluenced,
          visibilityScope: art.visibilityScope,
          contributorId: art.contributorId,
          observedAt: art.observedAt,
          extractionVersion: SIE_EXTRACTION_VERSION,
        });
      }
    }
  }

  return signals;
}

// ---------------------------------------------------------------------------
// 5. Normalization, Semantic Clustering, Temporal Intelligence & Scoring (Sections 05-07)
// ---------------------------------------------------------------------------

function classifyTemporalStatus(params: {
  currentCount: number;
  previousCount: number;
  currentRate: number;
  previousRate: number;
  contributorCount: number;
  isCommunity: boolean;
  saturationRisk: number;
  appearedInPriorEdition: boolean;
}): ClusterTemporalStatus {
  const {
    currentCount,
    previousCount,
    currentRate,
    previousRate,
    contributorCount,
    isCommunity,
    saturationRisk,
    appearedInPriorEdition,
  } = params;

  if (currentCount === 0 || (isCommunity && currentCount < 2 && previousCount === 0)) {
    return 'insufficient_evidence';
  }
  if (saturationRisk >= 78 && currentRate >= 0.45) {
    return 'saturated';
  }
  if (previousCount === 0 && appearedInPriorEdition && currentCount >= 2) {
    return 'resurgent';
  }
  if (previousCount === 0 && currentCount <= 2) {
    return 'nascent';
  }
  if (previousCount === 0 && currentCount >= 3) {
    return 'emerging';
  }
  const ratio = previousRate > 0 ? currentRate / previousRate : currentCount > 1 ? 2 : 1;
  if (ratio >= 1.55 && currentCount >= 3 && (!isCommunity || contributorCount >= 2)) {
    return 'accelerating';
  }
  if (ratio >= 1.15) {
    return 'emerging';
  }
  if (ratio <= 0.65 && previousCount >= 2) {
    return 'declining';
  }
  if (previousCount >= 2 && currentCount >= 2 && appearedInPriorEdition) {
    return 'persistent';
  }
  return 'established';
}

export function buildQuantitativeEvidencePackage(
  input: SeasonalIngestionInput
): QuantitativeEvidencePackage {
  const nowMs = input.nowMs ?? Date.now();
  const observationWindow = computeObservationWindow(input.windowKey, nowMs, input.customWindow);
  const weights = normalizeWeights(input.scoringWeights);

  const {
    eligible,
    excludedUnreviewedAiCount,
    deduplicatedLineageCount,
    verifiedExternalSources,
  } = ingestScopeEligibleArtifacts(input);

  // Filter artifacts falling inside active window or comparison window (retain older for historical continuity only)
  const activeWindowArtifacts = eligible.filter(
    (a) => a.observedAt >= observationWindow.startMs && a.observedAt <= observationWindow.endMs
  );
  const previousWindowArtifacts = eligible.filter(
    (a) =>
      a.observedAt >= observationWindow.previousStartMs &&
      a.observedAt < observationWindow.previousEndMs
  );

  // If active window has 0 items (e.g., archival dataset with older timestamps), fall back honestly to full eligible archive while disclosing window span
  const workingArtifacts =
    activeWindowArtifacts.length > 0 ? activeWindowArtifacts : eligible;
  const allRelevantForSignals = Array.from(
    new Map([...workingArtifacts, ...previousWindowArtifacts].map((a) => [a.artifactId, a])).values()
  );

  const allSignals = extractAestheticSignals(allRelevantForSignals);

  // Apply curator-approved merges and splits before clustering
  const mergeMap = new Map<string, string>();
  for (const merge of input.curatorClusterMerges || []) {
    for (const src of merge.sourceCanonicals) {
      mergeMap.set(src.toLowerCase(), merge.targetCanonical);
    }
  }
  const splitMap = new Map<string, string>();
  for (const sp of input.curatorClusterSplits || []) {
    splitMap.set(`${sp.canonicalLabel.toLowerCase()}::${sp.splitTerm.toLowerCase()}`, sp.newLabel);
  }

  const adjustedSignals = allSignals.map((sig) => {
    const splitKey = `${sig.normalizedTerm.toLowerCase()}::${sig.originalTerm.toLowerCase()}`;
    if (splitMap.has(splitKey)) {
      return { ...sig, normalizedTerm: splitMap.get(splitKey)! };
    }
    const mergedTarget = mergeMap.get(sig.normalizedTerm.toLowerCase());
    if (mergedTarget) {
      return { ...sig, normalizedTerm: mergedTarget };
    }
    return sig;
  });

  // Group signals into canonical clusters, merging high-cosine semantic near-duplicates (>0.86)
  type ClusterBucket = {
    canonicalLabel: string;
    dimension: SignalDimension;
    vector: number[];
    signals: AestheticSignal[];
    curatorMergedFrom: Set<string>;
  };

  const buckets: ClusterBucket[] = [];
  const bucketByLabel = new Map<string, ClusterBucket>();

  for (const sig of adjustedSignals) {
    const key = sig.normalizedTerm.toLowerCase();
    let bucket = bucketByLabel.get(key);
    if (!bucket) {
      const vec = computeDeterministicSemanticVector(`${sig.normalizedTerm} ${sig.dimension}`, 64);
      // Semantic near-duplicate reconciliation within same dimension
      const similar = buckets.find(
        (b) => b.dimension === sig.dimension && cosineSimilarity(b.vector, vec) >= 0.88
      );
      if (similar) {
        bucket = similar;
      } else {
        bucket = {
          canonicalLabel: sig.normalizedTerm,
          dimension: sig.dimension,
          vector: vec,
          signals: [],
          curatorMergedFrom: new Set<string>(),
        };
        buckets.push(bucket);
        bucketByLabel.set(key, bucket);
      }
    }
    bucket.signals.push(sig);
    if (mergeMap.has(sig.originalTerm.toLowerCase())) {
      bucket.curatorMergedFrom.add(sig.originalTerm);
    }
  }

  const activeArtifactIds = new Set(workingArtifacts.map((a) => a.artifactId));
  const previousArtifactIds = new Set(previousWindowArtifacts.map((a) => a.artifactId));
  const artifactById = new Map(allRelevantForSignals.map((a) => [a.artifactId, a]));

  const distinctContributors = new Set(
    workingArtifacts
      .filter((a) => a.artifactType !== 'external_research')
      .map((a) => a.contributorId)
  );
  const totalCurrentVolume = Math.max(1, workingArtifacts.length);
  const totalPreviousVolume = Math.max(1, previousWindowArtifacts.length);
  const totalDistinctContributors = Math.max(1, distinctContributors.size);
  const isCommunity = input.scope !== 'my_current';

  // Prior editions' top motifs for editorial novelty & recurrence tracking
  const previousEditions = (input.previousEditions || []).filter((e) => e.scope === input.scope);
  const latestPreviousEdition = previousEditions[0];
  const priorMotifSet = new Set(
    previousEditions.flatMap((ed) => [
      ed.activeCurrent.title.toLowerCase(),
      ...ed.activeCurrent.supportingMotifs.map((m) => m.toLowerCase()),
      ...ed.semioticRegister.map((s) => s.term.toLowerCase()),
    ])
  );

  // Score each cluster using normalized 5-component scoring model + single-contributor dominance cap
  const clusters: TrendCluster[] = buckets
    .map((bucket) => {
      const currentSignals = bucket.signals.filter((s) => activeArtifactIds.has(s.artifactId));
      const previousSignals = bucket.signals.filter((s) => previousArtifactIds.has(s.artifactId));

      // Cap single-contributor contribution to max 2 effective artifacts in community mode so one prolific user cannot dominate
      const contribCounts = new Map<string, number>();
      const cappedCurrentArtifactIds: string[] = [];
      for (const s of currentSignals) {
        if (cappedCurrentArtifactIds.includes(s.artifactId)) continue;
        const cCount = contribCounts.get(s.contributorId) || 0;
        if (isCommunity && cCount >= 2) continue;
        contribCounts.set(s.contributorId, cCount + 1);
        cappedCurrentArtifactIds.push(s.artifactId);
      }

      const uniqueArtifactIds = Array.from(new Set(currentSignals.map((s) => s.artifactId)));
      const uniquePrevArtifactIds = Array.from(new Set(previousSignals.map((s) => s.artifactId)));
      const uniqueContributors = Array.from(
        new Set(
          currentSignals
            .filter((s) => s.artifactType !== 'external_research')
            .map((s) => s.contributorId)
        )
      );

      const currentCount = cappedCurrentArtifactIds.length;
      const previousCount = uniquePrevArtifactIds.length;
      const currentRate = currentCount / totalCurrentVolume;
      const previousRate = previousWindowArtifacts.length > 0 ? previousCount / totalPreviousVolume : 0;
      const normalizedDelta = Number((currentRate - previousRate).toFixed(4));

      const externalBackedCount = uniqueArtifactIds.filter(
        (id) => artifactById.get(id)?.artifactType === 'external_research'
      ).length;
      const mimiInfluencedCount = uniqueArtifactIds.filter(
        (id) => artifactById.get(id)?.mimiInfluenced
      ).length;
      const appearedInPriorEdition = priorMotifSet.has(bucket.canonicalLabel.toLowerCase());

      // Component 1: Motif Recurrence (0-100, normalized against publication volume)
      const motifRecurrence = Math.min(100, Math.round(currentRate * 160 + Math.min(35, currentCount * 8)));

      // Component 2: Recent Normalized Growth (0-100)
      const growthRaw =
        previousWindowArtifacts.length === 0
          ? currentCount >= 2
            ? 62
            : 42
          : previousRate === 0
          ? Math.min(95, 55 + currentCount * 12)
          : Math.max(0, Math.min(100, Math.round(50 + ((currentRate - previousRate) / Math.max(0.05, previousRate)) * 40)));

      // Component 3: Contributor Diversity (0-100)
      const contributorDiversity = isCommunity
        ? Math.min(100, Math.round((uniqueContributors.length / Math.max(3, totalDistinctContributors)) * 100))
        : Math.min(100, Math.round(Math.min(1, currentCount / 3) * 85));

      // Component 4: Documented Cultural Relevance (0-100)
      const culturalSignalBoost = bucket.dimension === 'cultural' || bucket.dimension === 'semiotic' ? 28 : 12;
      const documentedCulturalRelevance = Math.min(
        100,
        Math.round(externalBackedCount * 42 + culturalSignalBoost + (uniqueArtifactIds.length >= 2 ? 18 : 0))
      );

      // Component 5: Editorial Novelty (0-100) — penalizes over-repeated prior-edition motifs and purely Mimi-influenced echoes
      const mimiPenalty = uniqueArtifactIds.length > 0 ? Math.round((mimiInfluencedCount / uniqueArtifactIds.length) * 35) : 0;
      const repeatPenalty = appearedInPriorEdition ? 22 : 0;
      const editorialNovelty = Math.max(15, Math.min(100, 82 - repeatPenalty - mimiPenalty));

      const componentScores: TrendClusterComponentScores = {
        motifRecurrence,
        recentNormalizedGrowth: growthRaw,
        contributorDiversity,
        documentedCulturalRelevance,
        editorialNovelty,
      };

      const salienceScore = Math.round(
        componentScores.motifRecurrence * weights.motifRecurrence +
          componentScores.recentNormalizedGrowth * weights.recentNormalizedGrowth +
          componentScores.contributorDiversity * weights.contributorDiversity +
          componentScores.documentedCulturalRelevance * weights.documentedCulturalRelevance +
          componentScores.editorialNovelty * weights.editorialNovelty
      );

      // Distinct measurements (Section 07)
      const saturationRisk = Math.min(
        100,
        Math.round(
          currentRate * 95 +
            (appearedInPriorEdition ? 24 : 0) +
            (mimiInfluencedCount > 0 ? 18 : 0)
        )
      );
      const editorialRelevance = Math.min(
        100,
        Math.round(
          documentedCulturalRelevance * 0.45 + editorialNovelty * 0.35 + contributorDiversity * 0.2
        )
      );
      const temporalMomentum = Math.max(-100, Math.min(100, Math.round(normalizedDelta * 220)));

      const avgConfidence =
        currentSignals.length > 0
          ? currentSignals.reduce((acc, s) => acc + s.confidence, 0) / currentSignals.length
          : 0.4;

      const evidenceConfidence: SeasonalConfidenceLevel =
        currentCount >= 5 && (!isCommunity || uniqueContributors.length >= 3)
          ? 'high'
          : currentCount >= 2
          ? 'moderate'
          : 'low';

      const temporalStatus = classifyTemporalStatus({
        currentCount,
        previousCount,
        currentRate,
        previousRate,
        contributorCount: uniqueContributors.length,
        isCommunity,
        saturationRisk,
        appearedInPriorEdition,
      });

      const observedTimestamps = bucket.signals.map((s) => s.observedAt);
      const relatedTerms = Array.from(new Set(bucket.signals.map((s) => s.originalTerm))).slice(0, 12);

      const representativeVisuals = uniqueArtifactIds
        .slice(0, 4)
        .map((id) => {
          const art = artifactById.get(id);
          return {
            artifactId: id,
            title: art?.title || id,
            imageUrl: art?.imageUrl,
            artifactType: art?.artifactType || 'proscenium_exhibition',
          };
        });

      return {
        id: `clu_${stableHash(`${bucket.canonicalLabel}_${bucket.dimension}`)}`,
        canonicalLabel: bucket.canonicalLabel,
        dimension: bucket.dimension,
        relatedTerms,
        signalIds: currentSignals.map((s) => s.id),
        artifactIds: uniqueArtifactIds,
        contributorIds: uniqueContributors,
        contributorCount: uniqueContributors.length,
        firstObservedAt: observedTimestamps.length > 0 ? Math.min(...observedTimestamps) : nowMs,
        lastObservedAt: observedTimestamps.length > 0 ? Math.max(...observedTimestamps) : nowMs,
        prevalenceByPeriod: {
          currentWindowRate: Number(currentRate.toFixed(4)),
          previousWindowRate: Number(previousRate.toFixed(4)),
          currentArtifactCount: currentCount,
          previousArtifactCount: previousCount,
          normalizedDelta,
        },
        componentScores,
        salienceScore,
        evidenceConfidence,
        saturationRisk,
        editorialRelevance,
        temporalMomentum,
        confidence: Number(avgConfidence.toFixed(2)),
        temporalStatus,
        relatedClusterIds: [],
        opposingClusterIds: [],
        representativeVisuals,
        mimiInfluencedCount,
        externalBackedCount,
        curatorMergedFrom:
          bucket.curatorMergedFrom.size > 0 ? Array.from(bucket.curatorMergedFrom) : undefined,
      };
    })
    .filter((c) => c.artifactIds.length > 0)
    .sort((a, b) => b.salienceScore - a.salienceScore);

  // Wire related & opposing cluster links
  const vocabByCanonical = new Map(
    CONTROLLED_VOCABULARY.map((v) => [v.canonicalLabel.toLowerCase(), v])
  );
  const contradictionPairs: Array<{ primary: TrendCluster; counter: TrendCluster; axis: string }> = [];

  for (let i = 0; i < clusters.length; i++) {
    const a = clusters[i];
    const vocabA = vocabByCanonical.get(a.canonicalLabel.toLowerCase());
    const aArtifacts = new Set(a.artifactIds);
    for (let j = i + 1; j < clusters.length; j++) {
      const b = clusters[j];
      const shared = b.artifactIds.filter((id) => aArtifacts.has(id)).length;
      if (shared > 0) {
        a.relatedClusterIds.push(b.id);
        b.relatedClusterIds.push(a.id);
      }
      const isOpposing =
        vocabA?.opposes?.some((op) => op.toLowerCase() === b.canonicalLabel.toLowerCase()) ||
        vocabByCanonical
          .get(b.canonicalLabel.toLowerCase())
          ?.opposes?.some((op) => op.toLowerCase() === a.canonicalLabel.toLowerCase());
      if (isOpposing) {
        a.opposingClusterIds.push(b.id);
        b.opposingClusterIds.push(a.id);
        contradictionPairs.push({
          primary: a,
          counter: b,
          axis: `${a.canonicalLabel} vs. ${b.canonicalLabel}`,
        });
      }
    }
  }

  // Cold-Start Policy (Section 15)
  const internalEligible = workingArtifacts.filter((a) => a.artifactType !== 'external_research');
  const maxClusterSupport = clusters.reduce(
    (max, c) => Math.max(max, c.artifactIds.length),
    0
  );
  let coldStartState: SeasonalColdStartState;
  let coldStartRationale: string;

  if (isCommunity) {
    if (
      internalEligible.length >= 10 &&
      distinctContributors.size >= 3 &&
      maxClusterSupport >= 5
    ) {
      coldStartState = 'evidence_backed_synthesis';
      coldStartRationale = `Meets community evidence threshold (${internalEligible.length} eligible artifacts, ${distinctContributors.size} independent contributors, ${maxClusterSupport} supporting artifacts on lead current).`;
    } else if (internalEligible.length >= 3 && distinctContributors.size >= 1) {
      coldStartState = 'preliminary_intelligence';
      coldStartRationale = `Preliminary observation: ${internalEligible.length} eligible artifact(s) across ${distinctContributors.size} contributor(s). Community-level threshold requires ≥10 artifacts, ≥3 contributors, and ≥5 supporting artifacts.`;
    } else {
      coldStartState = 'editorial_study';
      coldStartRationale = `Insufficient community volume (${internalEligible.length} eligible artifact(s)). Presented strictly as an Editorial Study without community trend claims.`;
    }
  } else {
    // Personal synthesis ('my_current') uses single-user archive thresholds
    if (internalEligible.length >= 4 && maxClusterSupport >= 2) {
      coldStartState = 'evidence_backed_synthesis';
      coldStartRationale = `Personal archive synthesis grounded in ${internalEligible.length} authorized artifacts across your chambers.`;
    } else if (internalEligible.length >= 2) {
      coldStartState = 'preliminary_intelligence';
      coldStartRationale = `Preliminary personal reading from ${internalEligible.length} authorized artifacts.`;
    } else {
      coldStartState = 'editorial_study';
      coldStartRationale = `Fewer than 2 personal artifacts observed in this window; framed as an Editorial Study.`;
    }
  }

  // Source distribution & Evidence Manifest
  const sourceDistribution: Record<string, number> = {};
  for (const art of workingArtifacts) {
    sourceDistribution[art.artifactType] = (sourceDistribution[art.artifactType] || 0) + 1;
  }

  const evidenceReferences: EvidenceReferenceItem[] = workingArtifacts.slice(0, 60).map((a) => ({
    artifactId: a.artifactId,
    artifactType: a.artifactType,
    title: a.title,
    contributorId: a.contributorId,
    observedAt: a.observedAt,
    provenanceType: a.provenanceType,
    lineageId: a.lineageId,
    visibilityScope: a.visibilityScope,
    mimiInfluenced: a.mimiInfluenced,
    excerpt: a.bodyText.slice(0, 180),
    imageUrl: a.imageUrl,
    sourceUrl: a.sourceUrl,
  }));

  const snapshotKey = JSON.stringify({
    scope: input.scope,
    window: observationWindow.key,
    ids: workingArtifacts.map((a) => `${a.artifactId}:${a.observedAt}`).sort(),
    ext: verifiedExternalSources.map((e) => e.id).sort(),
    weights,
    excluded: (input.excludedSourceIds || []).sort(),
  });
  const inputSnapshotHash = stableHash(snapshotKey);

  const manifest: EvidenceManifest = {
    id: `man_${inputSnapshotHash}`,
    eligibleArtifactCount: workingArtifacts.length,
    distinctContributorCount: distinctContributors.size,
    excludedUnreviewedAiCount,
    deduplicatedLineageCount,
    mimiInfluencedArtifactCount: workingArtifacts.filter((a) => a.mimiInfluenced).length,
    sourceDistribution,
    internalArtifactCount: internalEligible.length,
    externalSourceCount: verifiedExternalSources.length,
    inclusionCriteria:
      input.scope === 'stage_public'
        ? [
            'Approved public Proscenium exhibitions & circulation objects',
            'Explicitly published Wardrobe/Edit & Darkroom treatments',
            'Verified external cultural research with dated URLs',
          ]
        : input.scope === 'clique_collective'
        ? [
            'Material explicitly shared with connected Clique peers',
            'Public Stage benchmarks & verified external research',
          ]
        : [
            'User-authorized personal Zines, Pocket, Wardrobe, Edits, Scry & Aesthetic Dossier',
            'Verified external cultural research',
          ],
    exclusionCriteria: [
      input.scope === 'stage_public'
        ? 'All private Pocket, private Wardrobe, private drafts, and personal Dossier signals'
        : 'Unauthorized records from other accounts',
      'Unreviewed AI-generated drafts excluded from public trend scoring by default',
      'Duplicate derivative lineages collapsed to prevent self-referential inflation',
      'Per-contributor volume capped in community salience scoring',
    ],
    observationWindow,
    inputSnapshotHash,
    scoringVersion: SIE_SCORING_VERSION,
    scoringWeights: weights,
    coldStartState,
    coldStartRationale,
    evidenceReferences,
    excludedSourceIds: input.excludedSourceIds || [],
    withdrawnArtifactIds: [],
  };

  return {
    scope: input.scope,
    scopeId: input.scopeId,
    observationWindow,
    coldStartState,
    coldStartRationale,
    signals: adjustedSignals,
    clusters,
    manifest,
    eligibleArtifacts: workingArtifacts,
    verifiedExternalSources,
    contradictionPairs,
    previousEditionSummary: latestPreviousEdition
      ? {
          id: latestPreviousEdition.id,
          edition: latestPreviousEdition.edition,
          activeCurrentTitle: latestPreviousEdition.activeCurrent.title,
          topMotifs: latestPreviousEdition.activeCurrent.supportingMotifs,
          mandate: latestPreviousEdition.curatorialMandate.proposition,
        }
      : undefined,
  };
}

// ---------------------------------------------------------------------------
// 6. Evidence Validation & Deterministic Grounded Synthesis (Sections 09, 10, 15, 17)
// ---------------------------------------------------------------------------

export function validateSeasonalSynthesisEvidence(
  synthesis: SeasonalSynthesis,
  allowedArtifactIds: Set<string>,
  allowedExternalIds: Set<string> = new Set()
): { validated: SeasonalSynthesis; strippedCount: number } {
  let strippedCount = 0;
  const filterArtIds = (ids: string[] | undefined): string[] => {
    const out: string[] = [];
    for (const id of ids || []) {
      if (allowedArtifactIds.has(id) || allowedExternalIds.has(id)) {
        out.push(id);
      } else {
        strippedCount += 1;
      }
    }
    return Array.from(new Set(out));
  };

  const validated: SeasonalSynthesis = {
    ...synthesis,
    activeCurrent: {
      ...synthesis.activeCurrent,
      evidenceReferences: filterArtIds(synthesis.activeCurrent.evidenceReferences),
    },
    editorialCritique: {
      ...synthesis.editorialCritique,
      evidenceReferences: filterArtIds(synthesis.editorialCritique.evidenceReferences),
    },
    countercurrents: (synthesis.countercurrents || []).map((c) => ({
      ...c,
      evidenceReferences: filterArtIds(c.evidenceReferences),
    })),
    semioticRegister: (synthesis.semioticRegister || []).map((s) => ({
      ...s,
      supportingArtifactIds: filterArtIds(s.supportingArtifactIds),
    })),
    culturalLineage: (synthesis.culturalLineage || []).map((l) => ({
      ...l,
      supportingArtifactIds: filterArtIds(l.supportingArtifactIds),
      externalSourceId:
        l.externalSourceId && allowedExternalIds.has(l.externalSourceId)
          ? l.externalSourceId
          : undefined,
      sourceUrl: isSafeHttpUrl(l.sourceUrl) ? l.sourceUrl : undefined,
      // Never mark an item verified_historical without a real verified external source URL
      relationshipType:
        l.relationshipType === 'verified_historical' &&
        (isSafeHttpUrl(l.sourceUrl) || (l.externalSourceId && allowedExternalIds.has(l.externalSourceId)))
          ? 'verified_historical'
          : 'speculative_comparison',
    })),
    sourceArtifactIds: filterArtIds(synthesis.sourceArtifactIds),
    externalSourceIds: (synthesis.externalSourceIds || []).filter((id) => {
      const ok = allowedExternalIds.has(id);
      if (!ok) strippedCount += 1;
      return ok;
    }),
  };

  return { validated, strippedCount };
}

export function formatEditionLabel(editionNumber: number, nowMs: number = Date.now()): string {
  const date = new Date(nowMs);
  const month = date.toLocaleString('en-US', { month: 'long' }).toUpperCase();
  const year = date.getFullYear();
  return `VOL. ${String(editionNumber).padStart(2, '0')} / ${month} ${year}`;
}

export function buildDeterministicSynthesisFromPackage(
  pkg: QuantitativeEvidencePackage,
  options?: {
    editionNumber?: number;
    supersedesId?: string;
    status?: SeasonalSynthesis['status'];
    nowMs?: number;
  }
): SeasonalSynthesis {
  const nowMs = options?.nowMs ?? Date.now();
  const editionNumber = options?.editionNumber ?? 1;
  const topCluster = pkg.clusters[0];
  const secondCluster = pkg.clusters[1];
  const topClusters = pkg.clusters.slice(0, 8);
  const artifactTitleById = new Map(pkg.eligibleArtifacts.map((a) => [a.artifactId, a.title]));

  // Cold-Start Editorial Study (zero fabricated community trend claims)
  if (!topCluster || pkg.coldStartState === 'editorial_study') {
    const scopeName =
      pkg.scope === 'my_current'
        ? 'Personal Archive'
        : pkg.scope === 'clique_collective'
        ? 'Clique Collective'
        : 'The Stage';
    const seedTitle = topCluster
      ? `Editorial Study: ${topCluster.canonicalLabel}`
      : `Editorial Study: Awaiting ${scopeName} Material`;
    const supportingTerms = topClusters.slice(0, 5).map((c) => c.canonicalLabel);
    return {
      id: `sie_${pkg.scope}_${pkg.manifest.inputSnapshotHash}_${editionNumber}`,
      edition: formatEditionLabel(editionNumber, nowMs),
      editionNumber,
      scope: pkg.scope,
      scopeId: pkg.scopeId,
      observationPeriod: {
        key: pkg.observationWindow.key,
        label: pkg.observationWindow.label,
        startIso: new Date(pkg.observationWindow.startMs).toISOString(),
        endIso: new Date(pkg.observationWindow.endMs).toISOString(),
      },
      coldStartState: 'editorial_study',
      activeCurrent: {
        title: seedTitle,
        thesis:
          pkg.eligibleArtifacts.length > 0
            ? `An illustrative conceptual framing anchored in ${pkg.eligibleArtifacts.length} eligible artifact(s) (${pkg.eligibleArtifacts
                .slice(0, 2)
                .map((a) => `“${a.title}”`)
                .join(', ')}). No community-level trend claims are made at this sample size.`
            : `No eligible artifacts were observed in ${scopeName} during ${pkg.observationWindow.label}. Publish exhibitions, circulate objects, or ingest verified cultural research to establish an evidence-backed current.`,
        supportingMotifs: supportingTerms,
        temporalStatus: 'insufficient_evidence',
        evidenceReferences: topCluster?.artifactIds || pkg.eligibleArtifacts.map((a) => a.artifactId),
        confidence: 'low',
        primaryClusterId: topCluster?.id,
      },
      editorialCritique: {
        headline: 'Insufficient Observation Density for Structural Critique',
        summary: pkg.coldStartRationale,
        saturationPoint: 'None observed yet — sample volume is below saturation thresholds.',
        saturationRiskScore: 0,
        observedGroundings: pkg.eligibleArtifacts.slice(0, 3).map((a) => `Observed artifact: ${a.title}`),
        evidenceReferences: pkg.eligibleArtifacts.slice(0, 3).map((a) => a.artifactId),
      },
      curatorialMandate: {
        proposition: topCluster
          ? `Test “${topCluster.canonicalLabel}” against one contrasting material or historical citation before formalizing a recurring grammar.`
          : 'Contribute one documented visual or textual study with explicit material notes to seed the seasonal ledger.',
        rationale: 'Early-stage archives benefit from intentional contrast rather than premature pattern closure.',
        applications: {
          studio: topCluster
            ? `Draft a monograph contrasting ${topCluster.canonicalLabel} with a different domain vocabulary.`
            : 'Open Studio and compose an issue grounded in a concrete material or cultural reference.',
          darkroom: 'Create a restrained contact-sheet treatment preserving raw texture and unfiltered grain.',
          zineComposition: 'Separate factual observation from speculative prose across alternating plates.',
          circulation: 'Circulate one annotated study object with explicit provenance metadata.',
          culturalAtlas: topCluster
            ? `Research historical precedents for ${topCluster.canonicalLabel} via verified sources.`
            : 'Run a grounded cultural lineage search in Scry to bring dated research into the ledger.',
        },
      },
      countercurrents: [],
      countercurrentDisclosure:
        'Insufficient evidence to declare a competing countercurrent during an Editorial Study.',
      semioticRegister: topClusters.map((c, idx) => ({
        id: `sem_${idx}_${c.id}`,
        term: c.canonicalLabel,
        canonicalClusterId: c.id,
        dimension: c.dimension,
        originalTerms: c.relatedTerms,
        editorialNote: `Observed in ${c.artifactIds.length} artifact(s) (${c.dimension} dimension).`,
        supportingArtifactIds: c.artifactIds,
        origin:
          c.externalBackedCount > 0 && c.externalBackedCount < c.artifactIds.length
            ? 'hybrid'
            : c.externalBackedCount > 0
            ? 'external_research'
            : 'mimi_internal',
      })),
      culturalLineage: pkg.verifiedExternalSources.slice(0, 4).map((ext, idx) => ({
        id: `lin_ext_${idx}_${ext.id}`,
        referenceTitle: ext.title,
        movementOrContext: `${ext.publisher}${ext.publishedAt ? ` · ${ext.publishedAt}` : ''}`,
        relationshipType: 'verified_historical',
        explanation: ext.evidenceSummary || ext.evidenceExcerpt,
        externalSourceId: ext.id,
        sourceUrl: ext.canonicalUrl,
        publishedAt: ext.publishedAt,
        supportingArtifactIds: [ext.id],
      })),
      evidenceManifestId: pkg.manifest.id,
      evidenceManifest: pkg.manifest,
      clusters: pkg.clusters,
      sourceArtifactIds: pkg.eligibleArtifacts.map((a) => a.artifactId),
      externalSourceIds: pkg.verifiedExternalSources.map((e) => e.id),
      externalSources: pkg.verifiedExternalSources,
      status: options?.status ?? 'draft',
      generatedAt: new Date(nowMs).toISOString(),
      modelVersion: 'deterministic-sie-v1',
      promptVersion: SIE_PROMPT_VERSION,
      methodologyVersion: SIE_METHODOLOGY_VERSION,
      supersedesId: options?.supersedesId,
      curatorInterventions: [],
      generationTelemetry: {
        origin: 'deterministic_evidence_engine',
      },
    };
  }

  // Evidence-Backed or Preliminary Intelligence built strictly from real observed clusters
  const complementaryCluster =
    pkg.clusters.find(
      (c) => c.id !== topCluster.id && c.dimension !== topCluster.dimension
    ) || secondCluster;

  const leadTitle =
    complementaryCluster && complementaryCluster.id !== topCluster.id
      ? `${topCluster.canonicalLabel} & ${complementaryCluster.canonicalLabel}`
      : topCluster.canonicalLabel;

  const sampleTitles = topCluster.artifactIds
    .slice(0, 3)
    .map((id) => artifactTitleById.get(id))
    .filter((t): t is string => Boolean(t));

  const formattedTitles =
    sampleTitles.length >= 2
      ? `${sampleTitles
          .slice(0, -1)
          .map((t) => `“${t}”`)
          .join(', ')} and “${sampleTitles[sampleTitles.length - 1]}”`
      : sampleTitles.length === 1
      ? `“${sampleTitles[0]}”`
      : 'the current exhibition floor';

  const vocabPreview = Array.from(
    new Set([
      ...topCluster.relatedTerms.slice(0, 3),
      ...(complementaryCluster?.relatedTerms.slice(0, 2) || []),
    ])
  )
    .slice(0, 4)
    .join(', ');

  const highestSaturation =
    [...pkg.clusters].sort((a, b) => b.saturationRisk - a.saturationRisk)[0] || topCluster;
  const counterPair = pkg.contradictionPairs[0];
  const fallbackCounter = !counterPair
    ? pkg.clusters.find(
        (c) =>
          c.id !== topCluster.id &&
          c.dimension === topCluster.dimension &&
          c.artifactIds.length >= 2 &&
          c.artifactIds.filter((id) => topCluster.artifactIds.includes(id)).length === 0
      )
    : undefined;

  const countercurrents: SeasonalSynthesis['countercurrents'] = [];
  if (counterPair && counterPair.counter.artifactIds.length >= 1) {
    countercurrents.push({
      id: `cc_${counterPair.counter.id}`,
      title: counterPair.counter.canonicalLabel,
      thesis: `A direct formal counterpoint to ${counterPair.primary.canonicalLabel}, leaning into ${counterPair.counter.relatedTerms
        .slice(0, 4)
        .join(', ')} across ${counterPair.counter.artifactIds.length} observed work(s).`,
      contrastAxis: counterPair.axis,
      temporalStatus: counterPair.counter.temporalStatus,
      evidenceReferences: counterPair.counter.artifactIds,
      confidence: counterPair.counter.evidenceConfidence,
    });
  } else if (fallbackCounter) {
    countercurrents.push({
      id: `cc_${fallbackCounter.id}`,
      title: fallbackCounter.canonicalLabel,
      thesis: `An independent pull within the ${fallbackCounter.dimension} register, expressed through ${fallbackCounter.relatedTerms
        .slice(0, 4)
        .join(', ')} in distinct works.`,
      contrastAxis: `${topCluster.canonicalLabel} vs. ${fallbackCounter.canonicalLabel}`,
      temporalStatus: fallbackCounter.temporalStatus,
      evidenceReferences: fallbackCounter.artifactIds,
      confidence: fallbackCounter.evidenceConfidence,
    });
  }

  const semioticRegister: SeasonalSemioticTerm[] = topClusters.map((c, idx) => {
    const termsNote =
      c.relatedTerms.length > 0 ? `Surfaced through ${c.relatedTerms.slice(0, 3).join(', ')}. ` : '';
    return {
      id: `sem_${idx}_${c.id}`,
      term: c.canonicalLabel,
      canonicalClusterId: c.id,
      dimension: c.dimension,
      originalTerms: c.relatedTerms,
      editorialNote: `${termsNote}${c.temporalStatus.replace(/_/g, ' ')} across ${
        c.artifactIds.length
      } work(s) from ${Math.max(1, c.contributorCount)} contributor(s).`,
      supportingArtifactIds: c.artifactIds,
      origin:
        c.externalBackedCount > 0 && c.externalBackedCount < c.artifactIds.length
          ? 'hybrid'
          : c.externalBackedCount > 0
          ? 'external_research'
          : 'mimi_internal',
    };
  });

  const culturalLineage: SeasonalCulturalLineageItem[] = [
    ...pkg.verifiedExternalSources.slice(0, 4).map((ext, idx) => ({
      id: `lin_ext_${idx}_${ext.id}`,
      referenceTitle: ext.title,
      movementOrContext: `${ext.publisher}${ext.publishedAt ? ` · ${ext.publishedAt}` : ''}`,
      relationshipType: 'verified_historical' as const,
      explanation: ext.evidenceSummary || ext.evidenceExcerpt,
      externalSourceId: ext.id,
      sourceUrl: ext.canonicalUrl,
      publishedAt: ext.publishedAt,
      supportingArtifactIds: [ext.id],
    })),
    ...pkg.clusters
      .filter((c) => c.dimension === 'cultural' || c.dimension === 'technical')
      .slice(0, 2)
      .map((c, idx) => ({
        id: `lin_spec_${idx}_${c.id}`,
        referenceTitle: c.canonicalLabel,
        movementOrContext: `Observed ${c.dimension} lineage inside eligible artifacts`,
        relationshipType: 'speculative_comparison' as const,
        explanation: `Recurring terminology (${c.relatedTerms.slice(0, 4).join(', ')}) suggests an aesthetic dialogue worth verifying with dated external sources.`,
        supportingArtifactIds: c.artifactIds,
      })),
  ];

  const isMimiInfluencedLead =
    topCluster.mimiInfluencedCount > 0 &&
    topCluster.mimiInfluencedCount >= Math.ceil(topCluster.artifactIds.length / 2);

  const sharePercent = Math.round(highestSaturation.prevalenceByPeriod.currentWindowRate * 100);
  const activeThesis = complementaryCluster && complementaryCluster.id !== topCluster.id
    ? `Across ${formattedTitles}, current work converges around ${topCluster.canonicalLabel.toLowerCase()} paired with ${complementaryCluster.canonicalLabel.toLowerCase()}. The shared vocabulary centers on ${
        vocabPreview || topCluster.canonicalLabel.toLowerCase()
      }, favoring intentional structure and legible craft over decorative noise.`
    : `Across ${formattedTitles}, current work gravitates toward ${topCluster.canonicalLabel.toLowerCase()}, articulated through ${
        vocabPreview || topCluster.canonicalLabel.toLowerCase()
      }. ${
        pkg.coldStartState === 'preliminary_intelligence'
          ? 'Early signals point toward a cohesive visual discipline, though broader contributor volume will confirm its staying power.'
          : 'Sustained recurrence across independent contributors marks this as a defining seasonal sensibility.'
      }`;

  const critiqueHeadline =
    highestSaturation.saturationRisk >= 60
      ? `The Over-Refined ${highestSaturation.canonicalLabel.split('&')[0].trim()}`
      : countercurrents[0]
      ? `Friction Between ${topCluster.canonicalLabel.split('&')[0].trim()} & ${countercurrents[0].title.split('&')[0].trim()}`
      : `The Narrowing Grammar of ${topCluster.canonicalLabel.split('&')[0].trim()}`;

  const critiqueSummary =
    highestSaturation.saturationRisk >= 60
      ? `${highestSaturation.canonicalLabel} appears in ${sharePercent}% of recent works. Repeating ${
          highestSaturation.relatedTerms.slice(0, 3).join(', ') || 'the same tonal cues'
        } without material friction risks turning a sharp editorial stance into a predictable house mannerism.`
      : countercurrents[0]
      ? `While ${topCluster.canonicalLabel} leads recent output, ${countercurrents[0].title} is pulling in the opposite direction. Works that hedge between the two risk losing both clarity and conviction.`
      : `${topCluster.canonicalLabel} anchors recent selections, yet most references draw from a compact circle of ${topCluster.artifactIds.length} work(s). Introducing outside material evidence will keep the aesthetic from echoing itself.`;

  const mandateProposition = countercurrents[0]
    ? `Hold ${topCluster.canonicalLabel.toLowerCase()} in deliberate tension with ${countercurrents[0].title.toLowerCase()}; let one unpolished detail break the symmetry.`
    : complementaryCluster && complementaryCluster.id !== topCluster.id
    ? `Strip back excess framing; let ${topCluster.canonicalLabel.toLowerCase()} and ${complementaryCluster.canonicalLabel.toLowerCase()} carry the argument on their own.`
    : `Say less and show the primary material; test ${topCluster.canonicalLabel.toLowerCase()} against one unexpected historical citation.`;

  const mandateRationale = `Grounded in ${pkg.manifest.eligibleArtifactCount} eligible work(s) across ${Math.max(
    1,
    pkg.manifest.distinctContributorCount
  )} contributor(s) during ${pkg.observationWindow.label}.`;

  return {
    id: `sie_${pkg.scope}_${pkg.manifest.inputSnapshotHash}_${editionNumber}`,
    edition: formatEditionLabel(editionNumber, nowMs),
    editionNumber,
    scope: pkg.scope,
    scopeId: pkg.scopeId,
    observationPeriod: {
      key: pkg.observationWindow.key,
      label: pkg.observationWindow.label,
      startIso: new Date(pkg.observationWindow.startMs).toISOString(),
      endIso: new Date(pkg.observationWindow.endMs).toISOString(),
    },
    coldStartState: pkg.coldStartState,
    activeCurrent: {
      title: leadTitle,
      thesis: activeThesis,
      supportingMotifs: topClusters.slice(0, 5).map((c) => c.canonicalLabel),
      temporalStatus: topCluster.temporalStatus,
      evidenceReferences: topCluster.artifactIds,
      confidence: topCluster.evidenceConfidence,
      primaryClusterId: topCluster.id,
      isMimiInfluenced: isMimiInfluencedLead,
    },
    editorialCritique: {
      headline: critiqueHeadline,
      summary: critiqueSummary,
      saturationPoint: `${sharePercent}% window share · saturation risk ${highestSaturation.saturationRisk}/100`,
      saturationRiskScore: highestSaturation.saturationRisk,
      observedGroundings: highestSaturation.artifactIds
        .slice(0, 3)
        .map((id) => `Observed in “${artifactTitleById.get(id) || id}”`),
      evidenceReferences: highestSaturation.artifactIds,
    },
    curatorialMandate: {
      proposition: mandateProposition,
      rationale: mandateRationale,
      applications: {
        studio: `Anchor your next prompt in “${topCluster.canonicalLabel}” (${topCluster.relatedTerms.slice(0, 3).join(', ')}) while explicitly forbidding decorative clichés.`,
        darkroom: `Build a visual treatment emphasizing ${topCluster.dimension === 'chromatic' ? topCluster.canonicalLabel : 'tactile contrast and restrained grain'} without flattening detail.`,
        zineComposition: `Pair observed evidence plates from ${topCluster.canonicalLabel} with a dedicated counterpoint spread${
          countercurrents[0] ? ` exploring ${countercurrents[0].title}` : ''
        }.`,
        circulation: `Publish a circulation object documenting one concrete material or conceptual specimen linked to ${topCluster.canonicalLabel}.`,
        culturalAtlas: `Verify historical lineage for ${topCluster.relatedTerms.slice(0, 3).join(', ')} using dated publications and museum archives.`,
      },
    },
    countercurrents,
    countercurrentDisclosure:
      countercurrents.length === 0
        ? 'No sufficiently documented opposing current was observed in this window; Mimi does not fabricate countercurrents without evidence.'
        : undefined,
    semioticRegister,
    culturalLineage,
    evidenceManifestId: pkg.manifest.id,
    evidenceManifest: pkg.manifest,
    clusters: pkg.clusters,
    sourceArtifactIds: pkg.eligibleArtifacts.map((a) => a.artifactId),
    externalSourceIds: pkg.verifiedExternalSources.map((e) => e.id),
    externalSources: pkg.verifiedExternalSources,
    status: options?.status ?? 'draft',
    generatedAt: new Date(nowMs).toISOString(),
    modelVersion: 'deterministic-sie-v1',
    promptVersion: SIE_PROMPT_VERSION,
    methodologyVersion: SIE_METHODOLOGY_VERSION,
    supersedesId: options?.supersedesId,
    curatorInterventions: [],
    generationTelemetry: {
      origin: 'deterministic_evidence_engine',
    },
  };
}

// ---------------------------------------------------------------------------
// 7. The Almanac — Historical Edition Archive, Comparison & Source Withdrawal
// ---------------------------------------------------------------------------

const ALMANAC_STORAGE_PREFIX = 'mimi_sie_almanac_v1_';
const EXTERNAL_RESEARCH_PREFIX = 'mimi_sie_external_research_v1_';

export function getStoredAlmanacEditions(
  scope: SeasonalScope,
  scopeId: string
): SeasonalSynthesis[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(`${ALMANAC_STORAGE_PREFIX}${scope}_${scopeId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAlmanacEdition(edition: SeasonalSynthesis): SeasonalSynthesis[] {
  const existing = getStoredAlmanacEditions(edition.scope, edition.scopeId);
  const idx = existing.findIndex((e) => e.id === edition.id);
  const next =
    idx >= 0
      ? existing.map((e, i) => (i === idx ? edition : e))
      : [edition, ...existing].slice(0, 24);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(
        `${ALMANAC_STORAGE_PREFIX}${edition.scope}_${edition.scopeId}`,
        JSON.stringify(next)
      );
    }
  } catch {}
  return next;
}

export function getStoredExternalResearch(scope: SeasonalScope, scopeId: string): ExternalResearchSource[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(`${EXTERNAL_RESEARCH_PREFIX}${scope}_${scopeId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStoredExternalResearch(
  scope: SeasonalScope,
  scopeId: string,
  sources: ExternalResearchSource[]
): ExternalResearchSource[] {
  const deduped = Array.from(
    new Map(sources.filter((s) => isSafeHttpUrl(s.canonicalUrl)).map((s) => [s.canonicalUrl, s])).values()
  ).slice(0, 40);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(
        `${EXTERNAL_RESEARCH_PREFIX}${scope}_${scopeId}`,
        JSON.stringify(deduped)
      );
    }
  } catch {}
  return deduped;
}

export function compareSeasonalEditions(
  older: SeasonalSynthesis,
  newer: SeasonalSynthesis
): SeasonalEditionComparison {
  const olderTerms = new Map(older.semioticRegister.map((s) => [s.term.toLowerCase(), s]));
  const newerTerms = new Map(newer.semioticRegister.map((s) => [s.term.toLowerCase(), s]));

  const emerged: string[] = [];
  const persisted: string[] = [];
  const declined: string[] = [];
  const changedMeaning: SeasonalEditionComparison['changedMeaning'] = [];
  const originatedInMimi: string[] = [];
  const originatedFromExternalResearch: string[] = [];

  for (const [key, item] of newerTerms.entries()) {
    if (!olderTerms.has(key)) {
      emerged.push(item.term);
    } else {
      persisted.push(item.term);
      const prev = olderTerms.get(key)!;
      if (prev.editorialNote !== item.editorialNote && prev.dimension === item.dimension) {
        changedMeaning.push({
          term: item.term,
          olderContext: prev.editorialNote,
          newerContext: item.editorialNote,
        });
      }
    }
    if (item.origin === 'mimi_internal') {
      originatedInMimi.push(item.term);
    } else if (item.origin === 'external_research' || item.origin === 'hybrid') {
      originatedFromExternalResearch.push(item.term);
    }
  }

  for (const [key, item] of olderTerms.entries()) {
    if (!newerTerms.has(key)) {
      declined.push(item.term);
    }
  }

  const mandateShiftSummary =
    older.curatorialMandate.proposition === newer.curatorialMandate.proposition
      ? `Mandate remained consistent across ${older.edition} and ${newer.edition}.`
      : `Shifted from “${older.curatorialMandate.proposition}” (${older.edition}) toward “${newer.curatorialMandate.proposition}” (${newer.edition}).`;

  return {
    olderEditionId: older.id,
    olderEditionLabel: `${older.edition} · ${older.activeCurrent.title}`,
    newerEditionId: newer.id,
    newerEditionLabel: `${newer.edition} · ${newer.activeCurrent.title}`,
    emerged,
    persisted,
    declined,
    changedMeaning,
    originatedInMimi,
    originatedFromExternalResearch,
    mandateShiftSummary,
  };
}

/**
 * Security & Integrity (Section 17):
 * When source material is withdrawn, remove unauthorized references and mark affected editions for review.
 */
export function withdrawArtifactFromEditions(
  editions: SeasonalSynthesis[],
  withdrawnArtifactId: string,
  curatorId: string = 'system'
): SeasonalSynthesis[] {
  const nowIso = new Date().toISOString();
  return editions.map((ed) => {
    const affected =
      ed.sourceArtifactIds.includes(withdrawnArtifactId) ||
      ed.externalSourceIds.includes(withdrawnArtifactId) ||
      ed.activeCurrent.evidenceReferences.includes(withdrawnArtifactId);
    if (!affected) return ed;

    return {
      ...ed,
      status: 'needs_review',
      sourceArtifactIds: ed.sourceArtifactIds.filter((id) => id !== withdrawnArtifactId),
      externalSourceIds: ed.externalSourceIds.filter((id) => id !== withdrawnArtifactId),
      externalSources: ed.externalSources.filter((s) => s.id !== withdrawnArtifactId),
      activeCurrent: {
        ...ed.activeCurrent,
        evidenceReferences: ed.activeCurrent.evidenceReferences.filter(
          (id) => id !== withdrawnArtifactId
        ),
      },
      editorialCritique: {
        ...ed.editorialCritique,
        evidenceReferences: ed.editorialCritique.evidenceReferences.filter(
          (id) => id !== withdrawnArtifactId
        ),
      },
      countercurrents: ed.countercurrents.map((c) => ({
        ...c,
        evidenceReferences: c.evidenceReferences.filter((id) => id !== withdrawnArtifactId),
      })),
      semioticRegister: ed.semioticRegister.map((s) => ({
        ...s,
        supportingArtifactIds: s.supportingArtifactIds.filter((id) => id !== withdrawnArtifactId),
      })),
      culturalLineage: ed.culturalLineage.map((l) => ({
        ...l,
        supportingArtifactIds: l.supportingArtifactIds.filter((id) => id !== withdrawnArtifactId),
      })),
      evidenceManifest: {
        ...ed.evidenceManifest,
        evidenceReferences: ed.evidenceManifest.evidenceReferences.filter(
          (r) => r.artifactId !== withdrawnArtifactId
        ),
        withdrawnArtifactIds: Array.from(
          new Set([...(ed.evidenceManifest.withdrawnArtifactIds || []), withdrawnArtifactId])
        ),
      },
      curatorInterventions: [
        ...ed.curatorInterventions,
        {
          id: `int_withdraw_${Date.now()}`,
          curatorId,
          curatorLabel: curatorId,
          timestamp: nowIso,
          action: 'withdraw_source',
          summary: `Removed withdrawn artifact ${withdrawnArtifactId} and flagged edition for curator review.`,
        },
      ],
    };
  });
}
