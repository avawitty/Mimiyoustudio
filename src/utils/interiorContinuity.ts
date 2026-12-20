import {
  MaterialReference,
  PocketItem,
  ReferenceBinding,
  ResearchFinding,
  ScryResultOrigin,
  TasteNode,
  WardrobeItem,
} from '../types';
import { EditObject } from './editIntelligenceDesk';

export interface PocketArtifactDescriptor {
  title: string;
  excerpt: string;
  artifactTypeLabel: string;
  originLabel: string;
  provenanceCategory: 'personal' | 'external_reference' | 'generated_interpretation';
  provenanceLabel: string;
  storageStateLabel: string;
  mediaStatusLabel: string;
  hasMedia: boolean;
  permissionNotice: string;
  canReopenEdition: boolean;
  canCirculateEdition: boolean;
}

export interface EditObjectFacetDescriptor {
  canonicalId: string;
  title: string;
  maker: string;
  category: string;
  originLabel: string;
  ownershipLabel: string;
  commercialLabel: string;
  hasCommercialOffer: boolean;
  verificationLabel: string;
  evidenceSummary: string;
  permissionLabel: string;
}

export interface ContinuityEntry {
  id: string;
  originChamber: string;
  canonicalId: string;
  label: string;
  versionLabel?: string;
  operationLabel: string;
  permissionLabel: string;
  kind: 'pocket' | 'edit' | 'wardrobe' | 'scry' | 'reference';
  missing?: boolean;
}

export interface StudioStageDescriptor {
  id: 'worktable' | 'checkpoint' | 'proof';
  index: string;
  label: string;
  description: string;
  status: 'active' | 'ready' | 'upcoming';
}

const OWNERSHIP_LABELS: Record<string, string> = {
  owned: 'Acquired · Owned',
  desired: 'Prospective · Desired',
  wishlist: 'Prospective · Wishlist',
  reference: 'Referential · Study',
  archive_reference: 'Referential · Archive',
  unknown: 'Ownership Unspecified',
};

const SOURCE_ORIGIN_LABELS: Record<string, string> = {
  wardrobe: 'Wardrobe Cabinet',
  pocket: 'The Pocket',
  ascension_pile: 'Ascension Pile',
  cover_material: 'Cover Materials',
  zine: 'Saved Zines',
  touchpoint: 'Touchpoint Slip',
  scry: 'Scry Engine',
  dossier: 'Aesthetic Dossier',
  darkroom: 'The Darkroom',
  external: 'External Reference',
};

export function describePocketArtifact(item: PocketItem): PocketArtifactDescriptor {
  const isAudit =
    item.content.zineArchetype === 'ARCHIVE_AUDIT' || Boolean(item.content.savedReport);
  const isZine =
    !isAudit && (item.type === 'zine_card' || Boolean(item.content.zineId));
  const isMirror =
    item.type === 'omen' ||
    item.type === 'mirror_reading' ||
    Boolean(item.content.omenText || item.content.mirrorReading);
  const isScript = item.type === 'script' || Boolean(item.content.scriptBody);
  const resolvedMediaUrl =
    item.content.imageUrl ||
    item.content.coverImageUrl ||
    item.content.posterImageUrl ||
    '';
  const hasVideo = item.type === 'video' || Boolean(item.content.videoUrl);
  const hasAudio = item.type === 'audio' || Boolean(item.content.audioUrl);
  const hasFile = item.type === 'file' || Boolean(item.content.fileUrl);
  const isImage = !hasVideo && !hasAudio && !hasFile && Boolean(resolvedMediaUrl);
  const noteText = (
    item.content.prompt ||
    item.content.textExcerpt ||
    item.content.metaphor ||
    item.content.scriptBody ||
    item.content.omenText ||
    item.content.mirrorReading?.reflectiveInterpretation ||
    ''
  ).trim();
  const isSalonPin = /salon|dialogue|curatorial salon/i.test(
    `${item.content.zineArchetype || ''} ${item.content.prompt || ''}`
  );

  const title =
    item.content.zineTitle?.trim() ||
    item.content.scriptHeadline?.trim() ||
    item.content.plateHeadline?.trim() ||
    item.content.fileName?.trim() ||
    item.content.mirrorReading?.todaysMotif?.title?.trim() ||
    (noteText ? noteText.slice(0, 72) : '') ||
    (hasVideo
      ? 'Untitled Video Clip'
      : hasAudio
      ? 'Untitled Audio Clip'
      : hasFile
      ? 'Untitled File'
      : item.type === 'image'
      ? 'Untitled Visual Specimen'
      : 'Untitled Pocket Record');

  const excerpt = noteText || item.content.fileName || item.content.plateHeadline || '';

  let artifactTypeLabel = 'Personal Note';
  let originLabel = 'Saved in Pocket';
  let provenanceCategory: PocketArtifactDescriptor['provenanceCategory'] = 'personal';
  let provenanceLabel = 'Personal artifact';

  if (isAudit) {
    artifactTypeLabel = 'Refraction Audit';
    originLabel = 'Pocket Refraction';
    provenanceCategory = 'generated_interpretation';
    provenanceLabel = 'Generated interpretation';
  } else if (isZine) {
    artifactTypeLabel = 'Editorial Edition';
    originLabel = 'The Studio';
    provenanceCategory = 'generated_interpretation';
    provenanceLabel = 'Saved Studio edition';
  } else if (isMirror) {
    artifactTypeLabel = item.type === 'mirror_reading' ? 'Mirror Reading' : 'Symbolic Omen';
    originLabel = 'Obsidian Mirror';
    provenanceCategory = 'generated_interpretation';
    provenanceLabel = 'Generated interpretation';
  } else if (isScript) {
    artifactTypeLabel = 'Script Fragment';
    originLabel = 'The Studio';
    provenanceCategory = 'generated_interpretation';
    provenanceLabel = 'Generated script';
  } else if (hasVideo) {
    artifactTypeLabel = 'Video Clip';
    originLabel = item.source === 'user_upload' ? 'Personal Upload' : 'Saved Video';
    provenanceCategory = 'personal';
    provenanceLabel = 'Personal media upload';
  } else if (hasAudio) {
    artifactTypeLabel = 'Audio Clip';
    originLabel = item.source === 'user_upload' ? 'Personal Upload' : 'Saved Audio';
    provenanceCategory = 'personal';
    provenanceLabel = 'Personal audio upload';
  } else if (hasFile) {
    const ext = item.content.fileName?.includes('.')
      ? item.content.fileName.split('.').pop()!.toUpperCase()
      : '';
    artifactTypeLabel = ext ? `${ext} Document` : 'Document File';
    originLabel = item.source === 'user_upload' ? 'Personal Upload' : 'Saved File';
    provenanceCategory = 'personal';
    provenanceLabel = 'Personal file upload';
  } else if (isSalonPin) {
    artifactTypeLabel = 'Pinned Discovery';
    originLabel = 'Curatorial Salon';
    provenanceCategory = 'personal';
    provenanceLabel = 'Personal pin';
  } else if (item.type === 'image' || isImage) {
    const isExternalUrl =
      /^https?:\/\//i.test(item.content.imageUrl || '') &&
      item.source !== 'user_upload';
    artifactTypeLabel = isExternalUrl ? 'External Visual Reference' : 'Visual Specimen';
    originLabel = isExternalUrl ? 'External Reference' : 'Personal Upload';
    provenanceCategory = isExternalUrl ? 'external_reference' : 'personal';
    provenanceLabel = isExternalUrl ? 'External reference' : 'Personal artifact';
  }

  let mediaStatusLabel = 'Text record (no attached media)';
  const primaryMedia =
    item.content.videoUrl ||
    item.content.audioUrl ||
    item.content.fileUrl ||
    item.content.imageUrl ||
    item.content.coverImageUrl ||
    '';

  if (hasVideo) {
    mediaStatusLabel = item.content.videoUrl
      ? /^https?:\/\//i.test(item.content.videoUrl)
        ? 'Cloud-backed video file'
        : 'Durable video data'
      : 'Missing video file';
  } else if (hasAudio) {
    mediaStatusLabel = item.content.audioUrl
      ? /^https?:\/\//i.test(item.content.audioUrl)
        ? 'Cloud-backed audio file'
        : 'Durable audio data'
      : 'Missing audio file';
  } else if (hasFile) {
    mediaStatusLabel = item.content.fileUrl
      ? /^https?:\/\//i.test(item.content.fileUrl)
        ? 'Cloud-backed document file'
        : 'Durable document file'
      : 'Missing document file';
  } else if (isImage) {
    mediaStatusLabel = /^data:image\//i.test(item.content.imageUrl || '')
      ? 'Durable local image data'
      : 'Cloud / external image reference';
  } else if (item.type === 'image') {
    mediaStatusLabel = 'Missing media file (no substitute artwork)';
  }

  return {
    title,
    excerpt,
    artifactTypeLabel,
    originLabel,
    provenanceCategory,
    provenanceLabel,
    storageStateLabel: 'Synced across account · Private Pocket record',
    mediaStatusLabel,
    hasMedia: Boolean(primaryMedia),
    permissionNotice:
      'Private reference only. Using this artifact in Studio requires explicit selection in the Reference Picker and does not grant publication rights.',
    canReopenEdition: Boolean(isZine && item.content.zineId),
    canCirculateEdition: Boolean(isZine),
  };
}

export type PocketHandoffTarget = 'darkroom' | 'taste_graph' | 'tailor';

export interface PocketObjectHandoff {
  handoffId: string;
  ownerId: string;
  sourcePocketId: string;
  sourceType: PocketItem['type'];
  title: string;
  excerpt: string;
  artifactTypeLabel: string;
  originLabel: string;
  provenanceLabel: string;
  mediaStatusLabel: string;
  hasMedia: boolean;
  imageUrl: string | null;
  anchorIds: string[];
  targetChamber: PocketHandoffTarget;
  stagedAt: number;
  permissionNotice: string;
}

export interface TailorAxisSuggestion {
  axisId: string;
  axisLabel: string;
  rationale: string;
}

export function buildPocketObjectHandoff(
  item: PocketItem,
  targetChamber: PocketHandoffTarget,
  activeOwnerId?: string
): PocketObjectHandoff {
  const desc = describePocketArtifact(item);
  const resolvedOwner = (activeOwnerId || item.userId || 'ghost_user').trim() || 'ghost_user';
  const now = Date.now();
  const rawImageUrl =
    typeof item.content.imageUrl === 'string' && item.content.imageUrl.trim().length > 0
      ? item.content.imageUrl.trim()
      : null;

  return {
    handoffId: `pocket_handoff_${targetChamber}_${item.id}_${now}`,
    ownerId: resolvedOwner,
    sourcePocketId: item.id,
    sourceType: item.type,
    title: desc.title,
    excerpt: desc.excerpt,
    artifactTypeLabel: desc.artifactTypeLabel,
    originLabel: desc.originLabel,
    provenanceLabel: desc.provenanceLabel,
    mediaStatusLabel: desc.mediaStatusLabel,
    hasMedia: Boolean(rawImageUrl),
    imageUrl: rawImageUrl,
    anchorIds: Array.isArray(item.anchorIds) ? [...item.anchorIds] : [],
    targetChamber,
    stagedAt: now,
    permissionNotice: desc.permissionNotice,
  };
}

export function isPocketHandoffValidForOwner(
  handoff: PocketObjectHandoff | null | undefined,
  activeOwnerId: string
): handoff is PocketObjectHandoff {
  if (!handoff) return false;
  const normalizedActive = (activeOwnerId || '').trim();
  const normalizedHandoffOwner = (handoff.ownerId || '').trim();
  if (!normalizedActive || !normalizedHandoffOwner) return false;
  return normalizedActive === normalizedHandoffOwner;
}

export function findMatchingTasteNodeForHandoff(
  nodes: TasteNode[],
  handoff: PocketObjectHandoff
): TasteNode | null {
  if (!Array.isArray(nodes) || nodes.length === 0) return null;

  // 1. Exact linkedEntityId or id match on sourcePocketId
  const exactEntity = nodes.find(
    (node) =>
      node.linkedEntityId === handoff.sourcePocketId ||
      node.id === handoff.sourcePocketId ||
      node.id === `node_pocket_${handoff.sourcePocketId}`
  );
  if (exactEntity) return exactEntity;

  // 2. Match via shared anchorIds
  if (handoff.anchorIds.length > 0) {
    const anchorSet = new Set(handoff.anchorIds);
    const byAnchor = nodes.find(
      (node) =>
        (node.linkedEntityId && anchorSet.has(node.linkedEntityId)) ||
        anchorSet.has(node.id)
    );
    if (byAnchor) return byAnchor;
  }

  // 3. Deterministic normalized label match
  const normTitle = handoff.title.trim().toLowerCase();
  if (normTitle.length >= 3) {
    const exactLabel = nodes.find(
      (node) => node.label.trim().toLowerCase() === normTitle
    );
    if (exactLabel) return exactLabel;

    if (normTitle.length >= 4) {
      const partialLabel = nodes.find((node) => {
        const nodeLabel = node.label.trim().toLowerCase();
        return (
          nodeLabel.length >= 4 &&
          (nodeLabel.includes(normTitle) || normTitle.includes(nodeLabel))
        );
      });
      if (partialLabel) return partialLabel;
    }
  }

  // 4. Deterministic match against provenanceNote or description referencing sourcePocketId
  const byProvenanceId = nodes.find(
    (node) =>
      Boolean(node.provenanceNote?.includes(handoff.sourcePocketId)) ||
      Boolean(node.description?.includes(handoff.sourcePocketId))
  );
  return byProvenanceId || null;
}

export function inferTailorAxisForHandoff(
  handoff: PocketObjectHandoff
): TailorAxisSuggestion {
  const combined = `${handoff.title} ${handoff.excerpt} ${handoff.artifactTypeLabel}`.toLowerCase();

  if (
    handoff.sourceType === 'palette' ||
    /\b(color|palette|swatch|chromatic|hue|pigment|violet|travertine|porcelain|obsidian)\b/i.test(combined) ||
    /#([0-9a-f]{3}|[0-9a-f]{6})\b/i.test(combined)
  ) {
    return {
      axisId: 'tailor-axis-02',
      axisLabel: '02 Chromatics',
      rationale: 'Color or palette cues detected in this Pocket artifact.',
    };
  }

  if (
    handoff.sourceType === 'mirror_reading' ||
    handoff.sourceType === 'omen'
  ) {
    return {
      axisId: 'tailor-axis-06',
      axisLabel: '06 Lineage',
      rationale: 'Symbolic reading or motif best evaluated against cultural lineage.',
    };
  }

  if (handoff.sourceType === 'script' || handoff.sourceType === 'zine_card') {
    return {
      axisId: 'tailor-axis-05',
      axisLabel: '05 Register',
      rationale: 'Editorial script or edition card maps directly to voice and register.',
    };
  }

  if (
    /\b(glass|stone|linen|silk|concrete|wood|metal|chrome|paper|fabric|texture|material|matte|frosted|grain)\b/i.test(combined)
  ) {
    return {
      axisId: 'tailor-axis-03',
      axisLabel: '03 Materiality',
      rationale: 'Material and surface cues detected in this Pocket artifact.',
    };
  }

  if (handoff.hasMedia || handoff.sourceType === 'image') {
    return {
      axisId: 'tailor-axis-01',
      axisLabel: '01 Vocabulary',
      rationale: 'Visual specimen ready to evaluate against your visual vocabulary.',
    };
  }

  return {
    axisId: 'tailor-axis-08',
    axisLabel: '08 Intent',
    rationale: 'Personal note ready to evaluate against your editorial intent.',
  };
}

export function describeEditObjectFacets(obj: EditObject): EditObjectFacetDescriptor {
  const originLabel =
    SOURCE_ORIGIN_LABELS[obj.provenance?.sourceEcosystemKind || ''] ||
    obj.provenance?.collection ||
    'Workspace Source';

  const ownershipLabel =
    OWNERSHIP_LABELS[obj.ownershipStatus] ||
    obj.ownershipStatus.replace(/_/g, ' ');

  const primaryOffer = obj.commerceOffers?.[0];
  const hasCommercialOffer = Boolean(primaryOffer?.merchantUrl);
  const commercialLabel = primaryOffer
    ? `${primaryOffer.merchantName}${primaryOffer.price ? ` · $${primaryOffer.price}` : ''}`
    : 'No outbound merchant link';

  const verificationLabel =
    obj.verificationStatus === 'verified'
      ? 'Verified'
      : obj.verificationStatus === 'partially_verified'
      ? 'Partially verified'
      : 'Unverified';

  const claimsCount = obj.evidenceRecords?.length || 0;
  const evidenceSummary =
    claimsCount === 0
      ? 'No logged evidence claims'
      : `${claimsCount} logged evidence claim${claimsCount === 1 ? '' : 's'}`;

  return {
    canonicalId: obj.id,
    title: obj.title,
    maker: obj.brandOrMaker || 'Unattributed maker',
    category: obj.category || 'Object',
    originLabel,
    ownershipLabel,
    commercialLabel,
    hasCommercialOffer,
    verificationLabel,
    evidenceSummary,
    permissionLabel:
      'Private source dossier · Referencing here does not publish this record.',
  };
}

export function describeStudioContinuity(params: {
  referenceBindings: ReferenceBinding[];
  materialReferences: MaterialReference[];
  missingMaterialReasons?: Array<{ sourceId: string; reason: string }>;
  rawModeActive: boolean;
}): ContinuityEntry[] {
  const entries: ContinuityEntry[] = [];

  for (const binding of params.referenceBindings) {
    const isScry = binding.id.startsWith('bind_scry_');
    const originChamber = isScry
      ? 'Scry Engine'
      : binding.sourceType === 'doll'
      ? 'Doll Cabinet'
      : binding.sourceType === 'treatment'
      ? 'The Darkroom'
      : 'The Pocket';

    const rolesText =
      binding.roles && binding.roles.length > 0
        ? `Referenced (${binding.roles.join(', ')})`
        : 'Referenced';

    entries.push({
      id: binding.id,
      originChamber,
      canonicalId: binding.sourceObjectId,
      label: binding.objectName,
      operationLabel: params.rawModeActive ? 'Paused (Raw Mode)' : rolesText,
      permissionLabel: binding.pocketSource
        ? 'Visual reference for next composition · Not a publication grant'
        : 'Private Studio reference · Not a publication grant',
      kind: isScry ? 'scry' : 'pocket',
    });
  }

  for (const ref of params.materialReferences) {
    const originChamber = ref.sourceType === 'edit' ? 'The Edit' : 'Wardrobe';
    entries.push({
      id: ref.referenceId,
      originChamber,
      canonicalId: ref.sourceId,
      label: ref.displayLabel || ref.aliasToken || ref.sourceId,
      versionLabel: `v${ref.sourceVersion || 1}`,
      operationLabel: `Prepared for composition (${ref.intent.replace(/_/g, ' ')})`,
      permissionLabel: ref.publicationPermission
        ? 'Public citation permitted · Source stays canonical'
        : 'Private reference · Not a publication grant',
      kind: ref.sourceType === 'edit' ? 'edit' : 'wardrobe',
    });
  }

  for (const missing of params.missingMaterialReasons || []) {
    entries.push({
      id: `missing_${missing.sourceId}`,
      originChamber: 'Unresolved Reference',
      canonicalId: missing.sourceId,
      label: missing.sourceId,
      operationLabel: 'Missing canonical record',
      permissionLabel: missing.reason,
      kind: 'reference',
      missing: true,
    });
  }

  return entries;
}

export function getStudioStageDescriptors(params: {
  hasInputOrMedia: boolean;
  isCheckpointOpen: boolean;
  isThinking: boolean;
}): StudioStageDescriptor[] {
  return [
    {
      id: 'worktable',
      index: '01',
      label: 'Worktable',
      description: 'Author premise, bind references & direction',
      status: !params.isCheckpointOpen && !params.isThinking ? 'active' : 'ready',
    },
    {
      id: 'checkpoint',
      index: '02',
      label: 'Editorial Checkpoint',
      description: 'Review scope, proof & reference permissions',
      status: params.isCheckpointOpen
        ? 'active'
        : params.hasInputOrMedia
        ? 'ready'
        : 'upcoming',
    },
    {
      id: 'proof',
      index: '03',
      label: 'Edition Proof',
      description: 'Inspect generated edition in reader',
      status: params.isThinking ? 'active' : 'upcoming',
    },
  ];
}

// ---------------------------------------------------------------------------
// Vertical Slice II — Folio Adapters (Aesthetic Dossier & Tailor)
// ---------------------------------------------------------------------------

export type DossierTabId =
  | 'bento'
  | 'audit'
  | 'formal'
  | 'atmospheric'
  | 'cultural'
  | 'symbolic'
  | 'dialectics'
  | 'boundaries'
  | 'provenance'
  | 'idiolect'
  | 'jsonld'
  | 'lexicon'
  | 'slips';

export interface DossierFolioChapter {
  index: string;
  role: string;
  summary: string;
  primaryTab: DossierTabId;
  relatedTabs: DossierTabId[];
}

export const DOSSIER_FOLIO_CHAPTERS: readonly DossierFolioChapter[] = [
  {
    index: '01',
    role: 'Signature',
    summary: 'Living thesis, compiled 6-dimension signature & overview',
    primaryTab: 'bento',
    relatedTabs: ['bento'],
  },
  {
    index: '02',
    role: 'Aesthetic Grammar',
    summary: 'Formal structure, atmospheric coordinates & explicit boundaries',
    primaryTab: 'formal',
    relatedTabs: ['formal', 'atmospheric', 'boundaries'],
  },
  {
    index: '03',
    role: 'Linguistic Signature',
    summary: 'Idiolect corpus, cadence observations & unratified lexicon',
    primaryTab: 'idiolect',
    relatedTabs: ['idiolect', 'lexicon'],
  },
  {
    index: '04',
    role: 'Idiomatic & Dialectical Synthesis',
    summary: 'Creative tensions, balance axes & recurring symbolic motifs',
    primaryTab: 'dialectics',
    relatedTabs: ['dialectics', 'symbolic'],
  },
  {
    index: '05',
    role: 'Cultural Lineage',
    summary: 'Named makers, eras & aesthetic ancestry',
    primaryTab: 'cultural',
    relatedTabs: ['cultural'],
  },
  {
    index: '06',
    role: 'Emergent Inferences',
    summary: 'Evidence coverage audit & unresolved stylistic drift alerts',
    primaryTab: 'audit',
    relatedTabs: ['audit'],
  },
  {
    index: '07',
    role: 'Provenance & Versions',
    summary: 'Cross-chamber anchors, saved semiotic slips, directives & JSON-LD graph',
    primaryTab: 'provenance',
    relatedTabs: ['provenance', 'jsonld', 'slips'],
  },
] as const;

export interface DossierEpistemicSummary {
  storageLabel: string;
  approvedSignals: number;
  proposedSignals: number;
  excludedSignals: number;
  authoredBoundaries: number;
  snapshotCount: number;
  permissionNotice: string;
}

export function describeDossierEpistemicSummary(params: {
  approvedSignals: number;
  proposedSignals: number;
  excludedSignals: number;
  authoredBoundaries: number;
  snapshotCount: number;
  isSignedInCloudAccount: boolean;
}): DossierEpistemicSummary {
  return {
    storageLabel: params.isSignedInCloudAccount
      ? 'Saved on this device · Reconciled from local workspace records'
      : 'Saved on this device · Guest workspace (not cloud synced)',
    approvedSignals: params.approvedSignals,
    proposedSignals: params.proposedSignals,
    excludedSignals: params.excludedSignals,
    authoredBoundaries: params.authoredBoundaries,
    snapshotCount: params.snapshotCount,
    permissionNotice:
      'Approving or excluding signals informs private Studio compilation only and never grants public publication rights.',
  };
}

export interface TailorProofLifecycleDescriptor {
  stateKind: 'draft' | 'historical_review' | 'anchored' | 'approved';
  badgeLabel: string;
  detailLabel: string;
  downstreamScopeLabel: string;
  previewKind: 'illustrative_deterministic' | 'generated_plate';
  previewLabel: string;
  previewNotice: string;
}

export function describeTailorProofLifecycle(params: {
  effectiveProofState: 'draft' | 'anchored' | 'approved';
  activeProofCode: string | null;
  loadedHistoricalProofCode: string | null;
  manifestationUrl: string;
}): TailorProofLifecycleDescriptor {
  const isSvgIllustrative =
    !params.manifestationUrl ||
    params.manifestationUrl.startsWith('data:image/svg+xml');

  const previewKind = isSvgIllustrative
    ? 'illustrative_deterministic'
    : 'generated_plate';

  const previewLabel = isSvgIllustrative
    ? 'Illustrative preview · Deterministic local study'
    : 'Generated plate · Local preview';

  const previewNotice = isSvgIllustrative
    ? 'Deterministic local styling preview — not a prediction of an actual AI response. Local previews never alter approved Studio settings.'
    : 'Local visual plate preview. Regenerating or editing here does not update approved Studio calibration until you explicitly approve a proof.';

  if (params.loadedHistoricalProofCode && params.effectiveProofState === 'draft') {
    return {
      stateKind: 'historical_review',
      badgeLabel: `Historical ${params.loadedHistoricalProofCode} · Loaded as Draft`,
      detailLabel:
        'Restored for inspection only — history is never silently re-approved.',
      downstreamScopeLabel:
        'Not active in Studio until explicitly re-approved.',
      previewKind,
      previewLabel,
      previewNotice,
    };
  }

  if (params.effectiveProofState === 'approved') {
    return {
      stateKind: 'approved',
      badgeLabel: `${params.activeProofCode || 'P/01'} Approved · Active for Studio`,
      detailLabel:
        'Editing any calibration control forks a new draft and invalidates this approval.',
      downstreamScopeLabel:
        'Guides private Studio generation only (not a publication grant).',
      previewKind,
      previewLabel,
      previewNotice,
    };
  }

  if (params.effectiveProofState === 'anchored') {
    return {
      stateKind: 'anchored',
      badgeLabel: `${params.activeProofCode || 'P/01'} Anchored · Awaiting Approval`,
      detailLabel:
        'Immutable snapshot recorded in Proof Archive; explicit approval is required before Studio uses it.',
      downstreamScopeLabel:
        'Not active in Studio until approved.',
      previewKind,
      previewLabel,
      previewNotice,
    };
  }

  return {
    stateKind: 'draft',
    badgeLabel: 'Draft · Editable Working Calibration',
    detailLabel:
      'Working changes stay private in draft until anchored or explicitly approved.',
    downstreamScopeLabel:
      'Studio continues using the last approved proof (if any) until this draft is approved.',
    previewKind,
    previewLabel,
    previewNotice,
  };
}

// ---------------------------------------------------------------------------
// Vertical Slice III — Observatory Adapters (Scry Engine & Taste Graph)
// ---------------------------------------------------------------------------

export type ScryEvidenceOriginKind =
  | 'external_grounded'
  | 'own_archive'
  | 'shadow_memory'
  | 'deterministic_fallback'
  | 'generated_synthesis';

export interface ScryFindingEvidenceDescriptor {
  originKind: ScryEvidenceOriginKind;
  retrievalMethodLabel: string;
  evidenceStatusLabel: string;
  evidencePanelTitle: string;
  approvalStateKind: 'approved' | 'proposed' | 'rejected';
  approvalStateLabel: string;
  relationshipExplanation: string;
  hasDocumentedRelationship: boolean;
  similarityNotice: string;
  bindActionLabel: string;
}

export function describeScryFindingEvidence(
  finding: ResearchFinding,
  activeOrigin?: ScryResultOrigin | null
): ScryFindingEvidenceDescriptor {
  const sourceChamberLower = (finding.sourceChamber || '').toLowerCase();
  const sourceTitleLower = (finding.sourceTitle || '').toLowerCase();
  const isLocalUri = !finding.sourceUri || finding.sourceUri.startsWith('#');

  let originKind: ScryEvidenceOriginKind = 'generated_synthesis';
  let retrievalMethodLabel = 'Generated interpretation · Model synthesis';
  let evidenceStatusLabel = 'Unverified synthesis · Requires review';
  let evidencePanelTitle = 'Retrieved Notes (Unverified Synthesis)';

  if (finding.grounded || activeOrigin === 'live_grounded') {
    originKind = 'external_grounded';
    retrievalMethodLabel = 'External retrieval · Grounded web source';
    evidenceStatusLabel = 'Externally grounded source';
    evidencePanelTitle = 'Grounded External Evidence';
  } else if (
    activeOrigin === 'shadow_memory' ||
    finding.mode === 'Shadow Memory' ||
    sourceChamberLower.includes('shadow')
  ) {
    originKind = 'shadow_memory';
    retrievalMethodLabel = 'Local archive · Shadow Memory recall';
    evidenceStatusLabel = 'Local archive match';
    evidencePanelTitle = 'Retrieved Shadow Memory Excerpt';
  } else if (
    activeOrigin === 'own_archive' ||
    /pocket|zine|wardrobe|edit|anchor|archive|own/i.test(sourceChamberLower) ||
    (isLocalUri && /pocket|zine|archive|own/i.test(sourceTitleLower))
  ) {
    originKind = 'own_archive';
    retrievalMethodLabel = 'Local archive match · Personal workspace';
    evidenceStatusLabel = 'Local archive match';
    evidencePanelTitle = 'Retrieved Archive Excerpt';
  } else if (
    activeOrigin === 'local_fallback' ||
    /deterministic|local|fallback|offline/i.test(sourceTitleLower)
  ) {
    originKind = 'deterministic_fallback';
    retrievalMethodLabel = 'Deterministic classification · Local index';
    evidenceStatusLabel = 'Deterministic local match · Not verified research';
    evidencePanelTitle = 'Local Index Classification (Not Verified Research)';
  }

  const approvalStateKind: ScryFindingEvidenceDescriptor['approvalStateKind'] =
    finding.approvalState === 'approved'
      ? 'approved'
      : finding.approvalState === 'rejected'
      ? 'rejected'
      : 'proposed';

  const approvalStateLabel =
    approvalStateKind === 'approved'
      ? 'Approved · In Taste Graph'
      : approvalStateKind === 'rejected'
      ? 'Excluded · Dismissed'
      : 'Proposed · Unapproved';

  const documentedReason = (
    finding.relevanceSummary ||
    finding.whyItConnects ||
    ''
  ).trim();
  const hasDocumentedRelationship = documentedReason.length > 0;
  const relationshipExplanation = hasDocumentedRelationship
    ? documentedReason
    : 'Relationship basis not documented — ranked by local similarity signal only.';

  return {
    originKind,
    retrievalMethodLabel,
    evidenceStatusLabel,
    evidencePanelTitle,
    approvalStateKind,
    approvalStateLabel,
    relationshipExplanation,
    hasDocumentedRelationship,
    similarityNotice:
      'Vector similarity score — ranking heuristic only, not verified research.',
    bindActionLabel:
      approvalStateKind === 'approved' ? 'Bind #Tag' : 'Approve & Bind #Tag',
  };
}

export interface TasteGraphNodeDescriptor {
  approvalKind: 'approved' | 'proposed' | 'excluded';
  approvalBadgeLabel: string;
  ledgerStatusLabel: string;
  downstreamEffectLabel: string;
  persistenceLabel: string;
  evidenceSummary: string;
}

export function describeTasteGraphNodeSummary(params: {
  node: TasteNode;
  connectedEdgeCount: number;
  isSignedInCloudAccount: boolean;
}): TasteGraphNodeDescriptor {
  const isExcluded =
    params.node.nodeType === 'rejected_characteristic' ||
    params.node.approvalState === 'rejected';
  const isApproved =
    !isExcluded &&
    (params.node.approvalState === 'approved' ||
      params.node.approvalState === 'applied');

  const approvalKind: TasteGraphNodeDescriptor['approvalKind'] = isExcluded
    ? 'excluded'
    : isApproved
    ? 'approved'
    : 'proposed';

  const approvalBadgeLabel =
    approvalKind === 'excluded'
      ? 'Excluded · Not-Me Boundary'
      : approvalKind === 'approved'
      ? 'Approved · Active Signal'
      : 'Proposed · Awaiting Review';

  const ledgerStatusLabel =
    approvalKind === 'excluded'
      ? 'Excluded'
      : approvalKind === 'approved'
      ? 'Approved'
      : 'Proposed';

  const downstreamEffectLabel =
    approvalKind === 'excluded'
      ? 'Quarantined boundary — never used as a positive Studio generation influence.'
      : approvalKind === 'approved'
      ? 'Active private signal for Studio & Tailor context — never grants publication rights.'
      : 'Unapproved inference — never steers Studio generation until you explicitly approve it.';

  const persistenceLabel = params.isSignedInCloudAccount
    ? 'Saved on this device · Reconciled from local account workspace records'
    : 'Saved on this device · Guest workspace graph (not cloud synced)';

  const provenanceText = (params.node.provenanceNote || '').trim();
  const evidenceSummary = `${
    provenanceText || 'Origin not documented'
  } · ${params.connectedEdgeCount} typed relationship${
    params.connectedEdgeCount === 1 ? '' : 's'
  }`;

  return {
    approvalKind,
    approvalBadgeLabel,
    ledgerStatusLabel,
    downstreamEffectLabel,
    persistenceLabel,
    evidenceSummary,
  };
}

// =============================================================================
// VERTICAL SLICE IV: REFLECTION & CREATIVE INSTRUMENTS
// (Obsidian Mirror -> The Darkroom -> Curatorial Salon)
// =============================================================================

export type ObsidianMirrorModeId =
  | 'obsidian-reading'
  | 'cosmic-reading'
  | 'site-graph'
  | 'semantic-inventory';

export interface ObsidianMirrorModeDescriptor {
  mode: ObsidianMirrorModeId;
  organizationalLabel: 'Reflection' | 'Celestial' | 'Structural' | 'Semantic';
  headerSubtitle: string;
  epistemicBadge: string;
  epistemicBoundary: string;
  privacyBoundary: string;
  usesAiOnLoad: false;
  historyLabel: string;
}

export function describeObsidianMirrorMode(params: {
  mode: ObsidianMirrorModeId;
  cachedReadingCount: number;
  hasPersonalCosmic: boolean;
  hideCosmicOnShare?: boolean;
}): ObsidianMirrorModeDescriptor {
  const historyLabel =
    params.cachedReadingCount > 0
      ? `${params.cachedReadingCount} cached local reading${params.cachedReadingCount === 1 ? '' : 's'} available without AI`
      : 'No cached local readings on this device yet';

  switch (params.mode) {
    case 'obsidian-reading':
      return {
        mode: 'obsidian-reading',
        organizationalLabel: 'Reflection',
        headerSubtitle: 'REFLECTION · OPT-IN SYMBOLIC READING',
        epistemicBadge: 'Symbolic Reflection · Non-Diagnostic · Opt-In AI',
        epistemicBoundary:
          'Contemplative readings are symbolic interpretations generated only when you invoke them—never objective facts or psychological diagnoses.',
        privacyBoundary:
          'Private to this workspace. Navigating, saving to Pocket, or proposing to Lexicon never publishes a reading.',
        usesAiOnLoad: false,
        historyLabel,
      };
    case 'cosmic-reading':
      return {
        mode: 'cosmic-reading',
        organizationalLabel: 'Celestial',
        headerSubtitle: 'CELESTIAL · SKY TRANSIT & NATAL MOTIF',
        epistemicBadge: 'Deterministic Sky & Natal Motif · Symbolic Only',
        epistemicBoundary:
          params.hasPersonalCosmic
            ? 'Computed locally from your saved Sun, Moon, and Rising signs alongside current sky phase—symbolic framing, not prediction.'
            : 'Computed locally from current sky transit—set your Big Three optionally for a personal symbolic chart.',
        privacyBoundary:
          params.hideCosmicOnShare !== false
            ? 'Celestial coordinates stay private and are hidden on shared editions by default.'
            : 'Celestial coordinates remain editable here and honor your share visibility setting.',
        usesAiOnLoad: false,
        historyLabel,
      };
    case 'site-graph':
      return {
        mode: 'site-graph',
        organizationalLabel: 'Structural',
        headerSubtitle: 'STRUCTURAL · THE SILVERED SCHEMA',
        epistemicBadge: 'Deterministic Site Structure · Zero AI Calls',
        epistemicBoundary:
          'Direct deterministic inspection of the declared mimi-you.jsonld site graph and resolved entity edges without model inference.',
        privacyBoundary:
          'Public site schema inspection only; no private workspace records or personal tastes are queried or exposed.',
        usesAiOnLoad: false,
        historyLabel,
      };
    case 'semantic-inventory':
      return {
        mode: 'semantic-inventory',
        organizationalLabel: 'Semantic',
        headerSubtitle: 'SEMANTIC · PUBLICATION CONCORDANCE',
        epistemicBadge: 'Deterministic Publication Graph · Private Fields Withheld',
        epistemicBoundary:
          'Separates authored declarations, extracted cross-chamber relations, and generated interpretations for explicit audit.',
        privacyBoundary:
          'Private workspace declarations are withheld from Public-Safe JSON-LD export.',
        usesAiOnLoad: false,
        historyLabel,
      };
  }
}

export type DarkroomWorkbenchTabId =
  | 'extraction'
  | 'cabinet'
  | 'batch'
  | 'synthesis'
  | 'sonic'
  | 'treatments'
  | 'reading'
  | 'format_fluid';

export interface DarkroomWorkbenchDescriptor {
  tab: DarkroomWorkbenchTabId;
  lifecycleStage:
    | 'Extract → Calibrate'
    | 'Preserve'
    | 'Develop'
    | 'Compare'
    | 'Transpose';
  instrumentLabel: string;
  provenanceSummary: string;
  nonDestructiveNotice: string;
  recipeIdentityLabel: string;
}

export function describeDarkroomWorkbenchState(params: {
  activeTab: DarkroomWorkbenchTabId;
  activeRecipeName?: string | null;
  activeRecipeVersion?: number | null;
  activeRecipeSource?: string | null;
  recipeCount: number;
  isIllustrativeSpecimenActive: boolean;
}): DarkroomWorkbenchDescriptor {
  const recipeName = params.activeRecipeName?.trim();
  const recipeVersion = params.activeRecipeVersion || 1;
  const sourceSegment = params.activeRecipeSource ? ` · ${params.activeRecipeSource}` : '';
  const recipeIdentityLabel = recipeName
    ? `Active recipe: ${recipeName} (v${recipeVersion}${sourceSegment})`
    : `${params.recipeCount} saved treatment recipe${params.recipeCount === 1 ? '' : 's'} in local cabinet`;

  const nonDestructiveNotice =
    'Original and derivative comparisons are non-destructive; visible previews are temporary until explicitly preserved.';

  const specimenPrefix = params.isIllustrativeSpecimenActive
    ? 'Illustrative sample specimen loaded · Not archived · '
    : 'User-supplied or live-session media active · ';

  switch (params.activeTab) {
    case 'extraction':
      return {
        tab: 'extraction',
        lifecycleStage: 'Extract → Calibrate',
        instrumentLabel: 'Extract & Calibrate',
        provenanceSummary:
          'Extract look parameters from a reference image and calibrate revisions locally before saving to Cabinet.',
        nonDestructiveNotice,
        recipeIdentityLabel,
      };
    case 'cabinet':
      return {
        tab: 'cabinet',
        lifecycleStage: 'Preserve',
        instrumentLabel: 'Treatment Cabinet',
        provenanceSummary:
          'Saved local treatment recipes with version history and explicit Studio Look handoff.',
        nonDestructiveNotice,
        recipeIdentityLabel,
      };
    case 'batch':
      return {
        tab: 'batch',
        lifecycleStage: 'Develop',
        instrumentLabel: 'Batch Processor',
        provenanceSummary:
          'Apply a preserved treatment recipe across contact-sheet plates without overwriting source images.',
        nonDestructiveNotice,
        recipeIdentityLabel,
      };
    case 'synthesis':
      return {
        tab: 'synthesis',
        lifecycleStage: 'Develop',
        instrumentLabel: 'Synthesis Pipeline',
        provenanceSummary: `${specimenPrefix}Generated streams remain session-temporary derivatives until downloaded or saved.`,
        nonDestructiveNotice,
        recipeIdentityLabel,
      };
    case 'sonic':
      return {
        tab: 'sonic',
        lifecycleStage: 'Transpose',
        instrumentLabel: 'Sonic Decoupling',
        provenanceSummary: `${specimenPrefix}Audio/video transcription runs only when you invoke extraction.`,
        nonDestructiveNotice,
        recipeIdentityLabel,
      };
    case 'treatments':
      return {
        tab: 'treatments',
        lifecycleStage: 'Compare',
        instrumentLabel: 'Compare Lab',
        provenanceSummary: `${specimenPrefix}Live optical filter comparison against the selected treatment recipe.`,
        nonDestructiveNotice,
        recipeIdentityLabel,
      };
    case 'reading':
      return {
        tab: 'reading',
        lifecycleStage: 'Extract → Calibrate',
        instrumentLabel: 'Image Reading',
        provenanceSummary: `${specimenPrefix}Separates draft visual observations from unapproved curatorial hypotheses.`,
        nonDestructiveNotice,
        recipeIdentityLabel,
      };
    case 'format_fluid':
      return {
        tab: 'format_fluid',
        lifecycleStage: 'Transpose',
        instrumentLabel: 'Format-Fluid Plate & Motion',
        provenanceSummary:
          'Transpose visual plates across aspect ratios and motion briefs while preserving source framing.',
        nonDestructiveNotice,
        recipeIdentityLabel,
      };
  }
}

export interface SalonSessionBoundaryDescriptor {
  sessionScopeLabel: string;
  preservationHint: string;
  pinnedCountLabel: string;
  mediaStorageNotice: string;
  liveRecordingBannerLabel: string | null;
}

export function describeSalonSessionBoundary(params: {
  pinnedCount: number;
  isLiveActive: boolean;
  liveStatus: string;
}): SalonSessionBoundaryDescriptor {
  return {
    sessionScopeLabel: 'Session-Only Dialogue',
    preservationHint:
      'Unpinned conversation stays in this browser session only and is never added to global taste memory automatically.',
    pinnedCountLabel:
      params.pinnedCount === 0
        ? '0 pinned to Pocket this session'
        : `${params.pinnedCount} pinned to Pocket (private · proposed)`,
    mediaStorageNotice:
      'Generated video and soundscape pins save external media references only; temporary blob links cannot be archived as files.',
    liveRecordingBannerLabel: params.isLiveActive
      ? `Microphone live · ${params.liveStatus}`
      : null,
  };
}

// =============================================================================
// VERTICAL SLICE V: MATERIAL CUSTODY & INSTITUTIONAL PRESENTATION
// (Wardrobe -> Identity Vault -> Proscenium -> Colophon)
// =============================================================================

export interface WardrobeObjectDimensionsDescriptor {
  ownershipLabel: 'Acquired' | 'Prospective' | 'Referential' | 'Conceptual';
  originLabel: string;
  isDemonstrationRecord: boolean;
  demonstrationNotice: string | null;
  wearSummaryLabel: string;
  canonicalVersionLabel: string;
  permissionLabel: string;
}

export function describeWardrobeObjectDimensions(
  item: Partial<
    Pick<
      WardrobeItem,
      | 'status'
      | 'scope'
      | 'isDemoRecord'
      | 'placeholderStatus'
      | 'wearCount'
      | 'version'
      | 'publicationAuthorized'
      | 'visibility'
      | 'sourceUrl'
      | 'affiliateUrl'
      | 'provenance'
      | 'makerProvenanceNotes'
    >
  >
): WardrobeObjectDimensionsDescriptor {
  const status = item.status || 'owned';
  let ownershipLabel: WardrobeObjectDimensionsDescriptor['ownershipLabel'] = 'Acquired';

  if (status === 'considering' || status === 'wishlist') {
    ownershipLabel = 'Prospective';
  } else if (status === 'borrowed' || status === 'loaned' || status === 'gifted') {
    ownershipLabel = 'Referential';
  } else if (
    item.placeholderStatus === 'omni_default' ||
    (status === 'archived' && item.scope === 'editorial_project')
  ) {
    ownershipLabel = 'Conceptual';
  }

  const isDemonstrationRecord = Boolean(item.isDemoRecord);
  const hasExternalSource = Boolean(item.sourceUrl || item.affiliateUrl);
  const hasMakerNotes = Boolean(
    (item.makerProvenanceNotes || item.provenance || '').trim()
  );

  const originLabel = isDemonstrationRecord
    ? 'Demonstrative Specimen · Non-Evidence'
    : hasExternalSource
    ? 'External Reference / Linked Origin'
    : hasMakerNotes
    ? 'Documented Personal / Maker Archive'
    : 'Personal Archive Record';

  const wears = typeof item.wearCount === 'number' && item.wearCount >= 0 ? item.wearCount : 0;
  const wearSummaryLabel =
    wears === 1 ? '1 logged wear' : `${wears} logged wears`;

  const isPublicPermitted = Boolean(
    item.publicationAuthorized || item.visibility === 'public'
  );

  return {
    ownershipLabel,
    originLabel,
    isDemonstrationRecord,
    demonstrationNotice: isDemonstrationRecord
      ? 'Demonstration record — seeded for inspection and excluded from verified personal wear evidence.'
      : null,
    wearSummaryLabel,
    canonicalVersionLabel: `Canonical v${item.version || 1}`,
    permissionLabel: isPublicPermitted
      ? 'Publication authorized for Studio / Edit references'
      : 'Private archive record — not authorized for public circulation',
  };
}

export interface IdentityVaultCustodyDescriptor {
  accountModeLabel: string;
  storageHeadline: string;
  syncScopeExplanation: string;
  publicFieldsSummary: string;
  privateFieldsSummary: string;
}

export function describeIdentityVaultCustody(params: {
  isSignedInCloudAccount: boolean;
  syncStatus: 'synced' | 'failed' | 'local' | string;
}): IdentityVaultCustodyDescriptor {
  if (!params.isSignedInCloudAccount) {
    return {
      accountModeLabel: 'Guest Device Session',
      storageHeadline: 'Device-local preservation only (not cloud synced)',
      syncScopeExplanation:
        'Profile edits, Pocket items, and Wardrobe records stay in this browser until you sign in or export a JSON/archive backup.',
      publicFieldsSummary: 'Public identity fields: @handle, display name, and Swan preference (only when published).',
      privateFieldsSummary: 'Private data: frequency settings, celestial coordinates, Mimi Keys, and local archive backups.',
    };
  }

  if (params.syncStatus === 'synced') {
    return {
      accountModeLabel: 'Signed-In Cloud Account',
      storageHeadline: 'Account-confirmed profile sync active',
      syncScopeExplanation:
        'Sync indicator covers your account profile and supported synced workspace collections; device-local caches remain exportable under Data & Portability.',
      publicFieldsSummary: 'Public identity fields: @handle, display name, and Swan badge (visible on published editions & handshakes).',
      privateFieldsSummary: 'Private data: editorial frequency, celestial coordinates, consent policies, and Mimi Keys remain owner-scoped.',
    };
  }

  if (params.syncStatus === 'failed') {
    return {
      accountModeLabel: 'Signed-In Account · Sync Pending',
      storageHeadline: 'Saved on this device · Cloud confirmation failed',
      syncScopeExplanation:
        'Local edits are preserved on this device, but cloud reconciliation did not complete. Retry sync or load your cloud copy before switching devices.',
      publicFieldsSummary: 'Public identity fields: @handle, display name, and Swan badge (visible on published editions & handshakes).',
      privateFieldsSummary: 'Private data: editorial frequency, celestial coordinates, consent policies, and Mimi Keys remain owner-scoped.',
    };
  }

  return {
    accountModeLabel: 'Signed-In Account',
    storageHeadline: 'Saved on this device · Awaiting cloud confirmation',
    syncScopeExplanation:
      'Changes persist locally first and synchronize to your account profile once acknowledged by the server.',
    publicFieldsSummary: 'Public identity fields: @handle, display name, and Swan badge (visible on published editions & handshakes).',
    privateFieldsSummary: 'Private data: editorial frequency, celestial coordinates, consent policies, and Mimi Keys remain owner-scoped.',
  };
}

export type ProsceniumViewTabId = 'field-guide' | 'stage' | 'circulation';

export interface ProsceniumExhibitionScopeDescriptor {
  tab: ProsceniumViewTabId;
  hierarchyLabel: string;
  evidenceBoundary: string;
  accessBoundary: string;
}

export function describeProsceniumExhibitionScope(
  tab: ProsceniumViewTabId
): ProsceniumExhibitionScopeDescriptor {
  switch (tab) {
    case 'field-guide':
      return {
        tab: 'field-guide',
        hierarchyLabel: 'Curated Institutional Collection · Permanent Editions',
        evidenceBoundary:
          'Foundational issues curated for the Field Guide are clearly separated from live user feeds and generated commentary.',
        accessBoundary:
          'Private workspace drafts and unpublished records never appear in public Field Guide projections.',
      };
    case 'stage':
      return {
        tab: 'stage',
        hierarchyLabel: 'Exhibition Lead → Curatorial Narrative → Selected Works',
        evidenceBoundary:
          'Seasonal Intelligence separates curated seasonal material, externally grounded research, and generated interpretation by source.',
        accessBoundary:
          'Public Stage projections include authorized public works only; private Pocket, Wardrobe, and draft editions remain excluded.',
      };
    case 'circulation':
      return {
        tab: 'circulation',
        hierarchyLabel: 'Authorized Circulation & Personal Publication Index',
        evidenceBoundary:
          'Hosted public and unlisted readers enforce server-validated publication controls; local caches cannot bypass revocation or mislabel outages.',
        accessBoundary:
          'Private vault items stay visible only to the signed-in owner; blocked audience-sharing scopes remain gated by existing access contracts.',
      };
  }
}

export type ColophonCapabilityTag =
  | 'Available locally'
  | 'Provider-dependent'
  | 'Network-dependent'
  | 'Unavailable pending implementation';

export interface ColophonChamberCapabilityDescriptor {
  chamberId: string;
  tags: ColophonCapabilityTag[];
  auditedNote: string;
}

export function describeColophonCapability(
  chamberId: string
): ColophonChamberCapabilityDescriptor {
  switch (chamberId) {
    case 'colophon':
      return {
        chamberId,
        tags: ['Available locally'],
        auditedNote: 'Read-only institutional guide and chamber search operate locally without external providers.',
      };
    case 'archive':
    case 'wardrobe':
    case 'dossier':
    case 'tailor':
    case 'graph':
      return {
        chamberId,
        tags: ['Available locally'],
        auditedNote: 'Core collection, editing, calibration, and graph inspection work locally without AI.',
      };
    case 'studio':
      return {
        chamberId,
        tags: ['Available locally', 'Provider-dependent'],
        auditedNote: 'Drafting, reference binding, and local templates work locally; AI synthesis requires a configured provider.',
      };
    case 'darkroom':
      return {
        chamberId,
        tags: ['Available locally', 'Provider-dependent'],
        auditedNote: 'Saved recipes and non-destructive comparison work locally; video synthesis, sonic transcription, and image reading require AI.',
      };
    case 'scry':
      return {
        chamberId,
        tags: ['Available locally', 'Provider-dependent'],
        auditedNote: 'Own-archive recall and saved findings work locally; live web discovery and vector synthesis require providers.',
      };
    case 'mirror':
      return {
        chamberId,
        tags: ['Available locally', 'Provider-dependent'],
        auditedNote: 'Cached readings, Site Graph inspection, and celestial transits work locally without AI; new contemplative readings are opt-in AI.',
      };
    case 'salon':
      return {
        chamberId,
        tags: ['Provider-dependent', 'Unavailable pending implementation'],
        auditedNote: 'Dialogue, live voice, and media instruments require AI; unpinned threads are session-only (durable multi-session history unavailable pending implementation).',
      };
    case 'the_edit':
      return {
        chamberId,
        tags: ['Available locally', 'Unavailable pending implementation'],
        auditedNote: 'Accession, thesis direction, and private local exports work locally; direct hosted Edit publication and embeds remain unavailable pending implementation.',
      };
    case 'the_loom':
      return {
        chamberId,
        tags: ['Available locally', 'Provider-dependent'],
        auditedNote: 'Brand doctrines, deterministic campaign compilation, per-asset reference uploads, Lift review gathering, Studio spec handoff, and JSON-LD/Markdown exports work locally; optional Gemini synthesis requires a configured AI provider.',
      };
    case 'foundry':
      return {
        chamberId,
        tags: ['Available locally'],
        auditedNote: 'All 6 structural archetypes, 12 editorial slots, Imprint & Surface templates, Motif Cabinet, high-resolution PNG/WebP/JPEG/SVG exports, and non-destructive edition plate restyling run deterministically without AI.',
      };
    case 'clique':
      return {
        chamberId,
        tags: ['Available locally', 'Network-dependent'],
        auditedNote: 'Local editions and Field Guide browsing work locally; hosted public/unlisted circulation and server revocation checks require network services.',
      };
    case 'profile':
      return {
        chamberId,
        tags: ['Available locally', 'Network-dependent'],
        auditedNote: 'Local profile inspection and JSON/archive export work locally; cloud sign-in, sync acknowledgement, and billing status require network services.',
      };
    default:
      return {
        chamberId,
        tags: ['Available locally'],
        auditedNote: 'Operates within the workspace’s local contract; static documentation is not proof of live backend readiness.',
      };
  }
}




