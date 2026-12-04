import type {
  ApprovalState,
  PersistedSemanticEmbedding,
  PublicationVisibility,
  SemanticEmbeddingArtifactType,
  TasteDecision,
  TasteEdge,
  TasteEventChamber,
  TasteEventOrigin,
  TasteEventPolarity,
  TasteEventRecord,
  TasteGesture,
  TasteNode,
  TasteSemanticRing,
  ZineMetadata,
} from '../types';
import { extractZineSemanticSignals } from './scryTelemetryAndVectors';

// Blueprint constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const TASTE_LEDGER_SCHEMA_VERSION = 1 as const;
export const EMBEDDING_DIMENSIONS = 64 as const;
export const SAFE_BLUEPRINT_ID_REGEX = /^[a-zA-Z0-9_\-]{1,128}$/;
export const HEX_HASH_REGEX = /^[a-f0-9]{16,64}$/;

export const VALID_GESTURES: readonly TasteGesture[] = [
  'capture',
  'generate',
  'calibrate',
  'discover',
  'evolve',
];

export const VALID_POLARITIES: readonly TasteEventPolarity[] = [
  'positive',
  'negative',
  'neutral',
];

export const VALID_ORIGINS: readonly TasteEventOrigin[] = [
  'user_confirmed',
  'user_rejected',
  'inferred_model',
  'archive_derived',
];

export const VALID_EVENT_APPROVAL_STATES = [
  'proposed',
  'approved',
  'rejected',
  'applied',
  'archived',
] as const;

export const VALID_CHAMBERS: readonly TasteEventChamber[] = [
  'identity',
  'wardrobe',
  'zine',
  'edit',
  'specimen',
  'anchor',
  'scry',
  'darkroom',
  'tailor',
  'studio',
];

export const VALID_NODE_APPROVAL_STATES: readonly ApprovalState[] = [
  'draft',
  'review',
  'approved',
  'archived',
  'rejected',
  'proposed',
  'applied',
];

export const VALID_VISIBILITIES: readonly PublicationVisibility[] = [
  'private',
  'shared',
  'public',
  'unlisted',
  'clique',
];

export const VALID_SEMANTIC_RINGS: readonly TasteSemanticRing[] = [
  'core',
  'artifacts',
  'references',
  'boundary',
];

export const VALID_EMBEDDING_ARTIFACT_TYPES: readonly SemanticEmbeddingArtifactType[] = [
  'zine',
  'pocket',
  'anchor',
  'decision',
  'finding',
  'query',
  'other',
];

function clipString(value: unknown, maxLen: number): string {
  const str = typeof value === 'string' ? value.trim() : '';
  return str.length <= maxLen ? str : str.slice(0, maxLen).trim();
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const num = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.max(min, Math.min(max, num));
}

export function sanitizeBlueprintId(raw: unknown, fallbackPrefix = 'rec'): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_\-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 128);
  if (cleaned && SAFE_BLUEPRINT_ID_REGEX.test(cleaned)) {
    return cleaned;
  }
  const safePrefix =
    fallbackPrefix.replace(/[^a-zA-Z0-9_\-]+/g, '_').slice(0, 24) || 'rec';
  return `${safePrefix}_${Date.now().toString(36)}`;
}

/**
 * Deterministic 16-char lowercase hex hash (dual 32-bit FNV-1a) suitable for
 * Firestore document IDs and blueprint `textHash` (`^[a-f0-9]{16,64}$`).
 */
export function computeTextHashHex(rawText: string): string {
  const normalized = String(rawText || '').trim().toLowerCase().slice(0, 1200);
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b1;
  for (let i = 0; i < normalized.length; i++) {
    const code = normalized.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code + ((i + 1) & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const hex1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const hex2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${hex1}${hex2}`;
}

export function computeEmbeddingDocId(rawText: string): string {
  return `emb_${computeTextHashHex(rawText)}`;
}

export function inferGestureFromTarget(
  targetType?: string,
  decision?: string
): { gesture: TasteGesture; sourceChamber: TasteEventChamber } {
  const t = String(targetType || '').toLowerCase();
  const d = String(decision || '').toLowerCase();

  if (t.includes('zine') || t.includes('edition') || t.includes('plate') || d.includes('generate')) {
    return { gesture: 'generate', sourceChamber: 'zine' };
  }
  if (t.includes('tailor') || t.includes('style') || t.includes('calibration') || t.includes('palette')) {
    return { gesture: 'calibrate', sourceChamber: 'tailor' };
  }
  if (t.includes('scry') || t.includes('finding') || t.includes('query') || t.includes('research')) {
    return { gesture: 'discover', sourceChamber: 'scry' };
  }
  if (t.includes('taste_node') || t.includes('dossier') || t.includes('graph') || t.includes('boundary')) {
    return { gesture: 'evolve', sourceChamber: 'identity' };
  }
  if (t.includes('wardrobe')) {
    return { gesture: 'capture', sourceChamber: 'wardrobe' };
  }
  if (t.includes('darkroom') || t.includes('treatment')) {
    return { gesture: 'calibrate', sourceChamber: 'darkroom' };
  }
  return { gesture: 'capture', sourceChamber: 'specimen' };
}

export function normalizeTasteEvent(
  input: Partial<TasteEventRecord> & { id?: string; label?: string; targetId?: string },
  ownerId: string
): TasteEventRecord {
  const now = Date.now();
  const cleanOwnerId = sanitizeBlueprintId(ownerId, 'usr');
  const cleanId = sanitizeBlueprintId(input.id || `te_${now}`, 'te');
  const gesture: TasteGesture = VALID_GESTURES.includes(input.gesture as TasteGesture)
    ? (input.gesture as TasteGesture)
    : 'evolve';
  const polarity: TasteEventPolarity = VALID_POLARITIES.includes(
    input.polarity as TasteEventPolarity
  )
    ? (input.polarity as TasteEventPolarity)
    : 'neutral';
  const origin: TasteEventOrigin = VALID_ORIGINS.includes(input.origin as TasteEventOrigin)
    ? (input.origin as TasteEventOrigin)
    : polarity === 'negative'
    ? 'user_rejected'
    : 'user_confirmed';
  const approvalState = (VALID_EVENT_APPROVAL_STATES as readonly string[]).includes(
    String(input.approvalState || '')
  )
    ? (input.approvalState as TasteEventRecord['approvalState'])
    : polarity === 'negative'
    ? 'rejected'
    : 'approved';
  const sourceChamber: TasteEventChamber = VALID_CHAMBERS.includes(
    input.sourceChamber as TasteEventChamber
  )
    ? (input.sourceChamber as TasteEventChamber)
    : 'studio';

  const fragmentIds = Array.from(
    new Set(
      (Array.isArray(input.fragmentIds) ? input.fragmentIds : [])
        .map((f) => clipString(f, 128))
        .filter(Boolean)
    )
  ).slice(0, 16);

  const dimensionTags = Array.from(
    new Set(
      (Array.isArray(input.dimensionTags) ? input.dimensionTags : [])
        .map((t) => clipString(t, 80))
        .filter(Boolean)
    )
  ).slice(0, 12);

  const defaultWeight = polarity === 'negative' ? -1 : polarity === 'positive' ? 1 : 0.35;
  const createdAt =
    typeof input.createdAt === 'number' && Number.isFinite(input.createdAt)
      ? input.createdAt
      : now;
  const updatedAt =
    typeof input.updatedAt === 'number' && Number.isFinite(input.updatedAt)
      ? Math.max(createdAt, input.updatedAt)
      : createdAt;

  return {
    id: cleanId,
    ownerId: cleanOwnerId,
    gesture,
    polarity,
    origin,
    approvalState,
    targetType: clipString(input.targetType, 64) || 'taste_signal',
    targetId: sanitizeBlueprintId(input.targetId || cleanId, 'tgt'),
    label: clipString(input.label, 160) || 'Taste observation',
    note: clipString(input.note, 500),
    sourceChamber,
    fragmentIds,
    dimensionTags,
    weight: Number(clampNumber(input.weight, -2, 2, defaultWeight).toFixed(4)),
    schemaVersion: TASTE_LEDGER_SCHEMA_VERSION,
    createdAt,
    updatedAt,
  };
}

export function tasteDecisionToTasteEvent(
  decision: TasteDecision,
  ownerId: string
): TasteEventRecord {
  const decisionLower = String(decision.decision || '').toLowerCase();
  const isRejected =
    decision.approvalState === 'rejected' ||
    decisionLower === 'rejected' ||
    decisionLower === 'exclude';
  const isApproved =
    decision.approvalState === 'approved' ||
    decision.approvalState === 'applied' ||
    decisionLower === 'approved' ||
    decisionLower === 'applied' ||
    decisionLower === 'pinned';

  const { gesture, sourceChamber } = inferGestureFromTarget(
    decision.targetType,
    decision.decision
  );

  const polarity: TasteEventPolarity = isRejected
    ? 'negative'
    : isApproved
    ? 'positive'
    : 'neutral';

  const origin: TasteEventOrigin = isRejected
    ? 'user_rejected'
    : decision.source === 'inferred' || decision.source === 'model'
    ? 'inferred_model'
    : 'user_confirmed';

  const approvalState: TasteEventRecord['approvalState'] = isRejected
    ? 'rejected'
    : decision.approvalState === 'applied'
    ? 'applied'
    : decision.approvalState === 'proposed'
    ? 'proposed'
    : decision.approvalState === 'archived'
    ? 'archived'
    : 'approved';

  const ts = decision.updatedAt || decision.createdAt || decision.timestamp || Date.now();
  const label =
    clipString(decision.note, 160) ||
    clipString(`${decision.targetType || 'signal'}: ${decision.decision || approvalState}`, 160) ||
    'Curator taste decision';

  return normalizeTasteEvent(
    {
      id: decision.id || `te_${ts}`,
      gesture,
      polarity,
      origin,
      approvalState,
      targetType: decision.targetType || 'taste_node',
      targetId: decision.targetId || decision.id || `tgt_${ts}`,
      label,
      note: decision.note || '',
      sourceChamber,
      fragmentIds: decision.targetId ? [decision.targetId] : [],
      dimensionTags: decision.targetType ? [decision.targetType] : [],
      weight: isRejected ? -1 : isApproved ? 1.1 : 0.4,
      createdAt: decision.createdAt || ts,
      updatedAt: ts,
    },
    decision.ownerId || ownerId
  );
}

export function tasteEventToTasteDecision(event: TasteEventRecord): TasteDecision {
  return {
    id: event.id,
    ownerId: event.ownerId,
    decision:
      event.polarity === 'negative'
        ? 'rejected'
        : event.approvalState === 'applied'
        ? 'applied'
        : 'approved',
    approvalState: event.approvalState,
    visibility: 'private',
    source:
      event.origin === 'inferred_model'
        ? 'model_inferred'
        : event.origin === 'archive_derived'
        ? 'archive_derived'
        : 'user_stated',
    targetType: event.targetType,
    targetId: event.targetId,
    note: event.note || event.label,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
    timestamp: event.updatedAt,
    schemaVersion: 1,
  };
}

export function buildZineGenerateTasteEvent(
  zine: ZineMetadata,
  ownerId: string
): TasteEventRecord {
  const signals = extractZineSemanticSignals(zine);
  const dimensionTags = Array.from(
    new Set([
      ...(zine.tone ? [String(zine.tone)] : []),
      ...(signals.archetypeIdentity ? [signals.archetypeIdentity] : []),
      ...signals.materials.slice(0, 5),
      ...signals.semioticLexiconTerms.slice(0, 5),
    ])
  ).slice(0, 12);

  const noteParts = [
    signals.archetypeIdentity ? `Archetype: ${signals.archetypeIdentity}` : '',
    signals.materials.length > 0 ? `Materials: ${signals.materials.slice(0, 4).join(', ')}` : '',
    signals.semioticLexiconTerms.length > 0
      ? `Lexicon: ${signals.semioticLexiconTerms.slice(0, 4).join(', ')}`
      : '',
  ].filter(Boolean);

  const ts = zine.timestamp || Date.now();
  return normalizeTasteEvent(
    {
      id: `te_zine_${sanitizeBlueprintId(zine.id, 'zn')}`,
      gesture: 'generate',
      polarity: 'positive',
      origin: 'archive_derived',
      approvalState: zine.isPublic ? 'applied' : 'approved',
      targetType: 'zine',
      targetId: zine.id,
      label: zine.title || zine.content?.title || 'Authored Zine Issue',
      note: noteParts.join(' · ') || zine.content?.oracular_mirror || 'Generated Continuum edition.',
      sourceChamber: 'zine',
      fragmentIds: [zine.id],
      dimensionTags,
      weight: 1.25,
      createdAt: ts,
      updatedAt: Date.now(),
    },
    ownerId
  );
}

export function mergeTasteEvents(
  localEvents: TasteEventRecord[],
  cloudEvents: TasteEventRecord[],
  maxItems = 150
): TasteEventRecord[] {
  const byId = new Map<string, TasteEventRecord>();
  for (const evt of [...localEvents, ...cloudEvents]) {
    if (!evt?.id) continue;
    const prev = byId.get(evt.id);
    if (!prev || (evt.updatedAt || 0) >= (prev.updatedAt || 0)) {
      byId.set(evt.id, evt);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0))
    .slice(0, maxItems);
}

export function mergeTasteGraphs(
  localGraph: { nodes: TasteNode[]; edges: TasteEdge[] },
  cloudGraph: { nodes: TasteNode[]; edges: TasteEdge[] }
): { nodes: TasteNode[]; edges: TasteEdge[] } {
  const nodeMap = new Map<string, TasteNode>();
  for (const n of localGraph.nodes || []) {
    if (n?.id) nodeMap.set(n.id, n);
  }
  for (const cn of cloudGraph.nodes || []) {
    if (!cn?.id) continue;
    const existing = nodeMap.get(cn.id);
    if (!existing) {
      nodeMap.set(cn.id, cn);
      continue;
    }
    const existingTs = existing.updatedAt || existing.createdAt || 0;
    const cloudTs = cn.updatedAt || cn.createdAt || 0;
    // Preserve explicit rejection unless a newer explicit approval overwrites it
    const existingIsExplicitRejection =
      existing.approvalState === 'rejected' ||
      existing.nodeType === 'rejected_characteristic';
    const cloudIsExplicitRejection =
      cn.approvalState === 'rejected' || cn.nodeType === 'rejected_characteristic';

    if (cloudTs > existingTs) {
      nodeMap.set(cn.id, { ...existing, ...cn });
    } else if (cloudIsExplicitRejection && !existingIsExplicitRejection && cloudTs >= existingTs) {
      nodeMap.set(cn.id, { ...existing, ...cn });
    }
  }

  const edgeMap = new Map<string, TasteEdge>();
  for (const e of [...(localGraph.edges || []), ...(cloudGraph.edges || [])]) {
    if (!e?.id || !e.sourceNodeId || !e.targetNodeId || e.sourceNodeId === e.targetNodeId) {
      continue;
    }
    if (!nodeMap.has(e.sourceNodeId) || !nodeMap.has(e.targetNodeId)) {
      continue;
    }
    const prev = edgeMap.get(e.id);
    if (!prev || (e.updatedAt || 0) >= (prev.updatedAt || 0)) {
      edgeMap.set(e.id, e);
    }
  }

  return {
    nodes: Array.from(nodeMap.values()),
    edges: Array.from(edgeMap.values()),
  };
}

export interface CloudTasteEventPayload {
  id: string;
  ownerId: string;
  gesture: TasteGesture;
  polarity: TasteEventPolarity;
  origin: TasteEventOrigin;
  approvalState: TasteEventRecord['approvalState'];
  targetType: string;
  targetId: string;
  label: string;
  note: string;
  sourceChamber: TasteEventChamber;
  fragmentIds: string[];
  dimensionTags: string[];
  weight: number;
  schemaVersion: 1;
}

export function sanitizeTasteEventForCloud(
  event: TasteEventRecord,
  ownerId: string
): CloudTasteEventPayload {
  const normalized = normalizeTasteEvent(event, ownerId);
  return {
    id: normalized.id,
    ownerId: normalized.ownerId,
    gesture: normalized.gesture,
    polarity: normalized.polarity,
    origin: normalized.origin,
    approvalState: normalized.approvalState,
    targetType: normalized.targetType,
    targetId: normalized.targetId,
    label: normalized.label,
    note: normalized.note,
    sourceChamber: normalized.sourceChamber,
    fragmentIds: normalized.fragmentIds,
    dimensionTags: normalized.dimensionTags,
    weight: normalized.weight,
    schemaVersion: TASTE_LEDGER_SCHEMA_VERSION,
  };
}

export interface CloudTasteGraphNodePayload {
  id: string;
  ownerId: string;
  label: string;
  nodeType: string;
  source: string;
  approvalState: ApprovalState;
  visibility: PublicationVisibility;
  semanticRing: TasteSemanticRing;
  subtitle: string;
  description: string;
  colorHex: string;
  provenanceNote: string;
  linkedEntityId: string;
  sourceChamber: string;
  accessionCode: string;
  weight: number;
  schemaVersion: 1;
}

export function sanitizeTasteGraphNodeForCloud(
  node: TasteNode,
  ownerId: string
): CloudTasteGraphNodePayload {
  const cleanOwnerId = sanitizeBlueprintId(ownerId, 'usr');
  const cleanId = sanitizeBlueprintId(node.id, 'node');
  const approvalState: ApprovalState = VALID_NODE_APPROVAL_STATES.includes(
    node.approvalState as ApprovalState
  )
    ? (node.approvalState as ApprovalState)
    : 'approved';
  const visibility: PublicationVisibility = VALID_VISIBILITIES.includes(
    node.visibility as PublicationVisibility
  )
    ? (node.visibility as PublicationVisibility)
    : 'private';
  const semanticRing: TasteSemanticRing = VALID_SEMANTIC_RINGS.includes(
    node.semanticRing as TasteSemanticRing
  )
    ? (node.semanticRing as TasteSemanticRing)
    : approvalState === 'rejected' || node.nodeType === 'rejected_characteristic'
    ? 'boundary'
    : node.nodeType === 'approved_style' || node.nodeType === 'archetype'
    ? 'core'
    : node.nodeType === 'zine' || node.nodeType === 'saved_asset' || node.nodeType === 'plate'
    ? 'artifacts'
    : 'references';

  return {
    id: cleanId,
    ownerId: cleanOwnerId,
    label: clipString(node.label, 160) || 'Taste Node',
    nodeType: clipString(node.nodeType, 48) || 'cultural_reference',
    source: clipString(node.source, 64) || 'user_stated',
    approvalState,
    visibility,
    semanticRing,
    subtitle: clipString(node.subtitle, 160),
    description: clipString(node.description, 600),
    colorHex: clipString(node.colorHex, 32),
    provenanceNote: clipString(node.provenanceNote, 400),
    linkedEntityId: clipString(node.linkedEntityId, 128),
    sourceChamber: clipString(node.sourceChamber, 32),
    accessionCode: clipString(node.accessionCode, 48),
    weight: Number(clampNumber(node.weight, 0, 100, 5).toFixed(3)),
    schemaVersion: TASTE_LEDGER_SCHEMA_VERSION,
  };
}

export interface CloudTasteGraphEdgePayload {
  id: string;
  ownerId: string;
  sourceNodeId: string;
  targetNodeId: string;
  relation: string;
  approvalState: ApprovalState;
  source: string;
  rationale: string;
  weight: number;
  schemaVersion: 1;
}

export function sanitizeTasteGraphEdgeForCloud(
  edge: TasteEdge,
  ownerId: string
): CloudTasteGraphEdgePayload | null {
  const sourceNodeId = sanitizeBlueprintId(edge.sourceNodeId, 'src');
  const targetNodeId = sanitizeBlueprintId(edge.targetNodeId, 'tgt');
  if (sourceNodeId === targetNodeId) return null;

  const cleanOwnerId = sanitizeBlueprintId(ownerId, 'usr');
  const cleanId = sanitizeBlueprintId(edge.id, 'edge');
  const approvalState: ApprovalState = VALID_NODE_APPROVAL_STATES.includes(
    edge.approvalState as ApprovalState
  )
    ? (edge.approvalState as ApprovalState)
    : 'approved';

  return {
    id: cleanId,
    ownerId: cleanOwnerId,
    sourceNodeId,
    targetNodeId,
    relation: clipString(edge.relation, 48) || 'references',
    approvalState,
    source: clipString(edge.source, 64) || 'user_stated',
    rationale: clipString(edge.rationale, 400),
    weight: Number(clampNumber(edge.weight, 0, 10, 1).toFixed(3)),
    schemaVersion: TASTE_LEDGER_SCHEMA_VERSION,
  };
}

export interface CloudSemanticEmbeddingPayload {
  id: string;
  ownerId: string;
  textHash: string;
  normalizedText: string;
  artifactType: SemanticEmbeddingArtifactType;
  artifactId: string;
  model: string;
  source: 'gemini_neural';
  dimensions: 64;
  values: number[];
  schemaVersion: 1;
}

export function sanitizeSemanticEmbeddingForCloud(
  entry: {
    text: string;
    values: number[];
    source: string;
    model?: string;
    artifactType?: SemanticEmbeddingArtifactType;
    artifactId?: string;
  },
  ownerId: string
): CloudSemanticEmbeddingPayload | null {
  // Strictly refuse non-neural fallback vectors
  if (entry.source !== 'gemini_neural') return null;
  const normalizedText = clipString(entry.text, 1200).toLowerCase();
  if (!normalizedText) return null;
  if (!Array.isArray(entry.values) || entry.values.length !== EMBEDDING_DIMENSIONS) {
    return null;
  }
  const cleanValues = entry.values.map((v) =>
    typeof v === 'number' && Number.isFinite(v) ? Number(v.toFixed(5)) : NaN
  );
  if (cleanValues.some((v) => Number.isNaN(v))) return null;

  const textHash = computeTextHashHex(normalizedText);
  if (!HEX_HASH_REGEX.test(textHash)) return null;

  const artifactType: SemanticEmbeddingArtifactType = VALID_EMBEDDING_ARTIFACT_TYPES.includes(
    entry.artifactType as SemanticEmbeddingArtifactType
  )
    ? (entry.artifactType as SemanticEmbeddingArtifactType)
    : 'other';

  return {
    id: `emb_${textHash}`,
    ownerId: sanitizeBlueprintId(ownerId, 'usr'),
    textHash,
    normalizedText,
    artifactType,
    artifactId: clipString(entry.artifactId, 128),
    model: clipString(entry.model || 'gemini-embedding-2', 80) || 'gemini-embedding-2',
    source: 'gemini_neural',
    dimensions: EMBEDDING_DIMENSIONS,
    values: cleanValues,
    schemaVersion: TASTE_LEDGER_SCHEMA_VERSION,
  };
}

export function firestoreTimestampToMs(raw: any): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (raw && typeof raw.toMillis === 'function') {
    try {
      return raw.toMillis();
    } catch {
      return Date.now();
    }
  }
  if (raw && typeof raw.seconds === 'number') {
    return raw.seconds * 1000;
  }
  return Date.now();
}

export function hydratePersistedEmbeddingFromCloud(
  raw: Record<string, any>
): PersistedSemanticEmbedding | null {
  if (
    !raw ||
    raw.source !== 'gemini_neural' ||
    typeof raw.normalizedText !== 'string' ||
    !Array.isArray(raw.values) ||
    raw.values.length !== EMBEDDING_DIMENSIONS
  ) {
    return null;
  }
  const cleanValues = raw.values.map((v: unknown) => Number(v));
  if (cleanValues.some((v: number) => !Number.isFinite(v))) return null;
  return {
    id: String(raw.id || computeEmbeddingDocId(raw.normalizedText)),
    ownerId: String(raw.ownerId || ''),
    textHash: String(raw.textHash || computeTextHashHex(raw.normalizedText)),
    normalizedText: raw.normalizedText,
    artifactType: VALID_EMBEDDING_ARTIFACT_TYPES.includes(raw.artifactType)
      ? raw.artifactType
      : 'other',
    artifactId: String(raw.artifactId || ''),
    model: String(raw.model || 'gemini-embedding-2'),
    source: 'gemini_neural',
    dimensions: EMBEDDING_DIMENSIONS,
    values: cleanValues,
    schemaVersion: TASTE_LEDGER_SCHEMA_VERSION,
    createdAt: firestoreTimestampToMs(raw.createdAt),
    updatedAt: firestoreTimestampToMs(raw.updatedAt),
  };
}
