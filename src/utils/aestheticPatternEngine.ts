/**
 * MIMI.YOU — Aesthetic Pattern Recognition Engine
 *
 * Detects meaningful visual & conceptual patterns across creator evidence:
 * - Project observation: >= 2 independent sources in active project
 * - Emerging motif: >= 3 independent sources within 30 days
 * - Recurring signature: >= 3 independent projects (or creator-confirmed personal)
 * - Tension: supported contrasting aesthetic pairs with evidence on both sides
 * - Rediscovery: older eligible reference (>30d) connected to current inquiry
 * - Evolution: contrasting emphases across two distinct time windows
 *
 * Deduplication rule:
 * Duplicate uploads, repeated saves, derivative crops/variations, and repeated
 * references from a single artifact share a sourceFingerprint and count ONCE.
 */

import type {
  AestheticDimension,
  AestheticObservation,
  AestheticObservationEvidenceRef,
  EvidenceStrengthLabel,
} from '../types/aestheticIntelligence';
import {
  extractAestheticAttributes,
} from '../services/semanticRetrievalService';
import {
  computeSourceFingerprint,
  isDemoOrFixtureRecord,
  normalizeCanonicalKey,
} from './intelligencePrivacy';

export interface PatternEvidenceItem {
  id: string;
  ownerId: string;
  kind: AestheticObservationEvidenceRef['kind'];
  label: string;
  text: string;
  chamber?: string;
  projectId?: string;
  mediaUrl?: string;
  parentMioId?: string;
  sourceAssetId?: string;
  relatedGraphNodeIds?: string[];
  approvalState?: 'approved' | 'confirmed' | 'applied' | 'proposed' | 'pending' | 'rejected' | 'revoked';
  scope?: 'session' | 'project' | 'personal';
  isDemoSample?: boolean;
  allowMemory?: boolean;
  allowReuse?: boolean;
  createdAt: string; // ISO
}

export interface PatternDetectionThresholds {
  projectObservationMinSources: number;
  emergingMotifMinSources: number;
  emergingWindowDays: number;
  recurringSignatureMinProjects: number;
  tensionMinSourcesPerPole: number;
  rediscoveryMinAgeDays: number;
  evolutionWindowSplitDays: number;
}

export const DEFAULT_PATTERN_THRESHOLDS: PatternDetectionThresholds = {
  projectObservationMinSources: 2,
  emergingMotifMinSources: 3,
  emergingWindowDays: 30,
  recurringSignatureMinProjects: 3,
  tensionMinSourcesPerPole: 1,
  rediscoveryMinAgeDays: 30,
  evolutionWindowSplitDays: 30,
};

interface TensionPairDefinition {
  id: string;
  label: string;
  poleAKeys: string[];
  poleALabel: string;
  poleBKeys: string[];
  poleBLabel: string;
  editorialQuestion: string;
}

export const CONTRASTING_TENSION_PAIRS: TensionPairDefinition[] = [
  {
    id: 'tension_exposure_concealment',
    label: 'Exposure vs. concealment',
    poleAKeys: ['reflective_metal_glass', 'exposure_openness', 'clinical_interiors', 'glossy_smooth'],
    poleALabel: 'Reflective exposure & clinical clarity',
    poleBKeys: ['translucent_textiles', 'enclosure_concealment', 'subterranean_mystery', 'contemplative_stillness'],
    poleBLabel: 'Translucent veiling & quiet enclosure',
    editorialQuestion: 'There is an interesting tension between exposure and concealment across these references.',
  },
  {
    id: 'tension_clinical_tactile',
    label: 'Clinical precision vs. tactile warmth',
    poleAKeys: ['clinical_tension', 'clinical_whites', 'clinical_interiors', 'glossy_smooth', 'reflective_metal_glass'],
    poleALabel: 'Clinical coolness & polished surfaces',
    poleBKeys: ['raw_linen_paper', 'analog_grain', 'warm_intimate', 'travertine_stone', 'ceramic_porcelain'],
    poleBLabel: 'Raw tactile materiality & lived-in warmth',
    editorialQuestion: 'Your work moves between analytical precision and hand-held tactile warmth.',
  },
  {
    id: 'tension_restraint_exuberance',
    label: 'Austere restraint vs. expressive ornament',
    poleAKeys: ['negative_space', 'restraint_poise', 'monochrome_graphite', 'rationalist_grid'],
    poleALabel: 'Measured restraint & negative space',
    poleBKeys: ['playful_maximal', 'collage_fragment', 'oxidized_accents', 'vulnerability_raw'],
    poleBLabel: 'Fragmented exuberance & saturated impulse',
    editorialQuestion: 'You are balancing disciplined negative space against more unguarded, layered expression.',
  },
  {
    id: 'tension_monolith_ephemeral',
    label: 'Monolithic permanence vs. fleeting light',
    poleAKeys: ['raw_concrete', 'travertine_stone', 'italian_rationalism'],
    poleALabel: 'Monolithic stone & architectural permanence',
    poleBKeys: ['north_diffused', 'translucent_textiles', 'hard_chiaroscuro', 'nocturnal_glow'],
    poleBLabel: 'Transient light, mist & sheer drapery',
    editorialQuestion: 'Heavy mineral permanence keeps meeting fleeting, translucent light across your recent references.',
  },
];

export function mapEvidenceStrengthLabel(params: {
  isConfirmedByCreator?: boolean;
  independentSourceCount: number;
  independentProjectCount: number;
}): { score: number; label: EvidenceStrengthLabel } {
  const { isConfirmedByCreator, independentSourceCount, independentProjectCount } = params;
  if (isConfirmedByCreator) {
    return { score: 0.95, label: 'Confirmed by you' };
  }
  if (independentProjectCount >= 3 || independentSourceCount >= 5) {
    return { score: 0.82, label: 'Recurring' };
  }
  if (independentSourceCount >= 3 || independentProjectCount >= 2) {
    return { score: 0.62, label: 'Emerging' };
  }
  return { score: 0.38, label: 'Just noticed' };
}

function deduplicateEvidenceItems(
  items: PatternEvidenceItem[],
  ownerId: string,
  excludedKeys?: Set<string>,
  revokedIds?: Set<string>
): Array<PatternEvidenceItem & { fingerprint: string; timestampMs: number }> {
  const byFingerprint = new Map<string, PatternEvidenceItem & { fingerprint: string; timestampMs: number }>();

  for (const item of items) {
    if (!item || item.ownerId !== ownerId) continue;
    if (isDemoOrFixtureRecord({ id: item.id, isDemoSample: item.isDemoSample, ownerId: item.ownerId })) continue;
    if (item.approvalState === 'rejected' || item.approvalState === 'revoked') continue;
    if (item.allowMemory === false || item.allowReuse === false) continue;
    if (revokedIds && revokedIds.has(item.id)) continue;

    if (excludedKeys && excludedKeys.size > 0) {
      const idKey = normalizeCanonicalKey(item.id);
      const labelKey = normalizeCanonicalKey(item.label);
      if (excludedKeys.has(item.id) || excludedKeys.has(idKey) || (labelKey && excludedKeys.has(labelKey))) {
        continue;
      }
    }

    const fingerprint = computeSourceFingerprint({
      id: item.id,
      mediaUrl: item.mediaUrl,
      title: item.label,
      text: item.text,
      parentMioId: item.parentMioId,
      projectId: item.projectId,
      sourceAssetId: item.sourceAssetId,
    });

    const ts = Date.parse(item.createdAt);
    const timestampMs = Number.isNaN(ts) ? Date.now() : ts;

    const existing = byFingerprint.get(fingerprint);
    // Keep the most authoritative or newest item per unique source fingerprint
    const isHigherAuth =
      !existing ||
      ((item.approvalState === 'approved' || item.approvalState === 'confirmed') &&
        existing.approvalState !== 'approved' &&
        existing.approvalState !== 'confirmed') ||
      timestampMs > existing.timestampMs;

    if (isHigherAuth) {
      byFingerprint.set(fingerprint, { ...item, fingerprint, timestampMs });
    }
  }

  return Array.from(byFingerprint.values());
}

export interface DetectPatternsInput {
  ownerId: string;
  items: PatternEvidenceItem[];
  activeProjectId?: string;
  currentInquiryText?: string;
  excludedKeys?: Set<string>;
  revokedIds?: Set<string>;
  confirmedKeys?: Set<string>;
  thresholds?: Partial<PatternDetectionThresholds>;
  nowMs?: number;
}

/**
 * Runs deterministic, evidence-grounded aesthetic pattern detection across deduplicated
 * creator items. Returns silence (empty array) when evidence is insufficient.
 */
export function detectAestheticPatterns(input: DetectPatternsInput): AestheticObservation[] {
  const {
    ownerId,
    items,
    activeProjectId,
    currentInquiryText,
    excludedKeys,
    revokedIds,
    confirmedKeys,
    nowMs = Date.now(),
  } = input;

  const thresholds: PatternDetectionThresholds = {
    ...DEFAULT_PATTERN_THRESHOLDS,
    ...(input.thresholds || {}),
  };

  const deduped = deduplicateEvidenceItems(items, ownerId, excludedKeys, revokedIds);
  if (deduped.length === 0) return [];

  const nowIso = new Date(nowMs).toISOString();
  const emergingCutoffMs = nowMs - thresholds.emergingWindowDays * 24 * 60 * 60 * 1000;
  const rediscoveryCutoffMs = nowMs - thresholds.rediscoveryMinAgeDays * 24 * 60 * 60 * 1000;
  const evolutionSplitMs = nowMs - thresholds.evolutionWindowSplitDays * 24 * 60 * 60 * 1000;

  interface ClusterAcc {
    canonicalKey: string;
    label: string;
    dimension: AestheticDimension;
    items: Array<PatternEvidenceItem & { fingerprint: string; timestampMs: number }>;
    recentItems: Array<PatternEvidenceItem & { fingerprint: string; timestampMs: number }>;
    olderItems: Array<PatternEvidenceItem & { fingerprint: string; timestampMs: number }>;
    projectIds: Set<string>;
    activeProjectItems: Array<PatternEvidenceItem & { fingerprint: string; timestampMs: number }>;
    chambers: Set<string>;
    graphNodeIds: Set<string>;
    hasConfirmedSource: boolean;
  }

  const clusters = new Map<string, ClusterAcc>();

  for (const item of deduped) {
    const combinedText = `${item.label} ${item.text}`.trim();
    const attrs = extractAestheticAttributes(combinedText, {
      isVerifiedSource: item.approvalState === 'approved' || item.approvalState === 'confirmed' || item.approvalState === 'applied',
    });

    for (const attr of attrs) {
      if (excludedKeys && (excludedKeys.has(attr.canonicalKey) || excludedKeys.has(normalizeCanonicalKey(attr.label)))) {
        continue;
      }

      const acc = clusters.get(attr.canonicalKey) || {
        canonicalKey: attr.canonicalKey,
        label: attr.label,
        dimension: attr.dimension,
        items: [],
        recentItems: [],
        olderItems: [],
        projectIds: new Set<string>(),
        activeProjectItems: [],
        chambers: new Set<string>(),
        graphNodeIds: new Set<string>(),
        hasConfirmedSource: false,
      };

      acc.items.push(item);
      if (item.timestampMs >= emergingCutoffMs) {
        acc.recentItems.push(item);
      } else {
        acc.olderItems.push(item);
      }
      if (item.projectId) {
        acc.projectIds.add(item.projectId);
        if (activeProjectId && item.projectId === activeProjectId) {
          acc.activeProjectItems.push(item);
        }
      }
      if (item.chamber) acc.chambers.add(item.chamber);
      for (const nid of item.relatedGraphNodeIds || []) acc.graphNodeIds.add(nid);
      if (
        item.approvalState === 'confirmed' ||
        (item.scope === 'personal' && (item.approvalState === 'approved' || item.approvalState === 'applied'))
      ) {
        acc.hasConfirmedSource = true;
      }

      clusters.set(attr.canonicalKey, acc);
    }
  }

  const observations: AestheticObservation[] = [];

  const toEvidenceRefs = (
    list: Array<PatternEvidenceItem & { fingerprint: string }>
  ): AestheticObservationEvidenceRef[] =>
    list.map((it) => ({
      id: it.id,
      kind: it.kind,
      label: it.label,
      chamber: it.chamber,
      projectId: it.projectId,
      createdAt: it.createdAt,
      approvalState: it.approvalState,
      sourceFingerprint: it.fingerprint,
    }));

  // 1. Recurring signature (>= 3 independent projects), Emerging motif (>= 3 recent independent sources),
  //    or Project observation (>= 2 independent sources in active project)
  for (const cluster of clusters.values()) {
    const independentSourceCount = cluster.items.length;
    const independentProjectCount = cluster.projectIds.size;
    const isCreatorConfirmed = Boolean(
      confirmedKeys?.has(cluster.canonicalKey) ||
        (cluster.hasConfirmedSource && independentProjectCount >= 2)
    );

    const evidenceIds = cluster.items.map((i) => i.id);
    const sourceMioIds = cluster.items.filter((i) => i.kind === 'mio').map((i) => i.id);
    const relatedGraphNodeIds = Array.from(cluster.graphNodeIds);

    // Recurring signature across >= 3 independent projects
    if (independentProjectCount >= thresholds.recurringSignatureMinProjects) {
      const strength = mapEvidenceStrengthLabel({
        isConfirmedByCreator: isCreatorConfirmed,
        independentSourceCount,
        independentProjectCount,
      });
      observations.push({
        id: `obs_rec_${cluster.canonicalKey}`,
        ownerId,
        type: isCreatorConfirmed ? 'affinity' : 'recurrence',
        label: cluster.label,
        summary: `Appears across ${independentProjectCount} separate projects (${independentSourceCount} independent references).`,
        dimensions: [cluster.dimension],
        evidenceIds,
        sourceMioIds,
        relatedGraphNodeIds,
        independentSourceCount,
        independentProjectCount,
        evidenceRefs: toEvidenceRefs(cluster.items),
        scope: isCreatorConfirmed ? 'personal' : 'project',
        evidenceStrengthScore: strength.score,
        evidenceStrengthLabel: strength.label,
        confidence: strength.score,
        status: isCreatorConfirmed ? 'confirmed' : 'proposed',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      continue;
    }

    // Emerging motif: >= 3 independent sources within 30 days
    if (cluster.recentItems.length >= thresholds.emergingMotifMinSources) {
      const strength = mapEvidenceStrengthLabel({
        isConfirmedByCreator: isCreatorConfirmed,
        independentSourceCount: cluster.recentItems.length,
        independentProjectCount,
      });
      const chambersText =
        cluster.chambers.size > 1
          ? ` across ${Array.from(cluster.chambers).slice(0, 2).join(' and ')}`
          : '';
      observations.push({
        id: `obs_emg_${cluster.canonicalKey}`,
        ownerId,
        type: 'emergence',
        label: cluster.label,
        summary: `You've returned to ${cluster.label.toLowerCase()} in ${cluster.recentItems.length} recent references${chambersText}.`,
        dimensions: [cluster.dimension],
        evidenceIds: cluster.recentItems.map((i) => i.id),
        sourceMioIds: cluster.recentItems.filter((i) => i.kind === 'mio').map((i) => i.id),
        relatedGraphNodeIds,
        independentSourceCount: cluster.recentItems.length,
        independentProjectCount,
        evidenceRefs: toEvidenceRefs(cluster.recentItems),
        scope: 'project',
        projectId: activeProjectId,
        evidenceStrengthScore: strength.score,
        evidenceStrengthLabel: strength.label,
        confidence: strength.score,
        status: isCreatorConfirmed ? 'confirmed' : 'proposed',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      continue;
    }

    // Project observation: >= 2 independent sources in the active project
    if (
      activeProjectId &&
      cluster.activeProjectItems.length >= thresholds.projectObservationMinSources
    ) {
      const strength = mapEvidenceStrengthLabel({
        isConfirmedByCreator: false,
        independentSourceCount: cluster.activeProjectItems.length,
        independentProjectCount: 1,
      });
      observations.push({
        id: `obs_prj_${activeProjectId}_${cluster.canonicalKey}`,
        ownerId,
        type: 'emergence',
        label: cluster.label,
        summary: `${cluster.label} appears in ${cluster.activeProjectItems.length} independent references within this project.`,
        dimensions: [cluster.dimension],
        evidenceIds: cluster.activeProjectItems.map((i) => i.id),
        sourceMioIds: cluster.activeProjectItems.filter((i) => i.kind === 'mio').map((i) => i.id),
        relatedGraphNodeIds,
        independentSourceCount: cluster.activeProjectItems.length,
        independentProjectCount: 1,
        evidenceRefs: toEvidenceRefs(cluster.activeProjectItems),
        scope: 'project',
        projectId: activeProjectId,
        evidenceStrengthScore: strength.score,
        evidenceStrengthLabel: strength.label,
        confidence: strength.score,
        status: 'proposed',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
  }

  // 2. Tension detection: supported contrasting aesthetic pairs with evidence on BOTH sides
  for (const pair of CONTRASTING_TENSION_PAIRS) {
    const poleAItems = new Map<string, PatternEvidenceItem & { fingerprint: string; timestampMs: number }>();
    const poleBItems = new Map<string, PatternEvidenceItem & { fingerprint: string; timestampMs: number }>();
    const dims = new Set<AestheticDimension>();
    const graphIds = new Set<string>();

    for (const k of pair.poleAKeys) {
      const c = clusters.get(k);
      if (!c) continue;
      dims.add(c.dimension);
      for (const it of c.items) poleAItems.set(it.fingerprint, it);
      for (const g of c.graphNodeIds) graphIds.add(g);
    }
    for (const k of pair.poleBKeys) {
      const c = clusters.get(k);
      if (!c) continue;
      dims.add(c.dimension);
      for (const it of c.items) poleBItems.set(it.fingerprint, it);
      for (const g of c.graphNodeIds) graphIds.add(g);
    }

    // Require distinct independent sources supporting each side of the tension
    const listA = Array.from(poleAItems.values());
    const listB = Array.from(poleBItems.values());
    const combinedUnique = new Map<string, PatternEvidenceItem & { fingerprint: string; timestampMs: number }>();
    for (const it of [...listA, ...listB]) combinedUnique.set(it.fingerprint, it);

    if (
      listA.length >= thresholds.tensionMinSourcesPerPole &&
      listB.length >= thresholds.tensionMinSourcesPerPole &&
      combinedUnique.size >= 2
    ) {
      const allItems = Array.from(combinedUnique.values());
      const projectIds = new Set(allItems.map((i) => i.projectId).filter(Boolean));
      const strength = mapEvidenceStrengthLabel({
        isConfirmedByCreator: Boolean(confirmedKeys?.has(pair.id)),
        independentSourceCount: allItems.length,
        independentProjectCount: projectIds.size,
      });
      observations.push({
        id: `obs_${pair.id}`,
        ownerId,
        type: 'tension',
        label: pair.label,
        summary: pair.editorialQuestion,
        dimensions: Array.from(dims),
        evidenceIds: allItems.map((i) => i.id),
        sourceMioIds: allItems.filter((i) => i.kind === 'mio').map((i) => i.id),
        relatedGraphNodeIds: Array.from(graphIds),
        independentSourceCount: allItems.length,
        independentProjectCount: projectIds.size,
        evidenceRefs: toEvidenceRefs(allItems),
        tensionPair: {
          poleA: { label: pair.poleALabel, evidenceIds: listA.map((i) => i.id) },
          poleB: { label: pair.poleBLabel, evidenceIds: listB.map((i) => i.id) },
        },
        scope: 'project',
        evidenceStrengthScore: strength.score,
        evidenceStrengthLabel: strength.label,
        confidence: strength.score,
        status: confirmedKeys?.has(pair.id) ? 'confirmed' : 'proposed',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
  }

  // 3. Rediscovery: older eligible reference (>30d) connected to active inquiry or recent motif
  const olderEligible = deduped.filter((i) => i.timestampMs < rediscoveryCutoffMs);
  if (olderEligible.length > 0) {
    const inquirySeed = (
      currentInquiryText ||
      observations
        .filter((o) => o.type === 'emergence' || o.type === 'tension')
        .map((o) => o.label)
        .join(' ')
    ).trim();

    if (inquirySeed) {
      const inquiryAttrs = new Set(
        extractAestheticAttributes(inquirySeed).map((a) => a.canonicalKey)
      );
      const inquiryDims = new Set(
        extractAestheticAttributes(inquirySeed).map((a) => a.dimension)
      );

      const matchedOld = olderEligible.filter((item) => {
        const attrs = extractAestheticAttributes(`${item.label} ${item.text}`);
        return attrs.some(
          (a) => inquiryAttrs.has(a.canonicalKey) || inquiryDims.has(a.dimension)
        );
      });

      if (matchedOld.length > 0) {
        const chosen = matchedOld.sort((a, b) => a.timestampMs - b.timestampMs).slice(0, 3);
        const firstAttrs = extractAestheticAttributes(`${chosen[0].label} ${chosen[0].text}`);
        const dims = Array.from(new Set(firstAttrs.map((a) => a.dimension)));
        const daysAgo = Math.max(
          30,
          Math.round((nowMs - chosen[0].timestampMs) / (1000 * 60 * 60 * 24))
        );

        observations.push({
          id: `obs_rediscover_${normalizeCanonicalKey(chosen[0].id)}`,
          ownerId,
          type: 'rediscovery',
          label: `Revisit “${chosen[0].label}”`,
          summary: `An earlier reference from ${daysAgo} days ago shares aesthetic threads with what you're exploring now.`,
          dimensions: dims.length > 0 ? dims : ['material'],
          evidenceIds: chosen.map((c) => c.id),
          sourceMioIds: chosen.filter((c) => c.kind === 'mio').map((c) => c.id),
          relatedGraphNodeIds: Array.from(
            new Set(chosen.flatMap((c) => c.relatedGraphNodeIds || []))
          ),
          independentSourceCount: chosen.length,
          independentProjectCount: new Set(chosen.map((c) => c.projectId).filter(Boolean)).size,
          evidenceRefs: toEvidenceRefs(chosen),
          scope: 'project',
          evidenceStrengthScore: 0.56,
          evidenceStrengthLabel: chosen.length >= 2 ? 'Emerging' : 'Just noticed',
          confidence: 0.56,
          status: 'proposed',
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }
    }
  }

  // 4. Evolution: distinct dominant motifs across earlier (>30d) vs recent (<=30d) windows
  const earlierPool = deduped.filter((i) => i.timestampMs < evolutionSplitMs);
  const recentPool = deduped.filter((i) => i.timestampMs >= evolutionSplitMs);
  if (earlierPool.length >= 1 && recentPool.length >= 1) {
    const earlierCounts = new Map<string, { label: string; dim: AestheticDimension; items: typeof deduped }>();
    const recentCounts = new Map<string, { label: string; dim: AestheticDimension; items: typeof deduped }>();

    for (const it of earlierPool) {
      for (const a of extractAestheticAttributes(`${it.label} ${it.text}`)) {
        const entry = earlierCounts.get(a.canonicalKey) || { label: a.label, dim: a.dimension, items: [] };
        entry.items.push(it);
        earlierCounts.set(a.canonicalKey, entry);
      }
    }
    for (const it of recentPool) {
      for (const a of extractAestheticAttributes(`${it.label} ${it.text}`)) {
        const entry = recentCounts.get(a.canonicalKey) || { label: a.label, dim: a.dimension, items: [] };
        entry.items.push(it);
        recentCounts.set(a.canonicalKey, entry);
      }
    }

    const topEarlier = Array.from(earlierCounts.entries()).sort((a, b) => b[1].items.length - a[1].items.length)[0];
    const topRecent = Array.from(recentCounts.entries())
      .filter(([key]) => !topEarlier || key !== topEarlier[0])
      .sort((a, b) => b[1].items.length - a[1].items.length)[0];

    if (topEarlier && topRecent) {
      const combined = [...topEarlier[1].items, ...topRecent[1].items];
      const uniqueByFp = Array.from(new Map(combined.map((i) => [i.fingerprint, i])).values());
      const projectCount = new Set(uniqueByFp.map((i) => i.projectId).filter(Boolean)).size;
      const strength = mapEvidenceStrengthLabel({
        isConfirmedByCreator: false,
        independentSourceCount: uniqueByFp.length,
        independentProjectCount: projectCount,
      });

      observations.push({
        id: `obs_evo_${topEarlier[0]}_to_${topRecent[0]}`,
        ownerId,
        type: 'evolution',
        label: `From ${topEarlier[1].label.toLowerCase()} toward ${topRecent[1].label.toLowerCase()}`,
        summary: `Earlier references leaned toward ${topEarlier[1].label.toLowerCase()}; recent work has shifted toward ${topRecent[1].label.toLowerCase()}.`,
        dimensions: Array.from(new Set([topEarlier[1].dim, topRecent[1].dim])),
        evidenceIds: uniqueByFp.map((i) => i.id),
        sourceMioIds: uniqueByFp.filter((i) => i.kind === 'mio').map((i) => i.id),
        relatedGraphNodeIds: Array.from(
          new Set(uniqueByFp.flatMap((i) => i.relatedGraphNodeIds || []))
        ),
        independentSourceCount: uniqueByFp.length,
        independentProjectCount: projectCount,
        evidenceRefs: toEvidenceRefs(uniqueByFp),
        evolutionSpan: {
          earlierLabel: topEarlier[1].label,
          recentLabel: topRecent[1].label,
        },
        scope: 'project',
        evidenceStrengthScore: strength.score,
        evidenceStrengthLabel: strength.label,
        confidence: strength.score,
        status: 'proposed',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
  }

  return observations.sort((a, b) => b.evidenceStrengthScore - a.evidenceStrengthScore);
}
