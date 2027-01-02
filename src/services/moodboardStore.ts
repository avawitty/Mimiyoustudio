import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import type {
  ClinicalAuditReport,
  PocketItem,
  RefractionAnalyticalLens,
  ResearchFinding,
  SpecimenRecord,
  WardrobeItem,
  ZineMetadata,
} from '../types';
import {
  db,
  handleFirestoreError,
  isCloudUser,
  OperationType,
  uploadMediaToStorage,
} from './firebase';
import { saveWorkspaceRecord, workspaceRecords } from './workspaceRecords';

export const MOODBOARD_ID_PREFIX = 'mimi_moodboard_v1_';
const LOCAL_STORAGE_KEY_PREFIX = 'mimi_moodboards_cache_v1_';
export const MOODBOARDS_UPDATED_EVENT = 'mimi:moodboards-updated';
export const MOODBOARD_SHARE_PAYLOAD_KIND = 'mimi_moodboard_v1';

export type MoodboardBackground = 'paper' | 'dots' | 'grid' | 'obsidian';

export type MoodboardItemKind =
  | 'image'
  | 'note'
  | 'swatch'
  | 'artifact'
  | 'refraction_card';

export type MoodboardArtifactSourceType =
  | 'pocket'
  | 'wardrobe'
  | 'specimen'
  | 'scry'
  | 'zine'
  | 'upload';

export interface MoodboardArtifactRef {
  sourceType: MoodboardArtifactSourceType;
  sourceId: string;
  sourceChamber: 'archive' | 'wardrobe' | 'darkroom' | 'scry' | 'studio';
  accessionCode?: string;
  label: string;
  subtitle?: string;
}

export interface MoodboardItem {
  id: string;
  kind: MoodboardItemKind;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  zIndex: number;
  title: string;
  body?: string;
  imageUrl?: string;
  colorHex?: string;
  noteTone?: 'ivory' | 'blush' | 'sage' | 'ink' | 'butter';
  tags?: string[];
  artifactRef?: MoodboardArtifactRef;
  reportId?: string;
  reportSnapshot?: {
    diagnosisTitle: string;
    summaryQuote: string;
    resonanceScore: number;
    stabilityPercent: number;
    chromaticMandate: string;
    materialProvenance: string;
    semioticDensity: string;
    analyticalLens?: RefractionAnalyticalLens;
    analyzedAt: number;
  };
  createdAt: number;
}

export interface MoodboardConnection {
  id: string;
  fromId: string;
  toId: string;
  label?: string;
  style?: 'solid' | 'dashed';
}

export interface MoodboardViewport {
  x: number;
  y: number;
  zoom: number;
}

export interface MoodboardRecord {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  background: MoodboardBackground;
  viewport: MoodboardViewport;
  items: MoodboardItem[];
  connections: MoodboardConnection[];
  refractionReports: ClinicalAuditReport[];
  shareToken?: string;
  shareUrl?: string;
  shareVersion?: number;
  sharePublishedAt?: number;
  shareAuthorHandle?: string;
  createdAt: number;
  updatedAt: number;
}

export interface MoodboardArtifactCandidate {
  key: string;
  sourceType: MoodboardArtifactSourceType;
  sourceId: string;
  sourceChamber: 'archive' | 'wardrobe' | 'darkroom' | 'scry' | 'studio';
  title: string;
  subtitle: string;
  imageUrl?: string;
  body?: string;
  tags?: string[];
  colors?: string[];
  accessionCode?: string;
}

export interface SharedMoodboardPayload {
  kind: typeof MOODBOARD_SHARE_PAYLOAD_KIND;
  schemaVersion: 1;
  board: Omit<MoodboardRecord, 'ownerId'> & { authorHandle: string };
}

function localKey(uid: string): string {
  return `${LOCAL_STORAGE_KEY_PREFIX}${encodeURIComponent(uid || 'ghost_user')}`;
}

export function isMoodboardId(id: string | undefined | null): boolean {
  return typeof id === 'string' && id.startsWith(MOODBOARD_ID_PREFIX);
}

export function isValidMoodboardShareToken(token: string | undefined | null): boolean {
  return typeof token === 'string' && /^shr_[A-Za-z0-9_-]{24,96}$/.test(token.trim());
}

export function createMoodboardId(): string {
  return `${MOODBOARD_ID_PREFIX}${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

export function createMoodboardItemId(): string {
  return `mbi_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createMoodboardShareToken(): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
  const length = 32;
  let randomPart = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < length; i++) {
      randomPart += alphabet[bytes[i] % alphabet.length];
    }
  } else {
    for (let i = 0; i < length; i++) {
      randomPart += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }
  return `shr_${randomPart}`;
}

export function buildMoodboardSlug(title: string, id: string): string {
  const base = String(title || 'moodboard')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 56);
  const suffix = String(id || 'board')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(-8);
  const combined = `${base || 'moodboard'}-${suffix || 'board'}`
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
  if (/^[a-z0-9][a-z0-9-]{1,95}$/.test(combined)) return combined;
  return `moodboard-${Date.now().toString(36)}`;
}

export function buildMoodboardShareUrl(shareToken: string, origin?: string): string {
  const base =
    origin ||
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://mimiyou.app');
  return `${base.replace(/\/+$/, '')}/moodboard?share=${encodeURIComponent(shareToken)}`;
}

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function sanitizeSafeUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (/^javascript:/i.test(trimmed)) return undefined;
  if (/^(https?:\/\/|\/|data:image\/|blob:)/i.test(trimmed)) return trimmed;
  return undefined;
}

export function normalizeMoodboardItem(
  raw: Partial<MoodboardItem>,
  fallbackIndex = 0
): MoodboardItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const kind: MoodboardItemKind =
    raw.kind === 'image' ||
    raw.kind === 'note' ||
    raw.kind === 'swatch' ||
    raw.kind === 'artifact' ||
    raw.kind === 'refraction_card'
      ? raw.kind
      : 'note';

  const id =
    typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim().slice(0, 96)
      : `mbi_norm_${fallbackIndex}_${Date.now().toString(36)}`;

  const imageUrl = sanitizeSafeUrl(raw.imageUrl);
  const noteTone: MoodboardItem['noteTone'] =
    raw.noteTone === 'ivory' ||
    raw.noteTone === 'blush' ||
    raw.noteTone === 'sage' ||
    raw.noteTone === 'ink' ||
    raw.noteTone === 'butter'
      ? raw.noteTone
      : 'ivory';

  const colorHex =
    typeof raw.colorHex === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(raw.colorHex.trim())
      ? raw.colorHex.trim()
      : kind === 'swatch'
      ? '#C8B8A6'
      : undefined;

  const defaultWidth =
    kind === 'swatch'
      ? 180
      : kind === 'note'
      ? 240
      : kind === 'refraction_card'
      ? 310
      : 260;
  const defaultHeight =
    kind === 'swatch'
      ? 150
      : kind === 'note'
      ? 190
      : kind === 'refraction_card'
      ? 240
      : 300;

  let artifactRef: MoodboardArtifactRef | undefined;
  if (raw.artifactRef && typeof raw.artifactRef === 'object' && raw.artifactRef.sourceId) {
    const srcType: MoodboardArtifactSourceType =
      raw.artifactRef.sourceType === 'pocket' ||
      raw.artifactRef.sourceType === 'wardrobe' ||
      raw.artifactRef.sourceType === 'specimen' ||
      raw.artifactRef.sourceType === 'scry' ||
      raw.artifactRef.sourceType === 'zine' ||
      raw.artifactRef.sourceType === 'upload'
        ? raw.artifactRef.sourceType
        : 'pocket';
    const srcChamber: MoodboardArtifactRef['sourceChamber'] =
      raw.artifactRef.sourceChamber === 'archive' ||
      raw.artifactRef.sourceChamber === 'wardrobe' ||
      raw.artifactRef.sourceChamber === 'darkroom' ||
      raw.artifactRef.sourceChamber === 'scry' ||
      raw.artifactRef.sourceChamber === 'studio'
        ? raw.artifactRef.sourceChamber
        : 'archive';
    artifactRef = {
      sourceType: srcType,
      sourceId: String(raw.artifactRef.sourceId).trim().slice(0, 128),
      sourceChamber: srcChamber,
      accessionCode: raw.artifactRef.accessionCode
        ? String(raw.artifactRef.accessionCode).trim().slice(0, 40)
        : undefined,
      label: String(raw.artifactRef.label || raw.title || 'Artifact').trim().slice(0, 100),
      subtitle: raw.artifactRef.subtitle
        ? String(raw.artifactRef.subtitle).trim().slice(0, 140)
        : undefined,
    };
  }

  return {
    id,
    kind,
    x: clampNumber(raw.x, 120 + (fallbackIndex % 4) * 290, -24000, 24000),
    y: clampNumber(raw.y, 120 + Math.floor(fallbackIndex / 4) * 240, -24000, 24000),
    width: clampNumber(raw.width, defaultWidth, 120, 1200),
    height: clampNumber(raw.height, defaultHeight, 90, 1200),
    rotation: clampNumber(raw.rotation, 0, -45, 45),
    zIndex: Math.round(clampNumber(raw.zIndex, fallbackIndex + 1, 1, 10000)),
    title:
      typeof raw.title === 'string' && raw.title.trim()
        ? raw.title.trim().slice(0, 140)
        : kind === 'swatch'
        ? colorHex || 'Color Swatch'
        : kind === 'refraction_card'
        ? 'Refraction Report'
        : kind === 'image'
        ? 'Untitled Image'
        : 'Curatorial Note',
    body: typeof raw.body === 'string' ? raw.body.slice(0, 1600) : undefined,
    imageUrl,
    colorHex,
    noteTone,
    tags: Array.isArray(raw.tags)
      ? raw.tags
          .filter((t): t is string => typeof t === 'string' && Boolean(t.trim()))
          .map((t) => t.trim().slice(0, 40))
          .slice(0, 12)
      : undefined,
    artifactRef,
    reportId:
      typeof raw.reportId === 'string' && raw.reportId.trim()
        ? raw.reportId.trim().slice(0, 128)
        : undefined,
    reportSnapshot: raw.reportSnapshot && typeof raw.reportSnapshot === 'object'
      ? {
          diagnosisTitle: String(raw.reportSnapshot.diagnosisTitle || 'Refraction Audit').slice(0, 140),
          summaryQuote: String(raw.reportSnapshot.summaryQuote || '').slice(0, 380),
          resonanceScore: clampNumber(raw.reportSnapshot.resonanceScore, 0, 0, 100),
          stabilityPercent: clampNumber(raw.reportSnapshot.stabilityPercent, 0, 0, 100),
          chromaticMandate: String(raw.reportSnapshot.chromaticMandate || '').slice(0, 240),
          materialProvenance: String(raw.reportSnapshot.materialProvenance || '').slice(0, 240),
          semioticDensity: String(raw.reportSnapshot.semioticDensity || '').slice(0, 240),
          analyticalLens: raw.reportSnapshot.analyticalLens,
          analyzedAt: Number(raw.reportSnapshot.analyzedAt) || Date.now(),
        }
      : undefined,
    createdAt: Number.isFinite(raw.createdAt) ? Number(raw.createdAt) : Date.now(),
  };
}

export function normalizeMoodboard(
  raw: Partial<MoodboardRecord>,
  uid: string
): MoodboardRecord {
  const now = Date.now();
  const id = isMoodboardId(raw.id) ? raw.id! : createMoodboardId();
  const background: MoodboardBackground =
    raw.background === 'paper' ||
    raw.background === 'dots' ||
    raw.background === 'grid' ||
    raw.background === 'obsidian'
      ? raw.background
      : 'dots';

  const items = Array.isArray(raw.items)
    ? raw.items
        .map((item, idx) => normalizeMoodboardItem(item, idx))
        .filter((item): item is MoodboardItem => Boolean(item))
        .slice(0, 120)
    : [];

  const itemIds = new Set(items.map((item) => item.id));
  const connections: MoodboardConnection[] = Array.isArray(raw.connections)
    ? raw.connections
        .filter(
          (conn): conn is MoodboardConnection =>
            Boolean(conn) &&
            typeof conn.fromId === 'string' &&
            typeof conn.toId === 'string' &&
            conn.fromId !== conn.toId &&
            itemIds.has(conn.fromId) &&
            itemIds.has(conn.toId)
        )
        .slice(0, 160)
        .map((conn, idx) => ({
          id:
            typeof conn.id === 'string' && conn.id.trim()
              ? conn.id.trim().slice(0, 80)
              : `mbc_${idx}_${conn.fromId}_${conn.toId}`,
          fromId: conn.fromId,
          toId: conn.toId,
          label: typeof conn.label === 'string' ? conn.label.trim().slice(0, 60) : undefined,
          style: conn.style === 'dashed' ? 'dashed' : 'solid',
        }))
    : [];

  const refractionReports = Array.isArray(raw.refractionReports)
    ? raw.refractionReports
        .filter((r): r is ClinicalAuditReport => Boolean(r && typeof r === 'object' && r.id))
        .slice(0, 12)
    : [];

  const shareToken = isValidMoodboardShareToken(raw.shareToken)
    ? raw.shareToken!.trim()
    : undefined;

  return {
    id,
    ownerId: uid || raw.ownerId || 'ghost_user',
    title:
      typeof raw.title === 'string' && raw.title.trim()
        ? raw.title.trim().slice(0, 100)
        : 'Untitled Moodboard',
    description: typeof raw.description === 'string' ? raw.description.trim().slice(0, 220) : '',
    background,
    viewport: {
      x: clampNumber(raw.viewport?.x, 0, -24000, 24000),
      y: clampNumber(raw.viewport?.y, 0, -24000, 24000),
      zoom: clampNumber(raw.viewport?.zoom, 1, 0.25, 2.5),
    },
    items,
    connections,
    refractionReports,
    shareToken,
    shareUrl:
      typeof raw.shareUrl === 'string' && /^https?:\/\//i.test(raw.shareUrl.trim())
        ? raw.shareUrl.trim()
        : shareToken
        ? buildMoodboardShareUrl(shareToken)
        : undefined,
    shareVersion:
      typeof raw.shareVersion === 'number' && Number.isFinite(raw.shareVersion) && raw.shareVersion >= 1
        ? Math.round(raw.shareVersion)
        : undefined,
    sharePublishedAt:
      typeof raw.sharePublishedAt === 'number' && Number.isFinite(raw.sharePublishedAt)
        ? raw.sharePublishedAt
        : undefined,
    shareAuthorHandle:
      typeof raw.shareAuthorHandle === 'string' && raw.shareAuthorHandle.trim()
        ? raw.shareAuthorHandle.trim().slice(0, 60)
        : undefined,
    createdAt:
      typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) ? raw.createdAt : now,
    updatedAt:
      typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) ? raw.updatedAt : now,
  };
}

export function createStarterMoodboard(uid: string, title = 'Untitled Moodboard'): MoodboardRecord {
  const now = Date.now();
  return normalizeMoodboard(
    {
      id: createMoodboardId(),
      ownerId: uid,
      title,
      description: 'Spatial curation surface for references, garments, notes, and refraction studies.',
      background: 'dots',
      viewport: { x: 0, y: 0, zoom: 1 },
      items: [
        {
          id: createMoodboardItemId(),
          kind: 'note',
          x: 110,
          y: 96,
          width: 260,
          height: 190,
          zIndex: 1,
          noteTone: 'ivory',
          title: 'Direction',
          body: 'Drop images onto the canvas, pull pieces from The Pocket or Wardrobe, connect threads between motifs, and run a Refraction Report when the composition clicks.',
          tags: ['thesis'],
          createdAt: now,
        },
        {
          id: createMoodboardItemId(),
          kind: 'swatch',
          x: 410,
          y: 110,
          width: 175,
          height: 150,
          zIndex: 2,
          title: 'Warm Paper',
          colorHex: '#EDE6DA',
          tags: ['palette'],
          createdAt: now + 1,
        },
        {
          id: createMoodboardItemId(),
          kind: 'swatch',
          x: 615,
          y: 110,
          width: 175,
          height: 150,
          zIndex: 3,
          title: 'Oxblood Ink',
          colorHex: '#5E2329',
          tags: ['accent'],
          createdAt: now + 2,
        },
      ],
      connections: [],
      refractionReports: [],
      createdAt: now,
      updatedAt: now,
    },
    uid
  );
}

export function getLocalMoodboards(uid: string): MoodboardRecord[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(localKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item === 'object')
      .map((item) => normalizeMoodboard(item, uid))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function writeLocalMoodboards(uid: string, boards: MoodboardRecord[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    // Keep cache lean by omitting extremely huge data URLs only if quota throws
    localStorage.setItem(localKey(uid), JSON.stringify(boards.slice(0, 32)));
  } catch {
    try {
      const compact = boards.slice(0, 12).map((b) => ({
        ...b,
        items: b.items.map((item) =>
          item.imageUrl?.startsWith('data:') && item.imageUrl.length > 180_000
            ? { ...item, imageUrl: undefined }
            : item
        ),
      }));
      localStorage.setItem(localKey(uid), JSON.stringify(compact));
    } catch {
      // Ignore storage quota overflow — cloud record still holds full state
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(MOODBOARDS_UPDATED_EVENT, { detail: { uid } }));
  }
}

export async function fetchCompleteMoodboards(uid: string): Promise<MoodboardRecord[]> {
  const local = getLocalMoodboards(uid);
  let synced: MoodboardRecord[] = local;
  try {
    const rawList = await workspaceRecords.list<any>(uid, 'worktable', local);
    const fromRepo = rawList
      .filter((item) => item && isMoodboardId(item.id))
      .map((item) => normalizeMoodboard(item, uid));

    const merged = new Map<string, MoodboardRecord>();
    local.forEach((b) => merged.set(b.id, b));
    fromRepo.forEach((b) => {
      const prev = merged.get(b.id);
      if (!prev || b.updatedAt >= prev.updatedAt) {
        merged.set(b.id, b);
      }
    });
    synced = Array.from(merged.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    synced = local;
  }
  writeLocalMoodboards(uid, synced);
  return synced;
}

export async function saveMoodboard(
  uid: string,
  board: Partial<MoodboardRecord>
): Promise<MoodboardRecord> {
  const normalized = normalizeMoodboard({ ...board, updatedAt: Date.now() }, uid);
  const existing = getLocalMoodboards(uid).filter((b) => b.id !== normalized.id);
  const next = [normalized, ...existing].sort((a, b) => b.updatedAt - a.updatedAt);
  writeLocalMoodboards(uid, next);
  try {
    await saveWorkspaceRecord(uid, 'worktable', normalized);
  } catch {
    // Keep local save durable even if offline or rate-limited
  }
  return normalized;
}

export async function deleteMoodboard(
  uid: string,
  moodboardId: string
): Promise<MoodboardRecord[]> {
  if (!isMoodboardId(moodboardId)) {
    return getLocalMoodboards(uid);
  }
  try {
    await workspaceRecords.remove(uid, 'worktable', moodboardId);
  } catch {
    // Local delete still succeeds
  }
  const next = getLocalMoodboards(uid).filter((b) => b.id !== moodboardId);
  writeLocalMoodboards(uid, next);
  return next;
}

export function duplicateMoodboard(
  uid: string,
  source: MoodboardRecord,
  titleOverride?: string
): MoodboardRecord {
  const now = Date.now();
  const idMap = new Map<string, string>();
  const clonedItems = source.items.map((item) => {
    const newId = createMoodboardItemId();
    idMap.set(item.id, newId);
    return {
      ...item,
      id: newId,
      createdAt: now,
    };
  });
  const clonedConnections = source.connections
    .map((conn) => {
      const fromId = idMap.get(conn.fromId);
      const toId = idMap.get(conn.toId);
      if (!fromId || !toId) return null;
      return {
        ...conn,
        id: `mbc_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        fromId,
        toId,
      };
    })
    .filter((c): c is MoodboardConnection => Boolean(c));

  return normalizeMoodboard(
    {
      ...source,
      id: createMoodboardId(),
      ownerId: uid,
      title: titleOverride || `${source.title} (Copy)`.slice(0, 100),
      items: clonedItems,
      connections: clonedConnections,
      shareToken: undefined,
      shareUrl: undefined,
      shareVersion: undefined,
      sharePublishedAt: undefined,
      shareAuthorHandle: undefined,
      createdAt: now,
      updatedAt: now,
    },
    uid
  );
}

/**
 * Convert moodboard cards & referenced artifacts into PocketItem[] for the
 * existing Refraction Report engine (`generateClinicalAudit`).
 */
export function boardToPocketItems(board: MoodboardRecord, uid: string): PocketItem[] {
  const swatches = board.items
    .filter((i) => i.kind === 'swatch' && i.colorHex)
    .map((i) => i.colorHex!);

  const items: PocketItem[] = board.items
    .filter((i) => i.kind !== 'refraction_card')
    .map((item) => {
      const baseTags = [
        ...(item.tags || []),
        ...(item.artifactRef ? [item.artifactRef.sourceType] : []),
      ].filter(Boolean);

      if (item.kind === 'swatch') {
        return {
          id: item.id,
          userId: uid,
          type: 'palette',
          savedAt: item.createdAt || board.updatedAt,
          source: 'moodboard',
          content: {
            colors: item.colorHex ? [item.colorHex] : [],
            colorTheory: item.title,
            textExcerpt: item.body || `${item.title} (${item.colorHex || ''})`.trim(),
            tags: baseTags,
            sourceChamber: 'moodboard',
          },
        };
      }

      const excerptParts = [item.title, item.body, item.artifactRef?.subtitle]
        .filter((p): p is string => Boolean(p && p.trim()))
        .join(' — ');

      return {
        id: item.id,
        userId: uid,
        type: item.imageUrl ? 'image' : 'script',
        savedAt: item.createdAt || board.updatedAt,
        source: item.artifactRef?.sourceType || 'moodboard',
        content: {
          imageUrl: item.imageUrl,
          plateHeadline: item.title,
          textExcerpt: excerptParts || item.title,
          scriptHeadline: item.kind === 'note' ? item.title : undefined,
          scriptBody: item.kind === 'note' ? item.body || item.title : undefined,
          colors: item.colorHex ? [item.colorHex] : swatches.slice(0, 4),
          tags: baseTags,
          canonicalObjectId: item.artifactRef?.sourceId,
          sourceChamber: item.artifactRef?.sourceChamber || 'moodboard',
        },
      };
    });

  if (items.length === 0) {
    return [
      {
        id: board.id,
        userId: uid,
        type: 'script',
        savedAt: board.updatedAt,
        source: 'moodboard',
        content: {
          scriptHeadline: board.title,
          textExcerpt: board.description || board.title,
          colors: swatches,
          sourceChamber: 'moodboard',
        },
      },
    ];
  }

  return items;
}

export function buildArtifactCandidates(params: {
  pocketItems: PocketItem[];
  wardrobeItems: WardrobeItem[];
  specimens: SpecimenRecord[];
  scryFindings: ResearchFinding[];
  zines: ZineMetadata[];
}): MoodboardArtifactCandidate[] {
  const candidates: MoodboardArtifactCandidate[] = [];

  for (const item of params.pocketItems || []) {
    if (!item?.id) continue;
    const img =
      item.content?.imageUrl ||
      item.content?.coverImageUrl ||
      item.content?.posterImageUrl;
    const title =
      item.content?.plateHeadline ||
      item.content?.zineTitle ||
      item.content?.scriptHeadline ||
      item.content?.savedReport?.diagnosisTitle ||
      item.content?.fileName ||
      item.content?.textExcerpt?.slice(0, 48) ||
      `Pocket ${item.type}`;
    candidates.push({
      key: `pocket:${item.id}`,
      sourceType: 'pocket',
      sourceId: item.id,
      sourceChamber: 'archive',
      title: String(title).slice(0, 100),
      subtitle: item.type.replace(/_/g, ' '),
      imageUrl: sanitizeSafeUrl(img),
      body: item.content?.textExcerpt || item.content?.savedReport?.summaryQuote || item.content?.scriptBody,
      tags: item.content?.tags,
      colors: item.content?.colors,
    });
  }

  for (const garment of params.wardrobeItems || []) {
    if (!garment?.id) continue;
    candidates.push({
      key: `wardrobe:${garment.id}`,
      sourceType: 'wardrobe',
      sourceId: garment.id,
      sourceChamber: 'wardrobe',
      title: garment.title || 'Garment',
      subtitle: [garment.brandOrMaker, garment.category].filter(Boolean).join(' · ') || 'Wardrobe',
      imageUrl: sanitizeSafeUrl(garment.imageUrl || garment.assetDataUrl),
      body: garment.materials || garment.brandOrMaker,
      accessionCode: garment.specimenCode || garment.starTag,
      tags: [garment.category, garment.status].filter(Boolean) as string[],
    });
  }

  for (const sp of params.specimens || []) {
    if (!sp?.id) continue;
    candidates.push({
      key: `specimen:${sp.id}`,
      sourceType: 'specimen',
      sourceId: sp.id,
      sourceChamber: 'darkroom',
      title: sp.title || 'Specimen',
      subtitle: sp.category || 'Specimen',
      imageUrl: sanitizeSafeUrl(sp.imageUrl || sp.dataUrl || sp.assetDataUrl),
      body: sp.notes || sp.description,
      accessionCode: sp.starTag,
      tags: [sp.category].filter(Boolean),
    });
  }

  for (const finding of params.scryFindings || []) {
    if (!finding?.id) continue;
    candidates.push({
      key: `scry:${finding.id}`,
      sourceType: 'scry',
      sourceId: finding.id,
      sourceChamber: 'scry',
      title: finding.title || 'Scry Finding',
      subtitle: finding.creatorOrEra || finding.category || 'Scry',
      body: finding.whyItConnects || finding.retrievedEvidence || finding.modelInterpretation,
      tags: [finding.category].filter(Boolean),
    });
  }

  for (const zine of params.zines || []) {
    if (!zine?.id) continue;
    const cover =
      zine.coverImageUrl ||
      (zine.content?.pages?.[0] as { imageUrl?: string; generatedImageUrl?: string } | undefined)?.imageUrl ||
      (zine.content?.pages?.[0] as { imageUrl?: string; generatedImageUrl?: string } | undefined)?.generatedImageUrl;
    candidates.push({
      key: `zine:${zine.id}`,
      sourceType: 'zine',
      sourceId: zine.id,
      sourceChamber: 'studio',
      title: zine.title || zine.content?.title || 'Untitled Issue',
      subtitle: zine.subtitle || (zine.tone ? String(zine.tone) : 'Edition'),
      imageUrl: sanitizeSafeUrl(cover),
      body: zine.subtitle || zine.content?.editorialThesis?.conceptualTension,
      tags: zine.tone ? [String(zine.tone)] : undefined,
    });
  }

  return candidates;
}

/**
 * Strip celestial PII markers if any slipped into free text so Firestore rules stay satisfied.
 */
function sanitizeSharePayloadJson(rawJson: string): string {
  return rawJson.replace(/\b(birthDate|birthTime|birthPlace|natalChart|latLng)\b/gi, 'note');
}

function assertPublicSafeImageUrl(url: string | undefined): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 2000) return '';
  if (/^(data|javascript|blob):/i.test(trimmed)) return '';
  return trimmed;
}

export async function publishMoodboardShareLink(
  board: MoodboardRecord,
  uid: string,
  authorHandle: string
): Promise<{
  board: MoodboardRecord;
  shareToken: string;
  shareUrl: string;
  shareVersion: number;
}> {
  if (!isCloudUser(uid)) {
    throw new Error('Sign in with your account to publish a shareable moodboard link.');
  }

  // Promote any inline data: or blob: images to public Firebase Storage so cross-device viewers load them cleanly.
  const promotedItems: MoodboardItem[] = [];
  for (const item of board.items) {
    let nextUrl = item.imageUrl;
    if (nextUrl && (nextUrl.startsWith('data:') || nextUrl.startsWith('blob:'))) {
      try {
        nextUrl = await uploadMediaToStorage(
          uid,
          'publications',
          nextUrl,
          `moodboard_${board.id}_${item.id}.webp`,
          { scope: 'public' }
        );
      } catch {
        // Drop un-uploaded data URL from shared payload to keep doc well within 900KB rule limit
        nextUrl = undefined;
      }
    }
    promotedItems.push({
      ...item,
      imageUrl: nextUrl && nextUrl.startsWith('data:') ? undefined : nextUrl,
    });
  }

  const shareToken = isValidMoodboardShareToken(board.shareToken)
    ? board.shareToken!
    : createMoodboardShareToken();
  const shareVersion = (board.shareVersion || 0) + 1;
  const shareUrl = buildMoodboardShareUrl(shareToken);
  const now = Date.now();
  const cleanHandle = (authorHandle || 'curator').trim().slice(0, 60) || 'curator';
  const cleanTitle = (board.title || 'Untitled Moodboard').trim().slice(0, 200) || 'Untitled Moodboard';
  const cleanSubtitle = (
    board.description ||
    `${promotedItems.length} board element${promotedItems.length === 1 ? '' : 's'}${
      board.refractionReports.length > 0
        ? ` · ${board.refractionReports.length} refraction report${
            board.refractionReports.length === 1 ? '' : 's'
          }`
        : ''
    }`
  )
    .trim()
    .slice(0, 240);

  const firstImage = promotedItems.find((i) => i.imageUrl && assertPublicSafeImageUrl(i.imageUrl))?.imageUrl;
  const coverImageUrl = assertPublicSafeImageUrl(firstImage);

  const boardSnapshot: SharedMoodboardPayload = {
    kind: MOODBOARD_SHARE_PAYLOAD_KIND,
    schemaVersion: 1,
    board: {
      id: board.id,
      title: cleanTitle,
      description: board.description,
      background: board.background,
      viewport: { x: 0, y: 0, zoom: 1 },
      items: promotedItems,
      connections: board.connections,
      refractionReports: board.refractionReports.slice(0, 6),
      shareToken,
      shareUrl,
      shareVersion,
      sharePublishedAt: now,
      shareAuthorHandle: cleanHandle,
      authorHandle: cleanHandle,
      createdAt: board.createdAt,
      updatedAt: now,
    },
  };

  let payloadJson = sanitizeSharePayloadJson(JSON.stringify(boardSnapshot));
  if (payloadJson.length > 880_000) {
    // Trim report snapshots if payload approaches the 900KB Firestore rule cap
    const trimmedSnapshot: SharedMoodboardPayload = {
      ...boardSnapshot,
      board: {
        ...boardSnapshot.board,
        refractionReports: boardSnapshot.board.refractionReports.slice(0, 2),
      },
    };
    payloadJson = sanitizeSharePayloadJson(JSON.stringify(trimmedSnapshot));
  }
  if (payloadJson.length > 895_000) {
    throw new Error('This moodboard is too large to share in a single link. Remove a few heavy cards and try again.');
  }

  const docPath = `shared_publications/${shareToken}`;
  const docRef = doc(db, 'shared_publications', shareToken);
  const exists = await getDoc(docRef)
    .then((snap) => snap.exists())
    .catch(() => false);

  try {
    const baseRecord = {
      routeKey: shareToken,
      routeKind: 'token' as const,
      zineId: board.id,
      ownerId: uid,
      authorHandle: cleanHandle,
      slug: buildMoodboardSlug(cleanTitle, board.id),
      visibility: 'unlisted' as const,
      status: 'published' as const,
      title: cleanTitle,
      subtitle: cleanSubtitle,
      tone: 'moodboard',
      coverImageUrl,
      allowComments: false,
      allowDownloadPdf: true,
      allowEmbed: true,
      version: shareVersion,
      payloadJson,
      publishedAtMs: now,
      updatedAt: serverTimestamp(),
    };

    if (exists) {
      await setDoc(docRef, baseRecord, { merge: false });
    } else {
      await setDoc(docRef, {
        ...baseRecord,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
    throw error;
  }

  const updatedBoard = await saveMoodboard(uid, {
    ...board,
    items: promotedItems,
    shareToken,
    shareUrl,
    shareVersion,
    sharePublishedAt: now,
    shareAuthorHandle: cleanHandle,
  });

  return { board: updatedBoard, shareToken, shareUrl, shareVersion };
}

export async function revokeMoodboardShareLink(
  board: MoodboardRecord,
  uid: string
): Promise<MoodboardRecord> {
  if (!isCloudUser(uid) || !isValidMoodboardShareToken(board.shareToken)) {
    return saveMoodboard(uid, {
      ...board,
      shareToken: undefined,
      shareUrl: undefined,
      sharePublishedAt: undefined,
    });
  }

  const docPath = `shared_publications/${board.shareToken}`;
  try {
    const docRef = doc(db, 'shared_publications', board.shareToken!);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const existing = snap.data() as Record<string, any>;
      await setDoc(docRef, {
        ...existing,
        visibility: 'private',
        status: 'revoked',
        version: Number(existing.version || board.shareVersion || 1) + 1,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
    throw error;
  }

  return saveMoodboard(uid, {
    ...board,
    shareToken: undefined,
    shareUrl: undefined,
    sharePublishedAt: undefined,
  });
}

export async function fetchSharedMoodboardByToken(
  token: string
): Promise<MoodboardRecord | null> {
  const clean = String(token || '').trim();
  if (!isValidMoodboardShareToken(clean)) return null;

  const docPath = `shared_publications/${clean}`;
  try {
    const snap = await getDoc(doc(db, 'shared_publications', clean));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, any>;
    if (data.status !== 'published' || data.routeKind !== 'token') return null;
    if (typeof data.payloadJson !== 'string') return null;
    const parsed = JSON.parse(data.payloadJson) as SharedMoodboardPayload;
    if (!parsed || parsed.kind !== MOODBOARD_SHARE_PAYLOAD_KIND || !parsed.board) {
      return null;
    }
    return normalizeMoodboard(
      {
        ...parsed.board,
        ownerId: String(data.ownerId || 'shared_viewer'),
        shareToken: clean,
        shareUrl: buildMoodboardShareUrl(clean),
        shareVersion: Number(data.version || parsed.board.shareVersion || 1),
        shareAuthorHandle: String(
          parsed.board.authorHandle || data.authorHandle || 'curator'
        ),
      },
      String(data.ownerId || 'shared_viewer')
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
    return null;
  }
}

export function exportMoodboardAsJson(board: MoodboardRecord): void {
  const payload = {
    kind: MOODBOARD_SHARE_PAYLOAD_KIND,
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    board,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${buildMoodboardSlug(board.title, board.id)}.moodboard.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function importMoodboardFromJsonFile(
  file: File,
  uid: string
): Promise<MoodboardRecord> {
  const text = await file.text();
  const parsed = JSON.parse(text);
  const candidate = parsed?.board && typeof parsed.board === 'object' ? parsed.board : parsed;
  if (!candidate || typeof candidate !== 'object') {
    throw new Error('Selected file is not a valid moodboard JSON export.');
  }
  const normalized = normalizeMoodboard(
    {
      ...candidate,
      id: createMoodboardId(),
      ownerId: uid,
      shareToken: undefined,
      shareUrl: undefined,
      shareVersion: undefined,
      sharePublishedAt: undefined,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    },
    uid
  );
  return saveMoodboard(uid, normalized);
}

function loadCanvasImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timeout = window.setTimeout(() => resolve(null), 6000);
    img.onload = () => {
      window.clearTimeout(timeout);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timeout);
      resolve(null);
    };
    img.src = src;
  });
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let line = words[0];
  for (let i = 1; i < words.length; i++) {
    const test = `${line} ${words[i]}`;
    if (ctx.measureText(test).width > maxWidth) {
      lines.push(line);
      line = words[i];
      if (lines.length >= maxLines - 1) break;
    } else {
      line = test;
    }
  }
  lines.push(line);
  return lines.slice(0, maxLines);
}

function noteToneColors(tone: MoodboardItem['noteTone']): { bg: string; fg: string; border: string } {
  switch (tone) {
    case 'ink':
      return { bg: '#161414', fg: '#F4F0E8', border: '#2E2A2A' };
    case 'blush':
      return { bg: '#F4E5E2', fg: '#2C1B1A', border: '#DEC5C0' };
    case 'sage':
      return { bg: '#E4EBE4', fg: '#1F2B21', border: '#C7D3C7' };
    case 'butter':
      return { bg: '#F7F0D6', fg: '#2E2714', border: '#E4D8AF' };
    case 'ivory':
    default:
      return { bg: '#FAF7F2', fg: '#1D1B19', border: '#E0D9CE' };
  }
}

export async function exportMoodboardAsPng(board: MoodboardRecord): Promise<void> {
  const padding = 88;
  const headerHeight = 84;
  const items = [...board.items].sort((a, b) => a.zIndex - b.zIndex);

  let minX = 0;
  let minY = 0;
  let maxX = 1200;
  let maxY = 760;

  if (items.length > 0) {
    minX = Math.min(...items.map((i) => i.x));
    minY = Math.min(...items.map((i) => i.y));
    maxX = Math.max(...items.map((i) => i.x + i.width));
    maxY = Math.max(...items.map((i) => i.y + i.height));
  }

  const worldW = Math.max(840, maxX - minX + padding * 2);
  const worldH = Math.max(540, maxY - minY + padding * 2 + headerHeight);
  const scale = Math.min(2, Math.max(1, 2400 / Math.max(worldW, worldH)));

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(worldW * scale);
  canvas.height = Math.round(worldH * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas export is unavailable in this browser.');

  ctx.scale(scale, scale);

  const isDark = board.background === 'obsidian';
  ctx.fillStyle = isDark ? '#111011' : board.background === 'paper' ? '#F6F2EB' : '#F3F0EA';
  ctx.fillRect(0, 0, worldW, worldH);

  // Subtle dot/grid texture
  if (board.background === 'dots') {
    ctx.fillStyle = 'rgba(20, 18, 16, 0.14)';
    for (let x = 24; x < worldW; x += 28) {
      for (let y = 24; y < worldH; y += 28) {
        ctx.beginPath();
        ctx.arc(x, y, 1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (board.background === 'grid') {
    ctx.strokeStyle = 'rgba(20, 18, 16, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < worldW; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, worldH);
      ctx.stroke();
    }
    for (let y = 0; y < worldH; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(worldW, y);
      ctx.stroke();
    }
  }

  // Title banner
  ctx.fillStyle = isDark ? '#F5F1E9' : '#181615';
  ctx.font = '600 26px Georgia, serif';
  ctx.fillText(board.title || 'Untitled Moodboard', padding, 48);
  ctx.fillStyle = isDark ? 'rgba(245,241,233,0.6)' : 'rgba(24,22,21,0.58)';
  ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  const meta = `${items.length} ELEMENTS · ${board.connections.length} THREADS · MIMI::YOU MOODBOARD`;
  ctx.fillText(meta, padding, 69);

  const offsetX = padding - minX;
  const offsetY = padding + headerHeight - minY;
  const itemById = new Map(items.map((i) => [i.id, i]));

  // Connections behind cards
  for (const conn of board.connections) {
    const a = itemById.get(conn.fromId);
    const b = itemById.get(conn.toId);
    if (!a || !b) continue;
    const x1 = a.x + offsetX + a.width / 2;
    const y1 = a.y + offsetY + a.height / 2;
    const x2 = b.x + offsetX + b.width / 2;
    const y2 = b.y + offsetY + b.height / 2;
    const mx = (x1 + x2) / 2;
    ctx.save();
    ctx.strokeStyle = isDark ? 'rgba(245,241,233,0.45)' : 'rgba(24,22,21,0.4)';
    ctx.lineWidth = 1.5;
    if (conn.style === 'dashed') ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.bezierCurveTo(mx, y1, mx, y2, x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  // Preload images in parallel
  const loadedImages = new Map<string, HTMLImageElement | null>();
  await Promise.all(
    items
      .filter((i) => Boolean(i.imageUrl))
      .map(async (item) => {
        const img = await loadCanvasImage(item.imageUrl!);
        loadedImages.set(item.id, img);
      })
  );

  for (const item of items) {
    const x = item.x + offsetX;
    const y = item.y + offsetY;
    const w = item.width;
    const h = item.height;

    ctx.save();
    if (item.kind === 'swatch') {
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = 'rgba(0,0,0,0.12)';
      ctx.lineWidth = 1;
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
      ctx.fillStyle = item.colorHex || '#C8B8A6';
      ctx.fillRect(x + 8, y + 8, w - 16, h - 54);
      ctx.fillStyle = '#181615';
      ctx.font = '600 12px Georgia, serif';
      ctx.fillText(item.title.slice(0, 24), x + 10, y + h - 26);
      ctx.fillStyle = 'rgba(24,22,21,0.6)';
      ctx.font = '500 10px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText((item.colorHex || '').toUpperCase(), x + 10, y + h - 11);
    } else if (item.kind === 'note') {
      const palette = noteToneColors(item.noteTone);
      ctx.fillStyle = palette.bg;
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 1;
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
      ctx.fillStyle = palette.fg;
      ctx.font = '600 14px Georgia, serif';
      ctx.fillText(item.title.slice(0, 32), x + 14, y + 28);
      ctx.font = '400 12px system-ui, sans-serif';
      const lines = wrapCanvasText(ctx, item.body || '', w - 28, Math.max(2, Math.floor((h - 52) / 17)));
      lines.forEach((line, idx) => ctx.fillText(line, x + 14, y + 52 + idx * 17));
    } else if (item.kind === 'refraction_card' && item.reportSnapshot) {
      ctx.fillStyle = '#141212';
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1;
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
      ctx.fillStyle = 'rgba(244,239,230,0.62)';
      ctx.font = '500 9px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText('REFRACTION REPORT', x + 16, y + 24);
      ctx.fillStyle = '#F4EFE6';
      ctx.font = '600 15px Georgia, serif';
      const titleLines = wrapCanvasText(ctx, item.reportSnapshot.diagnosisTitle, w - 32, 2);
      titleLines.forEach((line, idx) => ctx.fillText(line, x + 16, y + 48 + idx * 19));
      ctx.fillStyle = 'rgba(244,239,230,0.82)';
      ctx.font = 'italic 12px Georgia, serif';
      const qLines = wrapCanvasText(ctx, `"${item.reportSnapshot.summaryQuote}"`, w - 32, 4);
      qLines.forEach((line, idx) => ctx.fillText(line, x + 16, y + 98 + idx * 17));
      ctx.fillStyle = 'rgba(244,239,230,0.66)';
      ctx.font = '500 10px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(
        `RESONANCE ${item.reportSnapshot.resonanceScore}% · STABILITY ${item.reportSnapshot.stabilityPercent}%`,
        x + 16,
        y + h - 18
      );
    } else {
      // image / artifact card
      ctx.fillStyle = isDark ? '#1A1819' : '#FFFFFF';
      ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.12)';
      ctx.lineWidth = 1;
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);

      const footerH = 44;
      const img = loadedImages.get(item.id);
      if (img) {
        const areaW = w - 12;
        const areaH = h - footerH - 12;
        const imgRatio = img.width / Math.max(1, img.height);
        const areaRatio = areaW / Math.max(1, areaH);
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;
        if (imgRatio > areaRatio) {
          sw = img.height * areaRatio;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / areaRatio;
          sy = (img.height - sh) / 2;
        }
        ctx.drawImage(img, sx, sy, sw, sh, x + 6, y + 6, areaW, areaH);
      } else {
        ctx.fillStyle = isDark ? '#252223' : '#EFEAE2';
        ctx.fillRect(x + 6, y + 6, w - 12, h - footerH - 12);
        if (item.body) {
          ctx.fillStyle = isDark ? 'rgba(244,239,230,0.8)' : '#302C29';
          ctx.font = '400 12px Georgia, serif';
          const lines = wrapCanvasText(ctx, item.body, w - 28, Math.max(2, Math.floor((h - footerH - 28) / 17)));
          lines.forEach((line, idx) => ctx.fillText(line, x + 14, y + 28 + idx * 17));
        }
      }

      ctx.fillStyle = isDark ? '#F4EFE6' : '#181615';
      ctx.font = '600 12px Georgia, serif';
      ctx.fillText(item.title.slice(0, 34), x + 10, y + h - 22);
      ctx.fillStyle = isDark ? 'rgba(244,239,230,0.58)' : 'rgba(24,22,21,0.55)';
      ctx.font = '500 9px ui-monospace, SFMono-Regular, monospace';
      const subLabel = item.artifactRef
        ? `${item.artifactRef.sourceType.toUpperCase()}${
            item.artifactRef.accessionCode ? ` · ${item.artifactRef.accessionCode}` : ''
          }`
        : 'UPLOAD';
      ctx.fillText(subLabel, x + 10, y + h - 9);
    }
    ctx.restore();
  }

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) throw new Error('Could not encode moodboard PNG.');

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${buildMoodboardSlug(board.title, board.id)}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
