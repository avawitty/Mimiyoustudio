import type { ZineMetadata } from '../types';

export type ArchetypeTrackerScope = 'all' | 'community' | 'personal';

export type ArchetypeCadence = 'trending' | 'established' | 'emerging';

export interface ScryArchetypeEntry {
  id: string;
  name: string;
  count: number;
  sharePct: number;
  userCount: number;
  dominantTone: string;
  cadence: ArchetypeCadence;
  recentTitles: string[];
  sampleHandles: string[];
  latestTimestamp: number;
  isUserReceived: boolean;
}

export interface ScryArchetypeTrackerReport {
  scope: ArchetypeTrackerScope;
  totalZinesTracked: number;
  uniqueArchetypes: number;
  uniqueCurators: number;
  topArchetype: ScryArchetypeEntry | null;
  entries: ScryArchetypeEntry[];
}

const GENERIC_PLACEHOLDER_ARCHETYPES = new Set([
  '',
  'untitled',
  'unknown',
  'none',
  'n/a',
  'default',
  'zine',
  'editorial',
]);

function normalizeArchetypeKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/^the\s+/i, 'the ')
    .replace(/[^a-z0-9\s/-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanDisplayArchetype(raw: string): string {
  const trimmed = raw.replace(/\s+/g, ' ').trim();
  if (!trimmed) return '';
  // Strip wrapping quotes if model returned quoted strings
  return trimmed.replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim();
}

/**
 * Resolves the canonical zine archetype identity from a ZineMetadata document.
 * Checks `content.archetype_identity` first, then celestial/brief fallbacks.
 */
export function extractZineArchetypeName(zine: ZineMetadata | null | undefined): string | null {
  if (!zine) return null;
  const content = zine.content as any;
  const candidates: unknown[] = [
    content?.archetype_identity,
    content?.celestialCalibration?.zineArchetype,
    content?.editorialBrief?.dominantArchetype,
    content?.tombstoneManifest?.dominantArchetype,
    (zine as any)?.archetypeIdentity,
  ];

  for (const candidate of candidates) {
    if (typeof candidate !== 'string') continue;
    const cleaned = cleanDisplayArchetype(candidate);
    const normalized = normalizeArchetypeKey(cleaned);
    if (
      cleaned.length >= 2 &&
      cleaned.length <= 120 &&
      !GENERIC_PLACEHOLDER_ARCHETYPES.has(normalized)
    ) {
      return cleaned;
    }
  }

  return null;
}

function resolveCuratorIdentity(zine: ZineMetadata): { key: string; handle: string } {
  const rawHandle = (zine.userHandle || '').replace(/^@+/, '').trim();
  const uid = (zine.userId || '').trim();
  if (rawHandle) {
    return {
      key: uid || `handle:${rawHandle.toLowerCase()}`,
      handle: `@${rawHandle}`,
    };
  }
  if (uid) {
    return {
      key: uid,
      handle: uid.startsWith('ghost_') ? '@local_curator' : `@${uid.slice(0, 10)}`,
    };
  }
  return { key: 'unknown_curator', handle: '@curator' };
}

function toTimestampMs(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  if (value && typeof value === 'object' && 'toMillis' in value && typeof (value as any).toMillis === 'function') {
    try {
      const ms = (value as any).toMillis();
      if (Number.isFinite(ms)) return ms;
    } catch {
      // Ignore
    }
  }
  return 0;
}

/**
 * Aggregates zine archetypes received across personal and community zines into
 * a ranked Scry tracker report.
 */
export function buildScryArchetypeTrackerReport(params: {
  personalZines: ZineMetadata[];
  communityZines: ZineMetadata[];
  scope: ArchetypeTrackerScope;
  currentUid?: string | null;
  nowMs?: number;
}): ScryArchetypeTrackerReport {
  const { personalZines, communityZines, scope, currentUid, nowMs = Date.now() } = params;

  const personalIds = new Set<string>();
  const personalArchetypeKeys = new Set<string>();

  for (const z of personalZines) {
    if (z?.id) personalIds.add(z.id);
    const arch = extractZineArchetypeName(z);
    if (arch) personalArchetypeKeys.add(normalizeArchetypeKey(arch));
  }

  // Deduplicate zines by id according to selected scope
  const scopedMap = new Map<string, ZineMetadata>();
  if (scope === 'personal') {
    for (const z of personalZines) {
      if (z?.id) scopedMap.set(z.id, z);
    }
  } else if (scope === 'community') {
    for (const z of communityZines) {
      if (z?.id) scopedMap.set(z.id, z);
    }
  } else {
    for (const z of communityZines) {
      if (z?.id) scopedMap.set(z.id, z);
    }
    for (const z of personalZines) {
      if (z?.id) scopedMap.set(z.id, z);
    }
  }

  const scopedZines = Array.from(scopedMap.values());

  interface Bucket {
    id: string;
    displayCounts: Map<string, number>;
    count: number;
    curatorKeys: Set<string>;
    sampleHandles: Set<string>;
    toneCounts: Map<string, number>;
    recentZines: { title: string; ts: number }[];
    latestTimestamp: number;
    recentWindowCount: number;
    isUserReceived: boolean;
  }

  const buckets = new Map<string, Bucket>();
  const globalCurators = new Set<string>();
  let totalZinesTracked = 0;
  const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

  for (const zine of scopedZines) {
    const archetype = extractZineArchetypeName(zine);
    if (!archetype) continue;

    totalZinesTracked++;
    const key = normalizeArchetypeKey(archetype);
    const curator = resolveCuratorIdentity(zine);
    globalCurators.add(curator.key);

    const ts = toTimestampMs(zine.timestamp);
    const isRecent = ts > 0 && nowMs - ts <= SEVEN_DAYS_MS;
    const ownedByCurrentUser =
      personalIds.has(zine.id) ||
      Boolean(currentUid && zine.userId && zine.userId === currentUid) ||
      personalArchetypeKeys.has(key);

    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        id: key.replace(/\s+/g, '-'),
        displayCounts: new Map(),
        count: 0,
        curatorKeys: new Set(),
        sampleHandles: new Set(),
        toneCounts: new Map(),
        recentZines: [],
        latestTimestamp: 0,
        recentWindowCount: 0,
        isUserReceived: false,
      };
      buckets.set(key, bucket);
    }

    bucket.count += 1;
    bucket.displayCounts.set(archetype, (bucket.displayCounts.get(archetype) || 0) + 1);
    bucket.curatorKeys.add(curator.key);
    bucket.sampleHandles.add(curator.handle);
    if (zine.tone) {
      bucket.toneCounts.set(zine.tone, (bucket.toneCounts.get(zine.tone) || 0) + 1);
    }
    if (zine.title) {
      bucket.recentZines.push({ title: zine.title.trim(), ts });
    }
    if (ts > bucket.latestTimestamp) {
      bucket.latestTimestamp = ts;
    }
    if (isRecent) {
      bucket.recentWindowCount += 1;
    }
    if (ownedByCurrentUser) {
      bucket.isUserReceived = true;
    }
  }

  const entries: ScryArchetypeEntry[] = Array.from(buckets.values())
    .map((bucket) => {
      // Pick the most frequent display spelling
      let canonicalName = '';
      let maxSpellingCount = -1;
      for (const [label, c] of bucket.displayCounts.entries()) {
        if (c > maxSpellingCount) {
          maxSpellingCount = c;
          canonicalName = label;
        }
      }

      // Pick dominant tone
      let dominantTone = 'Editorial';
      let maxToneCount = -1;
      for (const [tone, c] of bucket.toneCounts.entries()) {
        if (c > maxToneCount) {
          maxToneCount = c;
          dominantTone = tone;
        }
      }

      const sortedTitles = Array.from(
        new Set(
          bucket.recentZines
            .sort((a, b) => b.ts - a.ts)
            .map((item) => item.title)
            .filter(Boolean)
        )
      ).slice(0, 3);

      const sharePct =
        totalZinesTracked > 0 ? Math.round((bucket.count / totalZinesTracked) * 100) : 0;

      const cadence: ArchetypeCadence =
        bucket.recentWindowCount >= 2 || (bucket.recentWindowCount >= 1 && bucket.count >= 2)
          ? 'trending'
          : bucket.count >= 2
          ? 'established'
          : 'emerging';

      return {
        id: bucket.id,
        name: canonicalName,
        count: bucket.count,
        sharePct,
        userCount: bucket.curatorKeys.size,
        dominantTone,
        cadence,
        recentTitles: sortedTitles,
        sampleHandles: Array.from(bucket.sampleHandles).slice(0, 3),
        latestTimestamp: bucket.latestTimestamp,
        isUserReceived: bucket.isUserReceived,
      };
    })
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      if (b.userCount !== a.userCount) return b.userCount - a.userCount;
      return b.latestTimestamp - a.latestTimestamp;
    });

  return {
    scope,
    totalZinesTracked,
    uniqueArchetypes: entries.length,
    uniqueCurators: globalCurators.size,
    topArchetype: entries[0] || null,
    entries,
  };
}

export function buildArchetypeScrySeedPrompt(entry: ScryArchetypeEntry): string {
  const examples =
    entry.recentTitles.length > 0
      ? ` Reference lineage: ${entry.recentTitles.slice(0, 2).join(' · ')}.`
      : '';
  return `Compose a museum-editorial monograph investigating the "${entry.name}" zine archetype in a ${entry.dominantTone} register.${examples}`;
}
