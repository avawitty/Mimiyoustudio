import type {
  AnnotationType,
  PocketItem,
  StickyNoteColor,
  ZineAnnotation,
  ZineMetadata,
} from '../types';

export const STICKY_NOTE_MAX_CONTENT = 2000;
export const STICKY_NOTE_MAX_QUOTE = 600;
export const STICKY_NOTE_MAX_TITLE = 180;
export const STICKY_NOTE_MAX_HANDLE = 60;
export const STICKY_NOTE_MAX_URL = 2000;
export const STICKY_NOTE_LOCAL_MIRROR_DATA_URL_LIMIT = 32_000;

const VALID_ID_RE = /^[a-zA-Z0-9_\-]{1,128}$/;
const VALID_TYPES: ReadonlySet<AnnotationType> = new Set([
  'annotation',
  'counterpoint',
  'reference',
  'question',
  'appreciation',
]);
const VALID_COLORS: ReadonlySet<StickyNoteColor> = new Set([
  'amber',
  'bone',
  'rose',
  'sage',
  'slate',
]);
const VALID_VISIBILITIES = new Set(['private', 'clique', 'public'] as const);
const VALID_TARGET_TYPES = new Set(['text', 'media', 'general'] as const);
const VALID_AUDIO_SOURCES = new Set(['mic', 'suno', 'archive'] as const);
const VALID_MEDIA_SOURCES = new Set(['upload', 'archive'] as const);

export interface CloudStickyNoteDocument {
  id: string;
  ownerId: string;
  zineId: string;
  zineTitle: string;
  zineCoverImageUrl: string;
  zineSlug: string;
  pocketItemId: string;
  authorHandle: string;
  type: AnnotationType;
  content: string;
  visibility: 'private' | 'clique' | 'public';
  stickyColor: StickyNoteColor;
  targetType: 'text' | 'media' | 'general';
  targetQuote: string;
  pageIndex: number;
  mediaAnchorId: string;
  mediaLabel: string;
  attachedImageUrl: string;
  attachedImageName: string;
  mediaSourceType: 'upload' | 'archive' | '';
  mediaOriginTitle: string;
  voiceMemoUrl: string;
  voiceMemoDuration: number;
  audioUrl: string;
  audioTitle: string;
  audioSourceType: 'mic' | 'suno' | 'archive' | '';
  timestampMs: number;
}

export interface StickyNoteZineGroup {
  zineId: string;
  zineTitle: string;
  zineCoverImageUrl?: string;
  zineSlug?: string;
  notes: ZineAnnotation[];
  linkedPocketItem?: PocketItem;
  latestTimestamp: number;
}

export function isSafeStickyNoteId(id: string | null | undefined): boolean {
  return typeof id === 'string' && VALID_ID_RE.test(id.trim());
}

export function sanitizeStickyNoteId(rawId?: string | null): string {
  const cleaned = String(rawId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .slice(0, 128);
  if (cleaned && VALID_ID_RE.test(cleaned)) {
    return cleaned;
  }
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 10);
  return `annot_${Date.now()}_${randomPart}`.slice(0, 128);
}

export function sanitizeRemoteHttpUrl(rawUrl?: string | null): string {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > STICKY_NOTE_MAX_URL) return '';
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    return parsed.toString().slice(0, STICKY_NOTE_MAX_URL);
  } catch {
    return '';
  }
}

function cleanText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function sanitizeStickyNoteForCloud(
  note: ZineAnnotation,
  ownerId: string
): CloudStickyNoteDocument {
  const cleanId = sanitizeStickyNoteId(note.id);
  const cleanOwnerId = sanitizeStickyNoteId(ownerId);
  const cleanZineId = sanitizeStickyNoteId(note.zineId);
  const cleanType: AnnotationType = VALID_TYPES.has(note.type) ? note.type : 'annotation';
  const cleanColor: StickyNoteColor =
    note.stickyColor && VALID_COLORS.has(note.stickyColor) ? note.stickyColor : 'amber';
  const cleanVisibility = VALID_VISIBILITIES.has(note.visibility)
    ? note.visibility
    : 'public';
  const cleanTargetType =
    note.targetType && VALID_TARGET_TYPES.has(note.targetType)
      ? note.targetType
      : 'general';
  const cleanAudioSource =
    note.audioSourceType && VALID_AUDIO_SOURCES.has(note.audioSourceType)
      ? note.audioSourceType
      : '';
  const cleanMediaSource =
    note.mediaSourceType && VALID_MEDIA_SOURCES.has(note.mediaSourceType)
      ? note.mediaSourceType
      : '';

  const pageIndex =
    typeof note.pageIndex === 'number' && Number.isFinite(note.pageIndex)
      ? Math.max(-1, Math.min(999, Math.trunc(note.pageIndex)))
      : -1;

  const voiceMemoDuration =
    typeof note.voiceMemoDuration === 'number' && Number.isFinite(note.voiceMemoDuration)
      ? Math.max(0, Math.min(3600, Math.round(note.voiceMemoDuration * 10) / 10))
      : 0;

  const timestampMs =
    typeof note.timestamp === 'number' && Number.isFinite(note.timestamp) && note.timestamp > 0
      ? Math.trunc(note.timestamp)
      : Date.now();

  return {
    id: cleanId,
    ownerId: cleanOwnerId,
    zineId: cleanZineId,
    zineTitle: cleanText(note.zineTitle, STICKY_NOTE_MAX_TITLE),
    zineCoverImageUrl: sanitizeRemoteHttpUrl(note.zineCoverImageUrl),
    zineSlug: cleanText(note.zineSlug, 120),
    pocketItemId: isSafeStickyNoteId(note.pocketItemId) ? String(note.pocketItemId).trim() : '',
    authorHandle:
      cleanText(note.authorHandle, STICKY_NOTE_MAX_HANDLE).replace(/^@+/, '') || 'subject_01',
    type: cleanType,
    content: cleanText(note.content, STICKY_NOTE_MAX_CONTENT),
    visibility: cleanVisibility,
    stickyColor: cleanColor,
    targetType: cleanTargetType,
    targetQuote: cleanText(note.targetQuote, STICKY_NOTE_MAX_QUOTE),
    pageIndex,
    mediaAnchorId: cleanText(note.mediaAnchorId, 128),
    mediaLabel: cleanText(note.mediaLabel, 180),
    attachedImageUrl: sanitizeRemoteHttpUrl(note.attachedImageUrl),
    attachedImageName: cleanText(note.attachedImageName, 180),
    mediaSourceType: cleanMediaSource,
    mediaOriginTitle: cleanText(note.mediaOriginTitle, 180),
    voiceMemoUrl: sanitizeRemoteHttpUrl(note.voiceMemoUrl),
    voiceMemoDuration,
    audioUrl: sanitizeRemoteHttpUrl(note.audioUrl),
    audioTitle: cleanText(note.audioTitle, 180),
    audioSourceType: cleanAudioSource,
    timestampMs,
  };
}

export function cloudDocToZineAnnotation(
  docId: string,
  data: Record<string, unknown>
): ZineAnnotation | null {
  const zineId = typeof data.zineId === 'string' ? data.zineId.trim() : '';
  if (!zineId) return null;

  const rawType = typeof data.type === 'string' ? (data.type as AnnotationType) : 'annotation';
  const rawColor =
    typeof data.stickyColor === 'string' ? (data.stickyColor as StickyNoteColor) : 'amber';
  const rawVis =
    data.visibility === 'private' || data.visibility === 'clique' || data.visibility === 'public'
      ? data.visibility
      : 'public';
  const rawTargetType =
    data.targetType === 'text' || data.targetType === 'media' || data.targetType === 'general'
      ? data.targetType
      : 'general';

  const timestampMs =
    typeof data.timestampMs === 'number' && Number.isFinite(data.timestampMs) && data.timestampMs > 0
      ? data.timestampMs
      : Date.now();

  const pageIndexVal =
    typeof data.pageIndex === 'number' && Number.isFinite(data.pageIndex) && data.pageIndex >= 0
      ? data.pageIndex
      : undefined;

  const durationVal =
    typeof data.voiceMemoDuration === 'number' && data.voiceMemoDuration > 0
      ? data.voiceMemoDuration
      : undefined;

  const note: ZineAnnotation = {
    id: typeof data.id === 'string' && data.id.trim() ? data.id.trim() : docId,
    zineId,
    authorHandle:
      typeof data.authorHandle === 'string' && data.authorHandle.trim()
        ? data.authorHandle.trim()
        : 'subject_01',
    authorUid: typeof data.ownerId === 'string' ? data.ownerId : undefined,
    type: VALID_TYPES.has(rawType) ? rawType : 'annotation',
    content: typeof data.content === 'string' ? data.content : '',
    timestamp: timestampMs,
    visibility: rawVis,
    stickyColor: VALID_COLORS.has(rawColor) ? rawColor : 'amber',
    targetType: rawTargetType,
  };

  if (pageIndexVal !== undefined) note.pageIndex = pageIndexVal;
  if (typeof data.targetQuote === 'string' && data.targetQuote) note.targetQuote = data.targetQuote;
  if (typeof data.zineTitle === 'string' && data.zineTitle) note.zineTitle = data.zineTitle;
  if (typeof data.zineCoverImageUrl === 'string' && data.zineCoverImageUrl) {
    note.zineCoverImageUrl = data.zineCoverImageUrl;
  }
  if (typeof data.zineSlug === 'string' && data.zineSlug) note.zineSlug = data.zineSlug;
  if (typeof data.pocketItemId === 'string' && data.pocketItemId) {
    note.pocketItemId = data.pocketItemId;
  }
  if (typeof data.mediaAnchorId === 'string' && data.mediaAnchorId) {
    note.mediaAnchorId = data.mediaAnchorId;
  }
  if (typeof data.mediaLabel === 'string' && data.mediaLabel) note.mediaLabel = data.mediaLabel;
  if (typeof data.attachedImageUrl === 'string' && data.attachedImageUrl) {
    note.attachedImageUrl = data.attachedImageUrl;
  }
  if (typeof data.attachedImageName === 'string' && data.attachedImageName) {
    note.attachedImageName = data.attachedImageName;
  }
  if (data.mediaSourceType === 'upload' || data.mediaSourceType === 'archive') {
    note.mediaSourceType = data.mediaSourceType;
  }
  if (typeof data.mediaOriginTitle === 'string' && data.mediaOriginTitle) {
    note.mediaOriginTitle = data.mediaOriginTitle;
  }
  if (typeof data.voiceMemoUrl === 'string' && data.voiceMemoUrl) {
    note.voiceMemoUrl = data.voiceMemoUrl;
  }
  if (durationVal !== undefined) note.voiceMemoDuration = durationVal;
  if (typeof data.audioUrl === 'string' && data.audioUrl) note.audioUrl = data.audioUrl;
  if (typeof data.audioTitle === 'string' && data.audioTitle) note.audioTitle = data.audioTitle;
  if (
    data.audioSourceType === 'mic' ||
    data.audioSourceType === 'suno' ||
    data.audioSourceType === 'archive'
  ) {
    note.audioSourceType = data.audioSourceType;
  }

  return note;
}

/**
 * Strips oversized inline base64 data URLs before writing the compact mirror to localStorage
 * so QuotaExceededError never causes sticky notes to vanish silently. Full media remains intact
 * in IndexedDB and Firebase Storage.
 */
export function stripOversizedDataUrlsForLocalMirror(
  notes: ZineAnnotation[],
  maxDataUrlChars: number = STICKY_NOTE_LOCAL_MIRROR_DATA_URL_LIMIT
): ZineAnnotation[] {
  return notes.map((note) => {
    const copy: ZineAnnotation = { ...note };
    if (
      typeof copy.attachedImageUrl === 'string' &&
      copy.attachedImageUrl.startsWith('data:') &&
      copy.attachedImageUrl.length > maxDataUrlChars
    ) {
      delete copy.attachedImageUrl;
    }
    if (
      typeof copy.voiceMemoUrl === 'string' &&
      copy.voiceMemoUrl.startsWith('data:') &&
      copy.voiceMemoUrl.length > maxDataUrlChars
    ) {
      delete copy.voiceMemoUrl;
    }
    if (
      typeof copy.audioUrl === 'string' &&
      copy.audioUrl.startsWith('data:') &&
      copy.audioUrl.length > maxDataUrlChars
    ) {
      delete copy.audioUrl;
    }
    if (
      typeof copy.zineCoverImageUrl === 'string' &&
      copy.zineCoverImageUrl.startsWith('data:') &&
      copy.zineCoverImageUrl.length > maxDataUrlChars
    ) {
      delete copy.zineCoverImageUrl;
    }
    return copy;
  });
}

export function mergeStickyNotes(
  primary: ZineAnnotation[],
  secondary: ZineAnnotation[]
): ZineAnnotation[] {
  const byId = new Map<string, ZineAnnotation>();

  const upsert = (incoming: ZineAnnotation) => {
    if (!incoming || !incoming.id || !incoming.zineId) return;
    const existing = byId.get(incoming.id);
    if (!existing) {
      byId.set(incoming.id, incoming);
      return;
    }
    const existingFreshness = existing.updatedAt || existing.timestamp || 0;
    const incomingFreshness = incoming.updatedAt || incoming.timestamp || 0;
    const newer = incomingFreshness >= existingFreshness ? incoming : existing;
    const older = newer === incoming ? existing : incoming;
    byId.set(incoming.id, {
      ...older,
      ...newer,
      // Preserve locally-held media if cloud stripped an unuploaded blob, and prefer remote https URLs
      attachedImageUrl: newer.attachedImageUrl || older.attachedImageUrl,
      voiceMemoUrl: newer.voiceMemoUrl || older.voiceMemoUrl,
      audioUrl: newer.audioUrl || older.audioUrl,
      zineTitle: newer.zineTitle || older.zineTitle,
      zineCoverImageUrl: newer.zineCoverImageUrl || older.zineCoverImageUrl,
      zineSlug: newer.zineSlug || older.zineSlug,
      pocketItemId: newer.pocketItemId || older.pocketItemId,
    });
  };

  for (const item of secondary) upsert(item);
  for (const item of primary) upsert(item);

  return Array.from(byId.values()).sort((a, b) => {
    const delta = (b.timestamp || 0) - (a.timestamp || 0);
    if (delta !== 0) return delta;
    return b.id.localeCompare(a.id);
  });
}

/**
 * Finds the saved Pocket item (typically `zine_card` or `saved_plate`) linked to a sticky note's zine.
 */
export function findLinkedPocketZine(
  note: Pick<ZineAnnotation, 'zineId' | 'pocketItemId' | 'zineTitle'>,
  pocketItems: PocketItem[]
): PocketItem | undefined {
  if (!pocketItems || pocketItems.length === 0) return undefined;

  if (note.pocketItemId) {
    const direct = pocketItems.find((item) => item.id === note.pocketItemId);
    if (direct) return direct;
  }

  const cleanZineId = String(note.zineId || '').trim();
  if (cleanZineId) {
    // Prefer a full zine_card save over an individual saved_plate when both exist
    const exactZineCard = pocketItems.find(
      (item) =>
        item.type === 'zine_card' &&
        (item.content?.zineId === cleanZineId || item.content?.editionId === cleanZineId)
    );
    if (exactZineCard) return exactZineCard;

    const anyZineMatch = pocketItems.find(
      (item) =>
        item.content?.zineId === cleanZineId || item.content?.editionId === cleanZineId
    );
    if (anyZineMatch) return anyZineMatch;
  }

  return undefined;
}

/**
 * Returns all sticky notes left on the zine referenced by a saved Pocket item.
 */
export function getStickyNotesForPocketItem(
  item: PocketItem,
  allNotes: ZineAnnotation[]
): ZineAnnotation[] {
  const zineId = String(item.content?.zineId || item.content?.editionId || '').trim();
  if (!zineId && !item.id) return [];

  return allNotes
    .filter((note) => {
      if (note.pocketItemId && note.pocketItemId === item.id) return true;
      if (zineId && note.zineId === zineId) return true;
      return false;
    })
    .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
}

/**
 * Groups sticky notes by zineId and attaches linked Pocket save metadata when present.
 */
export function groupStickyNotesByZine(
  notes: ZineAnnotation[],
  pocketItems: PocketItem[],
  knownZines: Array<Pick<ZineMetadata, 'id' | 'title' | 'coverImageUrl' | 'slug'>> = []
): StickyNoteZineGroup[] {
  const zineLookup = new Map<string, Pick<ZineMetadata, 'id' | 'title' | 'coverImageUrl' | 'slug'>>();
  for (const z of knownZines) {
    if (z?.id) zineLookup.set(z.id, z);
  }

  const groups = new Map<string, StickyNoteZineGroup>();

  for (const note of notes) {
    const zineId = String(note.zineId || '').trim();
    if (!zineId) continue;
    const existing = groups.get(zineId);
    const known = zineLookup.get(zineId);
    const linkedPocketItem = existing?.linkedPocketItem || findLinkedPocketZine(note, pocketItems);

    const resolvedTitle =
      note.zineTitle ||
      known?.title ||
      linkedPocketItem?.content?.zineTitle ||
      linkedPocketItem?.content?.editionTitle ||
      existing?.zineTitle ||
      `Edition ${zineId.slice(0, 14)}`;

    const resolvedCover =
      note.zineCoverImageUrl ||
      (typeof known?.coverImageUrl === 'string' ? known.coverImageUrl : undefined) ||
      linkedPocketItem?.content?.imageUrl ||
      existing?.zineCoverImageUrl;

    const resolvedSlug = note.zineSlug || known?.slug || existing?.zineSlug;

    if (!existing) {
      groups.set(zineId, {
        zineId,
        zineTitle: resolvedTitle,
        zineCoverImageUrl: resolvedCover,
        zineSlug: resolvedSlug,
        notes: [note],
        linkedPocketItem,
        latestTimestamp: note.timestamp || 0,
      });
    } else {
      existing.notes.push(note);
      existing.zineTitle = existing.zineTitle || resolvedTitle;
      if (!existing.zineCoverImageUrl && resolvedCover) existing.zineCoverImageUrl = resolvedCover;
      if (!existing.zineSlug && resolvedSlug) existing.zineSlug = resolvedSlug;
      if (!existing.linkedPocketItem && linkedPocketItem) {
        existing.linkedPocketItem = linkedPocketItem;
      }
      existing.latestTimestamp = Math.max(existing.latestTimestamp, note.timestamp || 0);
    }
  }

  return Array.from(groups.values())
    .map((group) => ({
      ...group,
      notes: [...group.notes].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)),
    }))
    .sort((a, b) => b.latestTimestamp - a.latestTimestamp);
}

/**
 * Builds the Pocket `zine_card` content payload when saving a sticky note's source zine to Pocket.
 */
export function buildPocketZineCardFromStickyNote(
  note: ZineAnnotation,
  resolvedZine?: Pick<
    ZineMetadata,
    'id' | 'title' | 'tone' | 'coverImageUrl' | 'subtitle' | 'abstract' | 'content'
  > | null
): PocketItem['content'] {
  const title =
    resolvedZine?.title ||
    note.zineTitle ||
    `Saved Edition (${note.zineId.slice(0, 12)})`;
  const coverImageUrl =
    (typeof resolvedZine?.coverImageUrl === 'string' && resolvedZine.coverImageUrl) ||
    note.zineCoverImageUrl ||
    undefined;
  const excerpt =
    resolvedZine?.subtitle ||
    resolvedZine?.abstract ||
    resolvedZine?.content?.culturalContext?.slice(0, 220) ||
    note.targetQuote ||
    note.content?.slice(0, 220) ||
    'Saved from Sticky Notes margin.';

  const visualPalette = (resolvedZine?.content as { visualPalette?: string[] } | undefined)
    ?.visualPalette;

  return {
    zineId: note.zineId,
    editionId: note.zineId,
    zineTitle: title,
    editionTitle: title,
    zineTone: resolvedZine?.tone,
    imageUrl: coverImageUrl,
    metaphor: excerpt,
    colors: Array.isArray(visualPalette) ? visualPalette.slice(0, 5) : undefined,
    tags: ['sticky-note-linked', 'zine'],
  };
}
