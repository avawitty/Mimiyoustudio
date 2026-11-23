/**
 * MIMI INTELLIGENCE OBJECT (MIO) SCHEMA & CONTINUUM TYPES
 * Concept Specification v0.1 · November 2026
 */

export type EpistemicStatus =
  | 'user_statement'
  | 'observation'
  | 'interpretation'
  | 'hypothesis'
  | 'externally_supported';

export type Lifecycle =
  | 'draft'
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'archived'
  | 'deleted';

export type MemoryScope =
  | 'session'
  | 'working'
  | 'taste'
  | 'artifact'
  | 'research';

export type MimiObjectType =
  | 'source'
  | 'motif'
  | 'insight'
  | 'research'
  | 'memory'
  | 'artifact';

export interface MioContent {
  text?: string;
  mediaIds?: string[];
  structured?: Record<string, unknown>;
  citations?: { title: string; uri: string; snippet?: string }[];
}

export interface MioProvenance {
  parentIds: string[];
  sourceIds: string[];
  operation?: string;
  modelVersion?: string;
  createdAt: string;
}

export interface MioConsent {
  allowAnalysis: boolean;
  allowMemory: boolean;
  allowReuse: boolean;
  allowSharing: boolean;
}

export interface MioRelationship {
  targetId: string;
  relation: 'derived_from' | 'supports' | 'contradicts' | 'calibrates' | 'transforms' | 'cites';
}

export interface MimiIntelligenceObject {
  id: string;
  ownerId: string;
  type: MimiObjectType;
  version: number;
  content: MioContent;
  provenance: MioProvenance;
  epistemicStatus: EpistemicStatus;
  confidence?: number; // 0..100
  consent: MioConsent;
  lifecycle: Lifecycle;
  memoryScope: MemoryScope;
  relationships: MioRelationship[];
  isDemoSample?: boolean;
  expiresAt?: string;
  updatedAt: string;
}

export interface MioAuditEntry {
  id: string;
  mioId: string;
  ownerId?: string;
  action: 'create' | 'approve' | 'refine' | 'reject' | 'revoke' | 'export';
  actorId: string;
  previousLifecycle?: Lifecycle;
  newLifecycle: Lifecycle;
  note?: string;
  timestamp: string;
}

export interface SourceInput {
  text?: string;
  mediaFiles?: File[] | { url: string; mimeType: string; name: string }[];
  url?: string;
  chamberOrigin?: string;
  ownerId?: string;
}

export interface SourceRecord {
  mio: MimiIntelligenceObject;
  extractedKeywords: string[];
}

export interface InsightProposal {
  mio: MimiIntelligenceObject;
  rationale: string;
  proposedDestination: 'taste_graph' | 'signature' | 'darkroom' | 'tailor';
}

export interface EvidencePacket {
  question: string;
  claims: {
    statement: string;
    classification: 'observation' | 'interpretation' | 'historical_claim' | 'directive' | 'preference';
    supportedByUrl?: string;
    sourceTitle?: string;
  }[];
  sources: { title: string; uri: string; snippet?: string }[];
  contradictions?: string[];
  unresolvedQuestions?: string[];
}

export interface ApprovalDecision {
  action: 'approve' | 'refine' | 'reject' | 'keep_private';
  editedText?: string;
  updatedConsent?: Partial<MioConsent>;
  targetMemoryScope?: MemoryScope;
  reasonNote?: string;
}

export interface ReviewResult {
  mio: MimiIntelligenceObject;
  auditEntry: MioAuditEntry;
  promotedToScope: MemoryScope;
}

export interface ApprovedContext {
  mio: MimiIntelligenceObject;
  relevanceScore: number;
}

export interface CreativeBrief {
  title: string;
  conceptPrompt: string;
  targetChamber: string;
  toneTag: string;
  requiredMotifIds?: string[];
}

export interface ArtifactDraft {
  mio: MimiIntelligenceObject;
  generatedContent: string;
  derivedPlates?: any[];
  provenanceGraphId: string;
}

export interface ProvenanceNode {
  id: string;
  label: string;
  type: MimiObjectType;
  epistemicStatus: EpistemicStatus;
  lifecycle: Lifecycle;
  confidence?: number;
}

export interface ProvenanceEdge {
  fromId: string;
  toId: string;
  relation: string;
}

export interface ProvenanceGraph {
  artifactId: string;
  nodes: ProvenanceNode[];
  edges: ProvenanceEdge[];
  rootSourceIds: string[];
}

export interface ExportResult {
  exportId: string;
  format: 'json' | 'pdf';
  mimeType: string;
  dataUrl: string;
  objectsExportedCount: number;
  sha256Hash: string;
}

export interface MimiIntelligenceService {
  setActiveOwner(ownerId: string): void;
  getActiveOwner(): string;
  getDemoPreviewObjects(): MimiIntelligenceObject[];
  clearOwnerScope(ownerId?: string): void;
  revokeAndDelete(mioId: string, reasonNote?: string): Promise<MioAuditEntry | null>;
  ingest(input: SourceInput): Promise<SourceRecord>;
  analyze(sourceId: string): Promise<InsightProposal[]>;
  research(question: string, sourceIds: string[]): Promise<EvidencePacket>;
  review(proposalId: string, decision: ApprovalDecision): Promise<ReviewResult>;
  retrieve(query: string, scope?: MemoryScope, ownerId?: string): Promise<ApprovedContext[]>;
  compose(brief: CreativeBrief, contextIds: string[]): Promise<ArtifactDraft>;
  trace(artifactId: string): Promise<ProvenanceGraph>;
  export(objectIds: string[], format: 'json' | 'pdf'): Promise<ExportResult>;
}
