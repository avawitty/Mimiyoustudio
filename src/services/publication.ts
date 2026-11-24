import { publishConfirmedEdition } from './publicationClient';
import {
  AudiencePermission,
  PublicationStatus,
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
  publicationStatus: PublicationStatus;
  allowAnnotations: boolean;
  publishedAt: number;
  publishedUrl: string;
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
    const updated = [snapshot, ...existing.filter((p) => p.id !== snapshot.id)];
    localStorage.setItem(CIRCULATED_STORAGE_KEY, JSON.stringify(updated));
    return snapshot;
  } catch (err) {
    console.warn('Failed to save circulated publication:', err);
    return snapshot;
  }
};

export const circulateZineDraft = async (
  zine: ZineMetadata | any,
  audience: AudiencePermission,
  options: {
    authorHandle?: string;
    allowAnnotations?: boolean;
    curatorialNote?: string;
    sourceType?: 'pocket' | 'studio' | 'issue';
  } = {}
): Promise<CirculatedPublicationSnapshot> => {
  if (audience === 'clique' || audience === 'maison') throw new Error('Shared circulation is unavailable until server membership enforcement is implemented.');
  const confirmed = await publishConfirmedEdition(zine, audience === 'proscenium' ? 'public' : 'private', { allowComments: options.allowAnnotations });
  const zineId = zine.id || `zine_${Date.now()}`;
  const now = Date.now();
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
          accession_note: `CIRCULATED // ${audience.toUpperCase()}`,
        },
        oracular_mirror: zine.content?.oracular_mirror || '',
        expanded_reflection: zine.content?.expanded_reflection || '',
        pages: zine.content?.pages || [],
        voiceoverScript: '',
        ambientDirection: '',
      };

  const snapshot: CirculatedPublicationSnapshot = {
    id: `pub_${now}_${Math.random().toString(36).substring(2, 6)}`,
    sourceZineId: zineId,
    sourceType: options.sourceType || 'pocket',
    title: zine.title || cleanContent.title || 'Untitled Publication',
    authorHandle: options.authorHandle || zine.userHandle || 'subject_01',
    audience,
    publicationStatus: statusMap[audience] || PublicationStatus.PRIVATE,
    allowAnnotations: options.allowAnnotations ?? true,
    publishedAt: now,
    shareSlug: confirmed.publication.slug,
    publishedUrl: confirmed.publication.livePath ? `${window.location.origin}${confirmed.publication.livePath}` : '',
    curatorialNote: options.curatorialNote || undefined,
    contentSnapshot: cleanContent,
  };

  saveCirculatedPublication(snapshot);

  // If zine object exists in local zines list, update its publication status
  try {
    const rawLocalZines = localStorage.getItem('mimi_local_zines_v3');
    if (rawLocalZines) {
      const zines = JSON.parse(rawLocalZines);
      const idx = zines.findIndex((z: any) => z.id === zineId);
      if (idx >= 0) {
        zines[idx].publicationStatus = statusMap[audience];
        zines[idx].audiencePermission = audience;
        zines[idx].isPublic = audience === 'proscenium';
        localStorage.setItem('mimi_local_zines_v3', JSON.stringify(zines));
      }
    }
  } catch {}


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
      window.dispatchEvent(new CustomEvent('mimi:annotations-changed', { detail: { zineId: newAnnotation.zineId, annotation: newAnnotation } }));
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
      window.dispatchEvent(new CustomEvent('mimi:annotations-changed', { detail: { annotationId, zineId: target?.zineId } }));
    }
  } catch (err) {
    console.warn('Failed to delete annotation:', err);
  }
};
