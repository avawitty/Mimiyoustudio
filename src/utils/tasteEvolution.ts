/**
 * MIMI.YOU — Temporal Taste Evolution Engine
 *
 * Separates temporal layers so temporary experiments never overwrite personal taste:
 * - Current session
 * - Active project
 * - Recent exploration (<= 30 days)
 * - Long-term approved preferences
 * - Dormant interests (> 30 days, not recently active)
 *
 * Produces the Taste Graph Overview evolution timeline:
 * Earlier -> Recently -> Emerging (explicitly distinguishing project vs personal).
 */

import type { AestheticDimension, AestheticObservation } from '../types/aestheticIntelligence';
import { extractAestheticAttributes } from '../services/semanticRetrievalService';
import type { PatternEvidenceItem } from './aestheticPatternEngine';

export interface TemporalMotifSummary {
  canonicalKey: string;
  label: string;
  dimension: AestheticDimension;
  scope: 'project' | 'personal';
  evidenceCount: number;
  evidenceIds: string[];
  latestTimestampIso: string;
}

export interface TasteEvolutionTimeline {
  earlier: TemporalMotifSummary[];
  recently: TemporalMotifSummary[];
  emerging: TemporalMotifSummary[];
  dormantInterests: TemporalMotifSummary[];
  longTermApproved: TemporalMotifSummary[];
  activeProjectFocus: TemporalMotifSummary[];
  hasSufficientHistory: boolean;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function buildTasteEvolutionTimeline(params: {
  ownerId: string;
  items: PatternEvidenceItem[];
  observations?: AestheticObservation[];
  activeProjectId?: string;
  recentWindowDays?: number;
  nowMs?: number;
}): TasteEvolutionTimeline {
  const {
    ownerId,
    items,
    observations = [],
    activeProjectId,
    recentWindowDays = 30,
    nowMs = Date.now(),
  } = params;

  const recentCutoffMs = nowMs - recentWindowDays * DAY_MS;

  const eligible = items.filter(
    (it) =>
      it &&
      it.ownerId === ownerId &&
      !it.isDemoSample &&
      it.approvalState !== 'rejected' &&
      it.approvalState !== 'revoked' &&
      it.allowMemory !== false &&
      it.allowReuse !== false
  );

  if (eligible.length === 0 && observations.length === 0) {
    return {
      earlier: [],
      recently: [],
      emerging: [],
      dormantInterests: [],
      longTermApproved: [],
      activeProjectFocus: [],
      hasSufficientHistory: false,
    };
  }

  interface BucketAcc {
    canonicalKey: string;
    label: string;
    dimension: AestheticDimension;
    scope: 'project' | 'personal';
    evidenceIds: Set<string>;
    latestMs: number;
  }

  const collectIntoBucket = (
    bucket: Map<string, BucketAcc>,
    item: PatternEvidenceItem,
    forcedScope?: 'project' | 'personal'
  ) => {
    const ts = Date.parse(item.createdAt);
    const ms = Number.isNaN(ts) ? nowMs : ts;
    const isPersonal =
      forcedScope === 'personal' ||
      (item.scope === 'personal' &&
        (item.approvalState === 'approved' ||
          item.approvalState === 'confirmed' ||
          item.approvalState === 'applied'));
    const scope: 'project' | 'personal' = isPersonal ? 'personal' : 'project';

    const attrs = extractAestheticAttributes(`${item.label} ${item.text}`);
    for (const attr of attrs) {
      const acc = bucket.get(attr.canonicalKey) || {
        canonicalKey: attr.canonicalKey,
        label: attr.label,
        dimension: attr.dimension,
        scope,
        evidenceIds: new Set<string>(),
        latestMs: ms,
      };
      acc.evidenceIds.add(item.id);
      if (ms > acc.latestMs) acc.latestMs = ms;
      if (scope === 'personal') acc.scope = 'personal';
      bucket.set(attr.canonicalKey, acc);
    }
  };

  const earlierMap = new Map<string, BucketAcc>();
  const recentMap = new Map<string, BucketAcc>();
  const approvedMap = new Map<string, BucketAcc>();
  const projectMap = new Map<string, BucketAcc>();

  for (const item of eligible) {
    const ts = Date.parse(item.createdAt);
    const ms = Number.isNaN(ts) ? nowMs : ts;

    if (ms < recentCutoffMs) {
      collectIntoBucket(earlierMap, item);
    } else {
      collectIntoBucket(recentMap, item);
    }

    if (
      item.scope === 'personal' &&
      (item.approvalState === 'approved' ||
        item.approvalState === 'confirmed' ||
        item.approvalState === 'applied')
    ) {
      collectIntoBucket(approvedMap, item, 'personal');
    }

    if (activeProjectId && item.projectId === activeProjectId) {
      collectIntoBucket(projectMap, item, 'project');
    }
  }

  const toSortedSummaries = (map: Map<string, BucketAcc>, max = 4): TemporalMotifSummary[] =>
    Array.from(map.values())
      .map((acc) => ({
        canonicalKey: acc.canonicalKey,
        label: acc.label,
        dimension: acc.dimension,
        scope: acc.scope,
        evidenceCount: acc.evidenceIds.size,
        evidenceIds: Array.from(acc.evidenceIds),
        latestTimestampIso: new Date(acc.latestMs).toISOString(),
      }))
      .sort((a, b) => b.evidenceCount - a.evidenceCount || Date.parse(b.latestTimestampIso) - Date.parse(a.latestTimestampIso))
      .slice(0, max);

  const earlier = toSortedSummaries(earlierMap, 4);
  const recently = toSortedSummaries(recentMap, 4);
  const longTermApproved = toSortedSummaries(approvedMap, 6);
  const activeProjectFocus = toSortedSummaries(projectMap, 4);

  // Dormant interests: present in earlier window, NOT active in recent window
  const recentKeys = new Set(recentMap.keys());
  const dormantMap = new Map<string, BucketAcc>();
  for (const [k, acc] of earlierMap.entries()) {
    if (!recentKeys.has(k)) dormantMap.set(k, acc);
  }
  const dormantInterests = toSortedSummaries(dormantMap, 4);

  // Emerging: recent motifs not yet confirmed in earlier window, or proposed emergence observations
  const earlierKeys = new Set(earlierMap.keys());
  const emergingFromRecent = Array.from(recentMap.values())
    .filter((acc) => !earlierKeys.has(acc.canonicalKey))
    .map((acc) => ({
      canonicalKey: acc.canonicalKey,
      label: acc.label,
      dimension: acc.dimension,
      scope: 'project' as const,
      evidenceCount: acc.evidenceIds.size,
      evidenceIds: Array.from(acc.evidenceIds),
      latestTimestampIso: new Date(acc.latestMs).toISOString(),
    }));

  const emergingFromObs: TemporalMotifSummary[] = observations
    .filter((o) => o.type === 'emergence' && o.status !== 'dismissed' && o.status !== 'suppressed' && o.status !== 'revoked')
    .map((o) => ({
      canonicalKey: o.id,
      label: o.correctedLabel || o.label,
      dimension: o.dimensions[0] || 'material',
      scope: o.scope === 'personal' && o.status === 'confirmed' ? 'personal' : 'project',
      evidenceCount: o.independentSourceCount,
      evidenceIds: o.evidenceIds,
      latestTimestampIso: o.updatedAt,
    }));

  const seenEmerging = new Set<string>();
  const emerging: TemporalMotifSummary[] = [];
  for (const entry of [...emergingFromObs, ...emergingFromRecent]) {
    const key = entry.label.toLowerCase();
    if (seenEmerging.has(key)) continue;
    seenEmerging.add(key);
    emerging.push(entry);
    if (emerging.length >= 4) break;
  }

  return {
    earlier,
    recently,
    emerging,
    dormantInterests,
    longTermApproved,
    activeProjectFocus,
    hasSufficientHistory:
      earlier.length > 0 || recently.length > 0 || emerging.length > 0 || longTermApproved.length > 0,
  };
}
