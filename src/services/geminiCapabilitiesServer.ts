import { Type } from '@google/genai';

// ============================================================================
// 1. DOCUMENT & FILE ANALYSIS (gemini-4-hydrogen)
// ============================================================================

export const SUPPORTED_DOCUMENT_MIME_TYPES = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
} as const;

export type SupportedDocumentExtension = keyof typeof SUPPORTED_DOCUMENT_MIME_TYPES;
export type SupportedDocumentMimeType =
  (typeof SUPPORTED_DOCUMENT_MIME_TYPES)[SupportedDocumentExtension];

const ALLOWED_DOCUMENT_MIME_SET = new Set<string>(Object.values(SUPPORTED_DOCUMENT_MIME_TYPES));

export const INLINE_DOCUMENT_MAX_BYTES = 20 * 1024 * 1024; // 20 MB inlineData threshold; >20 MB uses Files API
export const TOTAL_DOCUMENT_MAX_BYTES = 60 * 1024 * 1024; // 60 MB hard server cap

export function resolveSupportedDocumentMimeType(
  rawMimeType?: string | null,
  fileName?: string | null
): SupportedDocumentMimeType | null {
  const cleanMime = String(rawMimeType || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  if (ALLOWED_DOCUMENT_MIME_SET.has(cleanMime)) {
    return cleanMime as SupportedDocumentMimeType;
  }

  const cleanName = String(fileName || '').trim().toLowerCase();
  if (cleanName.endsWith('.pdf')) return SUPPORTED_DOCUMENT_MIME_TYPES.pdf;
  if (cleanName.endsWith('.docx')) return SUPPORTED_DOCUMENT_MIME_TYPES.docx;
  if (cleanName.endsWith('.xlsx')) return SUPPORTED_DOCUMENT_MIME_TYPES.xlsx;
  if (cleanName.endsWith('.pptx')) return SUPPORTED_DOCUMENT_MIME_TYPES.pptx;
  return null;
}

export function stripDataUrlPrefix(rawBase64: string): {
  base64: string;
  detectedMimeType?: string;
} {
  const trimmed = String(rawBase64 || '').trim();
  const match = trimmed.match(/^data:([^;]+);base64,([\s\S]+)$/);
  if (match) {
    return {
      detectedMimeType: match[1].trim().toLowerCase(),
      base64: match[2].replace(/\s+/g, ''),
    };
  }
  return {
    base64: trimmed.replace(/\s+/g, ''),
  };
}

export function estimateBase64ByteLength(cleanBase64: string): number {
  if (!cleanBase64) return 0;
  const padding = cleanBase64.endsWith('==') ? 2 : cleanBase64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((cleanBase64.length * 3) / 4) - padding);
}

export const DOCUMENT_ANALYSIS_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: 'Concise editorial title describing the uploaded document.',
    },
    documentType: {
      type: Type.STRING,
      description: 'Short category label (e.g. Research Paper, Slide Deck, Financial Sheet, Brief, Monograph).',
    },
    summary: {
      type: Type.STRING,
      description: 'Clear 2-4 sentence executive summary grounded strictly in the uploaded file.',
    },
    keyPoints: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '4-8 concise, factual bullet takeaways extracted directly from the file.',
    },
    extractedData: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          label: { type: Type.STRING, description: 'Metric, field, column, or section name.' },
          value: { type: Type.STRING, description: 'Extracted factual value or concise datum.' },
          location: { type: Type.STRING, description: 'Page, slide, sheet, or section reference if visible.' },
        },
        required: ['label', 'value'],
      },
      description: 'Structured facts, figures, dates, or table rows extracted from the document.',
    },
    entities: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Key people, brands, places, concepts, or institutions referenced in the document.',
    },
    editorialAngles: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '2-3 zine/essay editorial hooks grounded in the document contents.',
    },
    suggestedQuestions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '3 sharp follow-up questions the user can ask about this document.',
    },
  },
  required: ['title', 'documentType', 'summary', 'keyPoints', 'extractedData', 'entities', 'editorialAngles', 'suggestedQuestions'],
};

export const DOCUMENT_QA_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    answer: {
      type: Type.STRING,
      description: 'Direct, factual answer grounded strictly in the uploaded document. State clearly if the document does not contain the requested information.',
    },
    citations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          location: { type: Type.STRING, description: 'Page, slide, sheet, or section identifier.' },
          excerpt: { type: Type.STRING, description: 'Short supporting quote or data point from the file.' },
        },
        required: ['location', 'excerpt'],
      },
      description: 'Grounding references inside the uploaded document.',
    },
    confidence: {
      type: Type.STRING,
      description: 'high, medium, or low based on how explicitly the file answers the question.',
    },
  },
  required: ['answer', 'citations', 'confidence'],
};

export function buildDocumentAnalysisInstruction(params: {
  fileName?: string;
  question?: string;
  focusPrompt?: string;
}): string {
  const safeName = (params.fileName || 'uploaded document').trim().slice(0, 160);
  if (params.question && params.question.trim()) {
    return [
      `Answer the user's question grounded strictly in the attached document ("${safeName}").`,
      `Never invent numbers, quotes, or claims that are not present in the file. If the answer is missing from the file, say so explicitly.`,
      `User question: ${params.question.trim().slice(0, 1200)}`,
    ].join('\n');
  }

  return [
    `Analyze the attached document ("${safeName}") with editorial precision.`,
    `Extract an accurate executive summary, key points, structured data points (numbers, dates, table metrics, specs), named entities, editorial angles for a cultural/research zine, and useful follow-up questions.`,
    `Ground every claim strictly in the uploaded file without fabricating details.`,
    params.focusPrompt?.trim()
      ? `Additional curatorial focus: ${params.focusPrompt.trim().slice(0, 600)}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');
}

// ============================================================================
// 2. CALIBRATED DECISIONS (gemini-decision-1 via ai.decisions.create)
// ============================================================================

export type DecisionPresetId =
  | 'studio_inquiry_routing'
  | 'pocket_specimen_triage'
  | 'zine_editorial_rubric';

export interface DecisionQuestionSpec {
  type: 'noul' | 'choice' | 'score';
  instructions: string;
  criteria?: Record<string, string> | string[] | { true_description?: string; false_description?: string };
}

export const MIMI_DECISION_PRESETS: Readonly<Record<DecisionPresetId, Record<string, DecisionQuestionSpec>>> = {
  studio_inquiry_routing: {
    recommended_format: {
      type: 'choice',
      instructions: 'Which Mimi editorial format best suits this Studio draft or premise?',
      criteria: {
        archive_note: 'Short factual field note, citation capture, or concise archival observation.',
        editorial: 'Focused cultural commentary, visual review, or structured opinion piece.',
        essay: 'Deep multi-paragraph argument, theoretical synthesis, or historical narrative.',
        manifesto: 'Declarative artistic statement, aesthetic thesis, or polemic stance.',
        zine: 'Multi-plate visual and conceptual cultural issue blending imagery, motifs, and synthesis.',
      },
    },
    recommended_tone: {
      type: 'choice',
      instructions: 'Which editorial tone register best matches the voice and subject matter of this draft?',
      criteria: {
        Academic: 'Scholarly, structured, citation-forward, and methodologically analytical.',
        'Avant-Garde': 'Experimental, formally daring, speculative, and subversively stylized.',
        Chic: 'Composed, tactile, refined luxury-editorial with restrained elegance.',
        Cryptic: 'Allusive, esoteric, atmospheric, and symbolically layered.',
        Editorial: 'Crisp, authoritative magazine journalism with clear narrative drive.',
        Poetic: 'Lyrical, sensory, rhythmic, and emotionally resonant.',
      },
    },
    needs_deep_research: {
      type: 'noul',
      instructions: 'Would this draft benefit substantially from multi-step live web research and external source verification before composing?',
      criteria: {
        true_description: 'Involves historical claims, contemporary market/cultural trends, technical specs, or figures that require external verification.',
        false_description: 'Purely personal reflection, moodboard prompt, fictional vignette, or already self-contained.',
      },
    },
    editorial_readiness: {
      type: 'score',
      instructions: 'How developed is this draft as an editorial brief for composing a full publication?',
      criteria: [
        'Raw spark: single phrase or fragment needing expansion.',
        'Working direction: clear subject with partial angle or references.',
        'Developed brief: clear thesis, tone direction, and structured conceptual hooks.',
        'Publication-ready brief: richly specific, grounded, and ready for full monograph synthesis.',
      ],
    },
  },
  pocket_specimen_triage: {
    specimen_category: {
      type: 'choice',
      instructions: 'Which archival Pocket category best classifies this saved specimen?',
      criteria: {
        artifact: 'Physical object, garment, product, architecture, or material specimen.',
        concept: 'Theoretical framework, motif, cultural thesis, or critical idea.',
        field_note: 'Personal observation, fleeting journal note, or raw sensory fragment.',
        reference_link: 'External article, bibliography citation, or sourced web document.',
        visual_anchor: 'Photography, color study, composition, or visual moodboard reference.',
      },
    },
    archival_significance: {
      type: 'score',
      instructions: 'How strong is this specimen as a reusable editorial anchor in a taste archive?',
      criteria: [
        'Ephemeral scrap: vague or incomplete with minimal editorial leverage.',
        'Supporting detail: useful texture or secondary reference.',
        'Strong anchor: distinct motif, clear reference value, or rich aesthetic signal.',
        'Cornerstone specimen: high conceptual density capable of anchoring an entire zine issue.',
      ],
    },
    ready_for_zine_promotion: {
      type: 'noul',
      instructions: 'Does this specimen contain enough substance or aesthetic tension to anchor a new Zine composition right now?',
      criteria: {
        true_description: 'Specific, evocative, or conceptually rich enough to open a full zine inquiry.',
        false_description: 'Too sparse or generic on its own; better paired with other specimens first.',
      },
    },
  },
  zine_editorial_rubric: {
    thematic_coherence: {
      type: 'score',
      instructions: 'How cohesive and unified is the thesis, imagery, and narrative arc across this zine?',
      criteria: [
        'Fragmented: sections feel disconnected or lack a unifying thread.',
        'Loose thread: shared topic, but transitions and acts drift.',
        'Cohesive issue: clear central thesis carried consistently across sections.',
        'Masterful monograph: tightly braided motifs, disciplined voice, and memorable arc.',
      ],
    },
    evidence_grounding: {
      type: 'score',
      instructions: 'How well grounded are the zine claims, references, and touchpoints in concrete sources or verifiable specifics?',
      criteria: [
        'Ungrounded: abstract assertions with no concrete citations or artifacts.',
        'Lightly grounded: occasional named references without deep backing.',
        'Well sourced: concrete objects, thinkers, or citations support key arguments.',
        'Rigorously grounded: rich, verifiable touchpoints and clear evidentiary discipline.',
      ],
    },
    publication_ready: {
      type: 'noul',
      instructions: 'Is this zine complete, coherent, and polished enough for public publication in the Proscenium?',
      criteria: {
        true_description: 'Complete narrative arc, strong title/acts, and coherent editorial finish.',
        false_description: 'Incomplete, repetitive, placeholder-heavy, or missing core synthesis.',
      },
    },
    needs_fact_verification: {
      type: 'noul',
      instructions: 'Does this zine make factual, historical, or attribution claims that should be double-checked before publishing?',
      criteria: {
        true_description: 'Contains specific dates, quotes, statistics, or historical attributions worth verifying.',
        false_description: 'Primarily subjective aesthetic critique, mood, or poetic reflection.',
      },
    },
  },
};

const DECISION_KEY_REGEX = /^[A-Za-z0-9_-]{1,64}$/;

export function validateDecisionRequest(body: any): {
  ok: true;
  input: any;
  questions: Record<string, DecisionQuestionSpec>;
  preset?: DecisionPresetId;
} | {
  ok: false;
  error: string;
  code: string;
} {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Invalid decisions payload.', code: 'INVALID_PAYLOAD' };
  }

  const presetRaw = typeof body.preset === 'string' ? body.preset.trim() : '';
  const preset =
    presetRaw && presetRaw in MIMI_DECISION_PRESETS
      ? (presetRaw as DecisionPresetId)
      : undefined;

  if (presetRaw && !preset) {
    return {
      ok: false,
      error: `Unsupported decision preset "${presetRaw}".`,
      code: 'INVALID_DECISION_PRESET',
    };
  }

  const rawInput = body.input;
  let normalizedInput: any;
  if (typeof rawInput === 'string') {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      return { ok: false, error: 'Decision input text cannot be empty.', code: 'EMPTY_DECISION_INPUT' };
    }
    normalizedInput = trimmed.slice(0, 60_000);
  } else if (Array.isArray(rawInput) && rawInput.length > 0) {
    const cleanBlocks: any[] = [];
    for (const block of rawInput.slice(0, 12)) {
      if (!block || typeof block !== 'object') continue;
      if (block.type === 'text' && typeof block.text === 'string' && block.text.trim()) {
        cleanBlocks.push({ type: 'text', text: block.text.slice(0, 30_000) });
      } else if (
        (block.type === 'image' || block.type === 'audio' || block.type === 'document') &&
        typeof block.mime_type === 'string' &&
        (typeof block.data === 'string' || typeof block.uri === 'string')
      ) {
        const entry: Record<string, any> = {
          type: block.type,
          mime_type: block.mime_type.trim(),
        };
        if (typeof block.data === 'string' && block.data.trim()) {
          entry.data = stripDataUrlPrefix(block.data).base64;
        } else if (typeof block.uri === 'string' && /^https?:\/\//i.test(block.uri.trim())) {
          entry.uri = block.uri.trim();
        } else {
          continue;
        }
        if (
          block.type === 'image' &&
          typeof block.resolution === 'string' &&
          ['low', 'medium', 'high', 'ultra_high'].includes(block.resolution)
        ) {
          entry.resolution = block.resolution;
        }
        cleanBlocks.push(entry);
      }
    }
    if (cleanBlocks.length === 0) {
      return {
        ok: false,
        error: 'Decision multimodal input contained no valid content blocks.',
        code: 'EMPTY_DECISION_INPUT',
      };
    }
    normalizedInput = cleanBlocks;
  } else {
    return {
      ok: false,
      error: 'Decision input must be a non-empty string or array of content blocks.',
      code: 'EMPTY_DECISION_INPUT',
    };
  }

  const rawQuestions =
    body.questions && typeof body.questions === 'object' && !Array.isArray(body.questions)
      ? body.questions
      : preset
        ? MIMI_DECISION_PRESETS[preset]
        : null;

  if (!rawQuestions) {
    return {
      ok: false,
      error: 'Provide either a valid preset or a questions object.',
      code: 'MISSING_DECISION_QUESTIONS',
    };
  }

  const entries = Object.entries(rawQuestions);
  if (entries.length === 0 || entries.length > 1000) {
    return {
      ok: false,
      error: 'Questions must contain between 1 and 1,000 entries.',
      code: 'INVALID_QUESTION_COUNT',
    };
  }

  const cleanQuestions: Record<string, DecisionQuestionSpec> = {};
  for (const [key, qVal] of entries) {
    if (!DECISION_KEY_REGEX.test(key)) {
      return {
        ok: false,
        error: `Invalid question key "${key}". Keys must match [A-Za-z0-9_-]{1,64}.`,
        code: 'INVALID_QUESTION_KEY',
      };
    }
    const q = qVal as any;
    if (!q || typeof q !== 'object') {
      return { ok: false, error: `Question "${key}" must be an object.`, code: 'INVALID_QUESTION' };
    }
    const qType = q.type;
    const instructions = typeof q.instructions === 'string' ? q.instructions.trim() : '';
    if (!instructions) {
      return {
        ok: false,
        error: `Question "${key}" requires non-empty text instructions.`,
        code: 'INVALID_QUESTION',
      };
    }

    if (qType === 'noul') {
      const spec: DecisionQuestionSpec = { type: 'noul', instructions: instructions.slice(0, 1000) };
      if (q.criteria && typeof q.criteria === 'object' && !Array.isArray(q.criteria)) {
        const trueDesc = typeof q.criteria.true_description === 'string' ? q.criteria.true_description.trim().slice(0, 400) : undefined;
        const falseDesc = typeof q.criteria.false_description === 'string' ? q.criteria.false_description.trim().slice(0, 400) : undefined;
        if (trueDesc || falseDesc) {
          spec.criteria = {
            ...(trueDesc ? { true_description: trueDesc } : {}),
            ...(falseDesc ? { false_description: falseDesc } : {}),
          };
        }
      }
      cleanQuestions[key] = spec;
    } else if (qType === 'choice') {
      if (!q.criteria || typeof q.criteria !== 'object' || Array.isArray(q.criteria)) {
        return {
          ok: false,
          error: `Choice question "${key}" requires a criteria map with 2-255 options.`,
          code: 'INVALID_CHOICE_CRITERIA',
        };
      }
      const optEntries = Object.entries(q.criteria);
      if (optEntries.length < 2 || optEntries.length > 255) {
        return {
          ok: false,
          error: `Choice question "${key}" must define between 2 and 255 options.`,
          code: 'INVALID_CHOICE_CRITERIA',
        };
      }
      const cleanCriteria: Record<string, string> = {};
      for (const [optId, optDesc] of optEntries) {
        cleanCriteria[String(optId).slice(0, 64)] = typeof optDesc === 'string' ? optDesc.slice(0, 400) : '';
      }
      cleanQuestions[key] = {
        type: 'choice',
        instructions: instructions.slice(0, 1000),
        criteria: cleanCriteria,
      };
    } else if (qType === 'score') {
      if (!Array.isArray(q.criteria) || q.criteria.length < 2 || q.criteria.length > 255) {
        return {
          ok: false,
          error: `Score question "${key}" requires an ordered criteria array of 2-255 descriptions.`,
          code: 'INVALID_SCORE_CRITERIA',
        };
      }
      const levels = q.criteria
        .map((lvl: unknown) => (typeof lvl === 'string' ? lvl.trim().slice(0, 400) : ''))
        .filter(Boolean);
      if (levels.length < 2) {
        return {
          ok: false,
          error: `Score question "${key}" requires at least 2 non-empty level descriptions.`,
          code: 'INVALID_SCORE_CRITERIA',
        };
      }
      cleanQuestions[key] = {
        type: 'score',
        instructions: instructions.slice(0, 1000),
        criteria: levels,
      };
    } else {
      return {
        ok: false,
        error: `Question "${key}" has unsupported type "${String(qType)}". Expected noul, choice, or score.`,
        code: 'INVALID_QUESTION_TYPE',
      };
    }
  }

  return { ok: true, input: normalizedInput, questions: cleanQuestions, preset };
}

// ============================================================================
// 3. MULTIMODAL SMART SEARCH & MATCH (gemini-embedding-2)
// ============================================================================

export interface MultimodalMatchItemInput {
  id: string;
  label?: string;
  text?: string;
  imageBase64?: string;
  imageMimeType?: string;
  audioBase64?: string;
  audioMimeType?: string;
}

export interface RankedSemanticMatch {
  id: string;
  label?: string;
  similarity: number;
  matchPercent: number;
  modalities: Array<'text' | 'image' | 'audio'>;
}

export function buildEmbedContentEntry(item: MultimodalMatchItemInput): {
  content: any;
  modalities: Array<'text' | 'image' | 'audio'>;
} | null {
  const parts: any[] = [];
  const modalities: Array<'text' | 'image' | 'audio'> = [];

  if (typeof item.text === 'string' && item.text.trim()) {
    parts.push({ text: item.text.trim().slice(0, 2000) });
    modalities.push('text');
  }

  if (typeof item.imageBase64 === 'string' && item.imageBase64.trim()) {
    const stripped = stripDataUrlPrefix(item.imageBase64);
    if (stripped.base64 && estimateBase64ByteLength(stripped.base64) <= 8 * 1024 * 1024) {
      parts.push({
        inlineData: {
          data: stripped.base64,
          mimeType: (item.imageMimeType || stripped.detectedMimeType || 'image/jpeg').trim(),
        },
      });
      modalities.push('image');
    }
  }

  if (typeof item.audioBase64 === 'string' && item.audioBase64.trim()) {
    const stripped = stripDataUrlPrefix(item.audioBase64);
    if (stripped.base64 && estimateBase64ByteLength(stripped.base64) <= 10 * 1024 * 1024) {
      parts.push({
        inlineData: {
          data: stripped.base64,
          mimeType: (item.audioMimeType || stripped.detectedMimeType || 'audio/mpeg').trim(),
        },
      });
      modalities.push('audio');
    }
  }

  if (parts.length === 0) return null;

  // Single plain text can be passed as string or Content parts; unified Content object supports single & multimodal parts cleanly.
  if (parts.length === 1 && parts[0].text) {
    return { content: parts[0].text, modalities };
  }
  return { content: { parts }, modalities };
}

export function computeRawCosineSimilarity(a: number[], b: number[]): number {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length === 0 || a.length !== b.length) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    const av = a[i];
    const bv = b[i];
    dot += av * bv;
    normA += av * av;
    normB += bv * bv;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function rankByCosineSimilarity(params: {
  queryVector: number[];
  candidates: Array<{
    id: string;
    label?: string;
    vector: number[];
    modalities: Array<'text' | 'image' | 'audio'>;
  }>;
  topK?: number;
}): RankedSemanticMatch[] {
  const ranked = params.candidates
    .map((candidate) => {
      const similarity = computeRawCosineSimilarity(params.queryVector, candidate.vector);
      const clamped = Math.max(-1, Math.min(1, similarity));
      const matchPercent = Math.round(Math.max(0, Math.min(100, clamped * 100)));
      return {
        id: candidate.id,
        label: candidate.label,
        similarity: Number(clamped.toFixed(4)),
        matchPercent,
        modalities: candidate.modalities,
      };
    })
    .sort((a, b) => b.similarity - a.similarity);

  const limit =
    typeof params.topK === 'number' && params.topK > 0
      ? Math.min(params.topK, ranked.length)
      : ranked.length;
  return ranked.slice(0, limit);
}

// ============================================================================
// 4. DEEP RESEARCH AGENT (deep-research-preview-04-2026 via ai.interactions)
// ============================================================================

export interface DeepResearchTimelineStep {
  index: number;
  type: string;
  label: string;
  detail?: string;
}

export interface DeepResearchCitation {
  title: string;
  uri: string;
}

export interface DeepResearchSnapshot {
  id: string;
  status: string;
  fullReportText: string;
  steps: DeepResearchTimelineStep[];
  citations: DeepResearchCitation[];
  images: Array<{ dataUrl: string; mimeType: string }>;
  error?: string;
}

const URL_EXTRACT_REGEX = /https?:\/\/[^\s)\]>,"'`]+/g;
const MARKDOWN_LINK_REGEX = /\[([^\]]{2,140})\]\((https?:\/\/[^\s)]+)\)/g;

export function extractDeepResearchSnapshot(interaction: any): DeepResearchSnapshot {
  const id = String(interaction?.id || '');
  const status = String(interaction?.status || 'in_progress');
  const rawSteps = Array.isArray(interaction?.steps) ? interaction.steps : [];

  let fullReportText = '';
  const timelineSteps: DeepResearchTimelineStep[] = [];
  const citationMap = new Map<string, DeepResearchCitation>();
  const images: Array<{ dataUrl: string; mimeType: string }> = [];

  const registerCitation = (uriRaw: unknown, titleRaw?: unknown) => {
    const uri = typeof uriRaw === 'string' ? uriRaw.trim().replace(/[.,;:]+$/, '') : '';
    if (!uri || !/^https?:\/\//i.test(uri)) return;
    let title = typeof titleRaw === 'string' ? titleRaw.trim() : '';
    if (!title) {
      try {
        title = new URL(uri).hostname.replace(/^www\./, '');
      } catch {
        title = uri;
      }
    }
    if (!citationMap.has(uri)) {
      citationMap.set(uri, { title: title.slice(0, 140), uri });
    }
  };

  rawSteps.forEach((step: any, index: number) => {
    const stepType = String(step?.type || 'step');

    if (stepType === 'thought') {
      const summaryParts = Array.isArray(step.summary)
        ? step.summary
            .map((part: any) => (typeof part?.text === 'string' ? part.text.trim() : ''))
            .filter(Boolean)
        : typeof step.summary === 'string' && step.summary.trim()
          ? [step.summary.trim()]
          : [];

      summaryParts.forEach((rawPart: string, partIdx: number) => {
        const headingMatch = rawPart.match(/^\*{2,3}([^*\n]{2,110})\*{2,3}\s*([\s\S]*)$/);
        const label = headingMatch ? headingMatch[1].trim() : 'Reasoning step';
        const body = headingMatch ? headingMatch[2].trim() : rawPart;
        timelineSteps.push({
          index: index * 100 + partIdx,
          type: 'thought',
          label,
          detail: (body || label).slice(0, 420),
        });
      });
    } else if (stepType === 'google_search_call') {
      const queries = Array.isArray(step.arguments?.queries)
        ? step.arguments.queries
        : typeof step.arguments?.query === 'string'
          ? [step.arguments.query]
          : [];
      timelineSteps.push({
        index,
        type: 'google_search_call',
        label: 'Web search',
        detail: queries.filter(Boolean).join(' · ').slice(0, 320) || 'Searching web sources',
      });
    } else if (stepType === 'google_search_result') {
      const results = Array.isArray(step.result) ? step.result : [];
      for (const item of results) {
        registerCitation(item?.url || item?.uri, item?.title);
      }
      timelineSteps.push({
        index,
        type: 'google_search_result',
        label: 'Sources retrieved',
        detail: results.length > 0 ? `${results.length} source${results.length === 1 ? '' : 's'} gathered` : 'Search results processed',
      });
    } else if (stepType === 'url_context_call') {
      const urls = Array.isArray(step.arguments?.urls)
        ? step.arguments.urls
        : typeof step.arguments?.url === 'string'
          ? [step.arguments.url]
          : [];
      for (const u of urls) registerCitation(u);
      timelineSteps.push({
        index,
        type: 'url_context_call',
        label: 'Inspecting source URLs',
        detail: urls.slice(0, 3).join(', ').slice(0, 320) || 'Reading source page',
      });
    } else if (stepType === 'url_context_result') {
      const items = Array.isArray(step.result) ? step.result : [];
      for (const item of items) {
        registerCitation(item?.url || item?.uri, item?.title);
      }
      timelineSteps.push({
        index,
        type: 'url_context_result',
        label: 'Source pages read',
        detail:
          items.length > 0
            ? `${items.length} page${items.length === 1 ? '' : 's'} analyzed`
            : 'Source content extracted',
      });
    } else if (stepType === 'code_execution_call') {
      timelineSteps.push({
        index,
        type: 'code_execution_call',
        label: 'Data analysis',
        detail: 'Running structured computation',
      });
    } else if (stepType === 'code_execution_result') {
      const resultText =
        typeof step.result === 'string'
          ? step.result
          : Array.isArray(step.result)
            ? step.result
                .map((c: any) => (typeof c?.text === 'string' ? c.text : ''))
                .filter(Boolean)
                .join('\n')
            : '';
      timelineSteps.push({
        index,
        type: 'code_execution_result',
        label: 'Analysis complete',
        detail: resultText.trim().slice(0, 240) || 'Computation finished',
      });
    } else if (stepType === 'file_search_call' || stepType === 'mcp_server_tool_call') {
      timelineSteps.push({
        index,
        type: stepType,
        label: stepType === 'file_search_call' ? 'Searching documents' : 'Consulting tool',
        detail:
          typeof step.name === 'string' && step.name
            ? step.name
            : 'Gathering supporting evidence',
      });
    } else if (stepType === 'model_output') {
      const contentArr = Array.isArray(step.content) ? step.content : [];
      for (const part of contentArr) {
        if (part?.type === 'text' && typeof part.text === 'string') {
          fullReportText += (fullReportText && !fullReportText.endsWith('\n') ? '\n\n' : '') + part.text;
          if (Array.isArray(part.annotations)) {
            for (const ann of part.annotations) {
              registerCitation(ann?.url || ann?.uri, ann?.title);
            }
          }
        } else if (part?.type === 'image' && typeof part.data === 'string' && part.data.trim()) {
          const mimeType = String(part.mime_type || 'image/png');
          images.push({
            dataUrl: `data:${mimeType};base64,${part.data}`,
            mimeType,
          });
        }
      }
    }
  });

  // Fallback for v1beta responses exposing `outputs` array alongside or instead of `steps`
  if (!fullReportText && Array.isArray(interaction?.outputs)) {
    for (const out of interaction.outputs) {
      if (out?.type === 'text' && typeof out.text === 'string' && out.text.trim()) {
        fullReportText += (fullReportText && !fullReportText.endsWith('\n') ? '\n\n' : '') + out.text;
      } else if (out?.type === 'image' && typeof out.data === 'string' && out.data.trim()) {
        const mimeType = String(out.mime_type || 'image/png');
        images.push({
          dataUrl: `data:${mimeType};base64,${out.data}`,
          mimeType,
        });
      }
    }
  }

  if (!fullReportText && typeof interaction?.output_text === 'string') {
    fullReportText = interaction.output_text;
  }

  // Extract inline markdown citations and bare URLs from the report text
  if (fullReportText) {
    let mdMatch: RegExpExecArray | null;
    MARKDOWN_LINK_REGEX.lastIndex = 0;
    while ((mdMatch = MARKDOWN_LINK_REGEX.exec(fullReportText)) !== null) {
      registerCitation(mdMatch[2], mdMatch[1]);
    }
    const bareUrls = fullReportText.match(URL_EXTRACT_REGEX) || [];
    for (const url of bareUrls) {
      registerCitation(url);
    }
  }

  const errorText =
    interaction?.error
      ? typeof interaction.error === 'string'
        ? interaction.error
        : interaction.error?.message || JSON.stringify(interaction.error)
      : undefined;

  return {
    id,
    status,
    fullReportText: fullReportText.trim(),
    steps: timelineSteps,
    citations: Array.from(citationMap.values()).slice(0, 30),
    images: images.slice(0, 6),
    ...(errorText ? { error: errorText } : {}),
  };
}
