/**
 * Centralized AI Capability Registry & Embedding Space Isolation (Phase II — P2)
 *
 * Routes provider calls by explicit capability rather than ad-hoc model strings:
 *  - Separates `speech_synthesis` (TTS) from `music_composition` (Lyria)
 *  - Separates `semantic_embeddings` from generative text/image synthesis
 *  - Isolates neural embedding spaces (`gemini-embedding-2:64d`) from deterministic
 *    fallback vectors (`deterministic-local-hash:64d`) and refuses cross-space similarity.
 */

export type AiCapabilityId =
  | 'editorial_synthesis'
  | 'grounded_research'
  | 'deep_research'
  | 'document_analysis'
  | 'calibrated_decisions'
  | 'image_generation'
  | 'editable_layers'
  | 'image_interpretation'
  | 'speech_synthesis'
  | 'music_composition'
  | 'live_voice'
  | 'live_translation'
  | 'semantic_embeddings';

export type AiProviderKind = 'google_gemini' | 'google_imagen' | 'google_lyria';

export interface AiCapabilitySpec {
  capability: AiCapabilityId;
  provider: AiProviderKind;
  defaultModel: string;
  allowedModels: readonly string[];
  modality: 'text' | 'image' | 'speech_audio' | 'music_audio' | 'realtime_audio' | 'embedding' | 'decision' | 'agent';
  supportsGroundingSearch: boolean;
  description: string;
}

export const AI_CAPABILITY_REGISTRY: Readonly<Record<AiCapabilityId, AiCapabilitySpec>> = {
  editorial_synthesis: {
    capability: 'editorial_synthesis',
    provider: 'google_gemini',
    defaultModel: 'gemini-4-hydrogen',
    allowedModels: ['gemini-4-hydrogen', 'gemini-4-argon', 'gemini-2.5-pro', 'gemini-2.5-flash'],
    modality: 'text',
    supportsGroundingSearch: false,
    description: 'Long-form zine synthesis, Tailor narrative calibration, and editorial refinement.',
  },
  grounded_research: {
    capability: 'grounded_research',
    provider: 'google_gemini',
    defaultModel: 'gemini-4-argon',
    allowedModels: ['gemini-4-argon', 'gemini-4-hydrogen', 'gemini-2.5-flash'],
    modality: 'text',
    supportsGroundingSearch: true,
    description: 'Scry cultural research and web-grounded evidence retrieval with source receipts.',
  },
  deep_research: {
    capability: 'deep_research',
    provider: 'google_gemini',
    defaultModel: 'deep-research-preview-04-2026',
    allowedModels: ['deep-research-preview-04-2026', 'deep-research-max-preview-04-2026'],
    modality: 'agent',
    supportsGroundingSearch: true,
    description: 'Autonomous multi-step web research agent via Interactions API with cited findings.',
  },
  document_analysis: {
    capability: 'document_analysis',
    provider: 'google_gemini',
    defaultModel: 'gemini-4-hydrogen',
    allowedModels: ['gemini-4-hydrogen', 'gemini-4-neon', 'gemini-4-argon'],
    modality: 'text',
    supportsGroundingSearch: false,
    description: 'Structured analysis, data extraction, and grounded Q&A for PDF, DOCX, XLSX, and PPTX documents.',
  },
  calibrated_decisions: {
    capability: 'calibrated_decisions',
    provider: 'google_gemini',
    defaultModel: 'gemini-decision-1',
    allowedModels: ['gemini-decision-1'],
    modality: 'decision',
    supportsGroundingSearch: false,
    description: 'Zero-output-token calibrated yes/no, single-select categorization, and rubric scoring via Decisions API.',
  },
  image_generation: {
    capability: 'image_generation',
    provider: 'google_imagen',
    defaultModel: 'gemini-3.5-flash-image',
    allowedModels: ['gemini-3.5-flash-image', 'gemini-nano-banana-3', 'imagen-4.0-generate-001', 'gemini-2.5-flash-image'],
    modality: 'image',
    supportsGroundingSearch: false,
    description: 'Editorial plate artwork, cover monoliths, and character synthesis.',
  },
  editable_layers: {
    capability: 'editable_layers',
    provider: 'google_imagen',
    defaultModel: 'gemini-nano-banana-3',
    allowedModels: ['gemini-nano-banana-3'],
    modality: 'image',
    supportsGroundingSearch: false,
    description: 'Layered SVG vector plate generation, transparent RGBA cutouts, and raster layer decomposition via v1beta.',
  },
  image_interpretation: {
    capability: 'image_interpretation',
    provider: 'google_gemini',
    defaultModel: 'gemini-4-argon',
    allowedModels: ['gemini-4-argon', 'gemini-4-hydrogen', 'gemini-2.5-flash'],
    modality: 'text',
    supportsGroundingSearch: false,
    description: 'Darkroom treatment extraction, wardrobe textile inspection, and visual analysis.',
  },
  speech_synthesis: {
    capability: 'speech_synthesis',
    provider: 'google_gemini',
    defaultModel: 'gemini-2.5-flash-preview-tts',
    allowedModels: ['gemini-2.5-flash-preview-tts', 'gemini-2.5-pro-preview-tts'],
    modality: 'speech_audio',
    supportsGroundingSearch: false,
    description: 'Spoken zine read-aloud and voiceover narration (strictly separated from music).',
  },
  music_composition: {
    capability: 'music_composition',
    provider: 'google_lyria',
    defaultModel: 'lyria-realtime-exp',
    allowedModels: ['lyria-realtime-exp', 'lyria-002'],
    modality: 'music_audio',
    supportsGroundingSearch: false,
    description: 'Ambient sonic landscapes and instrumental composition (strictly separated from TTS).',
  },
  live_voice: {
    capability: 'live_voice',
    provider: 'google_gemini',
    defaultModel: 'gemini-3.8-live',
    allowedModels: ['gemini-3.8-live', 'gemini-2.5-flash-native-audio-preview-09-2025'],
    modality: 'realtime_audio',
    supportsGroundingSearch: false,
    description: 'Bidirectional Curatorial Salon voice conversation via ticket-gated WebSocket.',
  },
  live_translation: {
    capability: 'live_translation',
    provider: 'google_gemini',
    defaultModel: 'gemini-4-live-translate',
    allowedModels: ['gemini-4-live-translate', 'gemini-3.5-live-translate-preview'],
    modality: 'realtime_audio',
    supportsGroundingSearch: false,
    description: 'Real-time speech-to-speech translation via ticket-gated WebSocket.',
  },
  semantic_embeddings: {
    capability: 'semantic_embeddings',
    provider: 'google_gemini',
    defaultModel: 'gemini-embedding-2',
    allowedModels: ['gemini-embedding-2', 'gemini-embedding-001'],
    modality: 'embedding',
    supportsGroundingSearch: false,
    description: 'Neural multimodal semantic vector extraction (text, image, audio) for Taste Graph, Pocket, Wardrobe & Scry.',
  },
};

export class CapabilityValidationError extends Error {
  public readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'CapabilityValidationError';
    this.code = code;
  }
}

export function resolveCapabilityRoute(
  capability: AiCapabilityId,
  requestedModel?: string | null
): {
  capability: AiCapabilityId;
  provider: AiProviderKind;
  model: string;
  modality: AiCapabilitySpec['modality'];
} {
  const spec = AI_CAPABILITY_REGISTRY[capability];
  if (!spec) {
    throw new CapabilityValidationError(
      'UNKNOWN_CAPABILITY',
      `Unsupported AI capability: "${String(capability)}".`
    );
  }
  const candidate = (requestedModel || '').trim() || spec.defaultModel;
  if (!spec.allowedModels.includes(candidate)) {
    throw new CapabilityValidationError(
      'INCOMPATIBLE_MODEL_FOR_CAPABILITY',
      `Model "${candidate}" is not authorized for capability "${capability}". Allowed models: ${spec.allowedModels.join(', ')}.`
    );
  }
  return {
    capability: spec.capability,
    provider: spec.provider,
    model: candidate,
    modality: spec.modality,
  };
}

export function validateConfiguredModelForCapability(
  capability: AiCapabilityId,
  model: string
): boolean {
  const spec = AI_CAPABILITY_REGISTRY[capability];
  return Boolean(spec && spec.allowedModels.includes(model.trim()));
}

// ============================================================================
// EMBEDDING SPACE ISOLATION (NEURAL VS. DETERMINISTIC FALLBACK)
// ============================================================================

export const NEURAL_EMBEDDING_SPACE_ID = 'gemini-embedding-2:64d' as const;
export const DETERMINISTIC_FALLBACK_EMBEDDING_SPACE_ID = 'deterministic-local-hash:64d' as const;

export type EmbeddingSpaceId =
  | typeof NEURAL_EMBEDDING_SPACE_ID
  | typeof DETERMINISTIC_FALLBACK_EMBEDDING_SPACE_ID
  | string;

export interface EmbeddingSpaceDefinition {
  spaceId: EmbeddingSpaceId;
  model: string;
  source: 'gemini_neural' | 'deterministic_local';
  dimensions: number;
  isDeterministicFallback: boolean;
  persistableToCloud: boolean;
}

export const EMBEDDING_SPACES: Readonly<Record<'neural' | 'fallback', EmbeddingSpaceDefinition>> = {
  neural: {
    spaceId: NEURAL_EMBEDDING_SPACE_ID,
    model: 'gemini-embedding-2',
    source: 'gemini_neural',
    dimensions: 64,
    isDeterministicFallback: false,
    persistableToCloud: true,
  },
  fallback: {
    spaceId: DETERMINISTIC_FALLBACK_EMBEDDING_SPACE_ID,
    model: 'deterministic-local-64d',
    source: 'deterministic_local',
    dimensions: 64,
    isDeterministicFallback: true,
    persistableToCloud: false,
  },
};

export interface TaggedEmbeddingVector {
  embeddingSpaceId: EmbeddingSpaceId;
  isDeterministicFallback: boolean;
  model: string;
  source: 'gemini_neural' | 'deterministic_local';
  dimensions: number;
  values: number[];
}

export class IncompatibleEmbeddingSpaceError extends Error {
  public readonly code = 'INCOMPATIBLE_EMBEDDING_SPACE';
  public readonly leftSpaceId: string;
  public readonly rightSpaceId: string;

  constructor(leftSpaceId: string, rightSpaceId: string, message?: string) {
    super(
      message ||
        `Refused similarity comparison across incompatible embedding spaces: "${leftSpaceId}" vs "${rightSpaceId}".`
    );
    this.name = 'IncompatibleEmbeddingSpaceError';
    this.leftSpaceId = leftSpaceId;
    this.rightSpaceId = rightSpaceId;
  }
}

export function createTaggedEmbeddingVector(params: {
  values: number[];
  source: 'gemini_neural' | 'deterministic_local';
  model?: string;
}): TaggedEmbeddingVector {
  const isFallback = params.source === 'deterministic_local';
  const space = isFallback ? EMBEDDING_SPACES.fallback : EMBEDDING_SPACES.neural;
  return {
    embeddingSpaceId: isFallback
      ? DETERMINISTIC_FALLBACK_EMBEDDING_SPACE_ID
      : `${(params.model || space.model).trim()}:${params.values.length}d`,
    isDeterministicFallback: isFallback,
    model: (params.model || space.model).trim(),
    source: params.source,
    dimensions: params.values.length,
    values: [...params.values],
  };
}

/**
 * Computes cosine similarity ONLY between vectors belonging to the exact same embedding space
 * and dimensionality. Never mixes neural Gemini vectors with deterministic local hash fallbacks.
 */
export function computeSafeCosineSimilarity(
  a: TaggedEmbeddingVector,
  b: TaggedEmbeddingVector
): number {
  if (a.embeddingSpaceId !== b.embeddingSpaceId) {
    throw new IncompatibleEmbeddingSpaceError(a.embeddingSpaceId, b.embeddingSpaceId);
  }
  if (a.isDeterministicFallback !== b.isDeterministicFallback) {
    throw new IncompatibleEmbeddingSpaceError(
      a.embeddingSpaceId,
      b.embeddingSpaceId,
      'Cannot compare neural embeddings against deterministic fallback vectors.'
    );
  }
  if (a.values.length !== b.values.length || a.values.length === 0) {
    throw new IncompatibleEmbeddingSpaceError(
      a.embeddingSpaceId,
      b.embeddingSpaceId,
      `Embedding dimension mismatch (${a.values.length} vs ${b.values.length}).`
    );
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.values.length; i++) {
    const av = a.values[i];
    const bv = b.values[i];
    dot += av * bv;
    normA += av * av;
    normB += bv * bv;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}
