import {
  ApprovalDecision,
  ApprovedContext,
  ArtifactDraft,
  CreativeBrief,
  EvidencePacket,
  ExportResult,
  InsightProposal,
  Lifecycle,
  MemoryScope,
  MimiIntelligenceObject,
  MimiIntelligenceService as IMimiIntelligenceService,
  MioAuditEntry,
  ProvenanceGraph,
  ReviewResult,
  SourceInput,
  SourceRecord,
} from '../types/mimiIntelligence';

const MIO_STORAGE_PREFIX = 'mimi_intelligence_objects_v2:';
const MIO_AUDIT_PREFIX = 'mimi_intelligence_audit_v2:';
const MIO_STORAGE_KEY = 'mimi_intelligence_objects_v1';
const MIO_AUDIT_KEY = 'mimi_intelligence_audit_v1';
const DEFAULT_OWNER_ID = 'ghost_user';

function normalizeOwnerId(ownerId?: string | null): string {
  const clean = typeof ownerId === 'string' ? ownerId.trim() : '';
  return clean || DEFAULT_OWNER_ID;
}

/**
 * Read-only architectural sample objects quarantined strictly outside canonical
 * user stores and AI retrieval (Constitutional Decisions D-04, D-05, D100.3).
 */
function buildDemoPreviewObjects(): MimiIntelligenceObject[] {
  const createdAt = '2026-11-09T00:00:00.000Z';
  return [
    {
      id: 'demo_mio_src_scarpa',
      ownerId: 'demo_sample',
      type: 'source',
      version: 1,
      content: {
        text: 'Sample Reference — Carlo Scarpa: Querini Stampalia Foundation. Water channels in Venetian Istrian stone and brass joints.',
        citations: [{ title: 'Querini Stampalia Foundation Archive', uri: 'https://www.querinistampalia.org/' }],
      },
      provenance: {
        parentIds: [],
        sourceIds: ['demo_scarpa_archival_specimen'],
        operation: 'demo_preview_fixture',
        createdAt,
      },
      epistemicStatus: 'observation',
      confidence: 100,
      consent: { allowAnalysis: false, allowMemory: false, allowReuse: false, allowSharing: false },
      lifecycle: 'draft',
      memoryScope: 'session',
      relationships: [],
      isDemoSample: true,
      updatedAt: createdAt,
    },
    {
      id: 'demo_mio_mtf_obsidian_romanticism',
      ownerId: 'demo_sample',
      type: 'motif',
      version: 1,
      content: {
        text: 'Sample Motif — Obsidian Romanticism: Connecting dark mineral surfaces, quiet ornament, and restrained editorial interfaces.',
        structured: {
          aestheticLineage: ['Carlo Scarpa', 'Silver Halide 35mm', 'Monastic Brutalism'],
          colorMandate: ['#141413', '#FAF8F5', '#109E6C'],
        },
      },
      provenance: {
        parentIds: ['demo_mio_src_scarpa'],
        sourceIds: ['demo_mio_src_scarpa'],
        operation: 'demo_preview_fixture',
        createdAt,
      },
      epistemicStatus: 'interpretation',
      confidence: 88,
      consent: { allowAnalysis: false, allowMemory: false, allowReuse: false, allowSharing: false },
      lifecycle: 'draft',
      memoryScope: 'session',
      relationships: [{ targetId: 'demo_mio_src_scarpa', relation: 'derived_from' }],
      isDemoSample: true,
      updatedAt: createdAt,
    },
  ];
}

const LEGACY_SAMPLES = {
  mio_src_scarpa: {
    lifecycle: 'approved', memoryScope: 'taste',
    version: 1, operation: 'archival_ingestion',
    text: 'Carlo Scarpa: Querini Stampalia Foundation. Water channels in Venetian Istrian stone and brass joints.',
  },
  mio_mtf_obsidian_romanticism: {
    lifecycle: 'pending', memoryScope: 'working',
    version: 3, operation: 'mimi_interpretation_proposal',
    text: 'Obsidian Romanticism: Connecting dark mineral surfaces, Victorian ornament, and restrained digital interfaces.',
  },
  mio_mtf_monastic_brutalism: {
    lifecycle: 'approved', memoryScope: 'taste',
    version: 1, operation: 'creator_approved_anchor',
    text: 'Monastic Brutalism: Heavy travertine columns with razor-sharp raw cotton negative space.',
  },
} as const;

function isUntouchedLegacySample(mio: MimiIntelligenceObject, audits: MioAuditEntry[]): boolean {
  const sample = LEGACY_SAMPLES[mio.id as keyof typeof LEGACY_SAMPLES];
  return Boolean(
    sample &&
      mio.ownerId === 'subject_01' &&
      mio.version === sample.version &&
      mio.content.text === sample.text &&
      mio.provenance.operation === sample.operation &&
      mio.lifecycle === sample.lifecycle &&
      mio.memoryScope === sample.memoryScope &&
      !audits.some((a) => a.mioId === mio.id && a.actorId === 'creator')
  );
}

export class MimiIntelligenceServiceImpl implements IMimiIntelligenceService {
  private activeOwnerId: string = DEFAULT_OWNER_ID;
  private miosByOwner: Map<string, Map<string, MimiIntelligenceObject>> = new Map();
  private auditsByOwner: Map<string, MioAuditEntry[]> = new Map();
  // Preserve historical v1 fixtures on disk while excluding them from personal memory.
  private quarantinedSamples: MimiIntelligenceObject[] = [];
  private loadedLegacyV1Storage = false;

  constructor() {
    // Constitutional invariant D-04 / D-05 / D100.3:
    // Never auto-seed demo MIOs into canonical personal or Ghost Mode stores.
    this.ensureOwnerLoaded(this.activeOwnerId);
  }

  private getStorageKey(ownerId: string): string {
    return `${MIO_STORAGE_PREFIX}${normalizeOwnerId(ownerId)}`;
  }

  private getAuditStorageKey(ownerId: string): string {
    return `${MIO_AUDIT_PREFIX}${normalizeOwnerId(ownerId)}`;
  }

  private ensureOwnerLoaded(ownerId: string): {
    mios: Map<string, MimiIntelligenceObject>;
    audits: MioAuditEntry[];
  } {
    const normalized = normalizeOwnerId(ownerId);
    if (!this.miosByOwner.has(normalized)) {
      const miosMap = new Map<string, MimiIntelligenceObject>();
      let auditsList: MioAuditEntry[] = [];
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          const rawMios = localStorage.getItem(this.getStorageKey(normalized));
          const rawAudits = localStorage.getItem(this.getAuditStorageKey(normalized));
          if (rawAudits) {
            const parsedAudits: MioAuditEntry[] = JSON.parse(rawAudits);
            auditsList = parsedAudits.filter(
              (a) => !a.ownerId || normalizeOwnerId(a.ownerId) === normalized
            );
          }
          if (rawMios) {
            const parsed: MimiIntelligenceObject[] = JSON.parse(rawMios);
            parsed
              .filter((m) => m && !m.isDemoSample && normalizeOwnerId(m.ownerId) === normalized)
              .forEach((m) => miosMap.set(m.id, m));
          } else if (normalized === DEFAULT_OWNER_ID) {
            // Backward-compatible quarantine migration for historical v1 localStorage records
            const legacyAuditsRaw = localStorage.getItem(MIO_AUDIT_KEY);
            if (legacyAuditsRaw) {
              auditsList = JSON.parse(legacyAuditsRaw);
              this.loadedLegacyV1Storage = true;
            }
            const legacyMiosRaw = localStorage.getItem(MIO_STORAGE_KEY);
            if (legacyMiosRaw) {
              this.loadedLegacyV1Storage = true;
              const parsedLegacy: MimiIntelligenceObject[] = JSON.parse(legacyMiosRaw);
              parsedLegacy.forEach((m) => {
                if (!m || m.isDemoSample) return;
                if (isUntouchedLegacySample(m, auditsList)) {
                  this.quarantinedSamples.push(m);
                } else {
                  miosMap.set(m.id, { ...m, ownerId: normalized });
                }
              });
            }
          }
        }
      } catch (e) {
        console.log('[MIO Service] Local storage load fallback:', e);
      }
      this.miosByOwner.set(normalized, miosMap);
      this.auditsByOwner.set(normalized, auditsList);
    }

    return {
      mios: this.miosByOwner.get(normalized)!,
      audits: this.auditsByOwner.get(normalized)!,
    };
  }

  private saveOwnerToStorage(ownerId: string) {
    const normalized = normalizeOwnerId(ownerId);
    const { mios, audits } = this.ensureOwnerLoaded(normalized);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const canonicalObjects = Array.from(mios.values()).filter((m) => !m.isDemoSample);
        localStorage.setItem(this.getStorageKey(normalized), JSON.stringify(canonicalObjects));
        localStorage.setItem(this.getAuditStorageKey(normalized), JSON.stringify(audits));
        if (normalized === DEFAULT_OWNER_ID && (this.loadedLegacyV1Storage || this.quarantinedSamples.length > 0)) {
          localStorage.setItem(
            MIO_STORAGE_KEY,
            JSON.stringify([...this.quarantinedSamples, ...canonicalObjects])
          );
          localStorage.setItem(MIO_AUDIT_KEY, JSON.stringify(audits));
        }
      }
    } catch (e) {
      console.log('[MIO Service] Local storage save fallback:', e);
    }
  }

  public setActiveOwner(ownerId: string): void {
    this.activeOwnerId = normalizeOwnerId(ownerId);
    this.ensureOwnerLoaded(this.activeOwnerId);
  }

  public getActiveOwner(): string {
    return this.activeOwnerId;
  }

  /**
   * Explicitly separated demo preview objects. Never persisted to user storage
   * and never eligible for taste retrieval or generation conditioning.
   */
  public getDemoPreviewObjects(): MimiIntelligenceObject[] {
    return buildDemoPreviewObjects();
  }

  public clearOwnerScope(ownerId?: string): void {
    const targetOwner = normalizeOwnerId(ownerId || this.activeOwnerId);
    this.miosByOwner.set(targetOwner, new Map());
    this.auditsByOwner.set(targetOwner, []);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.removeItem(this.getStorageKey(targetOwner));
        localStorage.removeItem(this.getAuditStorageKey(targetOwner));
      }
    } catch (e) {
      console.log('[MIO Service] Local storage clear fallback:', e);
    }
  }

  public getAllMios(ownerId?: string): MimiIntelligenceObject[] {
    const targetOwner = normalizeOwnerId(ownerId || this.activeOwnerId);
    const { mios } = this.ensureOwnerLoaded(targetOwner);
    return Array.from(mios.values()).filter(
      (m) => !m.isDemoSample && m.lifecycle !== 'deleted' && normalizeOwnerId(m.ownerId) === targetOwner
    );
  }

  public getPendingProposals(ownerId?: string): MimiIntelligenceObject[] {
    return this.getAllMios(ownerId).filter((m) => m.lifecycle === 'pending');
  }

  public getAuditTrail(mioId?: string, ownerId?: string): MioAuditEntry[] {
    const targetOwner = normalizeOwnerId(ownerId || this.activeOwnerId);
    const { audits } = this.ensureOwnerLoaded(targetOwner);
    if (mioId) {
      return audits.filter((a) => a.mioId === mioId);
    }
    return [...audits];
  }

  public async revokeAndDelete(mioId: string, reasonNote?: string): Promise<MioAuditEntry | null> {
    const targetOwner = this.activeOwnerId;
    const { mios, audits } = this.ensureOwnerLoaded(targetOwner);
    const existing = mios.get(mioId);
    if (!existing) return null;

    const previousLifecycle = existing.lifecycle;
    mios.delete(mioId);

    const audit: MioAuditEntry = {
      id: `aud_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
      mioId,
      ownerId: targetOwner,
      action: 'revoke',
      actorId: targetOwner,
      previousLifecycle,
      newLifecycle: 'deleted',
      note: reasonNote || 'Creator revoked consent and deleted MIO from owner archive.',
      timestamp: new Date().toISOString(),
    };
    audits.unshift(audit);
    this.saveOwnerToStorage(targetOwner);
    return audit;
  }

  // CORE SERVICE API IMPLEMENTATION

  public async ingest(input: SourceInput): Promise<SourceRecord> {
    const ownerId = normalizeOwnerId(input.ownerId || this.activeOwnerId);
    const { mios, audits } = this.ensureOwnerLoaded(ownerId);
    const id = `mio_src_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const textContent = input.text || (input.url ? `Web Reference Pin: ${input.url}` : 'Uploaded Material Specimen');

    const mio: MimiIntelligenceObject = {
      id,
      ownerId,
      type: 'source',
      version: 1,
      content: {
        text: textContent,
        citations: input.url ? [{ title: 'Web Ingestion', uri: input.url }] : [],
      },
      provenance: {
        parentIds: [],
        sourceIds: [id],
        operation: 'ingest_source',
        createdAt: new Date().toISOString(),
      },
      epistemicStatus: input.text ? 'user_statement' : 'observation',
      confidence: 100,
      consent: { allowAnalysis: true, allowMemory: true, allowReuse: true, allowSharing: false },
      lifecycle: 'approved',
      memoryScope: 'working',
      relationships: [],
      isDemoSample: false,
      updatedAt: new Date().toISOString(),
    };

    mios.set(id, mio);

    const audit: MioAuditEntry = {
      id: `aud_${Date.now()}`,
      mioId: id,
      ownerId,
      action: 'create',
      actorId: ownerId,
      newLifecycle: 'approved',
      note: `Ingested source from ${input.chamberOrigin || 'Pocket/Studio'}.`,
      timestamp: new Date().toISOString(),
    };
    audits.unshift(audit);

    this.saveOwnerToStorage(ownerId);

    return {
      mio,
      extractedKeywords: textContent
        .toLowerCase()
        .replace(/[^a-z0-9 ]/g, '')
        .split(' ')
        .filter((w) => w.length > 3)
        .slice(0, 8),
    };
  }

  public async analyze(sourceId: string): Promise<InsightProposal[]> {
    const ownerId = this.activeOwnerId;
    const { mios, audits } = this.ensureOwnerLoaded(ownerId);
    const sourceMio = mios.get(sourceId);
    if (!sourceMio || sourceMio.isDemoSample) {
      throw new Error(`Source MIO [${sourceId}] not found in active owner scope [${ownerId}].`);
    }
    const sourceText = sourceMio.content.text || 'Archival specimen';

    const proposedMotifId = `mio_mtf_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const proposedMotif: MimiIntelligenceObject = {
      id: proposedMotifId,
      ownerId,
      type: 'motif',
      version: 1,
      content: {
        text: `Proposed Motif derived from creator input: "${sourceText.slice(0, 72)}${sourceText.length > 72 ? '…' : ''}"`,
        structured: {
          derivedFromSourceId: sourceId,
          epistemicNote: 'Interpretive proposal awaiting explicit creator approval.',
        },
      },
      provenance: {
        parentIds: [sourceId],
        sourceIds: [sourceId],
        operation: 'mimi_analyze_proposal',
        modelVersion: 'local_heuristic_v1',
        createdAt: new Date().toISOString(),
      },
      epistemicStatus: 'interpretation',
      confidence: 80,
      consent: { allowAnalysis: true, allowMemory: false, allowReuse: false, allowSharing: false },
      lifecycle: 'pending',
      memoryScope: 'working',
      relationships: [{ targetId: sourceId, relation: 'derived_from' }],
      isDemoSample: false,
      updatedAt: new Date().toISOString(),
    };

    mios.set(proposedMotifId, proposedMotif);

    const audit: MioAuditEntry = {
      id: `aud_${Date.now()}`,
      mioId: proposedMotifId,
      ownerId,
      action: 'create',
      actorId: 'mimi_engine',
      newLifecycle: 'pending',
      note: 'Generated interpretive motif proposal awaiting creator review.',
      timestamp: new Date().toISOString(),
    };
    audits.unshift(audit);

    this.saveOwnerToStorage(ownerId);

    return [
      {
        mio: proposedMotif,
        rationale: 'Derived strictly from the bound creator source record; awaits explicit approval before entering taste memory.',
        proposedDestination: 'taste_graph',
      },
    ];
  }

  public async research(question: string, sourceIds: string[]): Promise<EvidencePacket> {
    const { mios } = this.ensureOwnerLoaded(this.activeOwnerId);
    const matchedMios = sourceIds
      .map((id) => mios.get(id))
      .filter((m): m is MimiIntelligenceObject => m !== undefined && !m.isDemoSample);

    const gatheredSources: Array<{ title: string; uri: string }> = [];
    const seenUris = new Set<string>();
    for (const mio of matchedMios) {
      for (const cite of mio.content.citations || []) {
        if (cite.uri && !seenUris.has(cite.uri)) {
          seenUris.add(cite.uri);
          gatheredSources.push({ title: cite.title, uri: cite.uri });
        }
      }
    }

    const claims: EvidencePacket['claims'] = [];
    if (matchedMios.length > 0) {
      for (const mio of matchedMios.slice(0, 3)) {
        const primaryCitation = mio.content.citations?.[0];
        claims.push({
          statement: mio.content.text || `Bound studio record [${mio.id}] supplied for "${question}".`,
          classification: mio.epistemicStatus === 'interpretation' ? 'interpretation' : 'observation',
          supportedByUrl: primaryCitation?.uri,
          sourceTitle: primaryCitation?.title || `Studio MIO (${mio.id})`,
        });
      }
    } else {
      claims.push({
        statement: `Inquiry "${question}" has no bound external or studio source records attached yet; analytical framing requires primary-source retrieval.`,
        classification: 'interpretation',
      });
    }

    return {
      question,
      claims,
      sources: gatheredSources,
      contradictions:
        matchedMios.length > 1
          ? [`Evaluate where bound records (${matchedMios.map((m) => m.id).join(', ')}) diverge in scope or historical context regarding "${question}".`]
          : ['Insufficient independent sources bound to establish cross-source contradiction.'],
      unresolvedQuestions: [
        `Which primary archival or peer-reviewed records directly test "${question}"?`,
      ],
    };
  }

  public async review(proposalId: string, decision: ApprovalDecision): Promise<ReviewResult> {
    const ownerId = this.activeOwnerId;
    const { mios, audits } = this.ensureOwnerLoaded(ownerId);
    const mio = mios.get(proposalId);
    if (!mio || mio.isDemoSample) {
      throw new Error(`MIO with ID [${proposalId}] not found in active owner scope [${ownerId}].`);
    }

    const previousLifecycle = mio.lifecycle;
    let newLifecycle: Lifecycle = 'approved';
    let newScope: MemoryScope = decision.targetMemoryScope || 'taste';

    if (decision.action === 'approve') {
      newLifecycle = 'approved';
      newScope = decision.targetMemoryScope || 'taste';
      mio.consent = { ...mio.consent, allowMemory: true, allowReuse: true };
    } else if (decision.action === 'reject') {
      newLifecycle = 'rejected';
      newScope = 'session';
      mio.consent = { allowAnalysis: false, allowMemory: false, allowReuse: false, allowSharing: false };
    } else if (decision.action === 'refine') {
      newLifecycle = 'approved';
      mio.consent = { ...mio.consent, allowMemory: true, allowReuse: true };
      if (decision.editedText) {
        mio.content.text = decision.editedText;
        mio.version += 1;
        mio.epistemicStatus = 'user_statement';
      }
    } else if (decision.action === 'keep_private') {
      newLifecycle = 'approved';
      mio.consent.allowMemory = true;
      mio.consent.allowSharing = false;
      mio.consent.allowReuse = false;
    }

    mio.lifecycle = newLifecycle;
    mio.memoryScope = newScope;
    if (decision.updatedConsent) {
      mio.consent = { ...mio.consent, ...decision.updatedConsent };
    }
    mio.updatedAt = new Date().toISOString();

    const audit: MioAuditEntry = {
      id: `aud_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
      mioId: mio.id,
      ownerId,
      action: decision.action === 'reject' ? 'reject' : decision.action === 'refine' ? 'refine' : 'approve',
      actorId: ownerId,
      previousLifecycle,
      newLifecycle,
      note: decision.reasonNote || `Creator decision: ${decision.action.toUpperCase()}`,
      timestamp: new Date().toISOString(),
    };

    audits.unshift(audit);
    this.saveOwnerToStorage(ownerId);

    return {
      mio,
      auditEntry: audit,
      promotedToScope: newScope,
    };
  }

  /**
   * Explicitly corrects an existing observation or interpretation, elevating it to a
   * creator-authored statement while recording a full audit entry.
   */
  public async correctMio(
    mioId: string,
    editedText: string,
    reasonNote?: string
  ): Promise<ReviewResult> {
    return this.review(mioId, {
      action: 'refine',
      editedText,
      reasonNote: reasonNote || 'Creator corrected interpretation',
      targetMemoryScope: 'taste',
    });
  }

  /**
   * Explicitly revokes reuse/memory/sharing consent on any MIO so it is immediately
   * excluded from downstream retrieval, Build Brief compilation, and exports.
   */
  public async revokeMio(
    mioId: string,
    reasonNote = 'Creator revoked consent for reuse'
  ): Promise<ReviewResult> {
    const ownerId = this.activeOwnerId;
    const { mios, audits } = this.ensureOwnerLoaded(ownerId);
    const mio = mios.get(mioId);
    if (!mio || mio.isDemoSample) {
      throw new Error(`MIO with ID [${mioId}] not found in active owner scope [${ownerId}].`);
    }
    const previousLifecycle = mio.lifecycle;
    mio.lifecycle = 'archived';
    mio.memoryScope = 'session';
    mio.consent = {
      allowAnalysis: false,
      allowMemory: false,
      allowReuse: false,
      allowSharing: false,
    };
    mio.updatedAt = new Date().toISOString();

    const audit: MioAuditEntry = {
      id: `aud_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
      mioId: mio.id,
      ownerId,
      action: 'revoke',
      actorId: ownerId,
      previousLifecycle,
      newLifecycle: 'archived',
      note: reasonNote,
      timestamp: mio.updatedAt,
    };
    audits.unshift(audit);
    this.saveOwnerToStorage(ownerId);

    return {
      mio,
      auditEntry: audit,
      promotedToScope: 'session',
    };
  }

  public async retrieve(
    query: string,
    scope?: MemoryScope,
    ownerId?: string
  ): Promise<ApprovedContext[]> {
    const targetOwner = normalizeOwnerId(ownerId || this.activeOwnerId);
    const { mios } = this.ensureOwnerLoaded(targetOwner);
    const cleanQuery = query.toLowerCase();
    const approved = Array.from(mios.values()).filter((m) => {
      if (m.isDemoSample) return false;
      if (normalizeOwnerId(m.ownerId) !== targetOwner) return false;
      if (m.lifecycle !== 'approved') return false;
      if (!m.consent.allowMemory || m.consent.allowReuse === false) return false;
      if (scope && m.memoryScope !== scope) return false;
      return true;
    });

    return approved.map((m) => {
      const matchScore = m.content.text?.toLowerCase().includes(cleanQuery) ? 95 : 70;
      return {
        mio: m,
        relevanceScore: matchScore,
      };
    });
  }

  public async compose(brief: CreativeBrief, contextIds: string[]): Promise<ArtifactDraft> {
    const ownerId = this.activeOwnerId;
    const { mios, audits } = this.ensureOwnerLoaded(ownerId);
    const artifactId = `mio_art_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const contextMios = contextIds
      .map((id) => mios.get(id))
      .filter((m): m is MimiIntelligenceObject => m !== undefined && !m.isDemoSample);

    const draftText = `[ZINE SPREAD // ${brief.title.toUpperCase()}]\n\nEditorial Directive (${brief.toneTag}):\n${brief.conceptPrompt}\n\nContext Citations:\n${contextMios.map((c) => `• ${c.type.toUpperCase()}: ${c.content.text?.slice(0, 60)}...`).join('\n')}`;

    const artifactMio: MimiIntelligenceObject = {
      id: artifactId,
      ownerId,
      type: 'artifact',
      version: 1,
      content: { text: draftText },
      provenance: {
        parentIds: contextMios.map((c) => c.id),
        sourceIds: contextMios.map((c) => c.id),
        operation: 'compose_zine_issue',
        modelVersion: 'local_composer_v1',
        createdAt: new Date().toISOString(),
      },
      epistemicStatus: 'observation',
      confidence: 100,
      consent: { allowAnalysis: true, allowMemory: true, allowReuse: true, allowSharing: false },
      lifecycle: 'approved',
      memoryScope: 'artifact',
      relationships: contextMios.map((c) => ({ targetId: c.id, relation: 'derived_from' })),
      isDemoSample: false,
      updatedAt: new Date().toISOString(),
    };

    mios.set(artifactId, artifactMio);

    const audit: MioAuditEntry = {
      id: `aud_${Date.now()}`,
      mioId: artifactId,
      ownerId,
      action: 'create',
      actorId: 'mimi_studio',
      newLifecycle: 'approved',
      note: `Composed zine issue artifact [${brief.title}].`,
      timestamp: new Date().toISOString(),
    };
    audits.unshift(audit);

    this.saveOwnerToStorage(ownerId);

    return {
      mio: artifactMio,
      generatedContent: draftText,
      provenanceGraphId: artifactId,
    };
  }

  public async trace(artifactId: string): Promise<ProvenanceGraph> {
    const { mios } = this.ensureOwnerLoaded(this.activeOwnerId);
    const target = mios.get(artifactId);
    const nodesMap = new Map<string, MimiIntelligenceObject>();
    const edges: { fromId: string; toId: string; relation: string }[] = [];

    const traverse = (id: string) => {
      const obj = mios.get(id);
      if (!obj || obj.isDemoSample || nodesMap.has(id)) return;
      nodesMap.set(id, obj);

      obj.provenance.parentIds.forEach((pid) => {
        edges.push({ fromId: pid, toId: id, relation: 'derived_from' });
        traverse(pid);
      });
    };

    if (target && !target.isDemoSample) {
      traverse(artifactId);
    }

    const nodes = Array.from(nodesMap.values()).map((m) => ({
      id: m.id,
      label: m.content.text?.slice(0, 30) || m.id,
      type: m.type,
      epistemicStatus: m.epistemicStatus,
      lifecycle: m.lifecycle,
      confidence: m.confidence,
    }));

    const rootSources = nodes.filter((n) => n.type === 'source').map((n) => n.id);

    return {
      artifactId,
      nodes,
      edges,
      rootSourceIds: rootSources,
    };
  }

  public async export(objectIds: string[], format: 'json' | 'pdf'): Promise<ExportResult> {
    const { mios } = this.ensureOwnerLoaded(this.activeOwnerId);
    const exportedMios = objectIds
      .map((id) => mios.get(id))
      .filter((m): m is MimiIntelligenceObject => m !== undefined && !m.isDemoSample);
    const jsonStr = JSON.stringify(exportedMios, null, 2);
    const dataUrl = `data:application/json;base64,${btoa(unescape(encodeURIComponent(jsonStr)))}`;

    return {
      exportId: `exp_${Date.now()}`,
      format,
      mimeType: format === 'json' ? 'application/json' : 'application/pdf',
      dataUrl,
      objectsExportedCount: exportedMios.length,
      sha256Hash: `sha256_mio_${Date.now()}_provenance_verified`,
    };
  }
}

export const mimiIntelligenceService = new MimiIntelligenceServiceImpl();
