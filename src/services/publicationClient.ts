import type { PublicationVisibility, ZineMetadata } from '../types';
import { auth } from './firebase';
import {
  publishSharedEditionToCloud,
  type CloudPublishResult,
  type PublicationProgressStage,
} from './sharedPublicationStore';
import { assertReviewedPublicationSource } from '../utils/publicationSource';
import { recordLiveEditionSynced } from '../utils/liveEditionSync';
import { getSingleLocalRecord } from './recordLocalStore';

export interface PublishConfirmedOptions {
  allowComments?: boolean;
  allowDownload?: boolean;
  allowDownloadPdf?: boolean;
  allowEmbed?: boolean;
  allowSearchIndexing?: boolean;
  existingShareToken?: string;
  existingSlug?: string;
  rotateToken?: boolean;
  onProgress?: (stage: PublicationProgressStage) => void;
}

/**
 * Publication is durably confirmed in Firestore `/shared_publications/{routeKey}`
 * (and mirrored to `/api/publications/publish` when a server publication store is active,
 * including revocation to `private`) before callers update local visibility, push to
 * Proscenium, or copy an external share link.
 */
export async function publishConfirmedEdition(
  zine: ZineMetadata,
  visibility: PublicationVisibility,
  options: PublishConfirmedOptions = {}
): Promise<CloudPublishResult> {
  const { getAuthenticatedBearerHeaders } = await import('./commerceClient');
  const ownerId = auth.currentUser?.uid;
  const isForeignOwner =
    Boolean(zine.userId) &&
    zine.userId !== ownerId &&
    zine.userId !== 'local_user' &&
    zine.userId !== 'public_edition';

  if (!ownerId || auth.currentUser?.isAnonymous || isForeignOwner) {
    throw new Error('Sign in to the account that owns this edition before publishing or revoking it.');
  }

  const headers = await getAuthenticatedBearerHeaders();
  if (!headers || auth.currentUser?.uid !== ownerId) {
    throw new Error('The account changed while preparing authorization. Review this operation again.');
  }

  if (!['public', 'unlisted', 'private'].includes(visibility)) {
    throw new Error(
      'Shared audiences are unavailable until server membership enforcement is implemented. Use private, unlisted or public.'
    );
  }

  // Strict privacy invariant: only published public Proscenium editions are indexable.
  const effectiveAllowSearchIndexing = visibility === 'public';

  // Read only the single target issue record by primary key so mobile browsers
  // never deserialize every saved zine in IndexedDB just to verify one changeId.
  let sourceChangeId: string | undefined;
  if (visibility !== 'private') {
    try {
      const source = await getSingleLocalRecord(ownerId, 'issues', zine.id);
      if (source && !source.deleted) {
        assertReviewedPublicationSource(zine, source.data as ZineMetadata | undefined);
        sourceChangeId = source.changeId;
      }
    } catch {
      // Non-fatal: /shared_publications persists the exact reviewed projection directly under ownerId.
    }
  }

  if (auth.currentUser?.uid !== ownerId) {
    throw new Error('The account changed. Review publication again in the intended account.');
  }

  // 1. Primary durable cloud commit to Firestore /shared_publications/{routeKey}
  const cloudResult = await publishSharedEditionToCloud(
    { ...zine, userId: ownerId },
    visibility,
    {
      ...options,
      allowSearchIndexing: effectiveAllowSearchIndexing,
    }
  );

  if (auth.currentUser?.uid !== ownerId) {
    throw new Error('The account changed during publication. Check the original account before retrying.');
  }

  // 2. Evict server-side publication cache and mirror to the server store.
  //    Await immediately on `private` revocation so external routes return 404 right away;
  //    for `public`/`unlisted`, Firestore is already authoritative so run non-blocking for instant UX.
  const routeKeysToInvalidate = Array.from(
    new Set(
      [
        cloudResult.publication.slug,
        cloudResult.publication.shareToken,
        options.existingSlug,
        options.existingShareToken,
        zine.slug,
      ]
        .map((key) => String(key || '').trim())
        .filter(Boolean)
    )
  );

  const syncServerPublicationState = async () => {
    const tasks: Array<Promise<unknown>> = [];

    const curatorHandle = String(cloudResult.zine?.userHandle || zine.userHandle || '').trim();
    if (routeKeysToInvalidate.length > 0 || curatorHandle || ownerId) {
      tasks.push(
        fetch('/api/publications/cache-invalidate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({
            routeKeys: routeKeysToInvalidate,
            authorHandle: curatorHandle,
            ownerId,
          }),
        }).catch(() => null)
      );
    }

    if (visibility === 'private' || sourceChangeId) {
      tasks.push(
        fetch('/api/publications/publish', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({
            zine: { id: zine.id },
            visibility,
            ...(sourceChangeId ? { sourceChangeId } : {}),
            approvedForPublication: true,
            allowComments: options.allowComments,
            allowDownload: options.allowDownload ?? options.allowDownloadPdf,
            allowEmbed: visibility === 'private' ? false : options.allowEmbed,
            allowSearchIndexing: effectiveAllowSearchIndexing,
          }),
        })
          .then((response) => (response.ok ? response.json().catch(() => null) : null))
          .catch(() => null)
      );
    }

    if (tasks.length > 0) {
      await Promise.allSettled(tasks);
    }
  };

  if (visibility === 'private') {
    await syncServerPublicationState();
  } else {
    void syncServerPublicationState();
  }

  recordLiveEditionSynced(zine, visibility, {
    slug: cloudResult.publication.slug,
    shareToken: cloudResult.publication.shareToken,
    livePath: cloudResult.publication.livePath,
  });

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('mimi:proscenium-updated', {
        detail: {
          zineId: zine.id,
          visibility,
          slug: cloudResult.publication.slug,
          shareToken: cloudResult.publication.shareToken,
          livePath: cloudResult.publication.livePath,
        },
      })
    );
  }

  return cloudResult;
}
