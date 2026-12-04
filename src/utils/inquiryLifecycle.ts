import type {
  Anchor,
  InquiryContextSourceChamber,
  InquiryIntentKind,
  InquiryLifecycleStage,
  InquiryOrigin,
  InquiryProposalBrief,
  InquiryQueryEntry,
  InquiryReviewStatus,
  InquiryStructuredAssessment,
  InquirySupportingContextItem,
  PocketItem,
  TasteEventRecord,
  TasteNode,
  ValidatedInquiryRecord,
  WardrobeItem,
  ZineMetadata,
} from '../types';
import {
  firestoreTimestampToMs,
  normalizeTasteEvent,
  sanitizeBlueprintId,
} from './tasteLedger';

// ============================================================================
// PHASE P2 — BLUEPRINT VALIDATION SYNCHRONICITY CONSTANTS
// Strictly mirrored in firebase-blueprint.json and firestore.rules
// ============================================================================

export const INQUIRY_BLUEPRINT_LIMITS = {
  idMaxLength: 128,
  titleMaxLength: 160,
  originalThoughtMaxLength: 1500,
  intentRationaleMaxLength: 320,
  coreThesisMaxLength: 500,
  conceptualTensionMaxLength: 400,
  scopeNoteMaxLength: 320,
  proposalSummaryMaxLength: 900,
  editorialAngleMaxLength: 400,
  guidingQuestionsMaxCount: 8,
  guidingQuestionMaxLength: 200,
  aestheticDimensionsMaxCount: 10,
  aestheticDimensionMaxLength: 80,
  supportingContextIdsMaxCount: 16,
  supportingContextIdMaxLength: 128,
  supportingContextSummaryMaxCount: 16,
  supportingContextSummaryMaxLength: 220,
  researchDirectionsMaxCount: 8,
  researchDirectionMaxLength: 220,
  userReviewNotesMaxCount: 16,
  userReviewNoteMaxLength: 400,
  linkedZineIdsMaxCount: 24,
  linkedScryQueriesMaxCount: 12,
  linkedScryQueryMaxLength: 200,
  queriesMaxCount: 20,
  queryIdMaxLength: 128,
  queryTextMaxLength: 240,
  queryModeMaxLength: 64,
  queryExecutedAtMax: 4102444800000,
  queryResultCountMax: 1000,
  receiptIdsMaxCount: 24,
  receiptIdMaxLength: 128,
} as const;

export const VALID_INQUIRY_ORIGINS: readonly InquiryOrigin[] = [
  'scry',
  'studio',
  'query',
  'continuum',
  'manual',
] as const;

export const VALID_INQUIRY_QUERY_SOURCES: readonly InquiryQueryEntry['source'][] = [
  'scry',
  'studio',
  'mimi_query',
] as const;

export const INQUIRY_INTENT_CATALOG: Record<
  InquiryIntentKind,
  {
    label: string;
    shortLabel: string;
    description: string;
    recommendedAction: InquiryProposalBrief['suggestedNextAction'];
  }
> = {
  retrieval: {
    label: 'Archive Retrieval',
    shortLabel: 'Retrieval',
    description: 'Locate existing materials, saved fragments, or past editions that answer the prompt.',
    recommendedAction: 'curate_wardrobe',
  },
  discovery: {
    label: 'Cultural Discovery',
    shortLabel: 'Discovery',
    description: 'Uncover new lineages, visual references, and counterpoints through Scry.',
    recommendedAction: 'research_in_scry',
  },
  interpretation: {
    label: 'Aesthetic Interpretation',
    shortLabel: 'Interpretation',
    description: 'Analyze why visual or material references resonate and articulate their shared grammar.',
    recommendedAction: 'compose_zine',
  },
  editorial_synthesis: {
    label: 'Editorial Synthesis',
    shortLabel: 'Synthesis',
    description: 'Structure an argument and supporting evidence into a publishable monograph or zine.',
    recommendedAction: 'compose_zine',
  },
  material_study: {
    label: 'Material & Textile Study',
    shortLabel: 'Material Study',
    description: 'Examine textures, palettes, garments, and architectural materiality in dialogue.',
    recommendedAction: 'curate_wardrobe',
  },
  action: {
    label: 'Studio Action & Calibration',
    shortLabel: 'Action',
    description: 'Translate a creative decision into Tailor logic, Studio direction, or an edition seed.',
    recommendedAction: 'refine_tailor',
  },
};

export const INQUIRY_STAGE_STEPS: Array<{
  id: InquiryLifecycleStage;
  num: string;
  label: string;
  shortLabel: string;
}> = [
  { id: 'original_thought', num: '01', label: 'Original Thought', shortLabel: 'Thought' },
  { id: 'structured_assessment', num: '02', label: 'Structured Assessment', shortLabel: 'Assess' },
  { id: 'intent_identified', num: '03', label: 'Identify Inquiry Intent', shortLabel: 'Intent' },
  { id: 'context_attached', num: '04', label: 'Attach Supporting Context', shortLabel: 'Context' },
  { id: 'proposal_generated', num: '05', label: 'Generate Proposal', shortLabel: 'Proposal' },
  { id: 'user_review', num: '06', label: 'User Review', shortLabel: 'Review' },
  { id: 'validated_inquiry', num: '07', label: 'Validated Inquiry', shortLabel: 'Validated' },
  { id: 'knowledge_record', num: '08', label: 'Related Zine / Knowledge', shortLabel: 'Knowledge' },
];

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'about', 'what',
  'how', 'why', 'when', 'where', 'does', 'could', 'would', 'should', 'have',
  'your', 'their', 'these', 'those', 'some', 'more', 'most', 'very', 'just',
  'like', 'over', 'under', 'between', 'through', 'around', 'using', 'make',
  'find', 'saved', 'my', 'our', 'are', 'was', 'were', 'been', 'being', 'will',
]);

const DIMENSION_KEYWORD_MAP: Array<{ dimension: string; terms: string[] }> = [
  {
    dimension: 'Mineral & Brutalist Materiality',
    terms: ['travertine', 'stone', 'concrete', 'limestone', 'brutal', 'monolith', 'mineral', 'plaster', 'plinth', 'architecture'],
  },
  {
    dimension: 'Tailored Sartorial Craft',
    terms: ['wool', 'tailor', 'garment', 'coat', 'silhouette', 'drape', 'stitch', 'linen', 'silk', 'wardrobe', 'textile', 'fabric', 'fashion'],
  },
  {
    dimension: 'Silver Halide & Chiaroscuro',
    terms: ['35mm', 'monochrome', 'shadow', 'light', 'film', 'silver', 'grain', 'contrast', 'chiaroscuro', 'photo', 'camera', 'darkroom'],
  },
  {
    dimension: 'Botanical & Tactile Pastoral',
    terms: ['botanical', 'ink', 'organic', 'garden', 'moss', 'wood', 'ceramic', 'clay', 'pastoral', 'earth', 'natural'],
  },
  {
    dimension: 'Editorial & Archival Criticism',
    terms: ['zine', 'essay', 'monograph', 'archive', 'edition', 'catalog', 'caption', 'footnote', 'lineage', 'history', 'museum'],
  },
  {
    dimension: 'Acoustic & Spatial Atmosphere',
    terms: ['sound', 'audio', 'voice', 'sonic', 'ambient', 'music', 'gallery', 'walk', 'listening', 'room', 'space'],
  },
];

function clampStr(value: string | undefined | null, maxLen: number): string {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function tokenize(text: string): string[] {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((tok) => tok.length >= 3 && !STOP_WORDS.has(tok));
}

function deriveTitleFromThought(rawThought: string): string {
  const cleaned = clampStr(rawThought, 240)
    .replace(/^(?:please|i\s+want\s+to|help\s+me|can\s+we|let'?s)\b\s*/i, '')
    .replace(/[?!.]+$/, '')
    .trim();
  if (!cleaned) return 'Untitled Studio Inquiry';
  const words = cleaned.split(/\s+/).slice(0, 12);
  const candidate = words.join(' ');
  return clampStr(
    candidate.charAt(0).toUpperCase() + candidate.slice(1),
    INQUIRY_BLUEPRINT_LIMITS.titleMaxLength
  );
}

export function detectInquiryIntent(rawThought: string): {
  intent: InquiryIntentKind;
  rationale: string;
} {
  const lower = String(rawThought || '').toLowerCase();

  if (/\b(find|saved|my wardrobe|my pocket|pull up|retrieve|locate|which of my)\b/.test(lower)) {
    return {
      intent: 'retrieval',
      rationale: 'Requests locating existing references or saved artifacts within your archive.',
    };
  }
  if (/\b(send to|apply|calibrate|set palette|update tailor|switch|route to)\b/.test(lower)) {
    return {
      intent: 'action',
      rationale: 'Directs a concrete Studio or Tailor calibration action from the inquiry.',
    };
  }
  if (/\b(why|feel related|meaning|relationship|tension|compare|contrast|interpret|analyze|grammar)\b/.test(lower)) {
    return {
      intent: 'interpretation',
      rationale: 'Investigates conceptual resonance, contrast, or shared aesthetic grammar.',
    };
  }
  if (/\b(travertine|wool|linen|silk|stone|textile|fabric|garment|palette|surface|material|silhouette|ceramic)\b/.test(lower)) {
    return {
      intent: 'material_study',
      rationale: 'Focuses on physical materiality, tactile surfaces, color harmonies, or garment construction.',
    };
  }
  if (/\b(discover|research|precursor|lineage|history of|explore|new references|artists like|counterpoint)\b/.test(lower)) {
    return {
      intent: 'discovery',
      rationale: 'Seeks external cultural lineage, historical precursors, or fresh counterpoints.',
    };
  }

  return {
    intent: 'editorial_synthesis',
    rationale: 'Frames an editorial thesis ready to gather supporting evidence for a zine or monograph.',
  };
}

/**
 * Stages 01–03: Interprets an Original Thought into a Structured Assessment and Inquiry Intent.
 */
export function assessOriginalThought(rawThought: string): {
  title: string;
  intent: InquiryIntentKind;
  intentRationale: string;
  structuredAssessment: InquiryStructuredAssessment;
} {
  const cleanThought = clampStr(rawThought, INQUIRY_BLUEPRINT_LIMITS.originalThoughtMaxLength);
  const { intent, rationale } = detectInquiryIntent(cleanThought);
  const lower = cleanThought.toLowerCase();
  const tokens = Array.from(new Set(tokenize(cleanThought)));

  const matchedDimensions: string[] = [];
  for (const entry of DIMENSION_KEYWORD_MAP) {
    if (entry.terms.some((term) => lower.includes(term))) {
      matchedDimensions.push(entry.dimension);
    }
  }
  if (matchedDimensions.length === 0) {
    matchedDimensions.push(
      intent === 'material_study'
        ? 'Material & Surface Grammar'
        : intent === 'discovery'
        ? 'Cultural Lineage & Precedent'
        : 'Editorial Thesis & Framing'
    );
  }

  const keySubjects = tokens.slice(0, 4);
  const subjectPhrase =
    keySubjects.length >= 2
      ? `${keySubjects[0]} and ${keySubjects[1]}`
      : keySubjects[0] || 'this observation';

  const coreThesis = cleanThought
    ? clampStr(
        cleanThought.endsWith('?')
          ? `Examine the inquiry: ${cleanThought} Ground the analysis in archival evidence and explicit material specificity.`
          : cleanThought,
        INQUIRY_BLUEPRINT_LIMITS.coreThesisMaxLength
      )
    : 'Define the core aesthetic question or editorial premise before synthesizing.';

  const guidingQuestions: string[] = [
    `Which concrete references in your archive already substantiate ${subjectPhrase}?`,
    `What structural tension separates surface styling from lived material truth in ${subjectPhrase}?`,
    intent === 'discovery'
      ? `Which historical or cross-disciplinary counterpoints challenge your initial framing?`
      : `What single visual or editorial decision should this validated inquiry govern next?`,
  ].map((q) => clampStr(q, INQUIRY_BLUEPRINT_LIMITS.guidingQuestionMaxLength));

  const conceptualTension = clampStr(
    keySubjects.length >= 2
      ? `Balancing ${keySubjects[0]} restraint against ${keySubjects[1]} expressiveness without flattening provenance.`
      : `Distinguishing primary archival evidence from speculative interpretation.`,
    INQUIRY_BLUEPRINT_LIMITS.conceptualTensionMaxLength
  );

  const scopeNote = clampStr(
    `Intent: ${INQUIRY_INTENT_CATALOG[intent].label}. Private working assessment until explicitly validated.`,
    INQUIRY_BLUEPRINT_LIMITS.scopeNoteMaxLength
  );

  return {
    title: deriveTitleFromThought(cleanThought),
    intent,
    intentRationale: clampStr(rationale, INQUIRY_BLUEPRINT_LIMITS.intentRationaleMaxLength),
    structuredAssessment: {
      coreThesis,
      guidingQuestions,
      aestheticDimensions: matchedDimensions.slice(0, INQUIRY_BLUEPRINT_LIMITS.aestheticDimensionsMaxCount),
      conceptualTension,
      scopeNote,
    },
  };
}

export interface SupportingContextCorpus {
  zines: ZineMetadata[];
  pocketItems: PocketItem[];
  wardrobeItems: WardrobeItem[];
  anchors: Anchor[];
  tasteGraphNodes: TasteNode[];
  tailorPaletteName?: string;
  tailorKeywords?: string[];
}

function scoreOverlap(queryTokens: string[], candidateText: string): number {
  if (queryTokens.length === 0) return 0.15;
  const lower = candidateText.toLowerCase();
  let hits = 0;
  for (const tok of queryTokens) {
    if (lower.includes(tok)) hits += 1;
  }
  if (hits === 0) return 0;
  return Math.min(0.98, 0.35 + (hits / Math.max(1, Math.min(queryTokens.length, 5))) * 0.6);
}

/**
 * Stage 04: Matches relevant supporting context across Mimi's chambers.
 * Strictly respects user governance: excluded/rejected Taste Graph nodes are never attached.
 */
export function matchSupportingContext(
  rawThought: string,
  assessment: InquiryStructuredAssessment,
  corpus: SupportingContextCorpus
): InquirySupportingContextItem[] {
  const queryText = [
    rawThought,
    assessment.coreThesis,
    ...assessment.aestheticDimensions,
  ].join(' ');
  const queryTokens = Array.from(new Set(tokenize(queryText)));
  const candidates: InquirySupportingContextItem[] = [];

  // 1. Zines
  for (const z of corpus.zines || []) {
    const searchable = [
      z.title,
      z.subtitle,
      z.abstract,
      z.conceptualThesis,
      ...(z.tags || []),
      z.content?.oracular_mirror,
      z.content?.archetype_identity,
    ]
      .filter(Boolean)
      .join(' ');
    const score = scoreOverlap(queryTokens, searchable);
    if (score > 0 || (corpus.zines.length <= 3 && candidates.length < 2)) {
      const effectiveScore = score > 0 ? score : 0.28;
      candidates.push({
        id: sanitizeBlueprintId(`ctx_zine_${z.id}`, 'ctx_zine'),
        sourceChamber: 'zine',
        sourceId: z.id,
        title: clampStr(z.title || 'Saved Edition', 90),
        snippet: clampStr(
          z.abstract || z.subtitle || z.content?.oracular_mirror || 'Published/saved edition reference',
          140
        ),
        reason: score > 0 ? 'Lexical & thematic match in existing edition' : 'Recent archival edition context',
        relevanceScore: Number(effectiveScore.toFixed(2)),
        included: effectiveScore >= 0.35,
      });
    }
  }

  // 2. Wardrobe Items
  for (const w of corpus.wardrobeItems || []) {
    const searchable = [
      w.title,
      w.category,
      w.brandOrMaker,
      w.color,
      w.materials,
      w.silhouette,
      w.fiber,
      w.stylingNotes,
    ]
      .filter(Boolean)
      .join(' ');
    const score = scoreOverlap(queryTokens, searchable);
    if (score > 0) {
      candidates.push({
        id: sanitizeBlueprintId(`ctx_wardrobe_${w.id}`, 'ctx_wardrobe'),
        sourceChamber: 'wardrobe',
        sourceId: w.id,
        title: clampStr(w.title || 'Wardrobe Piece', 90),
        snippet: clampStr([w.materials, w.color, w.category].filter(Boolean).join(' · ') || 'Wardrobe specimen', 140),
        reason: 'Material & garment match in Wardrobe',
        relevanceScore: Number(score.toFixed(2)),
        included: score >= 0.35,
      });
    }
  }

  // 3. Pocket Items
  for (const p of corpus.pocketItems || []) {
    const title =
      p.content?.plateHeadline ||
      p.content?.zineTitle ||
      p.content?.metaphor ||
      p.content?.prompt ||
      `Pocket ${p.type}`;
    const searchable = [
      title,
      p.content?.prompt,
      p.content?.metaphor,
      p.content?.omenText,
      p.content?.zineArchetype,
      ...(p.content?.emotions || []),
    ]
      .filter(Boolean)
      .join(' ');
    const score = scoreOverlap(queryTokens, searchable);
    if (score > 0) {
      candidates.push({
        id: sanitizeBlueprintId(`ctx_pocket_${p.id}`, 'ctx_pocket'),
        sourceChamber: 'pocket',
        sourceId: p.id,
        title: clampStr(title, 90),
        snippet: clampStr(p.content?.metaphor || p.content?.prompt || `Saved ${p.type} fragment`, 140),
        reason: 'Saved fragment match in Pocket',
        relevanceScore: Number(score.toFixed(2)),
        included: score >= 0.35,
      });
    }
  }

  // 4. Anchors
  for (const a of corpus.anchors || []) {
    if (a.approvalState === 'rejected' || a.approvalState === 'archived') continue;
    const searchable = [a.label, a.description, a.anchorType, ...(a.tags || [])].filter(Boolean).join(' ');
    const score = scoreOverlap(queryTokens, searchable);
    if (score > 0) {
      candidates.push({
        id: sanitizeBlueprintId(`ctx_anchor_${a.id}`, 'ctx_anchor'),
        sourceChamber: 'anchor',
        sourceId: a.id,
        title: clampStr(a.label, 90),
        snippet: clampStr(a.description || `${a.anchorType} anchor`, 140),
        reason: 'Approved Anchor reference match',
        relevanceScore: Number(score.toFixed(2)),
        included: true,
      });
    }
  }

  // 5. Taste Graph Approved Signals ONLY (strictly skip excluded / rejected / boundary nodes)
  for (const node of corpus.tasteGraphNodes || []) {
    if (
      node.approvalState === 'rejected' ||
      node.approvalState === 'archived' ||
      node.semanticRing === 'boundary'
    ) {
      continue;
    }
    if (node.approvalState !== 'approved' && node.approvalState !== 'applied') {
      continue;
    }
    const searchable = [node.label, node.subtitle, node.description, node.provenanceNote]
      .filter(Boolean)
      .join(' ');
    const score = scoreOverlap(queryTokens, searchable);
    if (score > 0) {
      candidates.push({
        id: sanitizeBlueprintId(`ctx_graph_${node.id}`, 'ctx_graph'),
        sourceChamber: 'taste_graph',
        sourceId: node.id,
        title: clampStr(node.label, 90),
        snippet: clampStr(node.description || node.subtitle || 'Approved Taste Graph signal', 140),
        reason: 'Approved signal in Taste Graph',
        relevanceScore: Number(score.toFixed(2)),
        included: score >= 0.4,
      });
    }
  }

  // 6. Active Tailor Palette / Keywords fallback so users always see current calibration context
  if (corpus.tailorPaletteName) {
    const tailorText = [corpus.tailorPaletteName, ...(corpus.tailorKeywords || [])].join(' ');
    const score = Math.max(0.32, scoreOverlap(queryTokens, tailorText));
    candidates.push({
      id: sanitizeBlueprintId(`ctx_tailor_${corpus.tailorPaletteName}`, 'ctx_tailor'),
      sourceChamber: 'tailor',
      sourceId: `tailor_${sanitizeBlueprintId(corpus.tailorPaletteName, 'palette')}`,
      title: clampStr(`Tailor Calibration · ${corpus.tailorPaletteName}`, 90),
      snippet: clampStr(
        (corpus.tailorKeywords || []).slice(0, 5).join(', ') || 'Active Tailor chromatic & voice calibration',
        140
      ),
      reason: 'Active Tailor palette & aesthetic register',
      relevanceScore: Number(score.toFixed(2)),
      included: score >= 0.45,
    });
  }

  // Deduplicate by id and sort by relevance descending
  const seen = new Set<string>();
  const deduped = candidates
    .filter((c) => {
      if (seen.has(c.id)) return false;
      seen.add(c.id);
      return true;
    })
    .sort((a, b) => b.relevanceScore - a.relevanceScore)
    .slice(0, 10);

  // Ensure top 2 matches start checked if none exceeded threshold
  if (deduped.length > 0 && !deduped.some((c) => c.included)) {
    deduped[0].included = true;
    if (deduped[1]) deduped[1].included = true;
  }

  return deduped;
}

/**
 * Stage 05: Synthesizes a grounded proposal / research brief from the structured assessment,
 * user-selected supporting context, and any revision notes supplied during User Review.
 */
export function synthesizeInquiryProposal(params: {
  originalThought: string;
  intent: InquiryIntentKind;
  assessment: InquiryStructuredAssessment;
  supportingContext: InquirySupportingContextItem[];
  reviewNotes: string[];
}): InquiryProposalBrief {
  const included = params.supportingContext.filter((c) => c.included);
  const intentMeta = INQUIRY_INTENT_CATALOG[params.intent];
  const dimsText = params.assessment.aestheticDimensions.slice(0, 3).join(', ') || 'Editorial Framing';
  const contextTitles = included.slice(0, 3).map((c) => c.title);
  const latestNote = params.reviewNotes[params.reviewNotes.length - 1];

  const summaryParts: string[] = [
    `Framed as ${intentMeta.label}, this inquiry centers on: ${params.assessment.coreThesis}`,
  ];
  if (contextTitles.length > 0) {
    summaryParts.push(
      `Grounded in ${included.length} attached reference${included.length === 1 ? '' : 's'} (${contextTitles.join('; ')}).`
    );
  } else {
    summaryParts.push(
      'No archive references are currently attached; treat this as a clean-slate exploratory brief or attach context above.'
    );
  }
  if (latestNote) {
    summaryParts.push(`Incorporates user review refinement: "${latestNote}".`);
  }

  const editorialAngle = clampStr(
    `Approach through ${dimsText} while resolving the core tension: ${params.assessment.conceptualTension}`,
    INQUIRY_BLUEPRINT_LIMITS.editorialAngleMaxLength
  );

  const researchDirections: string[] = [
    `Cross-examine primary evidence across ${dimsText}.`,
    ...params.assessment.guidingQuestions.slice(0, 2),
  ];
  if (latestNote) {
    researchDirections.push(`Validate user revision constraint: ${latestNote}`);
  }

  return {
    summary: clampStr(summaryParts.join(' '), INQUIRY_BLUEPRINT_LIMITS.proposalSummaryMaxLength),
    editorialAngle,
    researchDirections: researchDirections
      .slice(0, INQUIRY_BLUEPRINT_LIMITS.researchDirectionsMaxCount)
      .map((d) => clampStr(d, INQUIRY_BLUEPRINT_LIMITS.researchDirectionMaxLength)),
    suggestedNextAction: intentMeta.recommendedAction,
    generationSource: 'deterministic_archive',
  };
}

/**
 * Creates a complete initial Inquiry draft covering Stages 01–06 (ready for User Review).
 */
export function createInquiryDraft(params: {
  ownerId: string;
  originalThought: string;
  corpus: SupportingContextCorpus;
  existingId?: string;
}): ValidatedInquiryRecord {
  const now = Date.now();
  const cleanThought = clampStr(
    params.originalThought,
    INQUIRY_BLUEPRINT_LIMITS.originalThoughtMaxLength
  );
  const assessed = assessOriginalThought(cleanThought);
  const supportingContext = matchSupportingContext(
    cleanThought,
    assessed.structuredAssessment,
    params.corpus
  );
  const proposal = synthesizeInquiryProposal({
    originalThought: cleanThought,
    intent: assessed.intent,
    assessment: assessed.structuredAssessment,
    supportingContext,
    reviewNotes: [],
  });

  const id = sanitizeBlueprintId(
    params.existingId || `inq_${now}_${Math.random().toString(36).slice(2, 7)}`,
    `inq_${now}`
  );

  return {
    id,
    ownerId: sanitizeBlueprintId(params.ownerId || 'guest', 'guest'),
    originalThought: cleanThought,
    title: assessed.title,
    intent: assessed.intent,
    intentRationale: assessed.intentRationale,
    stage: 'user_review',
    status: 'in_review',
    structuredAssessment: assessed.structuredAssessment,
    supportingContext,
    supportingContextIds: supportingContext.filter((c) => c.included).map((c) => c.sourceId),
    proposal,
    userReviewNotes: [],
    revisionCount: 0,
    linkedZineIds: [],
    linkedScryQueries: [],
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Stage 06 (User Review Loop): Applies revisions, toggles supporting context, or
 * appends new user information and re-synthesizes the proposal.
 */
export function reviseInquiryDraft(
  draft: ValidatedInquiryRecord,
  revision: {
    originalThought?: string;
    title?: string;
    intent?: InquiryIntentKind;
    coreThesis?: string;
    conceptualTension?: string;
    scopeNote?: string;
    aestheticDimensions?: string[];
    guidingQuestions?: string[];
    newReviewNote?: string;
    toggledContextId?: string;
    extraContextItem?: InquirySupportingContextItem;
  }
): ValidatedInquiryRecord {
  const now = Date.now();
  const nextThought =
    revision.originalThought !== undefined
      ? clampStr(revision.originalThought, INQUIRY_BLUEPRINT_LIMITS.originalThoughtMaxLength)
      : draft.originalThought;
  const nextIntent = revision.intent ?? draft.intent;
  const nextTitle =
    revision.title !== undefined
      ? clampStr(revision.title, INQUIRY_BLUEPRINT_LIMITS.titleMaxLength) || draft.title
      : draft.title;

  const nextAssessment: InquiryStructuredAssessment = {
    coreThesis:
      revision.coreThesis !== undefined
        ? clampStr(revision.coreThesis, INQUIRY_BLUEPRINT_LIMITS.coreThesisMaxLength)
        : draft.structuredAssessment.coreThesis,
    conceptualTension:
      revision.conceptualTension !== undefined
        ? clampStr(revision.conceptualTension, INQUIRY_BLUEPRINT_LIMITS.conceptualTensionMaxLength)
        : draft.structuredAssessment.conceptualTension,
    scopeNote:
      revision.scopeNote !== undefined
        ? clampStr(revision.scopeNote, INQUIRY_BLUEPRINT_LIMITS.scopeNoteMaxLength)
        : draft.structuredAssessment.scopeNote,
    aestheticDimensions: (revision.aestheticDimensions ?? draft.structuredAssessment.aestheticDimensions)
      .map((d) => clampStr(d, INQUIRY_BLUEPRINT_LIMITS.aestheticDimensionMaxLength))
      .filter(Boolean)
      .slice(0, INQUIRY_BLUEPRINT_LIMITS.aestheticDimensionsMaxCount),
    guidingQuestions: (revision.guidingQuestions ?? draft.structuredAssessment.guidingQuestions)
      .map((q) => clampStr(q, INQUIRY_BLUEPRINT_LIMITS.guidingQuestionMaxLength))
      .filter(Boolean)
      .slice(0, INQUIRY_BLUEPRINT_LIMITS.guidingQuestionsMaxCount),
  };

  let nextContext = draft.supportingContext.map((item) =>
    revision.toggledContextId && item.id === revision.toggledContextId
      ? { ...item, included: !item.included }
      : item
  );
  if (
    revision.extraContextItem &&
    !nextContext.some((item) => item.id === revision.extraContextItem!.id)
  ) {
    nextContext = [revision.extraContextItem, ...nextContext].slice(
      0,
      INQUIRY_BLUEPRINT_LIMITS.supportingContextIdsMaxCount
    );
  }

  const cleanNewNote = revision.newReviewNote
    ? clampStr(revision.newReviewNote, INQUIRY_BLUEPRINT_LIMITS.userReviewNoteMaxLength)
    : '';
  const nextReviewNotes = cleanNewNote
    ? [...draft.userReviewNotes, cleanNewNote].slice(
        -INQUIRY_BLUEPRINT_LIMITS.userReviewNotesMaxCount
      )
    : draft.userReviewNotes;

  const isSubstantiveRevision = Boolean(
    cleanNewNote ||
      revision.coreThesis !== undefined ||
      revision.intent !== undefined ||
      revision.conceptualTension !== undefined ||
      revision.originalThought !== undefined
  );

  const nextProposal = synthesizeInquiryProposal({
    originalThought: nextThought,
    intent: nextIntent,
    assessment: nextAssessment,
    supportingContext: nextContext,
    reviewNotes: nextReviewNotes,
  });

  return {
    ...draft,
    originalThought: nextThought,
    title: nextTitle,
    intent: nextIntent,
    intentRationale:
      revision.intent !== undefined
        ? clampStr(
            INQUIRY_INTENT_CATALOG[nextIntent].description,
            INQUIRY_BLUEPRINT_LIMITS.intentRationaleMaxLength
          )
        : draft.intentRationale,
    stage: 'user_review',
    status: isSubstantiveRevision ? 'revised' : draft.status === 'validated' ? 'revised' : 'in_review',
    structuredAssessment: nextAssessment,
    supportingContext: nextContext,
    supportingContextIds: nextContext
      .filter((c) => c.included)
      .map((c) => c.sourceId)
      .slice(0, INQUIRY_BLUEPRINT_LIMITS.supportingContextIdsMaxCount),
    proposal: nextProposal,
    userReviewNotes: nextReviewNotes,
    revisionCount: isSubstantiveRevision ? draft.revisionCount + 1 : draft.revisionCount,
    updatedAt: now,
  };
}

/**
 * Stage 07: Validates an inquiry draft into a durable ValidatedInquiryRecord and
 * emits a canonical P1 'calibrate' TasteEventRecord with full provenance.
 */
export function validateInquiryRecord(
  draft: ValidatedInquiryRecord,
  ownerId: string
): { record: ValidatedInquiryRecord; tasteEvent: TasteEventRecord } {
  const cleanThought = clampStr(
    draft.originalThought,
    INQUIRY_BLUEPRINT_LIMITS.originalThoughtMaxLength
  );
  if (!cleanThought) {
    throw new Error('Original thought is required before validating an inquiry.');
  }

  const now = Date.now();
  const safeOwner = sanitizeBlueprintId(ownerId || draft.ownerId || 'guest', 'guest');
  const safeId = sanitizeBlueprintId(draft.id, `inq_${now}`);
  const includedContext = draft.supportingContext.filter((c) => c.included);
  const fragmentIds = includedContext
    .map((c) => sanitizeBlueprintId(c.sourceId, 'ctx'))
    .slice(0, 16);
  const dimensionTags = draft.structuredAssessment.aestheticDimensions.slice(0, 12);

  const tasteEvent = normalizeTasteEvent(
    {
      id: sanitizeBlueprintId(`te_inq_${safeId}_${draft.revisionCount + 1}`, `te_inq_${now}`),
      ownerId: safeOwner,
      gesture: 'calibrate',
      polarity: 'positive',
      origin: 'user_confirmed',
      approvalState: 'approved',
      targetType: 'validated_inquiry',
      targetId: safeId,
      label: clampStr(draft.title || cleanThought, 160),
      note: clampStr(
        `Validated ${INQUIRY_INTENT_CATALOG[draft.intent].label}: ${draft.structuredAssessment.coreThesis}`,
        500
      ),
      sourceChamber: 'studio',
      fragmentIds,
      dimensionTags,
      weight: 1.0,
      createdAt: now,
      updatedAt: now,
    },
    safeOwner
  );

  const nextStage: InquiryLifecycleStage =
    draft.linkedZineIds.length > 0 ? 'knowledge_record' : 'validated_inquiry';

  const record: ValidatedInquiryRecord = {
    ...draft,
    id: safeId,
    ownerId: safeOwner,
    originalThought: cleanThought,
    title: clampStr(draft.title || deriveTitleFromThought(cleanThought), INQUIRY_BLUEPRINT_LIMITS.titleMaxLength),
    stage: nextStage,
    status: 'validated',
    supportingContextIds: includedContext
      .map((c) => c.sourceId)
      .slice(0, INQUIRY_BLUEPRINT_LIMITS.supportingContextIdsMaxCount),
    tasteEventId: tasteEvent.id,
    schemaVersion: 1,
    updatedAt: now,
    validatedAt: now,
  };

  return { record, tasteEvent };
}

/**
 * Stage 08: Links a created or published Zine back to a Validated Inquiry,
 * promoting it to a connected Knowledge Record.
 */
export function linkZineToInquiryRecord(
  record: ValidatedInquiryRecord,
  zineId: string
): ValidatedInquiryRecord {
  const safeZineId = sanitizeBlueprintId(zineId, '');
  if (!safeZineId) return record;
  const linkedZineIds = Array.from(new Set([safeZineId, ...(record.linkedZineIds || [])])).slice(
    0,
    INQUIRY_BLUEPRINT_LIMITS.linkedZineIdsMaxCount
  );
  return {
    ...record,
    stage: 'knowledge_record',
    linkedZineIds,
    updatedAt: Date.now(),
  };
}

/**
 * Builds a clean Studio composition seed and dialectical Scry query from a Validated Inquiry.
 */
export function buildStudioSeedFromInquiry(record: ValidatedInquiryRecord): {
  promptText: string;
  scrySeedQuery: string;
  supportingContextIds: string[];
  title: string;
} {
  const included = record.supportingContext.filter((c) => c.included);
  const lines: string[] = [
    record.originalThought || record.structuredAssessment.coreThesis,
  ];
  if (record.structuredAssessment.conceptualTension) {
    lines.push(`Conceptual tension: ${record.structuredAssessment.conceptualTension}`);
  }
  if (record.userReviewNotes.length > 0) {
    lines.push(`Validated direction: ${record.userReviewNotes[record.userReviewNotes.length - 1]}`);
  }
  if (included.length > 0) {
    lines.push(
      `Grounded references: ${included
        .slice(0, 4)
        .map((c) => `${c.title} (${c.sourceChamber})`)
        .join(', ')}`
    );
  }

  const dimA = record.structuredAssessment.aestheticDimensions[0] || record.title;
  const dimB =
    record.structuredAssessment.aestheticDimensions[1] ||
    tokenize(record.originalThought).slice(0, 2).join(' ') ||
    'archival materiality';
  const scrySeedQuery = `${dimA} :: ${dimB}`.slice(0, 180);

  return {
    promptText: lines.join('\n\n'),
    scrySeedQuery,
    supportingContextIds: included.map((c) => c.sourceId),
    title: record.title,
  };
}

// ============================================================================
// FIRESTORE SANITIZATION, HYDRATION & CONFLICT MERGING
// ============================================================================

export interface CloudInquiryQueryEntry {
  id: string;
  queryText: string;
  source: InquiryQueryEntry['source'];
  mode: string;
  executedAt: number;
  resultCount: number;
}

export interface CloudValidatedInquiryPayload {
  id: string;
  ownerId: string;
  title: string;
  originalThought: string;
  intent: InquiryIntentKind;
  intentRationale: string;
  stage: InquiryLifecycleStage;
  status: InquiryReviewStatus;
  coreThesis: string;
  conceptualTension: string;
  scopeNote: string;
  guidingQuestions: string[];
  aestheticDimensions: string[];
  supportingContextIds: string[];
  supportingContextSummary: string[];
  proposalSummary: string;
  editorialAngle: string;
  researchDirections: string[];
  suggestedNextAction: InquiryProposalBrief['suggestedNextAction'];
  generationSource: InquiryProposalBrief['generationSource'];
  userReviewNotes: string[];
  revisionCount: number;
  linkedZineIds: string[];
  linkedScryQueries: string[];
  tasteEventId: string;
  origin: InquiryOrigin;
  queries: CloudInquiryQueryEntry[];
  receiptIds: string[];
  schemaVersion: 1;
}

export function sanitizeInquiryOrigin(
  rawOrigin: unknown,
  fallbackLinkedScryQueries?: string[]
): InquiryOrigin {
  if (
    typeof rawOrigin === 'string' &&
    (VALID_INQUIRY_ORIGINS as readonly string[]).includes(rawOrigin)
  ) {
    return rawOrigin as InquiryOrigin;
  }
  return Array.isArray(fallbackLinkedScryQueries) && fallbackLinkedScryQueries.length > 0
    ? 'scry'
    : 'studio';
}

export function sanitizeInquiryQueriesForCloud(
  rawQueries: unknown,
  fallbackTimestamp = Date.now()
): CloudInquiryQueryEntry[] {
  if (!Array.isArray(rawQueries)) return [];
  const safeFallbackTs = Math.max(
    0,
    Math.min(INQUIRY_BLUEPRINT_LIMITS.queryExecutedAtMax, Math.floor(Number(fallbackTimestamp) || Date.now()))
  );
  const byId = new Map<string, CloudInquiryQueryEntry>();

  for (let i = 0; i < rawQueries.length; i++) {
    const raw = rawQueries[i];
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const queryText = clampStr(
      typeof item.queryText === 'string' ? item.queryText : String(item.queryText ?? ''),
      INQUIRY_BLUEPRINT_LIMITS.queryTextMaxLength
    );
    if (!queryText) continue;

    const id = sanitizeBlueprintId(
      typeof item.id === 'string' ? item.id : '',
      `qry_${safeFallbackTs}_${i + 1}`
    );
    const source: InquiryQueryEntry['source'] =
      typeof item.source === 'string' &&
      (VALID_INQUIRY_QUERY_SOURCES as readonly string[]).includes(item.source)
        ? (item.source as InquiryQueryEntry['source'])
        : 'scry';
    const mode = clampStr(
      typeof item.mode === 'string' ? item.mode : '',
      INQUIRY_BLUEPRINT_LIMITS.queryModeMaxLength
    );
    const rawTs = Number(item.executedAt);
    const executedAt = Number.isFinite(rawTs)
      ? Math.max(0, Math.min(INQUIRY_BLUEPRINT_LIMITS.queryExecutedAtMax, Math.floor(rawTs)))
      : safeFallbackTs;
    const rawCount = Number(item.resultCount);
    const resultCount = Number.isFinite(rawCount)
      ? Math.max(0, Math.min(INQUIRY_BLUEPRINT_LIMITS.queryResultCountMax, Math.floor(rawCount)))
      : 0;

    byId.set(id, {
      id,
      queryText,
      source,
      mode,
      executedAt,
      resultCount,
    });
  }

  return Array.from(byId.values())
    .sort((a, b) => a.executedAt - b.executedAt)
    .slice(-INQUIRY_BLUEPRINT_LIMITS.queriesMaxCount);
}

export function sanitizeInquiryReceiptIdsForCloud(rawReceiptIds: unknown): string[] {
  if (!Array.isArray(rawReceiptIds)) return [];
  const deduped: string[] = [];
  const seen = new Set<string>();
  for (const raw of rawReceiptIds) {
    if (typeof raw !== 'string') continue;
    const clean = sanitizeBlueprintId(raw, '');
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    deduped.push(clean);
    if (deduped.length >= INQUIRY_BLUEPRINT_LIMITS.receiptIdsMaxCount) break;
  }
  return deduped;
}

export function mergeInquiryQueries(
  first: InquiryQueryEntry[] | CloudInquiryQueryEntry[] | undefined,
  second: InquiryQueryEntry[] | CloudInquiryQueryEntry[] | undefined,
  fallbackTimestamp = Date.now()
): CloudInquiryQueryEntry[] {
  const combined = sanitizeInquiryQueriesForCloud(
    [...(Array.isArray(first) ? first : []), ...(Array.isArray(second) ? second : [])],
    fallbackTimestamp
  );
  // Secondary semantic dedupe for identical (queryText, source, executedAt) entries
  const seenSemantic = new Set<string>();
  const deduped: CloudInquiryQueryEntry[] = [];
  for (const entry of combined) {
    const key = `${entry.source}|${entry.executedAt}|${entry.queryText.toLowerCase()}`;
    if (seenSemantic.has(key)) continue;
    seenSemantic.add(key);
    deduped.push(entry);
  }
  return deduped.slice(-INQUIRY_BLUEPRINT_LIMITS.queriesMaxCount);
}

export function mergeInquiryReceiptIds(
  first: unknown,
  second: unknown
): string[] {
  return sanitizeInquiryReceiptIdsForCloud([
    ...(Array.isArray(first) ? first : []),
    ...(Array.isArray(second) ? second : []),
  ]);
}

export function sanitizeValidatedInquiryForCloud(
  record: ValidatedInquiryRecord,
  ownerId: string
): CloudValidatedInquiryPayload {
  const safeOwner = sanitizeBlueprintId(ownerId || record.ownerId, 'user');
  const safeId = sanitizeBlueprintId(record.id, `inq_${Date.now()}`);
  const included = (record.supportingContext || []).filter((c) => c.included);

  const supportingContextIds = Array.from(
    new Set([
      ...(record.supportingContextIds || []),
      ...included.map((c) => c.sourceId),
    ])
  )
    .map((id) => sanitizeBlueprintId(id, ''))
    .filter(Boolean)
    .slice(0, INQUIRY_BLUEPRINT_LIMITS.supportingContextIdsMaxCount);

  const supportingContextSummary = included
    .map((c) => clampStr(`${c.sourceChamber}:${c.title} — ${c.reason}`, INQUIRY_BLUEPRINT_LIMITS.supportingContextSummaryMaxLength))
    .filter(Boolean)
    .slice(0, INQUIRY_BLUEPRINT_LIMITS.supportingContextSummaryMaxCount);

  const linkedScryQueries = (record.linkedScryQueries || [])
    .map((sq) => clampStr(sq, INQUIRY_BLUEPRINT_LIMITS.linkedScryQueryMaxLength))
    .filter(Boolean)
    .slice(0, INQUIRY_BLUEPRINT_LIMITS.linkedScryQueriesMaxCount);

  const origin = sanitizeInquiryOrigin(record.origin, linkedScryQueries);
  const queries = sanitizeInquiryQueriesForCloud(
    record.queries,
    record.updatedAt || record.createdAt || Date.now()
  );
  const receiptIds = sanitizeInquiryReceiptIdsForCloud(record.receiptIds);

  return {
    id: safeId,
    ownerId: safeOwner,
    title: clampStr(record.title || deriveTitleFromThought(record.originalThought), INQUIRY_BLUEPRINT_LIMITS.titleMaxLength) || 'Validated Inquiry',
    originalThought: clampStr(record.originalThought, INQUIRY_BLUEPRINT_LIMITS.originalThoughtMaxLength) || 'Studio inquiry',
    intent: record.intent,
    intentRationale: clampStr(record.intentRationale, INQUIRY_BLUEPRINT_LIMITS.intentRationaleMaxLength),
    stage: record.stage,
    status: record.status,
    coreThesis: clampStr(record.structuredAssessment?.coreThesis || record.originalThought, INQUIRY_BLUEPRINT_LIMITS.coreThesisMaxLength),
    conceptualTension: clampStr(record.structuredAssessment?.conceptualTension || '', INQUIRY_BLUEPRINT_LIMITS.conceptualTensionMaxLength),
    scopeNote: clampStr(record.structuredAssessment?.scopeNote || '', INQUIRY_BLUEPRINT_LIMITS.scopeNoteMaxLength),
    guidingQuestions: (record.structuredAssessment?.guidingQuestions || [])
      .map((q) => clampStr(q, INQUIRY_BLUEPRINT_LIMITS.guidingQuestionMaxLength))
      .filter(Boolean)
      .slice(0, INQUIRY_BLUEPRINT_LIMITS.guidingQuestionsMaxCount),
    aestheticDimensions: (record.structuredAssessment?.aestheticDimensions || [])
      .map((d) => clampStr(d, INQUIRY_BLUEPRINT_LIMITS.aestheticDimensionMaxLength))
      .filter(Boolean)
      .slice(0, INQUIRY_BLUEPRINT_LIMITS.aestheticDimensionsMaxCount),
    supportingContextIds,
    supportingContextSummary,
    proposalSummary: clampStr(record.proposal?.summary || '', INQUIRY_BLUEPRINT_LIMITS.proposalSummaryMaxLength),
    editorialAngle: clampStr(record.proposal?.editorialAngle || '', INQUIRY_BLUEPRINT_LIMITS.editorialAngleMaxLength),
    researchDirections: (record.proposal?.researchDirections || [])
      .map((r) => clampStr(r, INQUIRY_BLUEPRINT_LIMITS.researchDirectionMaxLength))
      .filter(Boolean)
      .slice(0, INQUIRY_BLUEPRINT_LIMITS.researchDirectionsMaxCount),
    suggestedNextAction: record.proposal?.suggestedNextAction || 'compose_zine',
    generationSource: record.proposal?.generationSource || 'deterministic_archive',
    userReviewNotes: (record.userReviewNotes || [])
      .map((n) => clampStr(n, INQUIRY_BLUEPRINT_LIMITS.userReviewNoteMaxLength))
      .filter(Boolean)
      .slice(0, INQUIRY_BLUEPRINT_LIMITS.userReviewNotesMaxCount),
    revisionCount: Math.max(0, Math.min(1000, Math.floor(Number(record.revisionCount || 0)))),
    linkedZineIds: (record.linkedZineIds || [])
      .map((zid) => sanitizeBlueprintId(zid, ''))
      .filter(Boolean)
      .slice(0, INQUIRY_BLUEPRINT_LIMITS.linkedZineIdsMaxCount),
    linkedScryQueries,
    tasteEventId: record.tasteEventId ? sanitizeBlueprintId(record.tasteEventId, '') : '',
    origin,
    queries,
    receiptIds,
    schemaVersion: 1,
  };
}

export function hydrateValidatedInquiryFromCloud(
  raw: Record<string, any>,
  docId: string
): ValidatedInquiryRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const id = sanitizeBlueprintId(raw.id || docId, '');
  const ownerId = sanitizeBlueprintId(raw.ownerId || '', '');
  if (!id || !ownerId || typeof raw.originalThought !== 'string') return null;

  const createdAt = firestoreTimestampToMs(raw.createdAt);
  const updatedAt = firestoreTimestampToMs(raw.updatedAt);
  const summaryLines = Array.isArray(raw.supportingContextSummary)
    ? (raw.supportingContextSummary as string[])
    : [];
  const contextIds = Array.isArray(raw.supportingContextIds)
    ? (raw.supportingContextIds as string[])
    : [];

  const supportingContext: InquirySupportingContextItem[] = summaryLines.map((line, idx) => {
    const colonIdx = line.indexOf(':');
    const chamberRaw = colonIdx > 0 ? line.slice(0, colonIdx).trim() : 'zine';
    const validChambers: InquiryContextSourceChamber[] = [
      'zine', 'pocket', 'wardrobe', 'anchor', 'taste_graph', 'tailor', 'scry',
    ];
    const sourceChamber = validChambers.includes(chamberRaw as InquiryContextSourceChamber)
      ? (chamberRaw as InquiryContextSourceChamber)
      : 'zine';
    const rest = colonIdx > 0 ? line.slice(colonIdx + 1).trim() : line;
    const [titlePart, reasonPart] = rest.split(' — ');
    const sourceId = contextIds[idx] || sanitizeBlueprintId(`ctx_${idx}_${titlePart || 'ref'}`, `ctx_${idx}`);
    return {
      id: sanitizeBlueprintId(`ctx_${sourceChamber}_${sourceId}`, `ctx_${idx}`),
      sourceChamber,
      sourceId,
      title: clampStr(titlePart || 'Archived Reference', 90),
      snippet: clampStr(reasonPart || 'Attached context from validated inquiry', 140),
      reason: clampStr(reasonPart || 'Attached during inquiry assessment', 140),
      relevanceScore: 0.8,
      included: true,
    };
  });

  const linkedScryQueries = Array.isArray(raw.linkedScryQueries)
    ? raw.linkedScryQueries.map(String)
    : [];
  const hydratedOrigin = sanitizeInquiryOrigin(raw.origin, linkedScryQueries);
  const hydratedQueries: InquiryQueryEntry[] = sanitizeInquiryQueriesForCloud(
    raw.queries,
    updatedAt || createdAt
  ).map((q) => ({
    id: q.id,
    queryText: q.queryText,
    source: q.source,
    ...(q.mode ? { mode: q.mode } : {}),
    executedAt: q.executedAt,
    resultCount: q.resultCount,
  }));
  const hydratedReceiptIds = sanitizeInquiryReceiptIdsForCloud(raw.receiptIds);

  return {
    id,
    ownerId,
    originalThought: String(raw.originalThought),
    title: String(raw.title || deriveTitleFromThought(raw.originalThought)),
    intent: (raw.intent as InquiryIntentKind) || 'editorial_synthesis',
    intentRationale: String(raw.intentRationale || ''),
    stage: (raw.stage as InquiryLifecycleStage) || 'validated_inquiry',
    status: (raw.status as InquiryReviewStatus) || 'validated',
    structuredAssessment: {
      coreThesis: String(raw.coreThesis || raw.originalThought),
      conceptualTension: String(raw.conceptualTension || ''),
      scopeNote: String(raw.scopeNote || ''),
      guidingQuestions: Array.isArray(raw.guidingQuestions) ? raw.guidingQuestions.map(String) : [],
      aestheticDimensions: Array.isArray(raw.aestheticDimensions) ? raw.aestheticDimensions.map(String) : [],
    },
    supportingContext,
    supportingContextIds: contextIds,
    proposal: {
      summary: String(raw.proposalSummary || ''),
      editorialAngle: String(raw.editorialAngle || ''),
      researchDirections: Array.isArray(raw.researchDirections) ? raw.researchDirections.map(String) : [],
      suggestedNextAction: raw.suggestedNextAction || 'compose_zine',
      generationSource: raw.generationSource || 'deterministic_archive',
    },
    userReviewNotes: Array.isArray(raw.userReviewNotes) ? raw.userReviewNotes.map(String) : [],
    revisionCount: Number(raw.revisionCount || 0),
    linkedZineIds: Array.isArray(raw.linkedZineIds) ? raw.linkedZineIds.map(String) : [],
    linkedScryQueries,
    tasteEventId: raw.tasteEventId ? String(raw.tasteEventId) : undefined,
    origin: hydratedOrigin,
    queries: hydratedQueries,
    receiptIds: hydratedReceiptIds,
    schemaVersion: 1,
    createdAt,
    updatedAt,
    validatedAt: raw.status === 'validated' ? updatedAt : undefined,
  };
}

export function mergeValidatedInquiries(
  localRecords: ValidatedInquiryRecord[],
  cloudRecords: ValidatedInquiryRecord[]
): ValidatedInquiryRecord[] {
  const byId = new Map<string, ValidatedInquiryRecord>();
  for (const rec of [...localRecords, ...cloudRecords]) {
    const existing = byId.get(rec.id);
    if (!existing) {
      byId.set(rec.id, rec);
      continue;
    }
    const mergedZines = Array.from(
      new Set([...(existing.linkedZineIds || []), ...(rec.linkedZineIds || [])])
    ).slice(0, INQUIRY_BLUEPRINT_LIMITS.linkedZineIdsMaxCount);
    const mergedScry = Array.from(
      new Set([...(existing.linkedScryQueries || []), ...(rec.linkedScryQueries || [])])
    ).slice(0, INQUIRY_BLUEPRINT_LIMITS.linkedScryQueriesMaxCount);
    const mergedQueries: InquiryQueryEntry[] = mergeInquiryQueries(
      existing.queries,
      rec.queries,
      Math.max(existing.updatedAt || 0, rec.updatedAt || 0) || Date.now()
    ).map((q) => ({
      id: q.id,
      queryText: q.queryText,
      source: q.source,
      ...(q.mode ? { mode: q.mode } : {}),
      executedAt: q.executedAt,
      resultCount: q.resultCount,
    }));
    const mergedReceiptIds = mergeInquiryReceiptIds(existing.receiptIds, rec.receiptIds);

    const winner =
      rec.updatedAt > existing.updatedAt ||
      (rec.updatedAt === existing.updatedAt && rec.revisionCount > existing.revisionCount)
        ? rec
        : existing;

    const preservedOrigin =
      existing.origin ||
      rec.origin ||
      sanitizeInquiryOrigin(undefined, mergedScry);

    byId.set(rec.id, {
      ...winner,
      origin: preservedOrigin,
      linkedZineIds: mergedZines,
      linkedScryQueries: mergedScry,
      queries: mergedQueries,
      receiptIds: mergedReceiptIds,
      stage: mergedZines.length > 0 && winner.status === 'validated' ? 'knowledge_record' : winner.stage,
    });
  }

  return Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt);
}
