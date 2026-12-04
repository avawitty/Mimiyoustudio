import type {
  ApprovalState,
  EpistemicClaimKind,
  EpistemicOrigin,
  EpistemicTier,
  MimiLedgerKind,
  PublicationVisibility,
  SpineAuthorizationScope,
  SpineLifecycleState,
  TasteEdge,
  TasteEdgeRelation,
  TasteNode,
} from '../types';
import {
  CanonicalEntityType,
  MimiChamberName,
  formatCanonicalRef,
  parseCanonicalRef,
  stripVersionFromRef,
} from './canonicalEntityRef';
import { deriveEpistemicTier, EpistemicApprovalState } from './epistemicContract';

/**
 * Taste Graph as the Semantic Spine (Phase II — P1)
 *
 * Projects lightweight, version-aware canonical references across BOTH the Knowledge Ledger
 * and Edition Ledger without duplicating chamber domain bodies. Connects all 9 Mimi chambers:
 *   1. Aesthetic Dossier
 *   2. Tailor
 *   3. Idiolect
 *   4. Scry & Validated Inquiries
 *   5. Pocket & Specimens
 *   6. Wardrobe & The Edit
 *   7. Studio & Editorial Revisions
 *   8. Continuum
 *   9. Concordance
 */

export interface SemanticSpineNode {
  canonicalRef: string;
  baseRef: string;
  ownerId: string;
  ledger: MimiLedgerKind;
  chamber: MimiChamberName;
  entityType: CanonicalEntityType;
  entityId: string;
  version?: string;
  label: string;
  epistemicOrigin: EpistemicOrigin;
  claimKind: EpistemicClaimKind;
  approvalState: EpistemicApprovalState;
  epistemicTier: EpistemicTier;
  visibility: PublicationVisibility;
  authorizationScope: SpineAuthorizationScope;
  lifecycleState: SpineLifecycleState;
  tags: string[];
  updatedAt: number;
}

export interface SemanticSpineEdge {
  id: string;
  ownerId: string;
  sourceRef: string;
  targetRef: string;
  sourceVersion?: string;
  targetVersion?: string;
  relation: TasteEdgeRelation | 'informed_by' | 'ratified_for' | 'continues_from' | 'cites' | 'governs';
  provenance: {
    epistemicOrigin: EpistemicOrigin;
    claimKind: EpistemicClaimKind;
    approvalState: EpistemicApprovalState;
    epistemicTier: EpistemicTier;
    ratificationReceiptId?: string;
    rationale?: string;
  };
  visibility: PublicationVisibility;
  authorizationScope: SpineAuthorizationScope;
  lifecycleState: SpineLifecycleState;
  weight: number;
}

export interface CrossLedgerSemanticSpine {
  ownerId: string;
  builtAt: number;
  nodes: SemanticSpineNode[];
  edges: SemanticSpineEdge[];
  connectedChambers: MimiChamberName[];
}

export interface CrossLedgerChamberSnapshot {
  ownerId: string;
  dossiers?: Array<{
    id: string;
    version?: number | string;
    label: string;
    visibility?: PublicationVisibility;
    updatedAt?: number;
  }>;
  tailorDirectives?: Array<{
    id: string;
    label: string;
    ratified?: boolean;
    epistemicOrigin?: EpistemicOrigin;
    version?: string;
    updatedAt?: number;
  }>;
  idiolectTerms?: Array<{
    id: string;
    term: string;
    epistemicOrigin?: EpistemicOrigin;
    ratified?: boolean;
    updatedAt?: number;
  }>;
  inquiries?: Array<{
    id: string;
    title: string;
    stage?: string;
    linkedZineIds?: string[];
    receiptIds?: string[];
    version?: number | string;
    updatedAt?: number;
  }>;
  pocketItems?: Array<{
    id: string;
    title: string;
    kind?: 'pocket_item' | 'specimen';
    visibility?: PublicationVisibility;
    authorizationScope?: SpineAuthorizationScope;
    updatedAt?: number;
  }>;
  wardrobeGarments?: Array<{
    id: string;
    label: string;
    visibility?: PublicationVisibility;
    authorizationScope?: SpineAuthorizationScope;
    updatedAt?: number;
  }>;
  editReports?: Array<{
    id: string;
    title: string;
    garmentIds?: string[];
    visibility?: PublicationVisibility;
    authorizationScope?: SpineAuthorizationScope;
    updatedAt?: number;
  }>;
  studioIssues?: Array<{
    id: string;
    title: string;
    revisionNumber?: number;
    parentIssueId?: string;
    inquiryId?: string;
    concordanceRefs?: string[];
    visibility?: PublicationVisibility;
    lifecycleState?: SpineLifecycleState;
    updatedAt?: number;
  }>;
  continuumThreads?: Array<{
    id: string;
    title: string;
    issueIds: string[];
    inquiryId?: string;
    updatedAt?: number;
  }>;
  concordanceEntries?: Array<{
    id: string;
    label: string;
    sourceRef?: string;
    publicationPermission?: boolean;
    visibility?: PublicationVisibility;
    updatedAt?: number;
  }>;
  persistedNodes?: TasteNode[];
  persistedEdges?: TasteEdge[];
}

function normalizeApproval(state?: ApprovalState | EpistemicApprovalState): EpistemicApprovalState {
  if (state === 'approved' || state === 'applied' || state === 'rejected' || state === 'archived') {
    return state;
  }
  return 'proposed';
}

export function buildCrossLedgerSemanticSpine(
  snapshot: CrossLedgerChamberSnapshot
): CrossLedgerSemanticSpine {
  const now = Date.now();
  const nodeMap = new Map<string, SemanticSpineNode>();
  const edgeMap = new Map<string, SemanticSpineEdge>();

  const registerNode = (node: SemanticSpineNode) => {
    nodeMap.set(node.baseRef, node);
  };

  const registerEdge = (edge: SemanticSpineEdge) => {
    edgeMap.set(edge.id, edge);
  };

  // 1. Aesthetic Dossier (Knowledge Ledger)
  for (const d of snapshot.dossiers || []) {
    const version = d.version !== undefined ? String(d.version) : '1';
    const canonicalRef = formatCanonicalRef({ entityType: 'dossier', id: d.id, version });
    const baseRef = stripVersionFromRef(canonicalRef);
    registerNode({
      canonicalRef,
      baseRef,
      ownerId: snapshot.ownerId,
      ledger: 'knowledge',
      chamber: 'dossier',
      entityType: 'dossier',
      entityId: d.id,
      version,
      label: d.label,
      epistemicOrigin: 'user_declared',
      claimKind: 'aesthetic_preference',
      approvalState: 'approved',
      epistemicTier: 'user_ratified',
      visibility: d.visibility || 'private',
      authorizationScope: d.visibility === 'public' ? 'public_aperture' : 'studio_context',
      lifecycleState: 'active',
      tags: ['dossier', 'identity'],
      updatedAt: d.updatedAt || now,
    });
  }

  // 2. Tailor Directives (Knowledge Ledger)
  for (const t of snapshot.tailorDirectives || []) {
    const canonicalRef = formatCanonicalRef({
      entityType: 'tailor_directive',
      id: t.id,
      version: t.version,
    });
    const baseRef = stripVersionFromRef(canonicalRef);
    const origin: EpistemicOrigin = t.epistemicOrigin || 'user_declared';
    const approval: EpistemicApprovalState = t.ratified === false ? 'proposed' : 'approved';
    registerNode({
      canonicalRef,
      baseRef,
      ownerId: snapshot.ownerId,
      ledger: 'knowledge',
      chamber: 'tailor',
      entityType: 'tailor_directive',
      entityId: t.id,
      version: t.version,
      label: t.label,
      epistemicOrigin: origin,
      claimKind: 'aesthetic_preference',
      approvalState: approval,
      epistemicTier: deriveEpistemicTier(origin, approval),
      visibility: 'private',
      authorizationScope: approval === 'approved' ? 'studio_context' : 'owner_only',
      lifecycleState: 'active',
      tags: ['tailor', 'directive'],
      updatedAt: t.updatedAt || now,
    });
  }

  // 3. Idiolect Terms (Knowledge Ledger)
  for (const term of snapshot.idiolectTerms || []) {
    const canonicalRef = formatCanonicalRef({ entityType: 'idiolect_term', id: term.id });
    const baseRef = stripVersionFromRef(canonicalRef);
    const origin: EpistemicOrigin = term.epistemicOrigin || 'user_declared';
    const approval: EpistemicApprovalState = term.ratified === false ? 'proposed' : 'approved';
    registerNode({
      canonicalRef,
      baseRef,
      ownerId: snapshot.ownerId,
      ledger: 'knowledge',
      chamber: 'idiolect',
      entityType: 'idiolect_term',
      entityId: term.id,
      label: term.term,
      epistemicOrigin: origin,
      claimKind: 'aesthetic_preference',
      approvalState: approval,
      epistemicTier: deriveEpistemicTier(origin, approval),
      visibility: 'private',
      authorizationScope: approval === 'approved' ? 'studio_context' : 'owner_only',
      lifecycleState: 'active',
      tags: ['idiolect', 'lexicon'],
      updatedAt: term.updatedAt || now,
    });
  }

  // 4. Scry & Validated Inquiries (Knowledge Ledger)
  for (const inq of snapshot.inquiries || []) {
    const version = inq.version !== undefined ? String(inq.version) : undefined;
    const canonicalRef = formatCanonicalRef({ entityType: 'inquiry', id: inq.id, version });
    const baseRef = stripVersionFromRef(canonicalRef);
    const approval: EpistemicApprovalState =
      inq.stage === 'validated' || inq.stage === 'approved' ? 'approved' : 'proposed';
    registerNode({
      canonicalRef,
      baseRef,
      ownerId: snapshot.ownerId,
      ledger: 'knowledge',
      chamber: 'scry',
      entityType: 'inquiry',
      entityId: inq.id,
      version,
      label: inq.title,
      epistemicOrigin: 'retrieved_evidence',
      claimKind: 'subjective_interpretation',
      approvalState: approval,
      epistemicTier: deriveEpistemicTier('retrieved_evidence', approval),
      visibility: 'private',
      authorizationScope: 'studio_context',
      lifecycleState: 'active',
      tags: ['scry', 'inquiry'],
      updatedAt: inq.updatedAt || now,
    });

    for (const receiptId of inq.receiptIds || []) {
      const receiptRef = formatCanonicalRef({ entityType: 'scry_receipt', id: receiptId });
      registerNode({
        canonicalRef: receiptRef,
        baseRef: receiptRef,
        ownerId: snapshot.ownerId,
        ledger: 'knowledge',
        chamber: 'scry',
        entityType: 'scry_receipt',
        entityId: receiptId,
        label: `Scry Receipt ${receiptId}`,
        epistemicOrigin: 'retrieved_evidence',
        claimKind: 'verifiable_evidence',
        approvalState: 'approved',
        epistemicTier: 'user_ratified',
        visibility: 'private',
        authorizationScope: 'studio_context',
        lifecycleState: 'active',
        tags: ['scry', 'evidence'],
        updatedAt: inq.updatedAt || now,
      });
      registerEdge({
        id: `edge_${inq.id}_receipt_${receiptId}`,
        ownerId: snapshot.ownerId,
        sourceRef: canonicalRef,
        targetRef: receiptRef,
        sourceVersion: version,
        relation: 'cites',
        provenance: {
          epistemicOrigin: 'retrieved_evidence',
          claimKind: 'verifiable_evidence',
          approvalState: 'approved',
          epistemicTier: 'user_ratified',
        },
        visibility: 'private',
        authorizationScope: 'studio_context',
        lifecycleState: 'active',
        weight: 0.9,
      });
    }
  }

  // 5. Pocket & Specimens (Knowledge Ledger)
  for (const item of snapshot.pocketItems || []) {
    const entityType: CanonicalEntityType = item.kind === 'specimen' ? 'specimen' : 'pocket_item';
    const canonicalRef = formatCanonicalRef({ entityType, id: item.id });
    registerNode({
      canonicalRef,
      baseRef: canonicalRef,
      ownerId: snapshot.ownerId,
      ledger: 'knowledge',
      chamber: 'pocket',
      entityType,
      entityId: item.id,
      label: item.title,
      epistemicOrigin: 'user_declared',
      claimKind: 'aesthetic_preference',
      approvalState: 'approved',
      epistemicTier: 'user_ratified',
      visibility: item.visibility || 'private',
      authorizationScope: item.authorizationScope || 'studio_context',
      lifecycleState: 'active',
      tags: ['pocket', entityType],
      updatedAt: item.updatedAt || now,
    });
  }

  // 6. Wardrobe & The Edit (Knowledge Ledger)
  for (const g of snapshot.wardrobeGarments || []) {
    const canonicalRef = formatCanonicalRef({ entityType: 'garment', id: g.id });
    registerNode({
      canonicalRef,
      baseRef: canonicalRef,
      ownerId: snapshot.ownerId,
      ledger: 'knowledge',
      chamber: 'wardrobe',
      entityType: 'garment',
      entityId: g.id,
      label: g.label,
      epistemicOrigin: 'user_declared',
      claimKind: 'aesthetic_preference',
      approvalState: 'approved',
      epistemicTier: 'user_ratified',
      visibility: g.visibility || 'private',
      authorizationScope: g.authorizationScope || 'owner_only',
      lifecycleState: 'active',
      tags: ['wardrobe', 'garment'],
      updatedAt: g.updatedAt || now,
    });
  }

  for (const r of snapshot.editReports || []) {
    const canonicalRef = formatCanonicalRef({ entityType: 'edit_report', id: r.id });
    registerNode({
      canonicalRef,
      baseRef: canonicalRef,
      ownerId: snapshot.ownerId,
      ledger: 'knowledge',
      chamber: 'wardrobe',
      entityType: 'edit_report',
      entityId: r.id,
      label: r.title,
      epistemicOrigin: 'model_generated',
      claimKind: 'subjective_interpretation',
      approvalState: 'approved',
      epistemicTier: 'user_ratified',
      visibility: r.visibility || 'private',
      authorizationScope: r.authorizationScope || 'studio_context',
      lifecycleState: 'active',
      tags: ['edit', 'wardrobe'],
      updatedAt: r.updatedAt || now,
    });
    for (const gid of r.garmentIds || []) {
      const gRef = formatCanonicalRef({ entityType: 'garment', id: gid });
      registerEdge({
        id: `edge_edit_${r.id}_garment_${gid}`,
        ownerId: snapshot.ownerId,
        sourceRef: canonicalRef,
        targetRef: gRef,
        relation: 'derived_from',
        provenance: {
          epistemicOrigin: 'retrieved_evidence',
          claimKind: 'factual_claim',
          approvalState: 'approved',
          epistemicTier: 'user_ratified',
        },
        visibility: r.visibility || 'private',
        authorizationScope: r.authorizationScope || 'studio_context',
        lifecycleState: 'active',
        weight: 0.85,
      });
    }
  }

  // 7. Studio & Editorial Revisions (Edition Ledger)
  for (const z of snapshot.studioIssues || []) {
    const version = z.revisionNumber !== undefined ? String(z.revisionNumber) : '1';
    const canonicalRef = formatCanonicalRef({ entityType: 'zine', id: z.id, version });
    const baseRef = stripVersionFromRef(canonicalRef);
    const scope: SpineAuthorizationScope =
      z.visibility === 'public' ? 'public_aperture' : 'studio_context';
    registerNode({
      canonicalRef,
      baseRef,
      ownerId: snapshot.ownerId,
      ledger: 'edition',
      chamber: 'studio',
      entityType: 'zine',
      entityId: z.id,
      version,
      label: z.title,
      epistemicOrigin: 'model_generated',
      claimKind: 'subjective_interpretation',
      approvalState: 'approved',
      epistemicTier: 'user_ratified',
      visibility: z.visibility || 'private',
      authorizationScope: scope,
      lifecycleState: z.lifecycleState || 'active',
      tags: ['studio', 'zine'],
      updatedAt: z.updatedAt || now,
    });

    if (z.parentIssueId) {
      const parentRef = formatCanonicalRef({ entityType: 'zine', id: z.parentIssueId });
      registerEdge({
        id: `edge_continuum_${z.id}_from_${z.parentIssueId}`,
        ownerId: snapshot.ownerId,
        sourceRef: canonicalRef,
        targetRef: parentRef,
        sourceVersion: version,
        relation: 'continues_from',
        provenance: {
          epistemicOrigin: 'user_declared',
          claimKind: 'factual_claim',
          approvalState: 'approved',
          epistemicTier: 'user_ratified',
        },
        visibility: z.visibility || 'private',
        authorizationScope: scope,
        lifecycleState: 'active',
        weight: 1.0,
      });
    }

    if (z.inquiryId) {
      const inqRef = formatCanonicalRef({ entityType: 'inquiry', id: z.inquiryId });
      registerEdge({
        id: `edge_zine_${z.id}_inquiry_${z.inquiryId}`,
        ownerId: snapshot.ownerId,
        sourceRef: canonicalRef,
        targetRef: inqRef,
        sourceVersion: version,
        relation: 'informed_by',
        provenance: {
          epistemicOrigin: 'user_declared',
          claimKind: 'factual_claim',
          approvalState: 'approved',
          epistemicTier: 'user_ratified',
        },
        visibility: 'private',
        authorizationScope: 'studio_context',
        lifecycleState: 'active',
        weight: 0.95,
      });
    }
  }

  // 8. Continuum Threads (Edition Ledger)
  for (const thread of snapshot.continuumThreads || []) {
    const canonicalRef = formatCanonicalRef({ entityType: 'continuum_thread', id: thread.id });
    registerNode({
      canonicalRef,
      baseRef: canonicalRef,
      ownerId: snapshot.ownerId,
      ledger: 'edition',
      chamber: 'continuum',
      entityType: 'continuum_thread',
      entityId: thread.id,
      label: thread.title,
      epistemicOrigin: 'user_declared',
      claimKind: 'factual_claim',
      approvalState: 'approved',
      epistemicTier: 'user_ratified',
      visibility: 'private',
      authorizationScope: 'studio_context',
      lifecycleState: 'active',
      tags: ['continuum', 'lineage'],
      updatedAt: thread.updatedAt || now,
    });
    for (const issueId of thread.issueIds) {
      const issueRef = formatCanonicalRef({ entityType: 'zine', id: issueId });
      registerEdge({
        id: `edge_thread_${thread.id}_issue_${issueId}`,
        ownerId: snapshot.ownerId,
        sourceRef: canonicalRef,
        targetRef: issueRef,
        relation: 'anchors',
        provenance: {
          epistemicOrigin: 'user_declared',
          claimKind: 'factual_claim',
          approvalState: 'approved',
          epistemicTier: 'user_ratified',
        },
        visibility: 'private',
        authorizationScope: 'studio_context',
        lifecycleState: 'active',
        weight: 0.85,
      });
    }
  }

  // 9. Concordance Entries (Knowledge Ledger bridge)
  for (const entry of snapshot.concordanceEntries || []) {
    const canonicalRef = formatCanonicalRef({ entityType: 'concordance_entry', id: entry.id });
    const scope: SpineAuthorizationScope = entry.publicationPermission
      ? 'concordance_granted'
      : 'owner_only';
    registerNode({
      canonicalRef,
      baseRef: canonicalRef,
      ownerId: snapshot.ownerId,
      ledger: 'knowledge',
      chamber: 'concordance',
      entityType: 'concordance_entry',
      entityId: entry.id,
      label: entry.label,
      epistemicOrigin: 'user_declared',
      claimKind: 'aesthetic_preference',
      approvalState: 'approved',
      epistemicTier: 'user_ratified',
      visibility: entry.visibility || 'private',
      authorizationScope: scope,
      lifecycleState: 'active',
      tags: ['concordance'],
      updatedAt: entry.updatedAt || now,
    });
    if (entry.sourceRef) {
      const parsedSource = parseCanonicalRef(entry.sourceRef);
      if (parsedSource) {
        registerEdge({
          id: `edge_concordance_${entry.id}_${parsedSource.id}`,
          ownerId: snapshot.ownerId,
          sourceRef: canonicalRef,
          targetRef: parsedSource.canonical,
          targetVersion: parsedSource.version,
          relation: 'resonates_with',
          provenance: {
            epistemicOrigin: 'user_declared',
            claimKind: 'aesthetic_preference',
            approvalState: 'approved',
            epistemicTier: 'user_ratified',
          },
          visibility: entry.visibility || 'private',
          authorizationScope: scope,
          lifecycleState: 'active',
          weight: 0.9,
        });
      }
    }
  }

  // Merge persisted TasteGraph edges (preserving existing persistent graph relationships)
  for (const edge of snapshot.persistedEdges || []) {
    const parsedSource = edge.sourceRef ? parseCanonicalRef(edge.sourceRef) : null;
    const parsedTarget = edge.targetRef ? parseCanonicalRef(edge.targetRef) : null;
    const sourceRef =
      parsedSource?.canonical ||
      formatCanonicalRef({ entityType: 'taste_node', id: edge.sourceNodeId });
    const targetRef =
      parsedTarget?.canonical ||
      formatCanonicalRef({ entityType: 'taste_node', id: edge.targetNodeId });
    const origin: EpistemicOrigin = edge.epistemicOrigin || 'model_generated';
    const approval = normalizeApproval(edge.approvalState);

    registerEdge({
      id: edge.id,
      ownerId: edge.ownerId || snapshot.ownerId,
      sourceRef,
      targetRef,
      sourceVersion: edge.sourceVersion || parsedSource?.version,
      targetVersion: edge.targetVersion || parsedTarget?.version,
      relation: edge.relation,
      provenance: {
        epistemicOrigin: origin,
        claimKind: edge.claimKind || 'subjective_interpretation',
        approvalState: approval,
        epistemicTier: deriveEpistemicTier(origin, approval),
        ratificationReceiptId: edge.ratificationReceiptId,
        rationale: edge.rationale,
      },
      visibility: edge.visibility || 'private',
      authorizationScope: edge.authorizationScope || 'owner_only',
      lifecycleState: edge.lifecycleState || 'active',
      weight: typeof edge.weight === 'number' ? edge.weight : 1,
    });
  }

  const nodes = Array.from(nodeMap.values());
  const edges = Array.from(edgeMap.values());
  const connectedChambers = Array.from(new Set(nodes.map((n) => n.chamber)));

  return {
    ownerId: snapshot.ownerId,
    builtAt: now,
    nodes,
    edges,
    connectedChambers,
  };
}

export interface SemanticSpineQuery {
  callerUid: string;
  allowedScopes: SpineAuthorizationScope[];
  ledger?: MimiLedgerKind;
  chambers?: MimiChamberName[];
  canonicalRef?: string;
  relations?: Array<SemanticSpineEdge['relation']>;
  epistemicOrigins?: EpistemicOrigin[];
  claimKinds?: EpistemicClaimKind[];
  onlyRatified?: boolean;
  includeLifecycleStates?: SpineLifecycleState[];
  excludedRefs?: string[];
  explicitlyAuthorizedRefs?: string[];
}

export interface SemanticSpineQueryResult {
  nodes: SemanticSpineNode[];
  edges: SemanticSpineEdge[];
  excludedByAuthorizationCount: number;
}

/**
 * Queries the cross-ledger semantic spine with strict fail-closed authorization:
 * Semantic relevance NEVER overrides owner isolation, scope boundaries, lifecycle revocation,
 * or user reference exclusions.
 */
export function querySemanticSpine(
  spine: CrossLedgerSemanticSpine,
  query: SemanticSpineQuery
): SemanticSpineQueryResult {
  const allowedScopeSet = new Set<SpineAuthorizationScope>(query.allowedScopes);
  const excludedSet = new Set(
    (query.excludedRefs || [])
      .map((ref) => parseCanonicalRef(ref)?.baseRef || ref)
      .filter(Boolean)
  );
  const explicitSet = new Set(
    (query.explicitlyAuthorizedRefs || [])
      .map((ref) => parseCanonicalRef(ref)?.baseRef || ref)
      .filter(Boolean)
  );
  const allowedLifecycle = new Set<SpineLifecycleState>(
    query.includeLifecycleStates && query.includeLifecycleStates.length > 0
      ? query.includeLifecycleStates
      : ['active']
  );

  let excludedByAuthorizationCount = 0;

  const isNodeAuthorized = (node: SemanticSpineNode): boolean => {
    if (excludedSet.has(node.baseRef) || excludedSet.has(node.canonicalRef)) {
      excludedByAuthorizationCount += 1;
      return false;
    }
    if (!allowedLifecycle.has(node.lifecycleState)) {
      excludedByAuthorizationCount += 1;
      return false;
    }
    const isOwner = query.callerUid === node.ownerId;
    if (!isOwner && node.authorizationScope !== 'public_aperture') {
      excludedByAuthorizationCount += 1;
      return false;
    }
    if (!allowedScopeSet.has(node.authorizationScope) && !explicitSet.has(node.baseRef)) {
      excludedByAuthorizationCount += 1;
      return false;
    }
    return true;
  };

  const targetParsed = query.canonicalRef ? parseCanonicalRef(query.canonicalRef) : null;

  const authorizedNodes = spine.nodes.filter((node) => {
    if (!isNodeAuthorized(node)) return false;
    if (query.ledger && node.ledger !== query.ledger) return false;
    if (query.chambers && query.chambers.length > 0 && !query.chambers.includes(node.chamber)) {
      return false;
    }
    if (targetParsed) {
      if (node.baseRef !== targetParsed.baseRef) return false;
      if (targetParsed.version && node.version && node.version !== targetParsed.version) {
        return false;
      }
    }
    if (
      query.epistemicOrigins &&
      query.epistemicOrigins.length > 0 &&
      !query.epistemicOrigins.includes(node.epistemicOrigin)
    ) {
      return false;
    }
    if (
      query.claimKinds &&
      query.claimKinds.length > 0 &&
      !query.claimKinds.includes(node.claimKind)
    ) {
      return false;
    }
    if (query.onlyRatified && node.epistemicTier !== 'user_ratified') {
      return false;
    }
    return true;
  });

  const authorizedBaseRefSet = new Set(authorizedNodes.map((n) => n.baseRef));

  const authorizedEdges = spine.edges.filter((edge) => {
    const srcBase = parseCanonicalRef(edge.sourceRef)?.baseRef || edge.sourceRef;
    const dstBase = parseCanonicalRef(edge.targetRef)?.baseRef || edge.targetRef;

    if (excludedSet.has(srcBase) || excludedSet.has(dstBase)) {
      excludedByAuthorizationCount += 1;
      return false;
    }
    if (!allowedLifecycle.has(edge.lifecycleState)) {
      excludedByAuthorizationCount += 1;
      return false;
    }
    const isOwner = query.callerUid === edge.ownerId;
    if (!isOwner && edge.authorizationScope !== 'public_aperture') {
      excludedByAuthorizationCount += 1;
      return false;
    }
    if (!allowedScopeSet.has(edge.authorizationScope)) {
      excludedByAuthorizationCount += 1;
      return false;
    }
    if (query.relations && query.relations.length > 0 && !query.relations.includes(edge.relation)) {
      return false;
    }
    if (query.onlyRatified && edge.provenance.epistemicTier !== 'user_ratified') {
      return false;
    }
    if (targetParsed) {
      return srcBase === targetParsed.baseRef || dstBase === targetParsed.baseRef;
    }
    return authorizedBaseRefSet.has(srcBase) || authorizedBaseRefSet.has(dstBase);
  });

  return {
    nodes: authorizedNodes,
    edges: authorizedEdges,
    excludedByAuthorizationCount,
  };
}
