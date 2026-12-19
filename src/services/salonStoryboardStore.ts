import type { ZineMetadata } from '../types';
import {
  TRAILER_DIRECTOR_PRESETS,
  extractZineTrailerFrames,
  type TrailerDirectorPresetId,
  type ZineStoryboardFrame,
} from '../utils/zineTrailerDirector';
import { saveWorkspaceRecord, workspaceRecords } from './workspaceRecords';

export const SALON_STORYBOARD_ID_PREFIX = 'mimi_salon_storyboard_v1_';
const LOCAL_STORAGE_KEY_PREFIX = 'mimi_salon_storyboards_cache_v1_';
export const SALON_STORYBOARDS_UPDATED_EVENT = 'mimi:salon-storyboards-updated';

export interface SalonStoryboardShot {
  id: string;
  label: string;
  url: string;
  sceneBeat: string;
  cameraNote: string;
  durationSec: number;
  audioCue?: string;
  sourceKind: 'zine_plate' | 'archive' | 'upload';
}

export interface SalonStoryboardRecord {
  id: string;
  ownerId: string;
  title: string;
  zineId?: string;
  zineTitle?: string;
  aspectRatio: '16:9' | '9:16';
  directorPresetId: TrailerDirectorPresetId;
  logline: string;
  treatmentBrief?: string;
  shots: SalonStoryboardShot[];
  trailerUrl?: string;
  trailerAspectRatio?: '16:9' | '9:16';
  trailerLabel?: string;
  createdAt: number;
  updatedAt: number;
}

function localKey(uid: string): string {
  return `${LOCAL_STORAGE_KEY_PREFIX}${encodeURIComponent(uid || 'ghost_user')}`;
}

export function isSalonStoryboardId(id: string | undefined | null): boolean {
  return typeof id === 'string' && id.startsWith(SALON_STORYBOARD_ID_PREFIX);
}

export function createStoryboardId(): string {
  return `${SALON_STORYBOARD_ID_PREFIX}${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}

export function sanitizeStoryboardShot(
  shot: Partial<SalonStoryboardShot>,
  fallbackIndex = 0
): SalonStoryboardShot | null {
  const url = typeof shot.url === 'string' ? shot.url.trim() : '';
  if (!url) return null;
  const safeDuration = Number.isFinite(shot.durationSec)
    ? Math.max(1, Math.min(30, Math.round(Number(shot.durationSec))))
    : 3;
  const sourceKind: SalonStoryboardShot['sourceKind'] =
    shot.sourceKind === 'archive' || shot.sourceKind === 'upload'
      ? shot.sourceKind
      : 'zine_plate';

  return {
    id:
      typeof shot.id === 'string' && shot.id.trim()
        ? shot.id.trim().slice(0, 80)
        : `shot_${Date.now().toString(36)}_${fallbackIndex}`,
    label:
      typeof shot.label === 'string' && shot.label.trim()
        ? shot.label.trim().slice(0, 64)
        : `Shot ${String(fallbackIndex + 1).padStart(2, '0')}`,
    url,
    sceneBeat: typeof shot.sceneBeat === 'string' ? shot.sceneBeat.trim().slice(0, 260) : '',
    cameraNote: typeof shot.cameraNote === 'string' ? shot.cameraNote.trim().slice(0, 140) : '',
    durationSec: safeDuration,
    audioCue: typeof shot.audioCue === 'string' && shot.audioCue.trim()
      ? shot.audioCue.trim().slice(0, 140)
      : undefined,
    sourceKind,
  };
}

export function normalizeStoryboardRecord(
  raw: Partial<SalonStoryboardRecord>,
  uid: string
): SalonStoryboardRecord {
  const now = Date.now();
  const id = isSalonStoryboardId(raw.id) ? raw.id! : createStoryboardId();
  const presetIds = new Set(TRAILER_DIRECTOR_PRESETS.map((p) => p.id));
  const directorPresetId: TrailerDirectorPresetId =
    raw.directorPresetId && presetIds.has(raw.directorPresetId)
      ? raw.directorPresetId
      : 'archival_monograph';
  const aspectRatio: '16:9' | '9:16' = raw.aspectRatio === '9:16' ? '9:16' : '16:9';
  const shots = Array.isArray(raw.shots)
    ? raw.shots
        .map((s, idx) => sanitizeStoryboardShot(s, idx))
        .filter((s): s is SalonStoryboardShot => Boolean(s))
        .slice(0, 12)
    : [];

  return {
    id,
    ownerId: uid || raw.ownerId || 'ghost_user',
    title:
      typeof raw.title === 'string' && raw.title.trim()
        ? raw.title.trim().slice(0, 80)
        : 'Untitled Storyboard',
    zineId: typeof raw.zineId === 'string' && raw.zineId.trim() ? raw.zineId.trim() : undefined,
    zineTitle:
      typeof raw.zineTitle === 'string' && raw.zineTitle.trim()
        ? raw.zineTitle.trim().slice(0, 100)
        : undefined,
    aspectRatio,
    directorPresetId,
    logline: typeof raw.logline === 'string' ? raw.logline.trim().slice(0, 320) : '',
    treatmentBrief:
      typeof raw.treatmentBrief === 'string' && raw.treatmentBrief.trim()
        ? raw.treatmentBrief.trim().slice(0, 3800)
        : undefined,
    shots,
    trailerUrl:
      typeof raw.trailerUrl === 'string' && raw.trailerUrl.trim()
        ? raw.trailerUrl.trim()
        : undefined,
    trailerAspectRatio:
      raw.trailerAspectRatio === '9:16'
        ? '9:16'
        : raw.trailerAspectRatio === '16:9'
        ? '16:9'
        : undefined,
    trailerLabel:
      typeof raw.trailerLabel === 'string' && raw.trailerLabel.trim()
        ? raw.trailerLabel.trim().slice(0, 64)
        : undefined,
    createdAt:
      typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) ? raw.createdAt : now,
    updatedAt:
      typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) ? raw.updatedAt : now,
  };
}

export function getLocalSalonStoryboards(uid: string): SalonStoryboardRecord[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(localKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item === 'object')
      .map((item) => normalizeStoryboardRecord(item, uid))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

function writeLocalSalonStoryboards(uid: string, boards: SalonStoryboardRecord[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(localKey(uid), JSON.stringify(boards.slice(0, 40)));
  } catch {
    // Ignore storage quota overflow — durable store keeps primary record
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SALON_STORYBOARDS_UPDATED_EVENT, { detail: { uid } }));
  }
}

export async function fetchCompleteSalonStoryboards(uid: string): Promise<SalonStoryboardRecord[]> {
  const local = getLocalSalonStoryboards(uid);
  let synced: SalonStoryboardRecord[] = local;
  try {
    const rawList = await workspaceRecords.list<any>(uid, 'worktable', local);
    const fromRepo = rawList
      .filter((item) => item && isSalonStoryboardId(item.id))
      .map((item) => normalizeStoryboardRecord(item, uid));

    const merged = new Map<string, SalonStoryboardRecord>();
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
  writeLocalSalonStoryboards(uid, synced);
  return synced;
}

export async function saveSalonStoryboard(
  uid: string,
  board: Partial<SalonStoryboardRecord>
): Promise<SalonStoryboardRecord[]> {
  const normalized = normalizeStoryboardRecord({ ...board, updatedAt: Date.now() }, uid);
  try {
    await saveWorkspaceRecord(uid, 'worktable', normalized);
  } catch {
    // Keep local write durable even if offline
  }
  const existing = getLocalSalonStoryboards(uid).filter((b) => b.id !== normalized.id);
  const next = [normalized, ...existing].sort((a, b) => b.updatedAt - a.updatedAt);
  writeLocalSalonStoryboards(uid, next);
  return next;
}

export async function deleteSalonStoryboard(
  uid: string,
  storyboardId: string
): Promise<SalonStoryboardRecord[]> {
  if (!isSalonStoryboardId(storyboardId)) {
    return getLocalSalonStoryboards(uid);
  }
  try {
    await workspaceRecords.remove(uid, 'worktable', storyboardId);
  } catch {
    // Local removal still proceeds
  }
  const next = getLocalSalonStoryboards(uid).filter((b) => b.id !== storyboardId);
  writeLocalSalonStoryboards(uid, next);
  return next;
}

export function buildStoryboardFromZine(
  zine: ZineMetadata,
  uid: string
): SalonStoryboardRecord {
  const frames = extractZineTrailerFrames(zine);
  const title = (zine.title || zine.content?.title || 'Untitled Edition').trim();
  const logline = (
    zine.subtitle ||
    zine.content?.editorialThesis?.conceptualTension ||
    zine.content?.oracular_mirror ||
    zine.abstract ||
    ''
  )
    .trim()
    .slice(0, 300);

  const defaultCameraNotes = [
    'Slow 35mm push-in across cover composition',
    'Measured lateral glide with shallow depth of field',
    'Still architectural hold letting light fall across texture',
    'Macro detail sweep before soft dissolve',
    'Wide establishing hold into closing cadence',
    'Final lingering tableau fade to dark',
  ];

  const shots: SalonStoryboardShot[] = frames.slice(0, 6).map((frame, idx) => ({
    id: `shot_${idx + 1}_${frame.id}`,
    label: frame.label,
    url: frame.url,
    sceneBeat: frame.caption || `Visual chapter ${idx + 1} from ${title}`,
    cameraNote: defaultCameraNotes[idx % defaultCameraNotes.length],
    durationSec: idx === 0 ? 3 : 2,
    audioCue:
      idx === 0
        ? (zine.content?.ambientDirection || 'Hushed room tone, low string swell').slice(0, 120)
        : undefined,
    sourceKind: 'zine_plate',
  }));

  const aspectRatio: '16:9' | '9:16' =
    zine.mediaBindings?.posterAspectRatio === '9:16' ? '9:16' : '16:9';

  const draft = normalizeStoryboardRecord(
    {
      id: createStoryboardId(),
      ownerId: uid,
      title: `${title} — Storyboard`,
      zineId: zine.id,
      zineTitle: title,
      aspectRatio,
      directorPresetId: 'archival_monograph',
      logline,
      shots,
      trailerUrl: zine.mediaBindings?.trailerOrAudioUrl,
      trailerAspectRatio: aspectRatio,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    },
    uid
  );

  return {
    ...draft,
    treatmentBrief: compileStoryboardTreatmentBrief(draft),
  };
}

export function storyboardShotsToTrailerFrames(
  shots: SalonStoryboardShot[]
): ZineStoryboardFrame[] {
  return shots.slice(0, 6).map((shot, idx) => ({
    id: shot.id || `sb-shot-${idx + 1}`,
    label: shot.label || `Shot ${String(idx + 1).padStart(2, '0')}`,
    caption: [shot.sceneBeat, shot.cameraNote].filter(Boolean).join(' · ').slice(0, 140),
    url: shot.url,
    kind: idx === 0 ? 'cover' : 'plate',
  }));
}

export function compileStoryboardTreatmentBrief(board: SalonStoryboardRecord): string {
  const preset =
    TRAILER_DIRECTOR_PRESETS.find((p) => p.id === board.directorPresetId) ||
    TRAILER_DIRECTOR_PRESETS[0];
  const totalSec = board.shots.reduce((acc, s) => acc + (s.durationSec || 2), 0);

  const lines: string[] = [
    `Direct an editorial trailer for "${board.zineTitle || board.title}" (${board.aspectRatio}, target ~${Math.max(6, totalSec)}s).`,
  ];

  if (board.logline.trim()) {
    lines.push(`Premise & emotional arc: ${board.logline.trim()}`);
  }

  if (board.shots.length > 0) {
    const shotLines = board.shots.slice(0, 8).map((shot, idx) => {
      const parts = [
        `Shot ${String(idx + 1).padStart(2, '0')} (${shot.durationSec}s · ${shot.label})`,
        shot.sceneBeat || 'Visual plate transition',
        shot.cameraNote ? `Camera: ${shot.cameraNote}` : '',
        shot.audioCue ? `Sound: ${shot.audioCue}` : '',
      ].filter(Boolean);
      return `- ${parts.join(' — ')}`;
    });
    lines.push(`Storyboard beat sheet:\n${shotLines.join('\n')}`);
  }

  lines.push(
    `Directorial grammar (${preset.label}): ${preset.cameraLanguage} ${preset.lightingNote} ${preset.pacingNote}`
  );
  lines.push(
    'Maintain cohesive material textures and lighting across every cut; no distorted on-screen text, UI chrome, or watermarks.'
  );

  return lines.join('\n\n').slice(0, 3800);
}
