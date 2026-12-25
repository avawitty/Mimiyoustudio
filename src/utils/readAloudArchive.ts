import type { PocketItem, ZineMetadata, ZineReadAloudRecording } from '../types';
import {
  deletePocketItemLocally,
  getLocalPocket,
  savePocketItemLocally,
  saveZineLocally,
} from '../services/localArchive';
import {
  hydrateMediaBlobVault,
  isMediaBlobRef,
  resolveMediaBlobUrl,
  storeMediaInBlobVault,
} from '../services/mediaBlobVault';
import {
  buildReadAloudFileName,
  inferAudioMimeAndExt,
  resolveVoiceProfile,
} from './readAloudProfiles';

export const READ_ALOUD_ARCHIVE_CHANGED_EVENT = 'mimi:read-aloud-archive-changed';

export interface SaveReadAloudOptions {
  audioDataUrl: string;
  voiceName: string;
  languageCode: string;
  title?: string;
  excerpt?: string;
  sectionLabel?: string;
  uid?: string | null;
  activeZine?: ZineMetadata | null;
}

export interface SaveReadAloudResult {
  pocketItem: PocketItem;
  updatedZine?: ZineMetadata;
  fileName: string;
  storedInBlobVault: boolean;
  storedUrl: string;
}

export interface SavedReadAloudClip {
  id: string;
  audioUrl: string;
  title: string;
  voiceName: string;
  voiceLabel: string;
  languageCode: string;
  excerpt?: string;
  fileName: string;
  mimeType?: string;
  savedAt: number;
  zineId?: string;
  zineTitle?: string;
  pocketItemId?: string;
  source: 'zine' | 'pocket' | 'both';
}

function notifyArchiveChanged(detail: { uid: string; zineId?: string; deletedId?: string }) {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(READ_ALOUD_ARCHIVE_CHANGED_EVENT, { detail }));
  } catch {
    // Ignore event dispatch errors
  }
}

/**
 * Resolves a stored audio URL (`mimi-blob://sha256` or `data:audio/...`) into a
 * browser-playable URL, hydrating IndexedDB once if needed.
 */
export async function resolvePlayableReadAloudUrl(storedUrl?: string | null): Promise<string> {
  if (!storedUrl) return '';
  if (!isMediaBlobRef(storedUrl)) return storedUrl;
  const sync = resolveMediaBlobUrl(storedUrl);
  if (sync && !isMediaBlobRef(sync)) return sync;
  try {
    await hydrateMediaBlobVault();
  } catch {
    // Best-effort vault hydration
  }
  const after = resolveMediaBlobUrl(storedUrl);
  return isMediaBlobRef(after) ? '' : after;
}

/**
 * Triggers a clean browser download for a generated or cached read-aloud audio URL.
 */
export function downloadReadAloudAudio(
  audioUrl: string,
  options: { title?: string; voiceName?: string; languageCode?: string; fileName?: string }
): string | null {
  if (typeof document === 'undefined' || !audioUrl) return null;
  const isPlayable =
    audioUrl.startsWith('data:audio/') || audioUrl.startsWith('blob:') || audioUrl.startsWith('http');
  if (!isPlayable) return null;
  const profile = resolveVoiceProfile(options.voiceName);
  const { ext } = inferAudioMimeAndExt(audioUrl);
  const fileName =
    options.fileName ||
    buildReadAloudFileName(
      options.title || 'mimi-recitation',
      profile,
      options.languageCode || 'en',
      ext
    );

  const link = document.createElement('a');
  link.href = audioUrl;
  link.download = fileName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return fileName;
}

/**
 * Caches generated read-aloud recitation audio into IndexedDB (via mediaBlobVault),
 * writes a Pocket audio archive entry, and attaches the recording metadata to the
 * active Zine metadata when inside a Zine Reader.
 */
export async function cacheReadAloudToZineAndPocket(
  options: SaveReadAloudOptions
): Promise<SaveReadAloudResult> {
  const { audioDataUrl, voiceName, languageCode, title, excerpt, sectionLabel, uid, activeZine } =
    options;

  if (!audioDataUrl || !audioDataUrl.startsWith('data:audio/')) {
    throw new Error('Generate read-aloud audio first before saving.');
  }

  const profile = resolveVoiceProfile(voiceName);
  const { mimeType, ext } = inferAudioMimeAndExt(audioDataUrl);
  const effectiveTitle = sectionLabel || title || activeZine?.title || 'Mimi Read-Aloud Recitation';
  const fileName = buildReadAloudFileName(effectiveTitle, profile, languageCode, ext);
  const targetUid = uid || activeZine?.userId || 'ghost_user';

  let storedUrl = audioDataUrl;
  let storedInBlobVault = false;
  let fileSize: number | undefined;

  try {
    const vaultResult = await storeMediaInBlobVault(audioDataUrl, { compress: false });
    if (vaultResult?.ref) {
      storedUrl = vaultResult.ref;
      storedInBlobVault = true;
      fileSize = vaultResult.byteLength;
    }
  } catch {
    // Fall back gracefully to data URL if IndexedDB is unavailable
  }

  const now = Date.now();
  const pocketId = `read_aloud_${profile.id}_${(languageCode || 'en').toLowerCase()}_${now}`;

  const pocketItem: PocketItem = {
    id: pocketId,
    userId: targetUid,
    source: 'read_aloud',
    type: 'audio',
    savedAt: now,
    content: {
      audioUrl: storedUrl,
      fileName,
      mimeType,
      fileSize,
      zineId: activeZine?.id,
      zineTitle: activeZine?.title || effectiveTitle,
      plateHeadline: sectionLabel || effectiveTitle,
      textExcerpt: (excerpt || '').slice(0, 360) || undefined,
      sourceChamber: activeZine ? 'reader' : 'floating_pill',
      tags: [
        'read-aloud',
        profile.id,
        profile.voiceName.toLowerCase(),
        (languageCode || 'en').toLowerCase(),
      ],
    },
  };

  savePocketItemLocally(pocketItem, targetUid);

  let updatedZine: ZineMetadata | undefined;
  if (activeZine) {
    const recording: ZineReadAloudRecording = {
      id: pocketId,
      audioUrl: storedUrl,
      voiceName: profile.voiceName,
      voiceLabel: profile.label,
      languageCode: (languageCode || 'en').toLowerCase(),
      sectionLabel: sectionLabel || undefined,
      excerpt: (excerpt || '').slice(0, 280) || undefined,
      fileName,
      mimeType,
      savedAt: now,
      pocketItemId: pocketId,
    };
    const existingList = Array.isArray(activeZine.content?.readAloudAudio)
      ? activeZine.content.readAloudAudio
      : [];
    const deduped = existingList.filter(
      (entry) =>
        !(
          entry.voiceName === recording.voiceName &&
          entry.languageCode === recording.languageCode &&
          (entry.sectionLabel || '') === (recording.sectionLabel || '')
        )
    );
    updatedZine = {
      ...activeZine,
      content: {
        ...activeZine.content,
        readAloudAudio: [recording, ...deduped].slice(0, 24),
      },
    };
    saveZineLocally(updatedZine, targetUid);
  }

  notifyArchiveChanged({ uid: targetUid, zineId: activeZine?.id });

  return {
    pocketItem,
    updatedZine,
    fileName,
    storedInBlobVault,
    storedUrl,
  };
}

/**
 * Merges saved read-aloud clips from the active Zine metadata and local Pocket archive,
 * newest first, deduplicated by id.
 */
export function listSavedReadAloudClips(
  uid?: string | null,
  activeZine?: ZineMetadata | null
): SavedReadAloudClip[] {
  const targetUid = uid || activeZine?.userId || 'ghost_user';
  const map = new Map<string, SavedReadAloudClip>();

  if (activeZine?.content?.readAloudAudio) {
    for (const rec of activeZine.content.readAloudAudio) {
      if (!rec?.id || !rec.audioUrl) continue;
      map.set(rec.id, {
        id: rec.id,
        audioUrl: rec.audioUrl,
        title: rec.sectionLabel || activeZine.title || 'Saved Recitation',
        voiceName: rec.voiceName,
        voiceLabel: rec.voiceLabel || resolveVoiceProfile(rec.voiceName).label,
        languageCode: rec.languageCode || 'en',
        excerpt: rec.excerpt,
        fileName: rec.fileName || 'mimi-recitation.wav',
        mimeType: rec.mimeType,
        savedAt: rec.savedAt || Date.now(),
        zineId: activeZine.id,
        zineTitle: activeZine.title,
        pocketItemId: rec.pocketItemId,
        source: 'zine',
      });
    }
  }

  const pocketItems = getLocalPocket(targetUid);
  for (const item of pocketItems) {
    if (item.source !== 'read_aloud' || item.type !== 'audio' || !item.content?.audioUrl) continue;
    const tags = Array.isArray(item.content.tags) ? item.content.tags : [];
    const profile = resolveVoiceProfile(
      tags.find((t) => t === 'mimi_aoede' || t === 'archival_muse' || t === 'nocturne_voice') ||
        'mimi_aoede'
    );
    const langTag =
      tags.find((t) => /^[a-z]{2}(?:-[a-z]{2})?$/i.test(t) && t !== 'read-aloud') || 'en';
    const existing = map.get(item.id);
    if (existing) {
      existing.source = 'both';
      existing.pocketItemId = item.id;
      continue;
    }
    map.set(item.id, {
      id: item.id,
      audioUrl: item.content.audioUrl,
      title: item.content.plateHeadline || item.content.zineTitle || item.content.fileName || 'Saved Recitation',
      voiceName: profile.voiceName,
      voiceLabel: profile.label,
      languageCode: langTag.toLowerCase(),
      excerpt: item.content.textExcerpt,
      fileName: item.content.fileName || 'mimi-recitation.wav',
      mimeType: item.content.mimeType,
      savedAt: item.savedAt || Date.now(),
      zineId: item.content.zineId,
      zineTitle: item.content.zineTitle,
      pocketItemId: item.id,
      source: 'pocket',
    });
  }

  return Array.from(map.values()).sort((a, b) => b.savedAt - a.savedAt);
}

/**
 * Deletes a saved read-aloud clip from both the local Pocket archive and active Zine metadata.
 */
export function deleteSavedReadAloudClip(
  clipId: string,
  uid?: string | null,
  activeZine?: ZineMetadata | null
): { updatedZine?: ZineMetadata } {
  const targetUid = uid || activeZine?.userId || 'ghost_user';
  deletePocketItemLocally(clipId, targetUid);

  let updatedZine: ZineMetadata | undefined;
  if (activeZine?.content?.readAloudAudio?.some((r) => r.id === clipId || r.pocketItemId === clipId)) {
    updatedZine = {
      ...activeZine,
      content: {
        ...activeZine.content,
        readAloudAudio: activeZine.content.readAloudAudio.filter(
          (r) => r.id !== clipId && r.pocketItemId !== clipId
        ),
      },
    };
    saveZineLocally(updatedZine, targetUid);
  }

  notifyArchiveChanged({ uid: targetUid, zineId: activeZine?.id, deletedId: clipId });
  return { updatedZine };
}
