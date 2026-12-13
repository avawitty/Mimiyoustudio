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

export const saveCirculatedPublication = (
  snapshot: CirculatedPublicationSnapshot
): CirculatedPublicationSnapshot => {
  try {
    const existing = getCirculatedPublications();
    const updated = [
      snapshot,
      ...existing.filter((p) => p.id !== snapshot.id && p.sourceZineId !== snapshot.sourceZineId),
    ];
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
    allowSearchIndexing:
      targetVisibility === 'private'
        ? false
        : targetVisibility === 'public'
        ? true
        : options.allowSearchIndexing !== false,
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

  const cleanContent: ZineContent = zine.content
    ? JSON.parse(JSON.stringify(zine.content))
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
// Margin Annotation Service (Reader's Margin §)
// ---------------------------------------------------------------------------

export const getAnnotationsForZine = (zineId: string): ZineAnnotation[] => {
  try {
    const raw = localStorage.getItem(ANNOTATIONS_STORAGE_KEY);
    if (!raw) return [];
    const all: ZineAnnotation[] = JSON.parse(raw);
    return all.filter((a) => a.zineId === zineId);
  } catch {
    return [];
  }
};

export const addZineAnnotation = (
  annotation: Omit<ZineAnnotation, 'id' | 'timestamp'>
): ZineAnnotation => {
  const newAnnotation: ZineAnnotation = {
    ...annotation,
    id: `annot_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    timestamp: Date.now(),
  };

  try {
    const raw = localStorage.getItem(ANNOTATIONS_STORAGE_KEY);
    const all: ZineAnnotation[] = raw ? JSON.parse(raw) : [];
    all.unshift(newAnnotation);
    localStorage.setItem(ANNOTATIONS_STORAGE_KEY, JSON.stringify(all));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('mimi:annotations-changed', {
          detail: { zineId: newAnnotation.zineId, annotation: newAnnotation },
        })
      );
    }
  } catch (err) {
    console.warn('Failed to save annotation:', err);
  }

  return newAnnotation;
};

export const deleteZineAnnotation = (annotationId: string): void => {
  try {
    const raw = localStorage.getItem(ANNOTATIONS_STORAGE_KEY);
    if (!raw) return;
    const all: ZineAnnotation[] = JSON.parse(raw);
    const target = all.find((a) => a.id === annotationId);
    const filtered = all.filter((a) => a.id !== annotationId);
    localStorage.setItem(ANNOTATIONS_STORAGE_KEY, JSON.stringify(filtered));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('mimi:annotations-changed', {
          detail: { annotationId, zineId: target?.zineId },
        })
      );
    }
  } catch (err) {
    console.warn('Failed to delete annotation:', err);
  }
};
