import type { PocketItem, ZineMetadata, ZineReadAloudRecording } from '../types';
import { savePocketItemLocally, saveZineLocally } from '../services/localArchive';
import { storeMediaInBlobVault } from '../services/mediaBlobVault';
import {
  buildReadAloudFileName,
  inferAudioMimeAndExt,
  resolveVoiceProfile,
} from './readAloudProfiles';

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

/**
 * Triggers a clean browser download for a generated read-aloud audio data URL.
 */
export function downloadReadAloudAudio(
  audioDataUrl: string,
  options: { title?: string; voiceName?: string; languageCode?: string }
): string | null {
  if (typeof document === 'undefined' || !audioDataUrl || !audioDataUrl.startsWith('data:audio/')) {
    return null;
  }
  const profile = resolveVoiceProfile(options.voiceName);
  const { ext } = inferAudioMimeAndExt(audioDataUrl);
  const fileName = buildReadAloudFileName(
    options.title || 'mimi-recitation',
    profile,
    options.languageCode || 'en',
    ext
  );

  const link = document.createElement('a');
  link.href = audioDataUrl;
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
      tags: ['read-aloud', profile.id, profile.voiceName.toLowerCase(), (languageCode || 'en').toLowerCase()],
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

  return {
    pocketItem,
    updatedZine,
    fileName,
    storedInBlobVault,
    storedUrl,
  };
}
