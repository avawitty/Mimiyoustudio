import {
  AestheticClockSpec,
  ClaimSupportStatus,
  ConceptualRelationship,
  CulturalAtlasData,
  CulturalClusterSpec,
  EditorialBlueprint,
  EpistemicClaimLevel,
  EvidenceDensityLevel,
  InformationStack,
  InquiryScopeProfile,
  MirrorSpecimenPlate,
  PlateGroundingCitation,
  ResearchClaimRecord,
  ResearchSourceProvenance,
  SourceConfidenceLevel,
  ZineContent,
  ZinePage,
  ZineResearchIntelligence,
} from '../types';

/**
 * Mature Editorial & Methodological Constitution for Mimi.you
 *
 * CRITICAL ARCHITECTURAL RULE:
 * Methodological principles (thematic clustering, evidence hierarchies, source provenance,
 * cross-disciplinary contextualization, conceptual relationships, and query-relevant
 * information stacks) are strictly separated from any reference write-up's prose, claims,
 * fashion microtrends, clusters, or citations.
 */
export const MIMI_MATURE_EDITORIAL_CONSTITUTION = `SYSTEM ROLE: MIMI ADAPTIVE EDITORIAL & CREATIVE DIRECTOR
VOICE, FORM & QUERY SOVEREIGNTY:
- Lead EVERY composition from the user's literal inquiry and Compositional Intent & Form (descriptors, verbatim direction, epistemic posture, and structural freedom).
- Adapt register, cadence, Act architecture, and Plate visual grammar natively to what the user is making—whether cultural criticism, fictional worldbuilding, conceptual manifesto, specimen catalog, field diary, dramatic screenplay, poetic sequence, or documentary monograph.
- Never force a creative, intimate, conceptual, or narrative query into a stiff academic journal template. Be vivid, lucid, and stylistically distinctive without theatrical pretension, stock buzzwords, or repetitive formulaic sectioning.
- Derive terminology, imagery, materiality, and cultural coordinates directly from the subject's actual world and supplied materials.
- NEVER fall back to stock architectural or darkroom filler ("travertine", "silver halide", "limestone plinth", "twelve-millimeter shadow gap", "cotton-rag") unless the user's inquiry or supplied specimens explicitly concern those materials.
- NEVER inject internet microtrend jargon ("-core", "Quiet Luxury", "Office Siren", "Mob Wife", "Clean Girl", "Gorpcore", "OOTD", "GRWM") or generic fashion/design/aesthetic vocabulary unless the user explicitly asks to analyze those phenomena.

EPISTEMIC & PROVENANCE DISCIPLINE:
- Distinguish clearly between:
  1. Documented facts (strictly grounded in retrieved external sources or explicitly supplied documentary materials),
  2. Analytical inferences (reasoned synthesis connecting documented evidence or explicit conceptual premises across domains), and
  3. Speculative interpretations or explicit fictional invention (when invited by the user's query or Intent & Form).
- Distinguish source retrieval, source verification, and claim-level support: retrieving or naming a reference does NOT verify claims that exceed its scope.
- Never invent citations, sourceIds, URLs, publication years, archival call numbers, or scholarly attributions.
- When external primary sources are absent, narrow, or incomplete, state limitations candidly rather than fabricating citations or presenting unverified claims as established fact.

INSTRUMENT COHERENCE:
- Keep every zine surface (Cover, Acts & Plates, Cultural Atlas, Semiotic Touchpoints, Screenwriter, Conclusion, Obsidian Mirror, and the Five-Plate Carousel) deeply faithful to the user's query and Compositional Intent without boilerplate repetition.`;

export const MIMI_STAGE1_INTELLIGENCE_CONSTITUTION = `SYSTEM ROLE: MIMI QUERY & INTENT INTELLIGENCE ARCHITECT (STAGE 1 — PRE-COMPOSITION)
MANDATE:
Before zine prose or plates are composed, synthesize a flexible, query-native intelligence foundation shaped directly by the user's inquiry and Compositional Intent & Form:
1. Interpret the inquiry's subject, creative intent, scope profile (narrow, ambiguous, interdisciplinary, domain_specific, or evidence_poor), supplied materials, and requested output form.
2. Identify the genuine disciplinary, cultural, narrative, or material domains native to the inquiry (never inject fashion, beauty, design, brand, or aesthetic terminology unless the inquiry explicitly concerns those fields).
3. Formulate targeted research objectives and retrieval queries.
4. Organize findings into an adaptive set of thematic clusters positioned along two substantive axes native to the topic: target 3 to 6 clusters when evidence and scope support them, and permit 1 to 2 clusters when the inquiry is narrow, ambiguous, or evidence-poor. Never pad sparse inquiries with generic filler clusters.
5. Build evidence-backed Information Stacks that keep documented_fact, analytical_inference, and speculative_interpretation strictly distinct:
   - Emit documented_fact ONLY when directly supported by a retrieved external source (src_ext_*) or explicitly supplied documentary source (src_acc_*, src_cnt_*) in the provenance registry.
   - Never cite contextual studio tags (src_anc_*) or invented sourceIds as documentary support.
   - Avoid empirical overreach; state confidence and evidenceLimitations honestly.
6. Map cross-cluster conceptual relationships (reinforces, contradicts, historicizes, refracts, problematizes) when 2 or more clusters exist (emit [] if 1 cluster), alongside unresolved contradictions and open questions.
7. Propose an adaptable Editorial Blueprint whose Act count (2–4 movements) and Act concepts directly mirror the user's query and Compositional Intent rather than stock academic formulas.`;

/**
 * Terms, cluster names, and stock citations from the illustrative 2026 Aesthetic Intelligence
 * write-up and legacy hardcoded templates that MUST NOT leak into unrelated zines.
 */
export const PROHIBITED_REFERENCE_LEAKAGE_TERMS: readonly string[] = [
  'Soft Brutalism',
  'Quiet Luxury 2.0',
  'Hyper-Femme Corporate',
  'Office Siren',
  'Mob Wife',
  'Corporate Bimbo',
  'Digital Pastoral',
  'Coastal Boho',
  'Cottagecore',
  'Poetcore',
  'Techno-Minimal Ascetic',
  'Gorpcore',
  'Archive Romanticism',
  'Frazzled It-Girl',
  'Optimized Authenticity',
  'Clean Girl',
  'Vanilla Girl',
  'That Girl',
  'Runway Calendar vs. Stream Calendar',
  'Did Micro-Trends Kill the Trend Cycle',
  'The Economy of #OOTD',
  'The Style Tribes of TikTok',
  'ThredUp Resale Report',
  'eBay acquires Depop',
  'The Case of the ICD-10s',
  'F29 / Z30.46',
  'Walter Benjamin, The Arcades Project',
  'Roland Barthes, Camera Lucida',
  'Atelier Archives, Monograph Series No. 04',
];

/**
 * Generic fashion, design, or aesthetic buzzwords that must not be injected into
 * domain-neutral research clusters, axes, or synthesis when absent from the inquiry.
 */
export const GENERIC_AESTHETIC_FASHION_TERMS: readonly string[] = [
  'aesthetic',
  'aesthetics',
  'fashion',
  'beauty',
  'brand',
  'brands',
  'style',
  'vibe',
  'vibes',
  'design',
  'chic',
  'luxury',
  'runway',
  'couture',
  'garment',
  'sartorial',
];

export interface InquiryContextInput {
  rawText: string;
  tone?: string;
  outputType?: string;
  compositionMode?: 'lite' | 'standard' | 'deep' | string;
  activeAnchors?: Array<string | { label?: string; category?: string }>;
  linkedContinuumTitles?: string[];
  activeReferenceBindings?: Array<{
    id?: string;
    title?: string;
    objectName?: string;
    role?: string;
    roles?: string[];
    url?: string;
    uri?: string;
    excerpt?: string;
    userInstruction?: string;
  }>;
  activeLenses?: Array<{
    id: string;
    weight?: number;
    mode?: string;
  }>;
  externalGroundedSources?: Array<{
    title: string;
    uri: string;
    method?: 'search_grounding' | 'maps_grounding';
    snippet?: string;
  }>;
  externalGroundedSummary?: string;
  mediaSummaries?: string[];
  entropySeed?: number;
}

export interface ParsedInquiryAgenda {
  cleanInquiry: string;
  primarySubject: string;
  centralThesis: string;
  editorialIntent: string;
  requestedDepth: string;
  requestedOutputType: string;
  inquiryProfile: InquiryScopeProfile;
  evidenceDensity: EvidenceDensityLevel;
  targetClusterCount: number;
  targetActCount: number;
  keyConcepts: string[];
  knowledgeDomains: string[];
  axes: {
    yAxis: { high: string; low: string };
    xAxis: { high: string; low: string };
  };
  researchObjective: string;
  retrievalQueries: string[];
  suppliedMaterialSummary: string;
  sources: ResearchSourceProvenance[];
}

interface DomainTaxonomyRule {
  domain: string;
  isDressOrAestheticDomain?: boolean;
  pattern: RegExp;
  axes: {
    yAxis: { high: string; low: string };
    xAxis: { high: string; low: string };
  };
  legacyCadence: {
    label: string;
    badge: string;
    cadence: string;
    trendDuration: string;
    gatekeepers: string;
    conversion: string;
  };
  contemporaryCadence: {
    label: string;
    badge: string;
    cadence: string;
    trendDuration: string;
    gatekeepers: string;
    conversion: string;
  };
}

const DOMAIN_TAXONOMY_RULES: readonly DomainTaxonomyRule[] = [
  {
    domain: 'Hydrology, Civil Infrastructure & Territorial Engineering',
    pattern: /\b(hydro\w*|dam|dams|reservoir|watershed|concrete|aggregate|canal|aqueduct|spillway|turbine|alpine|infrastructure|geotechnic\w*|water\s+governance)\b/i,
    axes: {
      yAxis: { high: 'TERRITORIAL SOVEREIGNTY / MEGASTRUCTURE', low: 'WATERSHED ECOLOGY / LOCAL COMMONS' },
      xAxis: { high: 'CALCULATED HYDRAULIC CONTROL', low: 'MATERIAL WEATHERING & SEDIMENT DRIFT' },
    },
    legacyCadence: {
      label: 'High-Modernist State Engineering Cycle',
      badge: '50–100 Year Lifespan',
      cadence: 'Multi-decade capital planning, geological surveying, and canton/state concessions',
      trendDuration: 'Half-century structural service windows and concession treaties',
      gatekeepers: 'Federal hydro-engineers, utility consortia, geological commissions',
      conversion: 'Watershed impoundment → baseload grid dispatch → municipal revenue',
    },
    contemporaryCadence: {
      label: 'Adaptive Climate & Relicensing Horizon',
      badge: 'Real-Time Telemetry',
      cadence: 'Seasonal glacial melt monitoring, Alkali-Silica concrete diagnostics, and grid balancing',
      trendDuration: 'Sub-hourly pumped-storage dispatch amidst multi-year ecological renegotiation',
      gatekeepers: 'Glaciologists, structural pathology labs, downstream municipalities, energy regulators',
      conversion: 'Sensor telemetry → structural remediation → renegotiated water-rights covenants',
    },
  },
  {
    domain: 'Biological Computation, Mycology & Non-Neural Cognition',
    pattern: /\b(physarum|slime[\s-]*mold|myceli\w*|hypha\w*|biological|cellular|microbiolog\w*|chemotaxis|morphogen\w*|organism|bio[\s-]*comput\w*|protoplasm\w*|pathfinding|neural|ecology)\b/i,
    axes: {
      yAxis: { high: 'EMERGENT NETWORK OPTIMIZATION', low: 'LOCAL BIOCHEMICAL OSCILLATION' },
      xAxis: { high: 'ALGORITHMIC FORMALIZATION', low: 'EMBODIED METABOLIC ADAPTATION' },
    },
    legacyCadence: {
      label: 'Classical Taxonomic & Mechanistic Biology',
      badge: 'Centralized Models',
      cadence: 'Controlled laboratory isolation and neuron-centric models of animal cognition',
      trendDuration: 'Decadal paradigm intervals across morphology and physiology',
      gatekeepers: 'Taxonomists, neurobiologists, classical ethology journals',
      conversion: 'Microscopic observation → classification → mechanistic stimulus-response theory',
    },
    contemporaryCadence: {
      label: 'Unconventional Bio-Computation & Basal Cognition',
      badge: 'Iterative Spatial Trials',
      cadence: 'Time-lapse spatial graph experiments coupled with computational network simulation',
      trendDuration: 'Hours-long cytoplasmic foraging cycles informing multi-disciplinary models',
      gatekeepers: 'Biophysicists, network theorists, unconventional computing researchers',
      conversion: 'Nutrient-node mapping → conductance pruning → fault-tolerant transport heuristics',
    },
  },
  {
    domain: 'Print History, Paleography & Typographic Materiality',
    pattern: /\b(typograph\w*|typeface|movable\s+type|press|calligraph\w*|ottoman|manuscript|ligature|punchcut\w*|printing|scribal|orthograph\w*|incunab\w*|colophon|folio|arabic\s+type|muteferrika|müteferrika)\b/i,
    axes: {
      yAxis: { high: 'IMPERIAL / INSTITUTIONAL CODIFICATION', low: 'SCRIBAL LINEAGE & CALLIGRAPHIC AUTHORITY' },
      xAxis: { high: 'MECHANICAL DISCRETIZATION', low: 'CURSIVE CONTINUITY & LIGATURE FLOW' },
    },
    legacyCadence: {
      label: 'Manuscript & Guild Scriptorium Economy',
      badge: 'Generational Mastery',
      cadence: 'Apprenticeship-certified copying, reed-pen calibration, and bespoke patronage commissions',
      trendDuration: 'Centuries-long continuity of canonical calligraphic hands',
      gatekeepers: 'Master calligraphers, court chancellery scribes, religious-legal scholars',
      conversion: 'Ijaza certification → manuscript copying → verified textual transmission',
    },
    contemporaryCadence: {
      label: 'Foundry Standardization & Print Circulation',
      badge: 'Editioned Imprints',
      cadence: 'Punchcutting, matrix casting, state-decreed secular editions, and cartographic engraving',
      trendDuration: 'Multi-year press runs punctuated by institutional and economic interruptions',
      gatekeepers: 'Court-chartered printers, typefounders, diplomatic modernizers, proofreaders',
      conversion: 'Metal punchcutting & matrix casting → editioned treatise → bureaucratic and scientific circulation',
    },
  },
  {
    domain: 'Architectural History, Urbanism & Spatial Politics',
    pattern: /\b(architect\w*|urban\w*|brutalis\w*|housing|zoning|civic|facade|spatial|monument\w*|pavilion|bauhaus|metabolis\w*|streetscape|plaza)\b/i,
    axes: {
      yAxis: { high: 'CIVIC MONUMENTALITY & MASTERPLAN', low: 'VERNACULAR INHABITATION & ADAPTIVE REUSE' },
      xAxis: { high: 'STRUCTURAL DETERMINISM', low: 'INCREMENTAL TEMPORAL PATINA' },
    },
    legacyCadence: {
      label: 'Masterplan & Civic Commission Horizon',
      badge: 'Decadal Construction',
      cadence: 'Municipal competitions, statutory zoning codes, and capital construction phases',
      trendDuration: 'Generational building lifecycles and preservation debates',
      gatekeepers: 'Municipal planning boards, chartered architects, heritage trusts',
      conversion: 'Commission brief → structural realization → lived civic occupation',
    },
    contemporaryCadence: {
      label: 'Post-Occupancy & Adaptive Contestation',
      badge: 'Continuous Retrofit',
      cadence: 'Resident appropriation, environmental retrofitting, and contested heritage listing',
      trendDuration: 'Multi-year occupancy shifts and adaptive reuse interventions',
      gatekeepers: 'Tenant coalitions, conservation engineers, urban historians',
      conversion: 'Post-occupancy friction → spatial modification → revised civic memory',
    },
  },
  {
    domain: 'Political Economy, Monetary History & Institutional Systems',
    pattern: /\b(econom\w*|monetary|currency|ledger|central\s+bank|trade|fiscal|debt|commodity|supply\s+chain|market|tariff|clearinghouse|sovereign\s+bond)\b/i,
    axes: {
      yAxis: { high: 'SOVEREIGN / INSTITUTIONAL CLEARING', low: 'INFORMAL & MERCHANT NETWORKS' },
      xAxis: { high: 'RULE-BOUND MONETARY DISCIPLINE', low: 'LIQUIDITY EXPANSION & CREDIT DRIFT' },
    },
    legacyCadence: {
      label: 'Treaty & Bullion/Statutory Settlement Regime',
      badge: 'Institutional Epochs',
      cadence: 'Statutory charters, periodic clearing settlements, and bilateral trade accords',
      trendDuration: 'Multi-decade monetary regimes and clearing conventions',
      gatekeepers: 'Treasury ministries, clearing banks, mercantile guilds',
      conversion: 'Reserve backing → credit issuance → physical settlement',
    },
    contemporaryCadence: {
      label: 'High-Velocity Balance-Sheet & Algorithmic Liquidity',
      badge: 'Continuous Settlement',
      cadence: 'Intraday collateral repricing, supply-chain telemetry, and policy signaling',
      trendDuration: 'Quarterly macro cycles overlaid with millisecond market microstructure',
      gatekeepers: 'Central bank committees, sovereign funds, settlement infrastructures',
      conversion: 'Policy signal → collateral reallocation → real-economy transmission',
    },
  },
  {
    domain: 'Cinema, Acoustics, Media Archaeology & Performance',
    pattern: /\b(cinema\w*|film\w*|montage|soundtrack|acoustic\w*|synthesiz\w*|radio|broadcast|tape|score|theat\w*|dramaturg\w*|apparatus|projection)\b/i,
    axes: {
      yAxis: { high: 'SPECTATORIAL APPARATUS & STAGING', low: 'INTIMATE PERCEPTUAL INTERIORITY' },
      xAxis: { high: 'FORMAL SCORE / STRUCTURAL MONTAGE', low: 'ALEATORY IMPROVISATION & SIGNAL NOISE' },
    },
    legacyCadence: {
      label: 'Theatrical & Physical Studio Repertoire',
      badge: 'Repertoire Seasons',
      cadence: 'Rehearsal cycles, analog studio mastering, and scheduled theatrical exhibition',
      trendDuration: 'Multi-year critical reception and repertory revival',
      gatekeepers: 'Festival programmers, conservatory ensembles, studio engineers',
      conversion: 'Score/script notation → staged capture → collective room reception',
    },
    contemporaryCadence: {
      label: 'Networked Circulation & Archival Remediation',
      badge: 'Modular Circulation',
      cadence: 'Digital restoration, stem deconstruction, and fragmented algorithmic replay',
      trendDuration: 'Rapid clip circulation alongside deep archival rediscovery',
      gatekeepers: 'Archival curators, acoustic engineers, distributed listener communities',
      conversion: 'Signal capture → format transcoding → plural interpretive contexts',
    },
  },
  {
    domain: 'Dress History, Sartorial Materiality & Garment Economies',
    isDressOrAestheticDomain: true,
    pattern: /\b(fashion|garment|couture|tailoring|textile|runway|wardrobe|sartorial|silhouette|beauty|cosmetic\w*|apparel)\b/i,
    axes: {
      yAxis: { high: 'PUBLIC SIGNIFICATION & SOCIAL THEATER', low: 'TACTILE SELF-POSSESSION & UTILITY' },
      xAxis: { high: 'CODIFIED ATELIER CONSTRUCTION', low: 'VERNACULAR STYLING & IMPROVISED WEAR' },
    },
    legacyCadence: {
      label: 'Atelier & Seasonal Collection Calendar',
      badge: 'Biannual Collections',
      cadence: 'Mill textile development, atelier fittings, and seasonal critical reviews',
      trendDuration: 'Multi-season silhouette evolution and wardrobe retention',
      gatekeepers: 'Textile mills, pattern cutters, independent critics, buyers',
      conversion: 'Atelier prototype → wholesale edition → lived garment patina',
    },
    contemporaryCadence: {
      label: 'Compressed Circulation & Secondary Archive Market',
      badge: 'Continuous Drops',
      cadence: 'Direct-to-audience releases, archival resale valuation, and rapid visual indexing',
      trendDuration: 'Accelerated visual turnover contested by durable archival collecting',
      gatekeepers: 'Archival dealers, styling communities, platform recommendation systems',
      conversion: 'Visual signal → rapid production or archival sourcing → secondary valuation',
    },
  },
];

const STOPWORDS = new Set([
  'about', 'above', 'across', 'after', 'against', 'along', 'among', 'around', 'because',
  'before', 'behind', 'below', 'beneath', 'beside', 'between', 'beyond', 'build', 'create',
  'could', 'despite', 'during', 'editorial', 'every', 'examine', 'explore', 'first', 'from',
  'generate', 'have', 'into', 'issue', 'make', 'more', 'most', 'other', 'over', 'plate',
  'please', 'should', 'since', 'some', 'study', 'such', 'than', 'that', 'their', 'them',
  'then', 'there', 'these', 'they', 'this', 'those', 'through', 'toward', 'under', 'until',
  'upon', 'using', 'very', 'what', 'when', 'where', 'which', 'while', 'with', 'within',
  'without', 'would', 'write', 'your', 'zine', 'mimi', 'draft', 'worktable', 'subject',
]);

const EVIDENCE_POOR_CUE_REGEX =
  /\b(lost|unrecorded|undocumented|unattested|missing\s+ledger|obscure|nonexistent|rumored|forgotten|fragmentary|erased\s+record|unknown\s+provenance|no\s+surviving)\b/i;

const STATEMENT_OVERREACH_REGEX =
  /\b(\d+(?:\.\d+)?%\s+of|empirically\s+proven|proves?\s+conclusively|undeniably\s+established|archival\s+records\s+confirm|peer-reviewed\s+consensus\s+proves|statistically\s+verified|definitively\s+demonstrates|(?:folio|box|ms\.|dossier)\s*#?\d{2,})\b/i;

/**
 * Returns true ONLY when a provenance record represents a retrieved external source
 * or an explicitly user-supplied documentary reference (accession or continuum issue).
 * Contextual Studio anchors/tags (`studio_context` / `studio_anchor`) are NOT documentary sources.
 */
export function isDocumentarySupportingSource(
  source?: ResearchSourceProvenance | null
): boolean {
  if (!source || typeof source.sourceId !== 'string' || !source.sourceId.trim()) {
    return false;
  }
  if (
    source.verificationStatus === 'studio_context' ||
    source.retrievalMethod === 'studio_anchor' ||
    source.retrievalStatus === 'contextual_only'
  ) {
    return false;
  }
  if (source.verificationStatus === 'verified_external') {
    return Boolean(source.uri && source.uri.trim().length > 0);
  }
  if (source.verificationStatus === 'user_supplied') {
    return Boolean(source.title && source.title.trim().length > 0);
  }
  return false;
}

/**
 * Evaluates a single claim against the verified/supplied documentary provenance map:
 * - Strips unsupported or contextual-only `citationIds`.
 * - Verifies that every `documented_fact` is supported by >= 1 retrieved or user-supplied documentary source;
 *   otherwise downgrades it to `analytical_inference` (`supportStatus: 'unsupported_downgraded'`).
 * - Flags claims that exceed the available evidence (`exceedsEvidence: true`), such as categorical empirical
 *   certainties without documentary support or exact quantitative/archival claims cited only to a bare title.
 * - Preserves `analytical_inference` and `speculative_interpretation` as distinct categories.
 */
export function evaluateAndEnforceClaimProvenance(
  claim: {
    claimId: string;
    statement: string;
    epistemicLevel?: string;
    citationIds?: unknown;
  },
  validDocumentarySources: Map<string, ResearchSourceProvenance>,
  inquiryContext: string = ''
): ResearchClaimRecord {
  const statement = String(claim.statement || '').trim();
  const rawCites = Array.isArray(claim.citationIds) ? claim.citationIds : [];
  const validCitationIds: string[] = [];
  const seen = new Set<string>();
  for (const rawId of rawCites) {
    const id = String(rawId || '').trim();
    if (!id || seen.has(id)) continue;
    const src = validDocumentarySources.get(id);
    if (src && isDocumentarySupportingSource(src)) {
      seen.add(id);
      validCitationIds.push(id);
    }
  }

  let level: EpistemicClaimLevel =
    claim.epistemicLevel === 'documented_fact' ||
    claim.epistemicLevel === 'analytical_inference' ||
    claim.epistemicLevel === 'speculative_interpretation'
      ? claim.epistemicLevel
      : 'analytical_inference';

  const citedDocs = validCitationIds
    .map((id) => validDocumentarySources.get(id)!)
    .filter(Boolean);

  const combinedAllowedEvidenceText = [
    inquiryContext,
    ...citedDocs.map((s) => `${s.title} ${s.excerptOrNote || ''}`),
  ]
    .join(' ')
    .toLowerCase();

  const overreachMatch = statement.match(STATEMENT_OVERREACH_REGEX);
  const matchedPhraseInEvidence = overreachMatch
    ? combinedAllowedEvidenceText.includes(overreachMatch[0].toLowerCase())
    : false;
  const hasUnbackedOverreach = Boolean(overreachMatch && !matchedPhraseInEvidence);

  const allCitesAreBareReferenceOnly =
    citedDocs.length > 0 &&
    citedDocs.every(
      (s) =>
        s.verificationStatus !== 'verified_external' &&
        (s.verificationDetail === 'user_supplied_reference_only' ||
          !s.excerptOrNote ||
          s.excerptOrNote.startsWith('Bound studio role:'))
    );

  let supportStatus: ClaimSupportStatus = 'contextual_unverified';
  let exceedsEvidence = false;
  let provenanceNote: string | undefined;

  if (level === 'documented_fact') {
    if (citedDocs.length === 0) {
      level = 'analytical_inference';
      supportStatus = 'unsupported_downgraded';
      exceedsEvidence = true;
      provenanceNote =
        'Downgraded from documented_fact to analytical_inference: no retrieved or explicitly supplied documentary source supports this claim.';
    } else if (hasUnbackedOverreach && allCitesAreBareReferenceOnly) {
      level = 'analytical_inference';
      supportStatus = 'exceeds_evidence_flagged';
      exceedsEvidence = true;
      provenanceNote =
        'Flagged and downgraded to analytical_inference: claim asserts granular quantitative or archival specifics exceeding an unexcerpted reference title.';
    } else if (hasUnbackedOverreach && !citedDocs.some((s) => Boolean(s.excerptOrNote))) {
      supportStatus = 'exceeds_evidence_flagged';
      exceedsEvidence = true;
      provenanceNote =
        'Source retrieved, but specific quantitative/categorical assertion exceeds retrieved snippet scope; verify against full primary text.';
      level = 'analytical_inference';
    } else {
      supportStatus = 'supported';
      exceedsEvidence = false;
    }
  } else if (level === 'analytical_inference') {
    if (hasUnbackedOverreach && citedDocs.length === 0) {
      supportStatus = 'exceeds_evidence_flagged';
      exceedsEvidence = true;
      provenanceNote =
        'Flagged: analytical inference asserts categorical or quantitative certainty without supporting documentary evidence.';
    } else if (citedDocs.length > 0) {
      supportStatus = 'inferred_from_sources';
      exceedsEvidence = false;
    } else {
      supportStatus = 'contextual_unverified';
      exceedsEvidence = false;
    }
  } else {
    // Preserve speculative_interpretation as a distinct category
    if (hasUnbackedOverreach && citedDocs.length === 0) {
      supportStatus = 'exceeds_evidence_flagged';
      exceedsEvidence = true;
      provenanceNote =
        'Flagged: speculative interpretation uses categorical empirical-certainty phrasing unsupported by evidence.';
    } else if (citedDocs.length > 0) {
      supportStatus = 'inferred_from_sources';
      exceedsEvidence = false;
    } else {
      supportStatus = 'contextual_unverified';
      exceedsEvidence = false;
    }
  }

  return {
    claimId: claim.claimId,
    statement,
    epistemicLevel: level,
    citationIds: validCitationIds,
    supportStatus,
    exceedsEvidence,
    ...(provenanceNote ? { provenanceNote } : {}),
  };
}

function stripInternalBundles(rawText: string): {
  cleanInquiry: string;
  extractedSubject?: string;
  extractedThesis?: string;
  extractedIntent?: string;
  extractedDepth?: string;
} {
  const raw = String(rawText || '').trim();
  const subjectMatch = raw.match(/·\s*Subject:\s*([^\n]+)/i);
  const thesisMatch = raw.match(/·\s*Central Thesis:\s*([^\n]+)/i);
  const intentMatch = raw.match(/Intent:\s*([A-Z_]+)/i);
  const depthMatch = raw.match(/·\s*Requested Editorial Depth:\s*([^\n]+)/i);

  const cleanInquiry = raw
    .replace(/\s*---\s*\[MIMI EDITORIAL INTELLIGENCE\s*\/\/\s*BOUNDED CONTEXT BUNDLE\][\s\S]*$/i, '')
    .replace(/\s*\[(?:BIOSEMIOTIC LENS\s*\/\/|STUDIO SESSION CONFIGURATION|PALIMPSEST DIRECTIVE\s*\/\/)[\s\S]*$/i, '')
    .replace(/\s*\[RESOLVED \*TAG SPECIMEN CABINET[\s\S]*$/i, '')
    .replace(/\[BOUND \*NAME-TAG[\s\S]*$/i, '')
    .trim();

  return {
    cleanInquiry:
      cleanInquiry ||
      subjectMatch?.[1]?.trim() ||
      thesisMatch?.[1]?.trim() ||
      'Interdisciplinary Cultural Inquiry',
    extractedSubject: subjectMatch?.[1]?.trim(),
    extractedThesis: thesisMatch?.[1]?.trim(),
    extractedIntent: intentMatch?.[1]?.trim(),
    extractedDepth: depthMatch?.[1]?.trim(),
  };
}

function toTitlePhrase(input: string): string {
  return input
    .trim()
    .split(/\s+/)
    .map((word, idx) => {
      const lower = word.toLowerCase();
      if (idx > 0 && ['of', 'in', 'on', 'and', 'the', 'to', 'for', 'vs.', 'vs'].includes(lower)) {
        return lower;
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

function tokenizeMeaningfulWords(text: string): string[] {
  return String(text || '')
    .replace(/[“”"()[\]{}.,:;!?/\\—–]+/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^[^a-zA-Z0-9À-ÿ]+|[^a-zA-Z0-9À-ÿ]+$/g, ''))
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w.toLowerCase()));
}

function extractDomainConcepts(text: string): string[] {
  const cleaned = text
    .replace(/[“”"()[\]{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const phraseCandidates: string[] = [];
  const clauses = cleaned.split(/[,:;—–\-]|\b(?:and|versus|vs\.?|between|amidst|against|through|in)\b/i);
  for (const clause of clauses) {
    const words = clause
      .trim()
      .split(/\s+/)
      .map((w) => w.replace(/^[^a-zA-Z0-9À-ÿ]+|[^a-zA-Z0-9À-ÿ]+$/g, ''))
      .filter((w) => w.length >= 3 && !STOPWORDS.has(w.toLowerCase()));
    if (words.length >= 2 && words.length <= 4) {
      phraseCandidates.push(toTitlePhrase(words.join(' ')));
    } else if (words.length > 4) {
      phraseCandidates.push(toTitlePhrase(words.slice(0, 3).join(' ')));
      phraseCandidates.push(toTitlePhrase(words.slice(-3).join(' ')));
    }
  }

  const singleTerms = cleaned
    .split(/\s+/)
    .map((w) => w.replace(/^[^a-zA-Z0-9À-ÿ-]+|[^a-zA-Z0-9À-ÿ-]+$/g, ''))
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w.toLowerCase()))
    .map((w) => toTitlePhrase(w));

  const deduped: string[] = [];
  const seen = new Set<string>();
  for (const item of [...phraseCandidates, ...singleTerms]) {
    const key = item.toLowerCase();
    if (!seen.has(key) && item.length >= 3) {
      seen.add(key);
      deduped.push(item);
    }
    if (deduped.length >= 10) break;
  }

  return deduped.length > 0
    ? deduped
    : ['Primary Phenomenon', 'Historical Context', 'Material Mechanism', 'Institutional Reception'];
}

function extractDomainFromUrl(uri?: string): string | undefined {
  if (!uri) return undefined;
  try {
    const parsed = new URL(uri);
    return parsed.hostname.replace(/^www\./i, '');
  } catch {
    return undefined;
  }
}

function assessInquiryScopeAndDensity(params: {
  cleanInquiry: string;
  meaningfulTokens: string[];
  matchedRulesCount: number;
  documentarySourceCount: number;
  verifiedExternalCount: number;
  compositionMode?: string;
}): {
  inquiryProfile: InquiryScopeProfile;
  evidenceDensity: EvidenceDensityLevel;
  targetClusterCount: number;
  targetActCount: number;
} {
  const {
    cleanInquiry,
    meaningfulTokens,
    matchedRulesCount,
    documentarySourceCount,
    verifiedExternalCount,
    compositionMode,
  } = params;

  const isExplicitEvidencePoor = EVIDENCE_POOR_CUE_REGEX.test(cleanInquiry);
  const wordCount = meaningfulTokens.length;

  // 1. Ambiguous / ultra-terse prompts (1-2 meaningful words, no documentary sources)
  if (wordCount <= 2 && documentarySourceCount === 0) {
    const clusterCount = wordCount <= 1 ? 1 : 2;
    return {
      inquiryProfile: 'ambiguous',
      evidenceDensity: 'evidence_poor',
      targetClusterCount: clusterCount,
      targetActCount: 2,
    };
  }

  // 2. Deliberately evidence-poor / unrecorded / lost-record inquiries without external verification
  if (isExplicitEvidencePoor && verifiedExternalCount === 0) {
    return {
      inquiryProfile: 'evidence_poor',
      evidenceDensity: documentarySourceCount > 0 ? 'sparse' : 'evidence_poor',
      targetClusterCount: 2,
      targetActCount: 2,
    };
  }

  // 3. Narrow single-focus inquiries (3-5 meaningful tokens, <=1 domain, no documentary sources)
  if (wordCount <= 5 && matchedRulesCount <= 1 && documentarySourceCount === 0) {
    return {
      inquiryProfile: 'narrow',
      evidenceDensity: 'sparse',
      targetClusterCount: wordCount <= 3 ? 2 : 3,
      targetActCount: wordCount <= 3 ? 2 : compositionMode === 'lite' ? 3 : 4,
    };
  }

  // 4. Interdisciplinary inquiries (2+ distinct domain rules or explicit multi-domain span with rich tokens)
  if (matchedRulesCount >= 2) {
    const density: EvidenceDensityLevel =
      verifiedExternalCount >= 2
        ? 'rich'
        : documentarySourceCount >= 1
        ? 'moderate'
        : isExplicitEvidencePoor
        ? 'sparse'
        : 'moderate';
    const clusterCount = isExplicitEvidencePoor ? 3 : verifiedExternalCount >= 2 ? 5 : 4;
    return {
      inquiryProfile: 'interdisciplinary',
      evidenceDensity: density,
      targetClusterCount: clusterCount,
      targetActCount: compositionMode === 'lite' ? 3 : 4,
    };
  }

  // 5. Substantive domain-specific inquiries
  const density: EvidenceDensityLevel =
    verifiedExternalCount >= 2
      ? 'rich'
      : documentarySourceCount >= 1
      ? 'moderate'
      : wordCount >= 7
      ? 'moderate'
      : 'sparse';
  const targetClusterCount = density === 'sparse' ? 3 : 4;
  const targetActCount = compositionMode === 'lite' ? 3 : 4;

  return {
    inquiryProfile: 'domain_specific',
    evidenceDensity: density,
    targetClusterCount,
    targetActCount,
  };
}

/**
 * Step 1–4 of the Query-Dependent Research Pipeline:
 * Interprets the inquiry, assesses adaptive scope & evidence density, identifies genuine
 * knowledge domains, formulates retrieval queries, and builds the provenance registry
 * distinguishing source retrieval, source verification, and documentary eligibility.
 */
export function deriveInquiryResearchAgenda(input: InquiryContextInput): ParsedInquiryAgenda {
  const {
    cleanInquiry,
    extractedSubject,
    extractedThesis,
    extractedIntent,
    extractedDepth,
  } = stripInternalBundles(input.rawText);

  const combinedCorpus = [
    cleanInquiry,
    extractedSubject || '',
    extractedThesis || '',
    ...(input.activeAnchors || []).map((a) => (typeof a === 'string' ? a : a?.label || '')),
    ...(input.activeReferenceBindings || []).map(
      (b) => `${b.objectName || b.title || ''} ${b.userInstruction || b.excerpt || ''}`
    ),
  ]
    .join(' ')
    .trim();

  const meaningfulTokens = tokenizeMeaningfulWords(
    extractedSubject ? `${extractedSubject} ${cleanInquiry}` : cleanInquiry
  );
  const concepts = extractDomainConcepts(
    extractedSubject ? `${extractedSubject}: ${cleanInquiry}` : cleanInquiry
  );
  const primarySubject = extractedSubject || concepts[0] || cleanInquiry.slice(0, 64);
  const centralThesis =
    extractedThesis ||
    `Examining the structural, historical, and material tensions shaping ${cleanInquiry}.`;

  // Match genuine knowledge domains from query content (never defaulting to fashion/beauty/design)
  const matchedRules = DOMAIN_TAXONOMY_RULES.filter((rule) => rule.pattern.test(combinedCorpus));
  const knowledgeDomains: string[] = matchedRules.map((r) => r.domain);

  if (knowledgeDomains.length === 0) {
    const c0 = concepts[0] || 'Cultural Inquiry';
    const c1 = concepts[1] || 'Historical Lineage';
    knowledgeDomains.push(
      `${c0} Studies & Material History`,
      `Comparative ${c1} & Institutional Analysis`,
      'Critical Epistemology & Archival Reception'
    );
  } else if (knowledgeDomains.length === 1) {
    knowledgeDomains.push(
      `Historical & Institutional Context of ${concepts[0] || primarySubject}`,
      `Material & Methodological Analysis`
    );
  }

  const primaryRule = matchedRules[0];
  const axes = primaryRule
    ? primaryRule.axes
    : {
        yAxis: {
          high: `INSTITUTIONAL CODIFICATION OF ${(concepts[0] || primarySubject).toUpperCase().slice(0, 28)}`,
          low: `SITUATED PRACTICE & COUNTER-EVIDENCE`,
        },
        xAxis: {
          high: `FORMAL / SYSTEMIC DETERMINATION`,
          low: `CONTINGENT DRIFT & HISTORICAL FRICTION`,
        },
      };

  const nowIso = new Date().toISOString();
  const sources: ResearchSourceProvenance[] = [];
  const seenUris = new Set<string>();

  for (const ext of input.externalGroundedSources || []) {
    if (!ext?.uri || seenUris.has(ext.uri)) continue;
    seenUris.add(ext.uri);
    const hasSnippet = Boolean(ext.snippet && ext.snippet.trim().length > 0);
    sources.push({
      sourceId: `src_ext_${String(sources.length + 1).padStart(2, '0')}`,
      title: ext.title || extractDomainFromUrl(ext.uri) || 'External Grounded Source',
      uri: ext.uri,
      domain: extractDomainFromUrl(ext.uri),
      retrievalMethod: ext.method || 'search_grounding',
      retrievedAt: nowIso,
      retrievalStatus: 'retrieved',
      verificationStatus: 'verified_external',
      verificationDetail: 'verified_grounding_uri',
      excerptOrNote: hasSnippet ? ext.snippet!.trim() : undefined,
    });
  }

  for (const binding of input.activeReferenceBindings || []) {
    const label = binding.objectName || binding.title || binding.id;
    if (!label) continue;
    const uri =
      binding.uri ||
      (binding.url && !binding.url.startsWith('data:') && !binding.url.startsWith('blob:')
        ? binding.url
        : undefined);
    const resolvedExcerpt = (binding.excerpt || binding.userInstruction || '').trim();
    const hasPrimaryExcerpt = resolvedExcerpt.length > 0;
    const resolvedRole = binding.role || binding.roles?.[0];
    sources.push({
      sourceId: `src_acc_${String(sources.length + 1).padStart(2, '0')}`,
      title: label,
      uri,
      domain: extractDomainFromUrl(uri),
      retrievalMethod: 'user_supplied_accession',
      retrievedAt: nowIso,
      retrievalStatus: 'user_provided',
      verificationStatus: 'user_supplied',
      verificationDetail: hasPrimaryExcerpt
        ? 'user_supplied_with_excerpt'
        : 'user_supplied_reference_only',
      excerptOrNote: hasPrimaryExcerpt
        ? resolvedExcerpt
        : resolvedRole
        ? `Bound studio role: ${resolvedRole}`
        : undefined,
    });
  }

  const anchorLabels = (input.activeAnchors || [])
    .map((a) => (typeof a === 'string' ? a : a?.label || ''))
    .filter(Boolean);
  for (const anchor of anchorLabels.slice(0, 4)) {
    sources.push({
      sourceId: `src_anc_${String(sources.length + 1).padStart(2, '0')}`,
      title: `Studio Anchor: ${anchor}`,
      retrievalMethod: 'studio_anchor',
      retrievedAt: nowIso,
      retrievalStatus: 'contextual_only',
      verificationStatus: 'studio_context',
      verificationDetail: 'contextual_tag_only',
      excerptOrNote: 'Contextual Studio framing tag; non-documentary.',
    });
  }

  for (const contTitle of (input.linkedContinuumTitles || []).slice(0, 3)) {
    sources.push({
      sourceId: `src_cnt_${String(sources.length + 1).padStart(2, '0')}`,
      title: `Continuum Companion Issue: ${contTitle}`,
      retrievalMethod: 'continuum_issue',
      retrievedAt: nowIso,
      retrievalStatus: 'user_provided',
      verificationStatus: 'user_supplied',
      verificationDetail: 'user_supplied_reference_only',
    });
  }

  const documentarySources = sources.filter(isDocumentarySupportingSource);
  const verifiedExternalCount = documentarySources.filter(
    (s) => s.verificationStatus === 'verified_external'
  ).length;

  const {
    inquiryProfile,
    evidenceDensity,
    targetClusterCount,
    targetActCount,
  } = assessInquiryScopeAndDensity({
    cleanInquiry,
    meaningfulTokens,
    matchedRulesCount: matchedRules.length,
    documentarySourceCount: documentarySources.length,
    verifiedExternalCount,
    compositionMode: input.compositionMode,
  });

  const cA = concepts[0] || primarySubject;
  const cB = concepts[1] || knowledgeDomains[0];
  const cC = concepts[2] || 'primary archival evidence';

  const retrievalQueries = [
    `${cleanInquiry} primary historical sources empirical evidence`,
    `${cA} ${cB} institutional mechanisms technical analysis`,
    `${cA} ${cC} scholarly debate counterarguments limitations`,
    ...(targetClusterCount >= 3
      ? [`${primarySubject} comparative case studies material consequences`]
      : []),
  ];

  const suppliedParts: string[] = [];
  if (verifiedExternalCount > 0) {
    suppliedParts.push(`${verifiedExternalCount} externally retrieved reference(s)`);
  }
  if (input.activeReferenceBindings?.length) {
    suppliedParts.push(`${input.activeReferenceBindings.length} bound reference specimen(s)`);
  }
  if (input.linkedContinuumTitles?.length) {
    suppliedParts.push(`${input.linkedContinuumTitles.length} linked continuum issue(s)`);
  }
  if (anchorLabels.length) {
    suppliedParts.push(`${anchorLabels.length} contextual Studio anchor(s)`);
  }
  if (input.mediaSummaries?.length) {
    suppliedParts.push(`${input.mediaSummaries.length} uploaded media asset(s)`);
  }
  if (input.activeLenses?.length) {
    suppliedParts.push(
      `interpretive lenses: ${input.activeLenses.map((l) => l.id).join(', ')}`
    );
  }

  return {
    cleanInquiry,
    primarySubject,
    centralThesis,
    editorialIntent:
      extractedIntent ||
      (input.compositionMode === 'deep' ? 'CRITICAL_MONOGRAPH' : 'ANALYTICAL_ESSAY'),
    requestedDepth: extractedDepth || String(input.compositionMode || 'standard'),
    requestedOutputType: input.outputType || 'zine',
    inquiryProfile,
    evidenceDensity,
    targetClusterCount,
    targetActCount,
    keyConcepts: concepts,
    knowledgeDomains,
    axes,
    researchObjective: `Investigate "${cleanInquiry}" across ${knowledgeDomains.slice(0, 2).join(' and ')} (${inquiryProfile.replace('_', ' ')} scope; ${evidenceDensity.replace('_', ' ')} evidence), separating documented evidence from analytical inference and speculative interpretation.`,
    retrievalQueries,
    suppliedMaterialSummary:
      suppliedParts.length > 0
        ? suppliedParts.join(', ')
        : 'Direct text inquiry without external web retrieval or uploaded primary specimens',
    sources,
  };
}

/**
 * Detects unintended leakage of the illustrative 2026 Fashion & Beauty Aesthetic Intelligence
 * write-up or legacy hardcoded Benjamin/Barthes/ICD-10 strings when NOT present in user input.
 */
export function detectReferenceWriteupLeakage(
  candidateTextOrJson: unknown,
  userInquiryContext: string = ''
): string[] {
  const serialized =
    typeof candidateTextOrJson === 'string'
      ? candidateTextOrJson
      : JSON.stringify(candidateTextOrJson || '');
  const lowerSerialized = serialized.toLowerCase();
  const lowerInquiry = String(userInquiryContext || '').toLowerCase();

  const leaked: string[] = [];
  for (const term of PROHIBITED_REFERENCE_LEAKAGE_TERMS) {
    const needle = term.toLowerCase();
    if (lowerSerialized.includes(needle) && !lowerInquiry.includes(needle)) {
      leaked.push(term);
    }
  }
  return leaked;
}

/**
 * Detects generic fashion, design, or aesthetic vocabulary injected into cluster names,
 * axes, domain labels, or synthesis prose when the user's inquiry does not mention those fields.
 */
function collectProseValues(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(collectProseValues);
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).flatMap(([, v]) =>
      collectProseValues(v)
    );
  }
  return [];
}

export function detectUnjustifiedFashionDesignTerms(
  candidateProseOrList: string | string[] | object,
  userInquiryContext: string = ''
): string[] {
  const text =
    typeof candidateProseOrList === 'string'
      ? candidateProseOrList
      : collectProseValues(candidateProseOrList).join(' ');
  const lowerInquiry = String(userInquiryContext || '').toLowerCase();

  // If the inquiry itself explicitly concerns dress/fashion/design/aesthetics, those terms are native
  const inquiryAllows = DOMAIN_TAXONOMY_RULES.some(
    (r) => r.isDressOrAestheticDomain && r.pattern.test(lowerInquiry)
  );
  if (inquiryAllows) return [];

  const found: string[] = [];
  for (const word of GENERIC_AESTHETIC_FASHION_TERMS) {
    const wordRegex = new RegExp(`\\b${word}\\b`, 'i');
    if (wordRegex.test(text) && !wordRegex.test(lowerInquiry)) {
      found.push(word);
    }
  }
  return found;
}

function buildDomainTemporalHorizon(agenda: ParsedInquiryAgenda): AestheticClockSpec {
  const matchedRule = DOMAIN_TAXONOMY_RULES.find((r) =>
    agenda.knowledgeDomains.includes(r.domain)
  );

  if (matchedRule) {
    return {
      modelName: `${matchedRule.legacyCadence.label} vs. ${matchedRule.contemporaryCadence.label}`,
      horizonSubtitle: `Temporal & Institutional Comparison across ${matchedRule.domain}`,
      legacyLabel: matchedRule.legacyCadence.label,
      legacyBadge: matchedRule.legacyCadence.badge,
      contemporaryLabel: matchedRule.contemporaryCadence.label,
      contemporaryBadge: matchedRule.contemporaryCadence.badge,
      legacyClock: {
        cadence: matchedRule.legacyCadence.cadence,
        trendDuration: matchedRule.legacyCadence.trendDuration,
        gatekeepers: matchedRule.legacyCadence.gatekeepers,
        conversion: matchedRule.legacyCadence.conversion,
      },
      streamClock: {
        cadence: matchedRule.contemporaryCadence.cadence,
        trendDuration: matchedRule.contemporaryCadence.trendDuration,
        gatekeepers: matchedRule.contemporaryCadence.gatekeepers,
        conversion: matchedRule.contemporaryCadence.conversion,
      },
      keyShifts: [
        `Realignment of authority within ${agenda.primarySubject} from centralized gatekeeping toward contested empirical verification`,
        `Tension between long-duration material constraints and accelerated operational demands in ${agenda.keyConcepts[0] || agenda.primarySubject}`,
        `Requirement to separate documented primary-source evidence from retrospective institutional mythmaking`,
      ],
    };
  }

  const c0 = agenda.keyConcepts[0] || agenda.primarySubject;
  const c1 = agenda.keyConcepts[1] || agenda.knowledgeDomains[0];

  return {
    modelName: `Canonical Institutional Cadence vs. Contemporary Re-Evaluation (${c0})`,
    horizonSubtitle: `Comparative Temporal Dynamics in ${agenda.knowledgeDomains[0]}`,
    legacyLabel: 'Foundational / Archival Horizon',
    legacyBadge: 'Long-Duration',
    contemporaryLabel: 'Contemporary Analytical Horizon',
    contemporaryBadge: 'Active Contestation',
    legacyClock: {
      cadence: `Archival codification, treatise publication, and institutional stewardship around ${c0}`,
      trendDuration: 'Multi-decade disciplinary paradigms and material lifecycles',
      gatekeepers: `Canonical institutions, specialist guilds, and archival custodians in ${agenda.knowledgeDomains[0]}`,
      conversion: 'Primary material practice → formal codification → canonical lineage',
    },
    streamClock: {
      cadence: `Cross-disciplinary re-examination, comparative fieldwork, and critical reassessment of ${c0} and ${c1}`,
      trendDuration: 'Iterative research cycles testing inherited assumptions against material evidence',
      gatekeepers: 'Interdisciplinary scholars, practitioners, archivists, and field investigators',
      conversion: 'Empirical anomaly → cross-domain synthesis → revised analytical framework',
    },
    keyShifts: [
      `Shift from treating ${c0} as an isolated object toward reading its broader ecological, technical, and institutional relations`,
      `Explicit confrontation between inherited canonical narratives and material or archival counter-evidence around ${c1}`,
      `Methodological insistence on source provenance and transparent evidentiary boundaries`,
    ],
  };
}

function formatEditorialRegister(tone: string | undefined, agenda: ParsedInquiryAgenda): string {
  const rawTone = String(tone || 'Analytical').trim();
  const isDressDomain = DOMAIN_TAXONOMY_RULES.some(
    (r) => r.isDressOrAestheticDomain && agenda.knowledgeDomains.includes(r.domain)
  );
  const normalizedTone =
    !isDressDomain && /^chic$/i.test(rawTone) ? 'Measured Literary' : rawTone;
  return `Culturally and historically situated ${normalizedTone} criticism grounded in ${agenda.knowledgeDomains[0]}`;
}

/**
 * Synthesizes a complete, deterministic, query-dependent ZineResearchIntelligence packet
 * when running in explicit offline/template mode or when Stage 1 model synthesis is unavailable.
 *
 * Guarantees:
 * - Zero reliance on the 2026 Fashion & Beauty write-up.
 * - Zero fabricated URLs or fake scholarly citations.
 * - Every `documented_fact` is backed by a retrieved or user-supplied documentary source;
 *   when no documentary source exists, only `analytical_inference` and `speculative_interpretation` are emitted.
 * - Adaptive cluster count (1–2 for ambiguous/evidence-poor, 2–3 for narrow/sparse, 3–5 for substantive/interdisciplinary).
 */
export function synthesizeDeterministicResearchIntelligence(
  input: InquiryContextInput
): ZineResearchIntelligence {
  const agenda = deriveInquiryResearchAgenda(input);
  const c0 = agenda.keyConcepts[0] || agenda.primarySubject;
  const c1 = agenda.keyConcepts[1] || 'Material Mechanism';
  const c2 = agenda.keyConcepts[2] || 'Institutional Framework';
  const c3 = agenda.keyConcepts[3] || 'Historical Reception';
  const c4 = agenda.keyConcepts[4] || 'Cross-Domain Transmission';

  const documentarySources = agenda.sources.filter(isDocumentarySupportingSource);
  const validDocumentaryMap = new Map<string, ResearchSourceProvenance>(
    documentarySources.map((s) => [s.sourceId, s])
  );

  const hasVerifiedExternal = documentarySources.some(
    (s) => s.verificationStatus === 'verified_external'
  );
  const hasUserSupplied = documentarySources.some(
    (s) => s.verificationStatus === 'user_supplied'
  );
  const baseConfidence: SourceConfidenceLevel = hasVerifiedExternal
    ? 'moderate'
    : hasUserSupplied
    ? 'preliminary'
    : 'unverified_context';

  const defaultLimitation =
    agenda.inquiryProfile === 'evidence_poor' && !hasVerifiedExternal
      ? `Evidence-poor inquiry ("${agenda.cleanInquiry.slice(0, 72)}"): primary records referenced in the prompt were not externally retrieved or verified; synthesis is intentionally restricted to ${agenda.targetClusterCount} analytical cluster(s) and non-factual epistemic framing.`
      : hasVerifiedExternal
      ? `Grounded in ${documentarySources.filter((s) => s.verificationStatus === 'verified_external').length} retrieved external source(s); interpretive synthesis organized deterministically and should be cross-checked against full primary texts.`
      : hasUserSupplied
      ? 'Derived from user-supplied studio accessions without live external web verification; broad historical claims remain preliminary.'
      : 'Generated without live external web search or uploaded primary documents; claims represent analytical inference and speculative interpretation requiring primary-source verification.';

  const primaryDocIds = documentarySources.slice(0, 2).map((s) => s.sourceId);
  const citationStrings =
    documentarySources.length > 0
      ? documentarySources
          .slice(0, 3)
          .map((s) => (s.uri ? `${s.title} (${s.uri})` : `${s.title} [${s.retrievalMethod}]`))
      : [
          `Unverified Studio Context — No external or documentary primary sources retrieved for "${agenda.cleanInquiry.slice(0, 72)}"`,
        ];

  const candidateClusterDefs: Array<{
    slug: string;
    name: string;
    subtitle: string;
    definition: string;
    signals: string[];
    formalSignals: string;
    anchors: string[];
    drivers: string;
    trajectory: string;
  }> = [
    {
      slug: 'material_substrate',
      name: `Material & Evidentiary Substrate of ${c0}`,
      subtitle: `${c0} · Physical Constraints & Observable Traces`,
      definition: `Examines the physical, technical, and documentary conditions through which ${c0.toLowerCase()} is attested—foregrounding measurable constraints, wear, tolerances, and surviving evidentiary traces.`,
      signals: [
        `Material composition and structural tolerances in ${c0.toLowerCase()}`,
        `Operational friction between formal specification and field conditions`,
        `Diagnostic traces left by aging, iteration, or environmental stress`,
      ],
      formalSignals: `Direct material legibility, structural articulation, and empirical trace analysis across ${c0.toLowerCase()}.`,
      anchors: [agenda.knowledgeDomains[0], `${c0} Documentary Record`],
      drivers: `Need to ground ${agenda.primarySubject.toLowerCase()} in observable mechanisms and explicit evidentiary boundaries rather than unverified lore.`,
      trajectory: 'foundational_substrate',
    },
    {
      slug: 'institutional_codification',
      name: `Institutional & Governance Regimes around ${c1}`,
      subtitle: `${c1} · Standards, Authority & Classification`,
      definition: `Tracks how institutions, charters, technical standards, or canonical authorities organize, legitimate, or omit ${c1.toLowerCase()} in relation to ${c0.toLowerCase()}.`,
      signals: [
        `Regulatory, archival, or guild standards governing ${c1.toLowerCase()}`,
        `Administrative classification and record-keeping instruments`,
        `Jurisdictional or disciplinary boundary maintenance`,
      ],
      formalSignals: `Codified protocols, archival registries, and formal classification systems shaping ${c1.toLowerCase()}.`,
      anchors: [agenda.knowledgeDomains[1] || agenda.knowledgeDomains[0], `${c2} Governance`],
      drivers: `Institutional effort to stabilize unpredictable material or social realities through formal rules and measurement.`,
      trajectory: 'institutional_tension',
    },
    {
      slug: 'counter_practice',
      name: `Counter-Practices & Situated Friction in ${c2}`,
      subtitle: `${c2} · Tacit Practice & Contested Boundaries`,
      definition: `Investigates where lived practice, practitioner tacit knowledge, or ecological and historical contingency resists top-down standardization around ${c2.toLowerCase()}.`,
      signals: [
        `Practitioner adaptations and tacit operational knowledge`,
        `Sites of friction where formal models fail local complexity`,
        `Hybrid compromises between inherited lineage and new tooling`,
      ],
      formalSignals: `Localized anomalies, vernacular modifications, and contested boundaries in ${c2.toLowerCase()}.`,
      anchors: [`Situated ${c2} Practice`, agenda.knowledgeDomains[0]],
      drivers: `Persistence of embodied skill, local specificity, and historical contingency against homogenizing systems.`,
      trajectory: 'contested_adaptation',
    },
    {
      slug: 'comparative_refraction',
      name: `Cross-Disciplinary Refraction & Open Stakes of ${c3}`,
      subtitle: `${c3} · Epistemic Legacy & Re-Interpretation`,
      definition: `Synthesizes what "${agenda.cleanInquiry}" reveals across ${agenda.knowledgeDomains.slice(0, 2).join(' and ')}, highlighting open empirical and historiographic questions.`,
      signals: [
        `Cross-domain transfer of models derived from ${c0.toLowerCase()}`,
        `Methodological limits of retrospective analogy`,
        `Unresolved questions requiring archival or experimental inquiry`,
      ],
      formalSignals: `Comparative models, historiographic reassessment, and explicit epistemic boundary-setting.`,
      anchors: [agenda.knowledgeDomains[agenda.knowledgeDomains.length - 1], 'Comparative Historiography'],
      drivers: `Demand for intellectually honest synthesis that preserves historical and technical specificity while illuminating broader stakes.`,
      trajectory: 'active_reassessment',
    },
    {
      slug: 'interdisciplinary_transmission',
      name: `Systemic Transmission & Secondary Consequences in ${c4}`,
      subtitle: `${c4} · Cross-Domain Coupling`,
      definition: `Traces how structural shifts in ${c0.toLowerCase()} propagate across adjacent infrastructures and epistemic regimes in ${agenda.knowledgeDomains[1] || agenda.knowledgeDomains[0]}.`,
      signals: [
        `Second-order coupling between ${c0.toLowerCase()} and ${c4.toLowerCase()}`,
        `Feedback loops across technical and institutional scales`,
      ],
      formalSignals: `Multi-scale network and institutional coupling indicators.`,
      anchors: [agenda.knowledgeDomains[0], agenda.knowledgeDomains[1] || 'Systems Historiography'],
      drivers: `Interdisciplinary convergence across previously separated domains.`,
      trajectory: 'cross_domain_coupling',
    },
  ];

  const selectedDefs = candidateClusterDefs.slice(
    0,
    Math.max(1, Math.min(candidateClusterDefs.length, agenda.targetClusterCount))
  );

  const clusters: CulturalClusterSpec[] = selectedDefs.map((cd, idx) => ({
    clusterId: `cluster_${idx + 1}_${cd.slug}`,
    name: cd.name,
    subtitle: cd.subtitle,
    definition: cd.definition,
    visualCodes: cd.signals,
    beautyCodes: cd.formalSignals,
    brandAnchors: cd.anchors,
    psychologicalDrivers: cd.drivers,
    growthTrajectory: cd.trajectory,
    citations: citationStrings,
    domainAnchorsLabel: 'Domain & Institutional Anchors',
    formalSignalsLabel: 'Material & Formal Signals',
    structuralDriversLabel: 'Structural & Epistemic Drivers',
    epistemicConfidence: baseConfidence,
    evidenceLimitations: defaultLimitation,
    stackIds: [`stack_0${idx + 1}`],
  }));

  const informationStacks: InformationStack[] = clusters.map((cluster, idx) => {
    const stackId = `stack_0${idx + 1}`;
    const nextCluster = clusters.length > 1 ? clusters[(idx + 1) % clusters.length] : null;
    const rawClaims: Array<{
      claimId: string;
      statement: string;
      epistemicLevel: EpistemicClaimLevel;
      citationIds: string[];
    }> = [];

    if (documentarySources.length > 0) {
      const leadDoc = documentarySources[idx % documentarySources.length];
      rawClaims.push({
        claimId: `${stackId}_c1`,
        statement: leadDoc.excerptOrNote && !leadDoc.excerptOrNote.startsWith('Bound studio role:')
          ? `Retrieved/supplied documentary record (${leadDoc.title}) attests: ${leadDoc.excerptOrNote}`
          : `Supplied documentary source "${leadDoc.title}" anchors "${agenda.cleanInquiry}" within ${agenda.knowledgeDomains[0]}.`,
        epistemicLevel: 'documented_fact',
        citationIds: [leadDoc.sourceId],
      });
    } else {
      rawClaims.push({
        claimId: `${stackId}_c1`,
        statement: `Working analytical premise: "${agenda.cleanInquiry}" situates ${c0.toLowerCase()} at the intersection of ${agenda.knowledgeDomains.slice(0, 2).join(' and ')}, pending primary archival verification.`,
        epistemicLevel: 'analytical_inference',
        citationIds: [],
      });
    }

    rawClaims.push({
      claimId: `${stackId}_c2`,
      statement: cluster.definition,
      epistemicLevel: 'analytical_inference',
      citationIds: primaryDocIds,
    });

    rawClaims.push({
      claimId: `${stackId}_c3`,
      statement: nextCluster
        ? `Read counterfactually against ${nextCluster.name}, unexamined frictions in ${c0.toLowerCase()} may expose deeper limits in how ${c1.toLowerCase()} is conventionally classified.`
        : `Read as an open hypothesis, gaps in the surviving record around ${c0.toLowerCase()} may reflect deliberate institutional omission rather than mere archival loss.`,
      epistemicLevel: 'speculative_interpretation',
      citationIds: [],
    });

    const claims = rawClaims.map((rc) =>
      evaluateAndEnforceClaimProvenance(rc, validDocumentaryMap, agenda.cleanInquiry)
    );

    const referencedIds = new Set<string>();
    claims.forEach((c) => c.citationIds.forEach((id) => referencedIds.add(id)));
    const stackSources = Array.from(referencedIds)
      .map((id) => validDocumentaryMap.get(id)!)
      .filter(Boolean);

    return {
      stackId,
      title: cluster.name,
      clusterId: cluster.clusterId,
      claims,
      sources: stackSources,
      confidence: baseConfidence,
      evidenceLimitations: defaultLimitation,
      relatedClusterIds: nextCluster ? [nextCluster.clusterId] : [],
      instrumentApplications: {
        culturalAtlas: `Positions ${cluster.name} along the ${agenda.axes.yAxis.high} / ${agenda.axes.xAxis.high} matrix.`,
        semiotics: `Grounds lexical and material sign analysis in ${cluster.visualCodes[0].toLowerCase()}.`,
        editorialActs: `Supplies Act 0${Math.min(idx + 1, agenda.targetActCount)} argumentative progression and evidentiary boundary.`,
        screenwriter: `Stages dramatic friction between formal protocol and lived material reality.`,
        conclusion: `Evaluates unresolved boundaries around ${c0.toLowerCase()} without premature closure.`,
      },
    };
  });

  const relationships: ConceptualRelationship[] = [];
  if (clusters.length >= 2) {
    relationships.push({
      fromClusterId: clusters[0].clusterId,
      toClusterId: clusters[1].clusterId,
      relationType: 'problematizes',
      tensionSummary: `Physical behavior and evidentiary limits in ${c0} test the classifications imposed by ${clusters[1].name}.`,
      interpretiveOpportunity: `Contrast formal specifications against observable material or historical traces.`,
    });
  }
  if (clusters.length >= 3) {
    relationships.push({
      fromClusterId: clusters[1].clusterId,
      toClusterId: clusters[2].clusterId,
      relationType: 'contradicts',
      tensionSummary: `Institutional standardization around ${c1} collides with tacit practitioner knowledge and local contingency in ${c2}.`,
      interpretiveOpportunity: `Dramatize the negotiation between codifying authority and situated practice.`,
    });
  }
  if (clusters.length >= 4) {
    relationships.push({
      fromClusterId: clusters[2].clusterId,
      toClusterId: clusters[3].clusterId,
      relationType: 'refracts',
      tensionSummary: `Localized adaptations in ${c2} reframe contemporary analytical debates across ${agenda.knowledgeDomains[0]}.`,
      interpretiveOpportunity: `Use Conclusion to connect specific empirical friction to open research questions.`,
    });
  }
  if (clusters.length >= 5) {
    relationships.push({
      fromClusterId: clusters[3].clusterId,
      toClusterId: clusters[4].clusterId,
      relationType: 'historicizes',
      tensionSummary: `Comparative historiography contextualizes second-order transmission across ${c4}.`,
      interpretiveOpportunity: `Trace long-horizon consequences without overstating causal certainty.`,
    });
  }

  const actCount = agenda.targetActCount;
  const candidateActsArc = [
    `Opening Movement — Direct Entry into ${c0} (shaped natively to the user's query and Intent)`,
    `Second Movement — Material World & Textures of ${c1}`,
    `Third Movement — Friction, Contrast, or Turning Point around ${c2}`,
    `Closing Movement — Afterimage, Synthesis, or Open Horizon of ${c3}`,
  ];

  const blueprint: EditorialBlueprint = {
    editorialRegister: formatEditorialRegister(input.tone, agenda),
    actCount,
    activeInstruments: {
      cover: { status: 'active', rationale: 'Establishes primary visual-typographic threshold and provenance.' },
      culturalAtlas: {
        status: clusters.length <= 2 ? 'condensed' : 'active',
        rationale: `Maps ${clusters.length} query-native thematic cluster(s), axes, information stacks, and temporal dynamics.`,
      },
      editorialActs: {
        status: 'active',
        rationale: `Develops the argument across ${actCount} non-redundant movements scaled to ${agenda.evidenceDensity.replace('_', ' ')} evidence.`,
      },
      semiotics: { status: 'active', rationale: 'Examines concrete sign-vehicles, domain terminology, and follow-up research inquiry.' },
      screenwriter: { status: 'active', rationale: 'Dramatizes the central institutional-versus-material tension.' },
      conclusion: { status: 'active', rationale: 'Synthesizes verified findings alongside explicit unresolved questions.' },
      fivePlateCarousel: { status: 'active', rationale: 'Distills an independent 5-plate portable visual arc (01_threshold..05_conclusion).' },
      celestial: { status: 'omitted', rationale: 'Strictly opt-in; omitted unless explicit user birth authorization is supplied.' },
    },
    instrumentBriefs: {
      culturalAtlasFocus: `Map ${clusters.length} thematic cluster(s) of "${agenda.primarySubject}" across ${agenda.axes.yAxis.high} ↔ ${agenda.axes.yAxis.low}.`,
      semioticsFocus: `Select a concrete artifact, technical/historical lexicon term, and primary-source research question native to ${agenda.knowledgeDomains[0]}.`,
      actsArc: candidateActsArc.slice(0, actCount),
      screenwriterTension: `Stage a concrete encounter where formal governance over ${c1.toLowerCase()} confronts recalcitrant reality or evidentiary gaps in ${c0.toLowerCase()}.`,
      conclusionMandate: `Revisit "${agenda.cleanInquiry}", distinguishing what is documented from what remains inferred, speculative, or unverified.`,
      carouselDistillationNote: `Project 5 autonomous visual-editorial plates without mutating or padding the ${actCount} Editorial Acts.`,
    },
  };

  const packetSeed = Math.abs(
    `${agenda.cleanInquiry}|${input.entropySeed || 0}`
      .split('')
      .reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 7)
  );

  return {
    schemaVersion: '1.0.0',
    packetId: `intel_${packetSeed.toString(16)}`,
    generatedAt: new Date().toISOString(),
    synthesisMode: 'deterministic_studio',
    inquiryProfile: agenda.inquiryProfile,
    evidenceDensity: agenda.evidenceDensity,
    inquiryInterpretation: {
      cleanInquiry: agenda.cleanInquiry,
      primarySubject: agenda.primarySubject,
      editorialIntent: agenda.editorialIntent,
      suppliedMaterialSummary: agenda.suppliedMaterialSummary,
      requestedOutputType: agenda.requestedOutputType,
    },
    knowledgeDomains: agenda.knowledgeDomains,
    researchPlan: {
      objective: agenda.researchObjective,
      retrievalQueries: agenda.retrievalQueries,
    },
    sources: agenda.sources,
    axes: agenda.axes,
    clusters,
    informationStacks,
    relationships,
    contradictionsAndOpenQuestions: [
      `Where do formal models of ${c0.toLowerCase()} diverge from surviving empirical or archival evidence?`,
      `Which institutional incentives obscure practitioner or ecological counter-evidence in ${c1.toLowerCase()}?`,
      `What primary archival or experimental records would decisively test this issue's interpretive hypotheses?`,
    ],
    temporalDynamics: buildDomainTemporalHorizon(agenda),
    editorialSynthesis:
      clusters.length <= 2
        ? `Within ${agenda.knowledgeDomains[0]}, "${agenda.cleanInquiry}" presents ${agenda.evidenceDensity.replace('_', ' ')} primary evidence: rather than inflating claims, this synthesis isolates ${clusters.map((c) => c.name).join(' and ')} to separate verifiable scope from analytical inference.`
        : `Across ${agenda.knowledgeDomains.slice(0, 2).join(' and ')}, "${agenda.cleanInquiry}" cannot be reduced to a single linear narrative: physical/technical constraints in ${c0.toLowerCase()}, institutional codification around ${c1.toLowerCase()}, and situated counter-practices in ${c2.toLowerCase()} operate in productive tension.`,
    blueprint,
  };
}

/**
 * Builds the Stage 1 prompt asking Gemini to synthesize the structured ZineResearchIntelligence
 * packet BEFORE zine prose composition begins.
 */
export function compileStage1IntelligencePrompt(
  agenda: ParsedInquiryAgenda,
  groundedContextText: string = '',
  compositionMode: string = 'standard',
  intentContext?: {
    verbatimDirective?: string;
    activeDescriptors?: string[];
    structureFreedom?: string;
    structuralLogicLabel?: string;
    epistemicPostureLabel?: string;
  } | null
): string {
  const documentarySources = agenda.sources.filter(isDocumentarySupportingSource);
  const contextualSources = agenda.sources.filter((s) => !isDocumentarySupportingSource(s));

  const docSourceLines =
    documentarySources.length > 0
      ? documentarySources
          .map(
            (s) =>
              `- [${s.sourceId}] (retrieval=${s.retrievalStatus || 'user_provided'} | verification=${s.verificationDetail || s.verificationStatus} | method=${s.retrievalMethod}) "${s.title}"${s.uri ? ` -> ${s.uri}` : ''}${s.excerptOrNote ? ` | Excerpt/Note: ${s.excerptOrNote}` : ''}`
          )
          .join('\n')
      : '- [NONE] Zero external web sources or documentary studio accessions were retrieved/supplied. You MUST NOT emit any documented_fact claims with empty or invented citationIds; classify ungrounded claims as analytical_inference or speculative_interpretation.';

  const contextualLines =
    contextualSources.length > 0
      ? `\nCONTEXTUAL STUDIO TAGS (NON-DOCUMENTARY — DO NOT CITE AS FACTUAL SOURCES):\n` +
        contextualSources.map((s) => `- [${s.sourceId}] ${s.title}`).join('\n')
      : '';

  const clusterGuidance =
    agenda.inquiryProfile === 'evidence_poor' || agenda.inquiryProfile === 'ambiguous'
      ? `1–2 focused clusters (sparse/evidence-poor inquiry — do NOT pad to 4 clusters)`
      : agenda.inquiryProfile === 'narrow'
      ? `2–3 focused clusters tailored to this narrow inquiry (do NOT pad artificially)`
      : `3–6 query-specific thematic clusters (target ${agenda.targetClusterCount} where supported by evidence)`;

  const intentLines: string[] = [];
  if (intentContext) {
    if (intentContext.activeDescriptors && intentContext.activeDescriptors.length > 0) {
      intentLines.push(`Active Intent Approaches: ${intentContext.activeDescriptors.join(' + ')}`);
    }
    if (intentContext.verbatimDirective?.trim()) {
      intentLines.push(`Verbatim Intent & Form Directive: ${JSON.stringify(intentContext.verbatimDirective.trim())}`);
    }
    if (intentContext.structureFreedom) {
      intentLines.push(`Structure Freedom: ${intentContext.structureFreedom}`);
    }
    if (intentContext.structuralLogicLabel) {
      intentLines.push(`Structural Logic: ${intentContext.structuralLogicLabel}`);
    }
    if (intentContext.epistemicPostureLabel) {
      intentLines.push(`Epistemic Posture: ${intentContext.epistemicPostureLabel}`);
    }
  }
  const intentBlock =
    intentLines.length > 0
      ? `\nAUTHOR COMPOSITIONAL INTENT & FORM (SHAPE CLUSTERS & ACTS DIRECTLY AROUND THIS):\n- ${intentLines.join('\n- ')}\n`
      : '';

  return `STAGE 1 — QUERY- & INTENT-LED RESEARCH & CLUSTER INTELLIGENCE SYNTHESIS

USER INQUIRY:
"${agenda.cleanInquiry}"
${intentBlock}
PRIMARY SUBJECT: ${agenda.primarySubject}
SCOPE PROFILE: ${agenda.inquiryProfile.toUpperCase()} | EVIDENCE DENSITY: ${agenda.evidenceDensity.toUpperCase()}
CENTRAL THESIS / ANALYTICAL PREMISE: ${agenda.centralThesis}
REQUESTED OUTPUT FORMAT: ${agenda.requestedOutputType.toUpperCase()} (${compositionMode.toUpperCase()} mode; target ${agenda.targetActCount} Acts/Movements)
INITIAL DOMAIN HYPOTHESIS (refine to exact native domains): ${agenda.knowledgeDomains.join(' · ')}
SUPPLIED MATERIAL SUMMARY: ${agenda.suppliedMaterialSummary}

DOCUMENTARY PROVENANCE REGISTRY (ONLY cite sourceIds from this list; NEVER invent sourceIds or URLs):
${docSourceLines}${contextualLines}
${groundedContextText ? `\nRETRIEVED GROUNDING EVIDENCE:\n${groundedContextText}\n` : ''}
INSTRUCTIONS:
1. Identify 2–4 exact knowledge, cultural, creative, or material domains native to "${agenda.cleanInquiry}". NEVER inject generic fashion, beauty, design, brand, style, or aesthetic terminology unless the inquiry explicitly concerns them.
2. Formulate a crisp research objective and 2–4 targeted retrieval queries.
3. Define a 2×2 conceptual topology (yAxis high/low, xAxis high/low) native to this subject's core tensions.
4. Synthesize ${clusterGuidance}. Each cluster must have a crisp name, subtitle, definition, 2–5 concrete signals, formal/material reading (formalSignals), 1–4 real or context-native anchors (domainAnchors), and structural drivers.
5. Assemble Information Stacks (one per cluster). Each stack MUST:
   - Include 2–3 claims explicitly tagged as "documented_fact", "analytical_inference", or "speculative_interpretation" (keep analytical_inference and speculative_interpretation distinct).
   - Emit "documented_fact" ONLY when directly supported by >=1 documentary sourceId from DOCUMENTARY PROVENANCE REGISTRY above; otherwise use "analytical_inference" or "speculative_interpretation" with citationIds=[].
   - Never overstate empirical certainty beyond what the retrieved/supplied evidence supports.
   - State realistic confidence ("high", "moderate", "preliminary", or "unverified_context") and explicit evidenceLimitations.
   - Specify how the stack informs culturalAtlas, semiotics, editorialActs, screenwriter, and conclusion.
6. Map cross-cluster relationships ("reinforces", "contradicts", "historicizes", "refracts", "problematizes") if >=2 clusters exist (use [] if 1 cluster), and 2–4 contradictionsAndOpenQuestions.
7. Construct a domain-specific temporalDynamics comparison contrasting historical/foundational cadence against contemporary cadence for THIS topic.
8. Provide an original editorialSynthesis (3–5 sentences) and an EditorialBlueprint with actCount=${agenda.targetActCount} whose actsArc and instrumentBriefs are custom-invented for THIS exact query and Intent & Form (NEVER generic academic "Premise → Institutional Codification → Counter-Evidence → Synthesis" labels).`;
}

/**
 * Sanitizes and validates a Stage 1 model JSON response against strict claim-level provenance,
 * adaptive cluster bounds (1..6), and anti-reference-leakage rules.
 */
export function normalizeAndValidateStage1Intelligence(
  rawModelJson: any,
  input: InquiryContextInput
): ZineResearchIntelligence {
  const fallback = synthesizeDeterministicResearchIntelligence(input);
  if (!rawModelJson || typeof rawModelJson !== 'object') {
    return fallback;
  }

  // Reject any accidental reference-doc cluster leakage unless user asked for it
  const leaked = detectReferenceWriteupLeakage(rawModelJson, input.rawText);
  if (leaked.length > 0) {
    return fallback;
  }

  const documentarySources = fallback.sources.filter(isDocumentarySupportingSource);
  const validDocumentaryMap = new Map<string, ResearchSourceProvenance>(
    documentarySources.map((s) => [s.sourceId, s])
  );
  const hasVerifiedExternal = documentarySources.some(
    (s) => s.verificationStatus === 'verified_external'
  );

  // Adaptive cluster acceptance: accept 1..6 valid clusters when evidence is sparse/narrow/ambiguous,
  // and 2..6 on broader inquiries without forcing a rigid 4-cluster floor.
  const minAcceptedClusters =
    fallback.inquiryProfile === 'ambiguous' ||
    fallback.inquiryProfile === 'evidence_poor' ||
    fallback.inquiryProfile === 'narrow'
      ? 1
      : 2;
  const maxAcceptedClusters =
    fallback.inquiryProfile === 'ambiguous' ||
    fallback.evidenceDensity === 'evidence_poor'
      ? Math.max(2, fallback.clusters.length)
      : fallback.evidenceDensity === 'sparse'
      ? Math.max(3, fallback.clusters.length)
      : 6;

  const rawClusters = Array.isArray(rawModelJson.clusters) ? rawModelJson.clusters : [];
  const validRawClusters = rawClusters.filter(
    (c: any) =>
      c &&
      typeof c === 'object' &&
      typeof c.name === 'string' &&
      c.name.trim().length > 0 &&
      detectUnjustifiedFashionDesignTerms(
        `${c.name} ${c.subtitle || ''}`,
        input.rawText
      ).length === 0
  );

  const clusters: CulturalClusterSpec[] =
    validRawClusters.length >= minAcceptedClusters
      ? validRawClusters.slice(0, maxAcceptedClusters).map((c: any, idx: number) => {
          const clusterId = String(c.clusterId || `cluster_0${idx + 1}`).replace(
            /[^a-zA-Z0-9_-]/g,
            '_'
          );
          const fallbackCluster = fallback.clusters[idx % fallback.clusters.length];

          const requestedSourceIds: string[] = Array.isArray(c.sourceIds)
            ? c.sourceIds.filter((id: string) => validDocumentaryMap.has(String(id)))
            : [];
          const mappedSources = requestedSourceIds
            .map((id) => validDocumentaryMap.get(String(id))!)
            .filter(Boolean);

          const citations =
            mappedSources.length > 0
              ? mappedSources.map((s) =>
                  s.uri ? `${s.title} (${s.uri})` : `${s.title} [${s.retrievalMethod}]`
                )
              : [
                  `Analytical cluster synthesized without cited external web source — primary-source verification recommended.`,
                ];

          return {
            clusterId,
            name: String(c.name || fallbackCluster.name).trim(),
            subtitle: String(c.subtitle || fallbackCluster.subtitle).trim(),
            definition: String(c.definition || fallbackCluster.definition).trim(),
            visualCodes:
              Array.isArray(c.signals) && c.signals.length >= 1
                ? c.signals.map(String)
                : Array.isArray(c.visualCodes) && c.visualCodes.length >= 1
                ? c.visualCodes.map(String)
                : fallbackCluster.visualCodes,
            beautyCodes: String(
              c.formalSignals || c.beautyCodes || fallbackCluster.beautyCodes
            ),
            brandAnchors:
              Array.isArray(c.domainAnchors) && c.domainAnchors.length >= 1
                ? c.domainAnchors.map(String)
                : Array.isArray(c.brandAnchors) && c.brandAnchors.length >= 1
                ? c.brandAnchors.map(String)
                : fallbackCluster.brandAnchors,
            psychologicalDrivers: String(
              c.structuralDrivers ||
                c.psychologicalDrivers ||
                fallbackCluster.psychologicalDrivers
            ),
            growthTrajectory: String(c.trajectory || c.growthTrajectory || 'analytical_vector'),
            citations,
            domainAnchorsLabel: 'Domain & Institutional Anchors',
            formalSignalsLabel: 'Material & Formal Signals',
            structuralDriversLabel: 'Structural & Epistemic Drivers',
            epistemicConfidence: hasVerifiedExternal
              ? 'moderate'
              : documentarySources.length > 0
              ? 'preliminary'
              : 'unverified_context',
            evidenceLimitations: hasVerifiedExternal
              ? 'Grounded in retrieved sources; verify granular quantitative or archival specifics in primary texts.'
              : 'Synthesized without live external search grounding; claims require primary-source verification.',
            stackIds: [],
          };
        })
      : fallback.clusters;

  const validClusterIds = new Set(clusters.map((c) => c.clusterId));

  const rawStacks = Array.isArray(rawModelJson.informationStacks)
    ? rawModelJson.informationStacks
    : [];
  const informationStacks: InformationStack[] =
    rawStacks.length >= 1
      ? rawStacks.slice(0, 6).map((st: any, idx: number) => {
          const stackId = String(st.stackId || `stack_0${idx + 1}`).replace(
            /[^a-zA-Z0-9_-]/g,
            '_'
          );
          const targetClusterId = validClusterIds.has(st.clusterId)
            ? st.clusterId
            : clusters[idx % clusters.length].clusterId;

          const fallbackStack =
            fallback.informationStacks[idx % fallback.informationStacks.length];
          const rawClaims = Array.isArray(st.claims) ? st.claims : [];
          const evaluatedClaims: ResearchClaimRecord[] =
            rawClaims.length > 0
              ? rawClaims
                  .slice(0, 5)
                  .map((cl: any, cIdx: number) =>
                    evaluateAndEnforceClaimProvenance(
                      {
                        claimId: String(cl.claimId || `${stackId}_c${cIdx + 1}`),
                        statement: String(cl.statement || ''),
                        epistemicLevel: cl.epistemicLevel,
                        citationIds: cl.citationIds,
                      },
                      validDocumentaryMap,
                      fallback.inquiryInterpretation.cleanInquiry
                    )
                  )
                  .filter((cl: ResearchClaimRecord) => cl.statement.length > 0)
              : fallbackStack.claims;

          const claims = evaluatedClaims.length > 0 ? evaluatedClaims : fallbackStack.claims;

          const referencedSourceIds = new Set<string>();
          claims.forEach((c) => c.citationIds.forEach((id) => referencedSourceIds.add(id)));
          // Strictly bind stack.sources ONLY to documentary sources actually cited by claims in this stack
          const stackSources = Array.from(referencedSourceIds)
            .map((id) => validDocumentaryMap.get(id)!)
            .filter(Boolean);

          let confidence: SourceConfidenceLevel =
            st.confidence === 'high' ||
            st.confidence === 'moderate' ||
            st.confidence === 'preliminary' ||
            st.confidence === 'unverified_context'
              ? st.confidence
              : hasVerifiedExternal && stackSources.length > 0
              ? 'moderate'
              : stackSources.length > 0
              ? 'preliminary'
              : 'unverified_context';

          if (!hasVerifiedExternal && confidence === 'high') {
            confidence = stackSources.length > 0 ? 'preliminary' : 'unverified_context';
          }
          if (stackSources.length === 0 && (confidence === 'high' || confidence === 'moderate')) {
            confidence = 'unverified_context';
          }
          if (claims.some((c) => c.exceedsEvidence) && confidence === 'high') {
            confidence = 'moderate';
          }

          const rawLimitations = String(st.evidenceLimitations || '').trim();
          const baseLimitation =
            rawLimitations.length > 10
              ? rawLimitations
              : hasVerifiedExternal && stackSources.length > 0
              ? 'Claims synthesized from retrieved grounding snippets; consult full primary sources for exhaustive archival context.'
              : 'No external web retrieval supports this stack; factual assertions are restricted and require primary-source verification.';

          const overreachCount = claims.filter((c) => c.exceedsEvidence).length;
          const evidenceLimitations =
            overreachCount > 0 && !/downgraded|exceed/i.test(baseLimitation)
              ? `${baseLimitation} (${overreachCount} claim(s) flagged or downgraded for exceeding verified source evidence.)`
              : baseLimitation;

          const matchingCluster = clusters.find((c) => c.clusterId === targetClusterId);
          if (matchingCluster) {
            matchingCluster.stackIds = Array.from(
              new Set([...(matchingCluster.stackIds || []), stackId])
            );
            matchingCluster.epistemicConfidence = confidence;
            matchingCluster.evidenceLimitations = evidenceLimitations;
            if (stackSources.length > 0) {
              matchingCluster.citations = stackSources.map((s) =>
                s.uri ? `${s.title} (${s.uri})` : `${s.title} [${s.retrievalMethod}]`
              );
            }
          }

          return {
            stackId,
            title: String(st.title || matchingCluster?.name || `Information Stack 0${idx + 1}`),
            clusterId: targetClusterId,
            claims,
            sources: stackSources,
            confidence,
            evidenceLimitations,
            relatedClusterIds: Array.isArray(st.relatedClusterIds)
              ? st.relatedClusterIds.filter(
                  (id: string) => validClusterIds.has(id) && id !== targetClusterId
                )
              : clusters
                  .filter((c) => c.clusterId !== targetClusterId)
                  .slice(0, 2)
                  .map((c) => c.clusterId),
            instrumentApplications: {
              culturalAtlas: String(
                st.instrumentApplications?.culturalAtlas ||
                  `Positions ${matchingCluster?.name || stackId} in the Cultural Atlas.`
              ),
              semiotics: String(
                st.instrumentApplications?.semiotics ||
                  `Informs semiotic object and lexical reading.`
              ),
              editorialActs: String(
                st.instrumentApplications?.editorialActs ||
                  `Supports progressive Act argument.`
              ),
              screenwriter: String(
                st.instrumentApplications?.screenwriter ||
                  `Frames dramatic conflict around ${matchingCluster?.name || 'core tension'}.`
              ),
              conclusion: String(
                st.instrumentApplications?.conclusion ||
                  `Contributes to closing synthesis and open questions.`
              ),
            },
          };
        })
      : fallback.informationStacks;

  // Ensure every cluster has at least one linked stack
  for (let i = 0; i < clusters.length; i++) {
    const cluster = clusters[i];
    if (!informationStacks.some((st) => st.clusterId === cluster.clusterId)) {
      const assigned = informationStacks[i % informationStacks.length];
      if (assigned) {
        cluster.stackIds = [assigned.stackId];
      }
    }
  }

  let relationships: ConceptualRelationship[] = [];
  if (clusters.length >= 2) {
    const rawRels = Array.isArray(rawModelJson.relationships) ? rawModelJson.relationships : [];
    const mappedRels = rawRels
      .slice(0, 6)
      .map((rel: any, idx: number): ConceptualRelationship => {
        const fromId = validClusterIds.has(rel?.fromClusterId)
          ? String(rel.fromClusterId)
          : clusters[idx % clusters.length].clusterId;
        let toId = validClusterIds.has(rel?.toClusterId)
          ? String(rel.toClusterId)
          : clusters[(idx + 1) % clusters.length].clusterId;
        if (toId === fromId) {
          toId = clusters.find((c) => c.clusterId !== fromId)?.clusterId || fromId;
        }
        const defaultTension =
          fallback.relationships[0]?.tensionSummary ||
          `Structural tension between ${clusters[0].name} and ${clusters[1].name}.`;
        const defaultOpp =
          fallback.relationships[0]?.interpretiveOpportunity ||
          'Examine divergent evidentiary and institutional stakes across both clusters.';
        return {
          fromClusterId: fromId,
          toClusterId: toId,
          relationType:
            rel?.relationType === 'reinforces' ||
            rel?.relationType === 'contradicts' ||
            rel?.relationType === 'historicizes' ||
            rel?.relationType === 'refracts' ||
            rel?.relationType === 'problematizes'
              ? rel.relationType
              : 'refracts',
          tensionSummary: String(rel?.tensionSummary || defaultTension),
          interpretiveOpportunity: String(rel?.interpretiveOpportunity || defaultOpp),
        };
      })
      .filter((r: ConceptualRelationship) => r.fromClusterId !== r.toClusterId);

    relationships =
      mappedRels.length > 0
        ? mappedRels
        : [
            {
              fromClusterId: clusters[0].clusterId,
              toClusterId: clusters[1].clusterId,
              relationType: 'problematizes',
              tensionSummary: `Analytical friction between ${clusters[0].name} and ${clusters[1].name}.`,
              interpretiveOpportunity:
                'Contrast observable evidence against institutional classification.',
            },
          ];
  }

  const temporalRaw = rawModelJson.temporalDynamics;
  const temporalDynamics: AestheticClockSpec =
    temporalRaw && temporalRaw.legacyClock && temporalRaw.contemporaryClock
      ? {
          modelName: String(temporalRaw.modelName || fallback.temporalDynamics.modelName),
          horizonSubtitle: String(
            temporalRaw.horizonSubtitle || fallback.temporalDynamics.horizonSubtitle || ''
          ),
          legacyLabel: String(temporalRaw.legacyLabel || 'Foundational / Historical Horizon'),
          legacyBadge: String(temporalRaw.legacyBadge || 'Archival Cadence'),
          contemporaryLabel: String(
            temporalRaw.contemporaryLabel || 'Contemporary Operational Horizon'
          ),
          contemporaryBadge: String(temporalRaw.contemporaryBadge || 'Active Horizon'),
          legacyClock: {
            cadence: String(
              temporalRaw.legacyClock.cadence || fallback.temporalDynamics.legacyClock.cadence
            ),
            trendDuration: String(
              temporalRaw.legacyClock.duration ||
                temporalRaw.legacyClock.trendDuration ||
                fallback.temporalDynamics.legacyClock.trendDuration
            ),
            gatekeepers: String(
              temporalRaw.legacyClock.gatekeepers ||
                fallback.temporalDynamics.legacyClock.gatekeepers
            ),
            conversion: String(
              temporalRaw.legacyClock.conversion ||
                fallback.temporalDynamics.legacyClock.conversion
            ),
          },
          streamClock: {
            cadence: String(
              temporalRaw.contemporaryClock.cadence ||
                fallback.temporalDynamics.streamClock.cadence
            ),
            trendDuration: String(
              temporalRaw.contemporaryClock.duration ||
                temporalRaw.contemporaryClock.trendDuration ||
                fallback.temporalDynamics.streamClock.trendDuration
            ),
            gatekeepers: String(
              temporalRaw.contemporaryClock.gatekeepers ||
                fallback.temporalDynamics.streamClock.gatekeepers
            ),
            conversion: String(
              temporalRaw.contemporaryClock.conversion ||
                fallback.temporalDynamics.streamClock.conversion
            ),
          },
          keyShifts:
            Array.isArray(temporalRaw.keyShifts) && temporalRaw.keyShifts.length >= 2
              ? temporalRaw.keyShifts.map(String)
              : fallback.temporalDynamics.keyShifts,
        }
      : fallback.temporalDynamics;

  const rawActCount = Number(rawModelJson.blueprint?.actCount);
  const clampedActCount =
    Number.isFinite(rawActCount) && rawActCount >= 2 && rawActCount <= 4
      ? Math.round(rawActCount)
      : fallback.blueprint.actCount;

  const blueprint: EditorialBlueprint = {
    editorialRegister: String(
      rawModelJson.blueprint?.editorialRegister || fallback.blueprint.editorialRegister
    ),
    actCount: clampedActCount,
    activeInstruments: {
      ...fallback.blueprint.activeInstruments,
      culturalAtlas: {
        status: clusters.length <= 2 ? 'condensed' : 'active',
        rationale: `Maps ${clusters.length} query-native thematic cluster(s) and information stacks.`,
      },
    },
    instrumentBriefs: {
      culturalAtlasFocus: String(
        rawModelJson.blueprint?.culturalAtlasFocus ||
          fallback.blueprint.instrumentBriefs.culturalAtlasFocus
      ),
      semioticsFocus: String(
        rawModelJson.blueprint?.semioticsFocus ||
          fallback.blueprint.instrumentBriefs.semioticsFocus
      ),
      actsArc:
        Array.isArray(rawModelJson.blueprint?.actsArc) &&
        rawModelJson.blueprint.actsArc.length >= 2
          ? rawModelJson.blueprint.actsArc.slice(0, clampedActCount).map(String)
          : fallback.blueprint.instrumentBriefs.actsArc.slice(0, clampedActCount),
      screenwriterTension: String(
        rawModelJson.blueprint?.screenwriterTension ||
          fallback.blueprint.instrumentBriefs.screenwriterTension
      ),
      conclusionMandate: String(
        rawModelJson.blueprint?.conclusionMandate ||
          fallback.blueprint.instrumentBriefs.conclusionMandate
      ),
      carouselDistillationNote: `Project 5 autonomous visual-editorial plates without mutating or padding the ${clampedActCount} Editorial Acts.`,
    },
  };

  const candidateDomains =
    Array.isArray(rawModelJson.knowledgeDomains) && rawModelJson.knowledgeDomains.length >= 1
      ? rawModelJson.knowledgeDomains
          .slice(0, 5)
          .map(String)
          .filter(
            (d: string) => detectUnjustifiedFashionDesignTerms(d, input.rawText).length === 0
          )
      : [];

  const candidateAxes = {
    yAxis: {
      high: String(
        rawModelJson.axes?.yAxisHigh || rawModelJson.axes?.yAxis?.high || fallback.axes.yAxis.high
      ),
      low: String(
        rawModelJson.axes?.yAxisLow || rawModelJson.axes?.yAxis?.low || fallback.axes.yAxis.low
      ),
    },
    xAxis: {
      high: String(
        rawModelJson.axes?.xAxisHigh || rawModelJson.axes?.xAxis?.high || fallback.axes.xAxis.high
      ),
      low: String(
        rawModelJson.axes?.xAxisLow || rawModelJson.axes?.xAxis?.low || fallback.axes.xAxis.low
      ),
    },
  };
  const axesHaveInjectedFashionTerms =
    detectUnjustifiedFashionDesignTerms(
      [
        candidateAxes.yAxis.high,
        candidateAxes.yAxis.low,
        candidateAxes.xAxis.high,
        candidateAxes.xAxis.low,
      ],
      input.rawText
    ).length > 0;

  return {
    schemaVersion: '1.0.0',
    packetId: fallback.packetId,
    generatedAt: new Date().toISOString(),
    synthesisMode: hasVerifiedExternal ? 'ai_grounded' : 'ai_ungrounded',
    inquiryProfile: fallback.inquiryProfile,
    evidenceDensity: fallback.evidenceDensity,
    inquiryInterpretation: {
      cleanInquiry: fallback.inquiryInterpretation.cleanInquiry,
      primarySubject: String(
        rawModelJson.primarySubject || fallback.inquiryInterpretation.primarySubject
      ),
      editorialIntent: fallback.inquiryInterpretation.editorialIntent,
      suppliedMaterialSummary: fallback.inquiryInterpretation.suppliedMaterialSummary,
      requestedOutputType: fallback.inquiryInterpretation.requestedOutputType,
    },
    knowledgeDomains:
      candidateDomains.length >= 1 ? candidateDomains : fallback.knowledgeDomains,
    researchPlan: {
      objective: String(rawModelJson.researchObjective || fallback.researchPlan.objective),
      retrievalQueries:
        Array.isArray(rawModelJson.retrievalQueries) &&
        rawModelJson.retrievalQueries.length >= 1
          ? rawModelJson.retrievalQueries.slice(0, 5).map(String)
          : fallback.researchPlan.retrievalQueries,
    },
    sources: fallback.sources,
    axes: axesHaveInjectedFashionTerms ? fallback.axes : candidateAxes,
    clusters,
    informationStacks,
    relationships,
    contradictionsAndOpenQuestions:
      Array.isArray(rawModelJson.contradictionsAndOpenQuestions) &&
      rawModelJson.contradictionsAndOpenQuestions.length >= 1
        ? rawModelJson.contradictionsAndOpenQuestions.slice(0, 5).map(String)
        : fallback.contradictionsAndOpenQuestions,
    temporalDynamics,
    editorialSynthesis: String(rawModelJson.editorialSynthesis || fallback.editorialSynthesis),
    blueprint,
  };
}

/**
 * Re-validates a ZineResearchIntelligence packet in-place or on deserialization/export so that:
 * - Only genuinely retrieved or user-supplied documentary sources can be cited by claims or stacks.
 * - Any `documented_fact` lacking documentary citation support is downgraded to `analytical_inference`.
 * - `analytical_inference` and `speculative_interpretation` remain distinct.
 * - Relationships reference only valid, distinct clusterIds.
 */
export function sanitizeResearchIntelligenceProvenance(
  intelligence: ZineResearchIntelligence
): ZineResearchIntelligence {
  const cleanSources = Array.isArray(intelligence.sources)
    ? intelligence.sources.filter(
        (s) => s && typeof s.sourceId === 'string' && s.sourceId.trim().length > 0 && Boolean(s.title)
      )
    : [];

  const validDocMap = new Map<string, ResearchSourceProvenance>();
  for (const s of cleanSources) {
    if (isDocumentarySupportingSource(s)) {
      validDocMap.set(s.sourceId, s);
    }
  }

  const inquiryContext = intelligence.inquiryInterpretation?.cleanInquiry || '';
  const clusterMap = new Map<string, CulturalClusterSpec>();
  const sanitizedClusters: CulturalClusterSpec[] = (intelligence.clusters || []).map((c) => {
    const clone: CulturalClusterSpec = {
      ...c,
      citations: Array.isArray(c.citations) ? [...c.citations] : [],
      stackIds: Array.isArray(c.stackIds) ? [...c.stackIds] : [],
    };
    clusterMap.set(clone.clusterId, clone);
    return clone;
  });

  const sanitizedStacks: InformationStack[] = (intelligence.informationStacks || []).map((st) => {
    const claims = (st.claims || []).map((cl, idx) =>
      evaluateAndEnforceClaimProvenance(
        {
          claimId: cl.claimId || `${st.stackId}_c${idx + 1}`,
          statement: cl.statement,
          epistemicLevel: cl.epistemicLevel,
          citationIds: cl.citationIds,
        },
        validDocMap,
        inquiryContext
      )
    );
    const citedIds = new Set<string>();
    claims.forEach((cl) => cl.citationIds.forEach((id) => citedIds.add(id)));
    const sources = Array.from(citedIds)
      .map((id) => validDocMap.get(id)!)
      .filter(Boolean);

    const cluster = clusterMap.get(st.clusterId);
    if (cluster) {
      cluster.citations =
        sources.length > 0
          ? sources.map((s) =>
              s.uri ? `${s.title} (${s.uri})` : `${s.title} [${s.retrievalMethod}]`
            )
          : [
              `Analytical cluster without cited documentary source — primary-source verification recommended.`,
            ];
    }

    return {
      ...st,
      claims,
      sources,
      relatedClusterIds: (st.relatedClusterIds || []).filter(
        (cid) => clusterMap.has(cid) && cid !== st.clusterId
      ),
    };
  });

  const sanitizedRelationships =
    sanitizedClusters.length >= 2
      ? (intelligence.relationships || []).filter(
          (r) =>
            clusterMap.has(r.fromClusterId) &&
            clusterMap.has(r.toClusterId) &&
            r.fromClusterId !== r.toClusterId
        )
      : [];

  return {
    ...intelligence,
    sources: cleanSources,
    clusters: sanitizedClusters,
    informationStacks: sanitizedStacks,
    relationships: sanitizedRelationships,
  };
}

/**
 * Centralized provenance & citation sanitizer for Reader, Local Storage, Cloud projections,
 * Public/Unlisted publications, and Markdown/JSON/Print exports.
 * Guarantees that unsupported, contextual-only, or hallucinated `sourceId`s CANNOT appear anywhere.
 */
export function sanitizeZineProvenanceAndCitations(content: ZineContent): ZineContent {
  if (!content || typeof content !== 'object') return content;

  const sanitizedIntel = content.researchIntelligence
    ? sanitizeResearchIntelligenceProvenance(content.researchIntelligence)
    : undefined;

  const validDocMap = new Map<string, ResearchSourceProvenance>();
  const allowedWebUris = new Set<string>();

  if (sanitizedIntel) {
    for (const s of sanitizedIntel.sources) {
      if (isDocumentarySupportingSource(s)) {
        validDocMap.set(s.sourceId, s);
        if (s.uri) allowedWebUris.add(s.uri);
      }
    }
  } else {
    // Legacy zine without Stage 1 packet: allow only explicit URIs already recorded in referenceLedger/colophonProvenance
    for (const ref of content.referenceLedger || []) {
      if (ref?.uri) allowedWebUris.add(ref.uri);
    }
    for (const gs of content.colophonProvenance?.groundingSources || []) {
      if (gs?.uri) allowedWebUris.add(gs.uri);
    }
  }

  const sanitizedPages = Array.isArray(content.pages)
    ? content.pages.map((page) => {
        let nextCitations: PlateGroundingCitation[] | undefined = undefined;
        if (Array.isArray(page.groundingCitations) && page.groundingCitations.length > 0) {
          const filtered = page.groundingCitations
            .filter((cite) => {
              if (!cite || typeof cite.sourceId !== 'string' || !cite.sourceId.trim()) {
                return false;
              }
              if (sanitizedIntel) {
                return validDocMap.has(cite.sourceId);
              }
              return Boolean(cite.pageOrUrl && allowedWebUris.has(cite.pageOrUrl));
            })
            .map((cite) => {
              const authoritative = validDocMap.get(cite.sourceId);
              if (!authoritative) return cite;
              return {
                ...cite,
                sourceTitle: authoritative.title,
                pageOrUrl: authoritative.uri,
                verificationStatus: authoritative.verificationStatus,
              };
            });
          nextCitations = filtered.length > 0 ? filtered : undefined;
        }

        let nextGroundingSources = page.groundingSources;
        if (sanitizedIntel && Array.isArray(page.groundingSources)) {
          const filteredWeb = page.groundingSources.filter(
            (gs) => gs?.uri && allowedWebUris.has(gs.uri)
          );
          nextGroundingSources = filteredWeb.length > 0 ? filteredWeb : undefined;
        }

        return {
          ...page,
          groundingCitations: nextCitations,
          groundingSources: nextGroundingSources,
        };
      })
    : content.pages;

  let sanitizedSemiotics = content.semioticTouchpoints;
  if (sanitizedSemiotics?.inquiry && sanitizedIntel) {
    const cleanSourceIds = Array.isArray(sanitizedSemiotics.inquiry.sourceIds)
      ? sanitizedSemiotics.inquiry.sourceIds.filter((id) => validDocMap.has(id))
      : undefined;
    const cleanInquiryGrounding = Array.isArray(
      sanitizedSemiotics.inquiry.searchGroundingSources
    )
      ? sanitizedSemiotics.inquiry.searchGroundingSources.filter(
          (gs) => gs?.uri && allowedWebUris.has(gs.uri)
        )
      : undefined;
    sanitizedSemiotics = {
      ...sanitizedSemiotics,
      inquiry: {
        ...sanitizedSemiotics.inquiry,
        sourceIds: cleanSourceIds,
        searchGroundingSources: cleanInquiryGrounding,
      },
    };
  }

  const sanitizedLedger =
    sanitizedIntel && Array.isArray(content.referenceLedger)
      ? content.referenceLedger.filter((r) => r?.uri && allowedWebUris.has(r.uri))
      : content.referenceLedger;

  const sanitizedAtlas = sanitizedIntel
    ? projectCulturalAtlasFromIntelligence(
        sanitizedIntel,
        content.title
      )
    : content.culturalAtlas;

  const sanitizedMirror =
    sanitizedIntel && content.mirrorSpecimenPlate
      ? buildHonestMirrorSpecimenPlate({
          existingPlate: content.mirrorSpecimenPlate,
          intelligence: sanitizedIntel,
          zineTitle: content.title,
          oracularMirror: content.oracular_mirror,
        })
      : content.mirrorSpecimenPlate;

  return {
    ...content,
    pages: sanitizedPages,
    semioticTouchpoints: sanitizedSemiotics,
    referenceLedger:
      Array.isArray(sanitizedLedger) && sanitizedLedger.length === 0 && sanitizedIntel
        ? undefined
        : sanitizedLedger,
    researchIntelligence: sanitizedIntel,
    editorialBlueprint: content.editorialBlueprint || sanitizedIntel?.blueprint,
    culturalAtlas: sanitizedAtlas,
    mirrorSpecimenPlate: sanitizedMirror,
  };
}

/**
 * Serializes Stage 1 Research Intelligence + Editorial Blueprint into the Stage 2
 * Zine Composition prompt so every canonical surface draws from the same shared
 * evidence-backed foundation without improvising disconnected claims or padding Acts.
 */
export function compileIntelligenceToCompositionPrompt(
  intelligence: ZineResearchIntelligence,
  options?: {
    structureFreedom?: 'query_led' | 'balanced' | 'structured_arc';
  }
): string {
  const structureFreedom = options?.structureFreedom || 'query_led';
  const clusterBlock = intelligence.clusters
    .map(
      (c, i) =>
        `  ${i + 1}. [${c.clusterId}] ${c.name} (${c.subtitle}) — ${c.definition} | Anchors: ${c.brandAnchors.join(', ')}`
    )
    .join('\n');

  const stackBlock = intelligence.informationStacks
    .map((st) => {
      const claimLines = st.claims
        .map(
          (cl) =>
            `      • (${cl.epistemicLevel.toUpperCase()}${cl.citationIds.length ? ` | cites: ${cl.citationIds.join(',')}` : ''}${cl.exceedsEvidence ? ' | OVERREACH_FLAGGED' : ''}) ${cl.statement}`
        )
        .join('\n');
      return `  - [${st.stackId}] ${st.title} (Confidence: ${st.confidence}; Limitations: ${st.evidenceLimitations})\n${claimLines}`;
    })
    .join('\n');

  const relationBlock =
    intelligence.relationships.length > 0
      ? intelligence.relationships
          .map(
            (r) =>
              `  - ${r.fromClusterId} --(${r.relationType})--> ${r.toClusterId}: ${r.tensionSummary}`
          )
          .join('\n')
      : '  - [Single-cluster sparse topology: no inter-cluster edges required]';

  const actLines = intelligence.blueprint.instrumentBriefs.actsArc
    .map((arc, idx) => `  - Movement ${idx + 1}: ${arc}`)
    .join('\n');

  const actsMandate =
    structureFreedom === 'query_led'
      ? `1. ACTS & PLATES (pages — QUERY- & INTENT-LED FLEXIBILITY): Target around ${intelligence.blueprint.actCount} substantive Acts/Plates (you may flex between 2 and 5 movements if the user's query or Intent & Form naturally calls for it; the Five-Plate Carousel is projected independently). Treat the movement suggestions below strictly as loose starting material—re-title, reshape, re-order, and vary layoutType organically so every Act and Plate feels born directly from the user's query and Intent & Form:`
      : structureFreedom === 'balanced'
      ? `1. ACTS & PLATES (pages — BALANCED GUIDED ARC): Compose ${intelligence.blueprint.actCount} cohesive Acts/Plates (the Five-Plate Carousel is projected independently), adapting the movement directions below so the user's query and Intent & Form drive every headline, voice shift, and visual plate:`
      : `1. EDITORIAL ACTS (pages): Generate EXACTLY ${intelligence.blueprint.actCount} substantive Acts (do NOT pad artificially; the Five-Plate Carousel is projected independently):`;

  return `
=== STAGE 2 — ZINE COMPOSITION FROM SHARED RESEARCH INTELLIGENCE PACKET ===
KNOWLEDGE DOMAINS: ${intelligence.knowledgeDomains.join(' · ')}
SCOPE & EVIDENCE DENSITY: ${intelligence.inquiryProfile || 'domain_specific'} / ${intelligence.evidenceDensity || 'moderate'}
RESEARCH SYNTHESIS: ${intelligence.editorialSynthesis}
EDITORIAL REGISTER: ${intelligence.blueprint.editorialRegister}

SHARED THEMATIC CLUSTERS (${intelligence.axes.yAxis.high} ↔ ${intelligence.axes.yAxis.low} | ${intelligence.axes.xAxis.high} ↔ ${intelligence.axes.xAxis.low}):
${clusterBlock}

EVIDENCE-BACKED INFORMATION STACKS (Respect epistemic boundaries — never upgrade analytical_inference, speculative_interpretation, or unverified_context into established historical fact):
${stackBlock}

CROSS-CLUSTER TENSIONS & CONTRADICTIONS:
${relationBlock}
  - Open Questions: ${intelligence.contradictionsAndOpenQuestions.join(' | ')}

EDITORIAL BLUEPRINT — INSTRUMENT COMPOSITION GUIDANCE (SUBORDINATE TO USER QUERY & INTENT & FORM):
${actsMandate}
${actLines}
2. SEMIOTIC TOUCHPOINTS (semioticTouchpoints): ${intelligence.blueprint.instrumentBriefs.semioticsFocus}
3. SCREENWRITER (screenwritePlate): ${intelligence.blueprint.instrumentBriefs.screenwriterTension}
4. CONCLUSION (conclusionPlate): ${intelligence.blueprint.instrumentBriefs.conclusionMandate}
5. OBSIDIAN MIRROR SPECIMEN (mirrorSpecimenPlate): Ground motifTitle and reflectiveInterpretation in the issue's central material/conceptual tension. Populate citationTrail ONLY with real documentary sources from this packet (or state explicitly if no external primary sources were retrieved). Never cite stock Walter Benjamin or Roland Barthes texts unless directly relevant to the user's inquiry.
=== END RESEARCH INTELLIGENCE PACKET ===`;
}

/**
 * Projects a query-specific CulturalAtlasData surface from ZineResearchIntelligence.
 */
export function projectCulturalAtlasFromIntelligence(
  intelligence: ZineResearchIntelligence,
  zineTitle?: string
): CulturalAtlasData {
  const displayTitle = zineTitle
    ? `Cultural & Conceptual Atlas: ${zineTitle}`
    : `Cultural & Conceptual Atlas: ${intelligence.inquiryInterpretation.primarySubject}`;

  const clusterWord = intelligence.clusters.length === 1 ? 'Cluster' : 'Clusters';
  const topologyPrefix =
    intelligence.clusters.length <= 2
      ? `Adaptive Sparse Topology · ${intelligence.clusters.length} Query-Specific Thematic ${clusterWord}`
      : `2×2 Conceptual Topology · ${intelligence.clusters.length} Query-Specific Thematic ${clusterWord}`;

  return {
    title: displayTitle,
    scope: `${intelligence.editorialSynthesis} Organized across ${intelligence.knowledgeDomains.join(', ')}.`,
    editionLabel:
      intelligence.synthesisMode === 'ai_grounded'
        ? 'GROUNDED RESEARCH EDITION'
        : intelligence.synthesisMode === 'ai_ungrounded'
        ? 'ANALYTICAL SYNTHESIS EDITION'
        : 'STUDIO INTELLIGENCE EDITION',
    topologySubtitle: topologyPrefix,
    provenanceMode: intelligence.synthesisMode,
    knowledgeDomains: intelligence.knowledgeDomains,
    signalDesign: intelligence.researchPlan.retrievalQueries,
    dimensions: intelligence.axes,
    clusters: intelligence.clusters,
    aestheticClocks: [intelligence.temporalDynamics],
    informationStacks: intelligence.informationStacks,
    relationships: intelligence.relationships,
    contradictionsAndOpenQuestions: intelligence.contradictionsAndOpenQuestions,
  };
}

/**
 * Attaches structured stack provenance and honest citations onto each Editorial Act page
 * without fabricating URLs or leaking unsupported/contextual sourceIds.
 */
export function attachIntelligenceProvenanceToPages(
  pages: ZinePage[],
  intelligence: ZineResearchIntelligence
): ZinePage[] {
  if (!Array.isArray(pages) || pages.length === 0) return pages;
  const sanitizedIntel = sanitizeResearchIntelligenceProvenance(intelligence);
  const docSourceById = new Map(
    sanitizedIntel.sources
      .filter(isDocumentarySupportingSource)
      .map((s) => [s.sourceId, s])
  );

  return pages.map((page, idx) => {
    const stack =
      sanitizedIntel.informationStacks[idx % sanitizedIntel.informationStacks.length];
    if (!stack) return page;

    const groundingCitations: PlateGroundingCitation[] = [];
    const seenSourceClaim = new Set<string>();
    for (const claim of stack.claims) {
      if (claim.citationIds.length > 0) {
        for (const cid of claim.citationIds) {
          const src = docSourceById.get(cid);
          const dedupeKey = `${cid}:${claim.claimId}`;
          if (src && !seenSourceClaim.has(dedupeKey)) {
            seenSourceClaim.add(dedupeKey);
            groundingCitations.push({
              sourceId: src.sourceId,
              sourceTitle: src.title,
              citationText: claim.statement,
              pageOrUrl: src.uri,
              relation:
                claim.epistemicLevel === 'documented_fact'
                  ? 'supports'
                  : claim.epistemicLevel === 'analytical_inference'
                  ? 'contextualizes'
                  : 'qualifies',
              epistemicLevel: claim.epistemicLevel,
              verificationStatus: src.verificationStatus,
            });
          }
        }
      }
    }

    const verifiedWebSources = stack.sources
      .filter((s) => isDocumentarySupportingSource(s) && Boolean(s.uri))
      .map((s) => ({ title: s.title, uri: s.uri! }));

    // Filter any pre-existing page.groundingCitations against docSourceById so unsupported IDs never survive
    const fallbackExistingCitations = Array.isArray(page.groundingCitations)
      ? page.groundingCitations.filter((c) => c?.sourceId && docSourceById.has(c.sourceId))
      : [];

    const finalCitations =
      groundingCitations.length > 0
        ? groundingCitations
        : fallbackExistingCitations.length > 0
        ? fallbackExistingCitations
        : undefined;

    return {
      ...page,
      informationStackIds: [stack.stackId],
      epistemicSummary: `Confidence: ${stack.confidence.replace(/_/g, ' ')} — ${stack.evidenceLimitations}`,
      groundingCitations: finalCitations,
      groundingSources:
        verifiedWebSources.length > 0 ? verifiedWebSources : undefined,
    };
  });
}

/**
 * Ensures MirrorSpecimenPlate never falls back to invented Benjamin / Barthes / Atelier citations,
 * grounding its citationTrail strictly in the zine's documentary provenance registry.
 */
export function buildHonestMirrorSpecimenPlate(params: {
  existingPlate?: Partial<MirrorSpecimenPlate> | null;
  intelligence: ZineResearchIntelligence;
  zineTitle: string;
  oracularMirror?: string;
}): MirrorSpecimenPlate {
  const { existingPlate, intelligence, zineTitle, oracularMirror } = params;
  const primarySubject = intelligence.inquiryInterpretation.primarySubject;
  const domainLead = intelligence.knowledgeDomains[0] || 'Cultural Analysis';
  const documentarySources = intelligence.sources.filter(isDocumentarySupportingSource);

  const honestCitationTrail =
    documentarySources.length > 0
      ? documentarySources.slice(0, 4).map((s) =>
          s.uri
            ? `${s.title} (${s.domain || s.uri})`
            : `${s.title} [${s.retrievalMethod.replace(/_/g, ' ')}]`
        )
      : [
          `Provenance Notice: Analytical study of "${primarySubject}" synthesized without external documentary retrieval; consult primary archives in ${domainLead}.`,
        ];

  return {
    title: existingPlate?.title || zineTitle || `${primarySubject} — Critical Specimen`,
    motifTitle:
      existingPlate?.motifTitle ||
      `${primarySubject}: ${intelligence.axes.yAxis.high} vs. ${intelligence.axes.yAxis.low}`,
    reflectiveInterpretation:
      existingPlate?.reflectiveInterpretation ||
      oracularMirror ||
      intelligence.editorialSynthesis,
    chromaticVectors:
      Array.isArray(existingPlate?.chromaticVectors) &&
      existingPlate!.chromaticVectors.length >= 3
        ? existingPlate!.chromaticVectors
        : [
            {
              axis: 'Empirical Density',
              score: documentarySources.some((s) => s.verificationStatus === 'verified_external')
                ? 86
                : documentarySources.length > 0
                ? 68
                : 46,
              description: `Degree of documentary source verification across ${domainLead}.`,
            },
            {
              axis: 'Conceptual Tension',
              score: 84,
              description: `Friction between ${intelligence.axes.yAxis.high.toLowerCase()} and ${intelligence.axes.yAxis.low.toLowerCase()}.`,
            },
            {
              axis: 'Cross-Domain Reach',
              score: 79,
              description: `Bridges ${intelligence.knowledgeDomains.slice(0, 2).join(' and ')}.`,
            },
            {
              axis: 'Interpretive Restraint',
              score: 90,
              description:
                'Maintains explicit separation between documented facts, analytical inference, and speculative interpretation.',
            },
          ],
    citationTrail: honestCitationTrail,
    audioFrequencyNote:
      existingPlate?.audioFrequencyNote ||
      `Acoustic study calibrated to ${primarySubject.toLowerCase()} across ${domainLead.toLowerCase()}.`,
    qualitativeAlignment:
      existingPlate?.qualitativeAlignment ||
      `CALIBRATED · ${intelligence.synthesisMode.toUpperCase()}`,
  };
}
