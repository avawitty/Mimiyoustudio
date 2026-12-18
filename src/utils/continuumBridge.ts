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
    return {
      ...direct,
      bridgedZines:
        Array.isArray(direct.bridgedZines) && direct.bridgedZines.length > 0
          ? direct.bridgedZines
          : [
              {
                zineId: direct.parentZineId,
                title: direct.parentTitle,
                userHandle: direct.parentHandle,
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
      bridgedZines: [
        {
          zineId: inherited.sourceEditionId,
          title: inherited.sourceEditionTitle,
          userHandle: inherited.imprintName,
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
    parentIssueNumeral: primary.issueNumeral,
    bridgedZines: dedupedRefs,
    ...(trimmedNote ? { bridgeNote: trimmedNote } : {}),
    generation: Math.max(1, maxPriorGen + 1),
    bridgedAtIso: new Date().toISOString(),
  };
}

export function buildContinuumBridgePromptBlock(lineage: ContinuumBridgeLineage): string {
  const modeLabel =
    lineage.kind === 'bridged_fork' ? 'BRIDGED FORK EDITION' : 'BRIDGED CONTINUUM EDITION';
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
  const base = lineage.kind === 'bridged_fork' ? 'Bridged Fork' : 'Bridged Version';
  return lineage.generation > 1 ? `${base} · Gen ${lineage.generation}` : base;
}
