import {
  PublicationStatus,
  WardrobeItem,
  ZineContent,
  ZineMetadata,
  ZinePage,
} from '../types';
import {
  circulateZineDraft,
  CirculatedPublicationSnapshot,
  saveCirculatedPublication,
} from '../services/publication';
import { normalizeOwnershipStatus } from './wardrobeIntelligence';

export interface StageWardrobeToProsceniumInput {
  items: WardrobeItem[];
  uid: string;
  authorHandle: string;
  exhibitionTitle?: string;
  curatorialNote?: string;
  allowAnnotations?: boolean;
}

export interface StageWardrobeToProsceniumResult {
  snapshot: CirculatedPublicationSnapshot;
  mode: 'published_proscenium' | 'staged_local_proscenium';
  zine: ZineMetadata;
}

function slugifyTitle(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-+|-+$)/g, '')
    .slice(0, 48);
  return slug || `wardrobe-plate-${Date.now().toString(36)}`;
}

/**
 * Compiles one or more Wardrobe items into a truthful, museum-grade Proscenium ZineMetadata
 * exhibition dossier. Explicitly preserves ownership disclosure (Thimble sourcing vs. Owned)
 * and never invents unverified materials or wear history.
 */
export function buildWardrobeProsceniumEdition(
  input: StageWardrobeToProsceniumInput
): ZineMetadata {
  const { items, uid, authorHandle, exhibitionTitle, curatorialNote } = input;
  const now = Date.now();
  const single = items.length === 1 ? items[0] : null;
  const resolvedTitle =
    exhibitionTitle?.trim() ||
    (single
      ? `${single.brandOrMaker} — ${single.title}`
      : `Wardrobe Study (${items.length} Specimens)`);

  const primaryPhotoItem = items.find(
    (item) =>
      Boolean((item.assetDataUrl || item.imageUrl || '').trim()) &&
      !(item.assetDataUrl || item.imageUrl || '').startsWith('data:image/svg+xml')
  );
  const coverImageUrl = primaryPhotoItem
    ? (primaryPhotoItem.assetDataUrl || primaryPhotoItem.imageUrl || '').trim()
    : '';

  const allConsidering = items.every(
    (item) => normalizeOwnershipStatus(item.status) === 'considering'
  );
  const ownershipDisclosure = allConsidering
    ? 'Curatorial Sourcing Study (Thimble — Unacquired References; 0 personal wears claimed).'
    : 'Mixed Wardrobe & Thimble Exhibition (personal wear counts reported only on acquired garments).';

  const pages: ZinePage[] = items.map((item, idx) => {
    const status = normalizeOwnershipStatus(item.status);
    const isConsidering = status === 'considering';
    const photoUrl = (
      item.assetDataUrl ||
      item.images?.find((img) => img.isPrimary)?.url ||
      item.imageUrl ||
      ''
    ).trim();
    const materialLine = (item.materials || item.fiber || '').trim() || 'Undocumented (awaiting care-label verification)';
    const disclosureLine = isConsidering
      ? 'Status: Considering in Thimble (unacquired retail reference · 0 personal wears).'
      : `Status: ${status.toUpperCase()} (${item.wearCount || 0} recorded wears).`;
    const bodyLines = [
      `${item.brandOrMaker} · ${item.category}${item.season ? ` · ${Array.isArray(item.season) ? item.season.join(' / ') : item.season}` : ''}`,
      disclosureLine,
      `Materials: ${materialLine}`,
      item.silhouette ? `Silhouette: ${item.silhouette}` : '',
      item.color ? `Color: ${item.color}` : '',
      item.makerProvenanceNotes || item.provenance || '',
      item.stylingNotes || '',
    ].filter(Boolean);

    return {
      id: `plate_${item.id}_${idx + 1}`,
      pageNumber: idx + 1,
      layoutType: photoUrl ? 'split-image-text' : 'museum-label',
      headline: `${item.brandOrMaker} — ${item.title}`,
      subhead: `${item.specimenCode || `SPECIMEN ${String(idx + 1).padStart(3, '0')}`} · ${item.starTag || ''}`.trim(),
      bodyCopy: bodyLines.join('\n\n'),
      imagePrompt: `Archival studio plate of ${item.brandOrMaker} ${item.title}${item.color ? ` in ${item.color}` : ''}.`,
      originalMediaUrl: photoUrl || undefined,
      mediaType: photoUrl ? 'image' : undefined,
      sourceAccessionId: item.id,
      sourceAssetRef: {
        objectId: item.id,
        sourceCollection: 'wardrobe',
        sourceRevision: item.version || 1,
        handle: item.aliases?.[0],
        title: item.title,
        mediaUrl: photoUrl || undefined,
      },
    };
  });

  const summaryNote =
    curatorialNote?.trim() ||
    `${ownershipDisclosure} Staged from Mimi Wardrobe (${items.map((i) => i.brandOrMaker).join(', ')}).`;

  const content: ZineContent = {
    title: resolvedTitle,
    coverMediaUrl: coverImageUrl || undefined,
    tombstone: {
      title: resolvedTitle,
      temporal_range: items
        .map((i) => (Array.isArray(i.season) ? i.season.join('/') : i.season))
        .filter(Boolean)
        .filter((v, i, arr) => arr.indexOf(v) === i)
        .join(' · ') || 'Contemporary',
      materials:
        items
          .map((i) => (i.materials || i.fiber || '').trim())
          .filter(Boolean)
          .join(' / ') || 'Mixed archival textiles (see specimen plates)',
      source: 'Mimi Wardrobe Cabinet',
      accession_note: ownershipDisclosure,
    },
    oracular_mirror: summaryNote,
    expanded_reflection: pages
      .map((p) => `${p.headline || ''}\n${p.bodyCopy || ''}`.trim())
      .join('\n\n---\n\n'),
    pages,
    voiceoverScript: '',
    ambientDirection: '',
  };

  const id = `wardrobe_proscenium_${now}_${Math.random().toString(36).slice(2, 6)}`;
  const slug = slugifyTitle(resolvedTitle);

  return {
    id,
    slug,
    userId: uid,
    title: resolvedTitle,
    subtitle: single
      ? `${single.brandOrMaker} · ${single.category} · ${normalizeOwnershipStatus(single.status) === 'considering' ? 'Thimble Reference' : 'Wardrobe Specimen'}`
      : `${items.length} Wardrobe Specimens · Co-aligned with The Edit`,
    tone: 'Editorial',
    userHandle: authorHandle || 'subject_01',
    coverImageUrl: coverImageUrl || undefined,
    content,
    timestamp: now,
    likes: 0,
    isPublic: true,
    publicationStatus: PublicationStatus.PROSCENIUM,
    audiencePermission: 'proscenium',
    tags: Array.from(
      new Set([
        'wardrobe',
        'the-edit',
        ...items.map((i) => i.category.toLowerCase()),
        ...items.map((i) => i.brandOrMaker.toLowerCase()),
      ])
    ),
  };
}

/**
 * Stages selected Wardrobe item(s) onto The Proscenium.
 * Attempts confirmed server publication via `circulateZineDraft`, and gracefully falls back
 * to a local Proscenium Circulation snapshot when offline or unauthenticated so staging never dead-ends.
 */
export async function stageWardrobeItemsToProscenium(
  input: StageWardrobeToProsceniumInput
): Promise<StageWardrobeToProsceniumResult> {
  const zine = buildWardrobeProsceniumEdition(input);

  let snapshot: CirculatedPublicationSnapshot;
  let mode: 'published_proscenium' | 'staged_local_proscenium' = 'published_proscenium';

  try {
    snapshot = await circulateZineDraft(zine, 'proscenium', {
      authorHandle: input.authorHandle,
      allowAnnotations: input.allowAnnotations ?? true,
      curatorialNote: input.curatorialNote,
      sourceType: 'issue',
    });
  } catch {
    mode = 'staged_local_proscenium';
    const now = Date.now();
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    snapshot = saveCirculatedPublication({
      id: `pub_wardrobe_${now}_${Math.random().toString(36).slice(2, 6)}`,
      sourceZineId: zine.id,
      sourceType: 'issue',
      title: zine.title,
      authorHandle: input.authorHandle || 'subject_01',
      authorUid: input.uid,
      audience: 'proscenium',
      publicationStatus: PublicationStatus.PROSCENIUM,
      allowAnnotations: input.allowAnnotations ?? true,
      publishedAt: now,
      shareSlug: zine.slug || slugifyTitle(zine.title),
      publishedUrl: origin ? `${origin}/proscenium` : '/proscenium',
      curatorialNote: input.curatorialNote?.trim() || zine.content.oracular_mirror,
      contentSnapshot: zine.content,
      tags: zine.tags,
    });
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('mimi:proscenium-updated', {
        detail: { snapshot, mode, itemIds: input.items.map((i) => i.id) },
      })
    );
  }

  return { snapshot, mode, zine };
}
