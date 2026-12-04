import { assertReviewedPublicationSource } from '../utils/publicationSource';
import type { PublicationVisibility, ZineMetadata } from '../types';
import { auth } from './firebase';
import { fetchCompleteIssues, workspaceRecords } from './workspaceRecords';

/** Publication is confirmed remotely before callers update local visibility or copy a link. */
export async function publishConfirmedEdition(zine: ZineMetadata, visibility: PublicationVisibility, options: { allowComments?: boolean; allowDownload?: boolean; allowEmbed?: boolean } = {}) {
  const { getAuthenticatedBearerHeaders } = await import('./commerceClient');
  const ownerId = auth.currentUser?.uid;
  if (!ownerId || zine.userId !== ownerId) throw new Error('Sign in to the account that owns this edition before publishing or revoking it.');
  const headers = await getAuthenticatedBearerHeaders();
  if (!headers || auth.currentUser?.uid !== ownerId) throw new Error('The account changed while preparing authorization. Review this operation again.');
  if (!['public', 'unlisted', 'private'].includes(visibility)) throw new Error('Shared audiences are unavailable until server membership enforcement is implemented. Use private, unlisted or public.');
  let sourceChangeId: string | undefined;
  if (visibility !== 'private') {
    await fetchCompleteIssues(ownerId);
    const source = (await workspaceRecords.records(ownerId, 'issues', false)).find(record => record.id === zine.id && !record.deleted);
    assertReviewedPublicationSource(zine, source?.data as ZineMetadata | undefined);
    sourceChangeId = await workspaceRecords.confirmSynced(ownerId, 'issues', zine.id, source!.changeId);
  }
  if (auth.currentUser?.uid !== ownerId) throw new Error('The account changed. Review publication again in the intended account.');
  const response = await fetch('/api/publications/publish', {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ zine: { id: zine.id }, visibility, sourceChangeId, approvedForPublication: true, ...options }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || `Publication could not be confirmed (HTTP ${response.status}).`);
  if (auth.currentUser?.uid !== ownerId) throw new Error('The account changed during publication. Check the original account before retrying.');
  return result;
}
