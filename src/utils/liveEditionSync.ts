import type { PublicationVisibility, ZineMetadata } from '../types';
import { getZinePublication } from '../services/localArchive';

const LIVE_SYNC_STORAGE_KEY = 'mimi_live_edition_sync_v1';

export interface LiveEditionSyncRecord {
  zineId: string;
  visibility: 'public' | 'unlisted';
  signature: string;
  slug?: string;
  shareToken?: string;
  livePath?: string | null;
  syncedAt: number;
}

export interface LiveEditionSyncState {
  isLive: boolean;
  visibility: 'public' | 'unlisted' | 'private';
  hasPendingUpdates: boolean;
  lastSyncedAt?: number;
  livePath?: string | null;
}

function fnv1aHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return `${input.length.toString(36)}_${hash.toString(36)}`;
}

function compactMediaDigest(url: unknown): string {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 220) return trimmed;
  return `${trimmed.slice(0, 64)}:${trimmed.length}:${trimmed.slice(-48)}`;
}

/**
 * Computes a deterministic signature of the visible editorial content of a zine
 * (title, subtitle, tone, cover, prose, and plate visuals/copy) so the UI can detect
 * when a live Proscenium or searchable unlisted edition has local edits waiting to be pushed.
 */
export function computeEditionLiveSignature(zine: ZineMetadata | null | undefined): string {
  if (!zine) return '';
  const pages = Array.isArray(zine.content?.pages) ? zine.content.pages : [];
  const parts: string[] = [
    String(zine.title || ''),
    String(zine.subtitle || ''),
    String(zine.tone || ''),
    String(zine.authorCredit || ''),
    compactMediaDigest(zine.coverImageUrl || zine.content?.coverMediaUrl),
    String(zine.content?.oracular_mirror || ''),
    String(zine.content?.expanded_reflection || ''),
    String(zine.content?.structuralConclusion || ''),
    compactMediaDigest(zine.content?.screenwritePlate?.imageUrl),
    compactMediaDigest(zine.content?.conclusionPlate?.imageUrl),
    compactMediaDigest(zine.content?.semioticTouchpoints?.object?.imageUrl),
    ...pages.map((p: any, idx: number) =>
      [
        idx,
        String(p?.headline || ''),
        String(p?.subhead || ''),
        String(p?.bodyCopy || ''),
        String(p?.caption || ''),
        compactMediaDigest(p?.originalMediaUrl || p?.imageUrl),
      ].join('|')
    ),
  ];
  return fnv1aHash(parts.join('\n'));
}

function readSyncMap(): Record<string, LiveEditionSyncRecord> {
  if (typeof window === 'undefined' || !window.localStorage) return {};
  try {
    const raw = window.localStorage.getItem(LIVE_SYNC_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeSyncMap(map: Record<string, LiveEditionSyncRecord>): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(LIVE_SYNC_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Non-fatal storage quota issue
  }
}

export function recordLiveEditionSynced(
  zine: ZineMetadata,
  visibility: PublicationVisibility,
  meta: { slug?: string; shareToken?: string; livePath?: string | null } = {}
): void {
  const zineId = String(zine?.id || '').trim();
  if (!zineId) return;
  const map = readSyncMap();
  if (visibility === 'public' || visibility === 'unlisted') {
    map[zineId] = {
      zineId,
      visibility,
      signature: computeEditionLiveSignature(zine),
      slug: meta.slug || zine.slug,
      shareToken: meta.shareToken,
      livePath: meta.livePath ?? null,
      syncedAt: Date.now(),
    };
  } else {
    delete map[zineId];
  }
  writeSyncMap(map);
}

export function clearLiveEditionSync(zineId: string): void {
  const clean = String(zineId || '').trim();
  if (!clean) return;
  const map = readSyncMap();
  if (map[clean]) {
    delete map[clean];
    writeSyncMap(map);
  }
}

export function getLiveEditionSyncRecord(zineId: string): LiveEditionSyncRecord | null {
  const clean = String(zineId || '').trim();
  if (!clean) return null;
  const map = readSyncMap();
  return map[clean] || null;
}

export function getLiveEditionSyncState(
  zine: ZineMetadata | null | undefined,
  sessionBaselineSignature?: string | null
): LiveEditionSyncState {
  if (!zine?.id) {
    return { isLive: false, visibility: 'private', hasPendingUpdates: false };
  }

  const record = getLiveEditionSyncRecord(zine.id);
  const localPub = getZinePublication(zine.id);

  let visibility: 'public' | 'unlisted' | 'private' = 'private';
  if (record?.visibility === 'public' || record?.visibility === 'unlisted') {
    visibility = record.visibility;
  } else if (localPub?.visibility === 'public' || localPub?.visibility === 'unlisted') {
    visibility = localPub.visibility;
  } else if (zine.visibility === 'public' || zine.isPublic) {
    visibility = 'public';
  } else if (zine.visibility === 'unlisted') {
    visibility = 'unlisted';
  }

  if (visibility === 'private') {
    return { isLive: false, visibility: 'private', hasPendingUpdates: false };
  }

  const currentSig = computeEditionLiveSignature(zine);
  const referenceSig = record?.signature || sessionBaselineSignature || currentSig;

  return {
    isLive: true,
    visibility,
    hasPendingUpdates: Boolean(referenceSig && currentSig !== referenceSig),
    lastSyncedAt: record?.syncedAt,
    livePath: record?.livePath ?? null,
  };
}
