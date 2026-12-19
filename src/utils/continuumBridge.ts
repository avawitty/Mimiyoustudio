import type {
  ContinuumBridgeLineage,
  ContinuumBridgeParentRef,
  ToneTag,
  ZineMetadata,
} from '../types';
import { buildContinuumFollowUpPrompt } from './zineLogic';
import { resolveEditionProvocation } from './zineCompositionDirectives';

export const PENDING_CONTINUUM_BRIDGE_STORAGE_KEY = 'mimi_pending_continuum_bridge';

export interface PendingContinuumBridgePayload {
  version: 1;
  kind: 'bridged_fork' | 'continuum_bridge';
  parent: ContinuumBridgeParentRef;
  additionalParents?: ContinuumBridgeParentRef[];
  suggestedPrompt: string;
  suggestedTitle?: string;
  bridgeNote?: string;
  parentGeneration: number;
  stagedAtIso: string;
}

function cleanExcerpt(raw?: string | null, maxLen = 220): string | undefined {
  if (!raw) return undefined;
  const compact = String(raw).replace(/\s+/g, ' ').trim();
  if (!compact) return undefined;
  return compact.length > maxLen ? `${compact.slice(0, maxLen - 1).trim()}…` : compact;
}

export function zineToBridgeParentRef(zine: ZineMetadata): ContinuumBridgeParentRef {
  return {
    zineId: zine.id,
    title: zine.title || zine.content?.title || 'Untitled Edition',
    userHandle: zine.userHandle || undefined,
    slug: zine.slug || undefined,
    issueNumeral: zine.content?.coverComposite?.issueNumeral || undefined,
    tone: zine.tone,
    coverImageUrl:
      zine.coverImageUrl ||
      zine.content?.coverMediaUrl ||
      zine.content?.pages?.[0]?.originalMediaUrl ||
      null,
    excerpt: cleanExcerpt(
      zine.content?.structuralConclusion ||
        zine.content?.oracular_mirror ||
        zine.content?.editorialThesis?.conceptualTension ||
        zine.subtitle
    ),
  };
}

export function resolveZineContinuumBridge(
  zine?: Partial<ZineMetadata> | null
): ContinuumBridgeLineage | null {
  if (!zine) return null;
  const direct = zine.continuumBridge || zine.content?.continuumBridge;
  if (direct && direct.parentTitle) {
    const firstSlug =
      direct.parentSlug ||
      (Array.isArray(direct.bridgedZines) ? direct.bridgedZines[0]?.slug : undefined) ||
      zine.content?.inheritedEnclosureAttribution?.sourceEditionSlug ||
      undefined;
    return {
      ...direct,
      ...(firstSlug ? { parentSlug: firstSlug } : {}),
      bridgedZines:
        Array.isArray(direct.bridgedZines) && direct.bridgedZines.length > 0
          ? direct.bridgedZines
          : [
              {
                zineId: direct.parentZineId,
                title: direct.parentTitle,
                userHandle: direct.parentHandle,
                ...(firstSlug ? { slug: firstSlug } : {}),
                issueNumeral: direct.parentIssueNumeral,
              },
            ],
      generation: typeof direct.generation === 'number' && direct.generation >= 1 ? direct.generation : 1,
    };
  }

  const inherited = zine.content?.inheritedEnclosureAttribution;
  if (inherited && inherited.sourceEditionTitle) {
    return {
      kind: inherited.mode === 'fork_edition' ? 'bridged_fork' : 'continuum_bridge',
      parentZineId: inherited.sourceEditionId,
      parentTitle: inherited.sourceEditionTitle,
      parentHandle: inherited.imprintName,
      ...(inherited.sourceEditionSlug ? { parentSlug: inherited.sourceEditionSlug } : {}),
      bridgedZines: [
        {
          zineId: inherited.sourceEditionId,
          title: inherited.sourceEditionTitle,
          userHandle: inherited.imprintName,
          ...(inherited.sourceEditionSlug ? { slug: inherited.sourceEditionSlug } : {}),
        },
      ],
      bridgeNote: inherited.attributionNote || undefined,
      generation: 1,
      bridgedAtIso: inherited.inheritedAtIso || new Date().toISOString(),
    };
  }

  if (zine.parentZineId) {
    return {
      kind: 'bridged_fork',
      parentZineId: zine.parentZineId,
      parentTitle: zine.branchLabel || 'Prior Continuum Edition',
      bridgedZines: [
        {
          zineId: zine.parentZineId,
          title: zine.branchLabel || 'Prior Continuum Edition',
        },
      ],
      generation: 1,
      bridgedAtIso: new Date(zine.timestamp || Date.now()).toISOString(),
    };
  }

  return null;
}

export function isForkedZine(zine?: Partial<ZineMetadata> | null): boolean {
  if (!zine) return false;
  const bridge = resolveZineContinuumBridge(zine);
  if (bridge?.kind === 'bridged_fork') return true;
  if (zine.content?.inheritedEnclosureAttribution?.mode === 'fork_edition') return true;
  return Boolean(zine.parentZineId);
}

/**
 * Creates a clean forked draft from a parent edition with:
 * - Fresh fork ID and full Continuum / Forked Work lineage (parent title, handle, slug, generation)
 * - Reset publication bindings (no inherited slug, shareToken, visibility, or public status)
 *   so republishing the fork creates its own attributed Forked Work URL without colliding with
 *   or overwriting the parent edition.
 */
export function createForkedZineDraft(
  parent: ZineMetadata,
  options: {
    uid: string;
    userHandle?: string;
    title?: string;
    bridgeNote?: string;
    id?: string;
  }
): ZineMetadata {
  const now = Date.now();
  const forkId =
    options.id ||
    `zine_fork_${
      typeof globalThis !== 'undefined' && globalThis.crypto?.randomUUID
        ? globalThis.crypto.randomUUID()
        : `${now}_${Math.random().toString(36).slice(2, 8)}`
    }`;

  const parentBridge = resolveZineContinuumBridge(parent);
  const parentRef = zineToBridgeParentRef(parent);
  const cleanParentTitle = parentRef.title || 'Untitled Edition';
  const cleanHandle = (options.userHandle || parent.userHandle || 'curator')
    .replace(/^@+/, '')
    .trim();

  const lineage: ContinuumBridgeLineage = {
    kind: 'bridged_fork',
    parentZineId: parent.id,
    parentTitle: cleanParentTitle,
    ...(parentRef.userHandle ? { parentHandle: parentRef.userHandle } : {}),
    ...(parentRef.slug ? { parentSlug: parentRef.slug } : {}),
    ...(parentRef.issueNumeral ? { parentIssueNumeral: parentRef.issueNumeral } : {}),
    bridgedZines: [parentRef],
    ...(options.bridgeNote?.trim() ? { bridgeNote: options.bridgeNote.trim() } : {}),
    generation: Math.max(1, (parentBridge?.generation || 0) + 1),
    bridgedAtIso: new Date(now).toISOString(),
  };

  const forkedTitle =
    options.title?.trim() ||
    (/\((fork|forked work)\)$/i.test(cleanParentTitle)
      ? cleanParentTitle
      : `${cleanParentTitle} (Fork)`);

  const existingEnclosureUrn =
    parent.content?.enclosure?.urn ||
    `urn:mimi:enclosure:${parent.slug || parent.id}@v1`;

  const inheritedEnclosureAttribution = {
    mode: 'fork_edition' as const,
    sourceEditionId: parent.id,
    sourceEditionSlug: parent.slug || parent.id,
    sourceEditionTitle: cleanParentTitle,
    imprintName:
      parent.content?.enclosure?.imprintName ||
      (parent.userHandle ? `@${parent.userHandle.replace(/^@+/, '')}` : 'Mimi::you'),
    enclosureUrn: existingEnclosureUrn,
    attributionNote: `Forked from "${cleanParentTitle}"${
      parent.userHandle ? ` by @${parent.userHandle.replace(/^@+/, '')}` : ''
    }. Republishable as an attributed Forked Work.`,
    inheritedLayers: ['foundry', 'wardrobe', 'scene'] as Array<
      'wardrobe' | 'scene' | 'foundry' | 'treatment' | 'lexicon'
    >,
    inheritedAtIso: new Date(now).toISOString(),
    allowPublicDerivatives: true,
    ...(parent.content?.brandGovernance?.sponsorshipStatus
      ? { sponsorshipStatus: parent.content.brandGovernance.sponsorshipStatus }
      : {}),
    ...(parent.content?.brandGovernance?.disclosureStatement
      ? { sponsorshipDisclosure: parent.content.brandGovernance.disclosureStatement }
      : {}),
  };

  const cloned: Record<string, any> = { ...parent };
  delete cloned.slug;
  delete cloned.slugAliases;
  delete cloned.publishedUrl;
  delete cloned.shareSlug;
  delete cloned.shareToken;
  delete cloned.publicationDate;
  delete cloned.revisionId;

  const baseContent = (parent.content || {}) as ZineMetadata['content'];

  return {
    ...(cloned as ZineMetadata),
    id: forkId,
    userId: options.uid,
    userHandle: cleanHandle || 'curator',
    title: forkedTitle,
    timestamp: now,
    likes: 0,
    visibility: 'private',
    isPublic: false,
    audiencePermission: 'private',
    lifecycleState: 'composing',
    revisionNumber: 1,
    parentZineId: parent.id,
    branchLabel: `Forked from ${cleanParentTitle}`,
    continuumBridge: lineage,
    content: {
      ...baseContent,
      title: forkedTitle,
      continuumBridge: lineage,
      inheritedEnclosureAttribution,
    },
  };
}

export function buildPendingContinuumBridgeFromZine(
  zine: ZineMetadata,
  options?: {
    kind?: 'bridged_fork' | 'continuum_bridge';
    bridgeNote?: string;
    customPrompt?: string;
  }
): PendingContinuumBridgePayload {
  const existingBridge = resolveZineContinuumBridge(zine);
  const parentGeneration = existingBridge ? existingBridge.generation : 0;
  const parent = zineToBridgeParentRef(zine);

  const uniqueProvocation = resolveEditionProvocation({
    ...zine.content,
    title: zine.title,
  });

  const suggestedPrompt =
    options?.customPrompt?.trim() ||
    buildContinuumFollowUpPrompt(
      parent.title,
      zine.content?.structuralConclusion || zine.content?.oracular_mirror || '',
      zine.content?.seedPrompt,
      uniqueProvocation
    );

  return {
    version: 1,
    kind: options?.kind || 'bridged_fork',
    parent,
    additionalParents: [],
    suggestedPrompt,
    suggestedTitle: '',
    bridgeNote: options?.bridgeNote?.trim() || undefined,
    parentGeneration,
    stagedAtIso: new Date().toISOString(),
  };
}

export function stagePendingContinuumBridge(payload: PendingContinuumBridgePayload): void {
  try {
    sessionStorage.setItem(PENDING_CONTINUUM_BRIDGE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // sessionStorage unavailable
  }
}

export function consumePendingContinuumBridge(): PendingContinuumBridgePayload | null {
  try {
    const raw = sessionStorage.getItem(PENDING_CONTINUUM_BRIDGE_STORAGE_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(PENDING_CONTINUUM_BRIDGE_STORAGE_KEY);
    const parsed = JSON.parse(raw) as PendingContinuumBridgePayload;
    if (parsed && parsed.version === 1 && parsed.parent?.zineId && parsed.parent?.title) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function compileContinuumBridgeLineage(input: {
  stagedBridge?: PendingContinuumBridgePayload | null;
  linkedZines: ZineMetadata[];
  bridgeNote?: string;
  explicitKind?: 'bridged_fork' | 'continuum_bridge';
}): ContinuumBridgeLineage | null {
  const { stagedBridge, linkedZines, bridgeNote, explicitKind } = input;
  const dedupedRefs: ContinuumBridgeParentRef[] = [];
  const seen = new Set<string>();

  const pushRef = (ref: ContinuumBridgeParentRef) => {
    if (!ref.zineId || seen.has(ref.zineId)) return;
    seen.add(ref.zineId);
    dedupedRefs.push(ref);
  };

  if (stagedBridge?.parent) {
    pushRef(stagedBridge.parent);
  }
  if (Array.isArray(stagedBridge?.additionalParents)) {
    for (const extra of stagedBridge.additionalParents) {
      pushRef(extra);
    }
  }
  for (const z of linkedZines) {
    pushRef(zineToBridgeParentRef(z));
  }

  if (dedupedRefs.length === 0) return null;

  const primary = dedupedRefs[0];
  let maxPriorGen = stagedBridge ? stagedBridge.parentGeneration : 0;
  for (const z of linkedZines) {
    const resolved = resolveZineContinuumBridge(z);
    if (resolved && resolved.generation > maxPriorGen) {
      maxPriorGen = resolved.generation;
    }
  }

  const trimmedNote = (bridgeNote ?? stagedBridge?.bridgeNote ?? '').trim();

  return {
    kind: explicitKind || stagedBridge?.kind || 'continuum_bridge',
    parentZineId: primary.zineId,
    parentTitle: primary.title,
    parentHandle: primary.userHandle,
    ...(primary.slug ? { parentSlug: primary.slug } : {}),
    parentIssueNumeral: primary.issueNumeral,
    bridgedZines: dedupedRefs,
    ...(trimmedNote ? { bridgeNote: trimmedNote } : {}),
    generation: Math.max(1, maxPriorGen + 1),
    bridgedAtIso: new Date().toISOString(),
  };
}

export function buildContinuumBridgePromptBlock(lineage: ContinuumBridgeLineage): string {
  const modeLabel =
    lineage.kind === 'bridged_fork' ? 'FORKED WORK EDITION' : 'BRIDGED CONTINUUM EDITION';
  const lines: string[] = [
    `[CONTINUUM BRIDGE & FORK LINEAGE // ${modeLabel} · GEN ${lineage.generation}]`,
    `Primary Parent Edition: "${lineage.parentTitle}"${
      lineage.parentHandle ? ` by @${lineage.parentHandle}` : ''
    }${lineage.parentIssueNumeral ? ` (NO.${lineage.parentIssueNumeral})` : ''}`,
  ];

  if (lineage.bridgedZines.length > 1) {
    const extras = lineage.bridgedZines
      .slice(1)
      .map((z) => `"${z.title}"${z.userHandle ? ` (@${z.userHandle})` : ''}`)
      .join(', ');
    lines.push(`Additional Bridged Continuum Editions: ${extras}`);
  }

  if (lineage.bridgeNote) {
    lines.push(`Author Bridge / Fork Direction: ${lineage.bridgeNote}`);
  }

  const excerpts = lineage.bridgedZines
    .filter((z) => z.excerpt)
    .slice(0, 3)
    .map((z) => `- "${z.title}": ${z.excerpt}`);
  if (excerpts.length > 0) {
    lines.push('Carried-Forward Continuum Threads:');
    lines.push(...excerpts);
  }

  lines.push(
    'Editorial Instruction: Treat this issue as a comprehensible bridged continuation/fork of the parent edition(s)—evolve the tension, motifs, and visual argument forward rather than repeating the parent verbatim.'
  );

  return lines.join('\n');
}

export function formatBridgedVersionLabel(lineage: ContinuumBridgeLineage): string {
  const base = lineage.kind === 'bridged_fork' ? 'Forked Work' : 'Bridged Version';
  return lineage.generation > 1 ? `${base} · Gen ${lineage.generation}` : base;
}
