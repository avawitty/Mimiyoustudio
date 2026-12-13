import type { PublicationVisibility, ZineMetadata } from '../types';
import { auth } from './firebase';
import {
  publishSharedEditionToCloud,
  type CloudPublishResult,
} from './sharedPublicationStore';
import { assertReviewedPublicationSource } from '../utils/publicationSource';
import { recordLiveEditionSynced } from '../utils/liveEditionSync';
import { fetchCompleteIssues, workspaceRecords } from './workspaceRecords';

export interface PublishConfirmedOptions {
  allowComments?: boolean;
  allowDownload?: boolean;
  allowDownloadPdf?: boolean;
  allowEmbed?: boolean;
  allowSearchIndexing?: boolean;
  existingShareToken?: string;
  existingSlug?: string;
  rotateToken?: boolean;
}

/**
 * Publication is durably confirmed in Firestore `/shared_publications/{routeKey}`
 * (and mirrored to `/api/publications/publish` when a server publication store is active)
 * before callers update local visibility, push to Proscenium, or copy an external share link.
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

  // Ensure the owner's issue record is synced in workspace records when available, without blocking
  // cloud publication if the zine originated in studio/local state before first issue sync.
  let sourceChangeId: string | undefined;
  if (visibility !== 'private') {
    try {
      await fetchCompleteIssues(ownerId);
      const source = (await workspaceRecords.records(ownerId, 'issues', false)).find(
        (record) => record.id === zine.id && !record.deleted
      );
      if (source) {
        assertReviewedPublicationSource(zine, source.data as ZineMetadata | undefined);
        sourceChangeId = await workspaceRecords.confirmSynced(ownerId, 'issues', zine.id, source.changeId);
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
    options
  );

  if (auth.currentUser?.uid !== ownerId) {
    throw new Error('The account changed during publication. Check the original account before retrying.');
  }

  // 2. Best-effort mirror to server publication control store when configured (e.g. dedicated backend/Admin SDK)
  if (sourceChangeId) {
    try {
      const response = await fetch('/api/publications/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          zine: { id: zine.id },
          visibility,
          sourceChangeId,
          approvedForPublication: true,
          allowComments: options.allowComments,
          allowDownload: options.allowDownload ?? options.allowDownloadPdf,
          allowEmbed: options.allowEmbed,
          allowSearchIndexing: options.allowSearchIndexing,
        }),
      });
      if (response.ok) {
        await response.json().catch(() => null);
      }
    } catch {
      // Non-fatal: Firestore /shared_publications is already live and server.ts reads it via REST fallback.
    }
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
