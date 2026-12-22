import { publishConfirmedEdition } from './publicationClient';
import { auth } from './firebase';
import {
  AudiencePermission,
  PublicationStatus,
  PublicationVisibility,
  ZineAnnotation,
  ZineContent,
  ZineMetadata,
} from '../types';
import {
  addZineAnnotationSync,
  deleteZineAnnotationSync,
  getAllStickyNotesSync,
  getAnnotationsForZineSync,
  linkStickyNoteToPocketItem,
  loadAllStickyNotes,
  loadStickyNotesForZine,
  removeStickyNote,
  saveStickyNote,
} from './stickyNotesService';

export interface CirculatedPublicationSnapshot {
  id: string;
  sourceZineId: string;
  sourceType: 'pocket' | 'studio' | 'issue';
  title: string;
  authorHandle: string;
  authorUid?: string;
  audience: AudiencePermission;
  visibility?: PublicationVisibility;
  publicationStatus: PublicationStatus;
  allowAnnotations: boolean;
  allowSearchIndexing?: boolean;
  publishedAt: number;
  publishedUrl: string;
  unlistedUrl?: string;
  shareToken?: string;
  shareSlug: string;
  curatorialNote?: string;
  contentSnapshot: ZineContent;
  tags?: string[];
}

const CIRCULATED_STORAGE_KEY = 'mimi_circulated_publications_v2';
const ANNOTATIONS_STORAGE_KEY = 'mimi_zine_annotations_v2';

export const getCirculatedPublications = (): CirculatedPublicationSnapshot[] => {
  try {
    const raw = localStorage.getItem(CIRCULATED_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (err) {
    console.warn('Failed to parse circulated publications:', err);
    return [];
  }
};

function compactContentForLocalCache(content: ZineContent): ZineContent {
  if (!content || typeof content !== 'object') return content;
  const trimHeavy = (val: unknown): string | undefined => {
    if (typeof val !== 'string') return undefined;
    const t = val.trim();
    if (!t || t.startsWith('blob:')) return undefined;
    if (t.startsWith('data:') && t.length > 48_000) return undefined;
    return t;
  };
  return {
    ...content,
    coverMediaUrl: trimHeavy(content.coverMediaUrl),
    soundtrackUrl: trimHeavy(content.soundtrackUrl),
    sonicSignature: content.sonicSignature
      ? {
          ...content.sonicSignature,
          audioAssetUrl: trimHeavy(content.sonicSignature.audioAssetUrl) || null,
        }
      : content.sonicSignature,
    screenwritePlate: content.screenwritePlate
      ? {
          ...content.screenwritePlate,
          imageUrl: trimHeavy(content.screenwritePlate.imageUrl),
        }
      : content.screenwritePlate,
    conclusionPlate: content.conclusionPlate
      ? {
          ...content.conclusionPlate,
          imageUrl: trimHeavy(content.conclusionPlate.imageUrl),
        }
      : content.conclusionPlate,
    pages: Array.isArray(content.pages)
      ? content.pages.map((page: any) => ({
          ...page,
          originalMediaUrl: trimHeavy(page?.originalMediaUrl),
          imageUrl: trimHeavy(page?.imageUrl),
        }))
      : [],
  };
}

export const saveCirculatedPublication = (
  snapshot: CirculatedPublicationSnapshot
): CirculatedPublicationSnapshot => {
  try {
    const existing = getCirculatedPublications();
    const compactSnapshot: CirculatedPublicationSnapshot = {
      ...snapshot,
      contentSnapshot: compactContentForLocalCache(snapshot.contentSnapshot),
    };
    const updated = [
      compactSnapshot,
      ...existing.filter((p) => p.id !== snapshot.id && p.sourceZineId !== snapshot.sourceZineId),
    ].slice(0, 20);
    localStorage.setItem(CIRCULATED_STORAGE_KEY, JSON.stringify(updated));
    return snapshot;
  } catch (err) {
    console.warn('Failed to save circulated publication:', err);
    return snapshot;
  }
};

export const circulateZineDraft = async (
  zine: ZineMetadata | any,
  audience: AudiencePermission | 'unlisted',
  options: {
    authorHandle?: string;
    allowAnnotations?: boolean;
    allowSearchIndexing?: boolean;
    curatorialNote?: string;
    sourceType?: 'pocket' | 'studio' | 'issue';
    existingShareToken?: string;
    existingSlug?: string;
    rotateToken?: boolean;
    onProgress?: (stage: 'preparing' | 'saving' | 'verifying' | 'revoking') => void;
  } = {}
): Promise<CirculatedPublicationSnapshot> => {
  if (audience === 'clique' || audience === 'maison') {
    throw new Error('Shared circulation is unavailable until server membership enforcement is implemented.');
  }

  const targetVisibility: PublicationVisibility =
    audience === 'proscenium' ? 'public' : audience === 'unlisted' ? 'unlisted' : 'private';

  const confirmed = await publishConfirmedEdition(zine, targetVisibility, {
    allowComments: options.allowAnnotations,
    allowEmbed: targetVisibility !== 'private',
    allowSearchIndexing: targetVisibility === 'public',
    existingShareToken: options.existingShareToken,
    existingSlug: options.existingSlug,
    rotateToken: options.rotateToken,
    onProgress: options.onProgress,
  });

  const zineId = zine.id || `zine_${Date.now()}`;
  const now = Date.now();
  const normalizedAudience: AudiencePermission =
    audience === 'proscenium' ? 'proscenium' : 'private';
  const statusMap: Record<AudiencePermission, PublicationStatus> = {
    private: PublicationStatus.PRIVATE,
    clique: PublicationStatus.CLIQUE,
    maison: PublicationStatus.MAISON,
    proscenium: PublicationStatus.PROSCENIUM,
  };

  // Prefer the already-hydrated cloud projection (lightweight HTTPS URLs) instead of
  // deep-cloning raw base64 plates from the original draft, avoiding a multi-MB RAM spike on iOS.
  const sourceContent = confirmed.zine?.content || zine.content;
  const cleanContent: ZineContent = sourceContent
    ? compactContentForLocalCache(sourceContent)
    : {
        title: zine.title || zine.content?.zineTitle || 'Untitled Circulated Specimen',
        tombstone: {
          title: zine.title || 'Untitled Specimen',
          temporal_range: 'Contemporary',
          materials: 'Digital Plate',
          source: 'Mimi::you Studio',
          accession_note: `CIRCULATED // ${targetVisibility.toUpperCase()}`,
        },
        oracular_mirror: zine.content?.oracular_mirror || '',
        expanded_reflection: zine.content?.expanded_reflection || '',
        pages: zine.content?.pages || [],
        voiceoverScript: '',
        ambientDirection: '',
      };

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const liveUrl = confirmed.publication.livePath ? `${origin}${confirmed.publication.livePath}` : '';
  const unlistedUrl = confirmed.publication.unlistedPath
    ? `${origin}${confirmed.publication.unlistedPath}`
    : undefined;

  const snapshot: CirculatedPublicationSnapshot = {
    id: `pub_${zineId}`,
    sourceZineId: zineId,
    sourceType: options.sourceType || 'issue',
    title: zine.title || cleanContent.title || 'Untitled Publication',
    authorHandle: options.authorHandle || zine.userHandle || 'subject_01',
    authorUid: auth.currentUser?.uid || zine.userId,
    audience: normalizedAudience,
    visibility: targetVisibility,
    publicationStatus:
      targetVisibility === 'public' ? PublicationStatus.PROSCENIUM : statusMap[normalizedAudience],
    allowAnnotations: options.allowAnnotations ?? true,
    allowSearchIndexing: confirmed.publication.allowSearchIndexing,
    publishedAt: now,
    shareSlug: confirmed.publication.slug,
    publishedUrl: liveUrl,
    unlistedUrl,
    shareToken: confirmed.publication.shareToken,
    curatorialNote: options.curatorialNote || undefined,
    contentSnapshot: cleanContent,
  };

  if (targetVisibility === 'public') {
    saveCirculatedPublication(snapshot);
  } else {
    // Remove from public circulated Proscenium snapshots if set to unlisted or private
    try {
      const existing = getCirculatedPublications();
      const filtered = existing.filter((p) => p.sourceZineId !== zineId && p.id !== snapshot.id);
      localStorage.setItem(CIRCULATED_STORAGE_KEY, JSON.stringify(filtered));
    } catch {}
  }

  // Update both legacy and user-scoped local zines list so the Studio & Archive reflect the live visibility
  const uid = auth.currentUser?.uid;
  const candidateKeys = uid ? [`mimi_local_zines_v3_${uid}`, 'mimi_local_zines_v3'] : ['mimi_local_zines_v3'];
  for (const storageKey of candidateKeys) {
    try {
      const rawLocalZines = localStorage.getItem(storageKey);
      if (!rawLocalZines) continue;
      const zines = JSON.parse(rawLocalZines);
      if (!Array.isArray(zines)) continue;
      const idx = zines.findIndex((z: any) => z.id === zineId);
      if (idx >= 0) {
        zines[idx].publicationStatus = snapshot.publicationStatus;
        zines[idx].audiencePermission = normalizedAudience;
        zines[idx].visibility = targetVisibility;
        zines[idx].isPublic = targetVisibility === 'public';
        zines[idx].slug = confirmed.publication.slug;
        localStorage.setItem(storageKey, JSON.stringify(zines));
      }
    } catch {}
  }

  return snapshot;
};

// ---------------------------------------------------------------------------
// Margin Annotation Service (Reader's Margin §) — backed by durable stickyNotesService
// ---------------------------------------------------------------------------

export {
  getAllStickyNotesSync,
  linkStickyNoteToPocketItem,
  loadAllStickyNotes,
  loadStickyNotesForZine,
  removeStickyNote,
  saveStickyNote,
};

export const getAnnotationsForZine = (zineId: string): ZineAnnotation[] => {
  return getAnnotationsForZineSync(zineId);
};

export const addZineAnnotation = (
  annotation: Omit<ZineAnnotation, 'id' | 'timestamp'>
): ZineAnnotation => {
  return addZineAnnotationSync(annotation);
};

export const deleteZineAnnotation = (annotationId: string): void => {
  deleteZineAnnotationSync(annotationId);
};
