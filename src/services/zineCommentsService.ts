import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  buildZineCommentId,
  formatCommentErrorMessage,
  isValidCommentDocId,
  MAX_ZINE_COMMENTS_QUERY_LIMIT,
  sanitizeZineCommentAuthor,
  sortZineComments,
  validateZineCommentBody,
  ZINE_COMMENTS_COLLECTION,
  type ZineComment,
  type ZineCommentSortOrder,
} from '../utils/zineComments';

export * from '../utils/zineComments';

export interface CreateZineCommentInput {
  zineId: string;
  zineTitle: string;
  body: string;
  authorHandle?: string | null;
  authorDisplayName?: string | null;
  authorAvatarUrl?: string | null;
}

function toTimestampMs(value: unknown): number {
  if (value instanceof Timestamp) {
    return value.toMillis();
  }
  if (
    value &&
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as { toMillis: unknown }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : Date.now();
  }
  return Date.now();
}

function mapDocToZineComment(docId: string, data: DocumentData): ZineComment | null {
  if (!data || typeof data !== 'object') return null;
  const zineId = typeof data.zineId === 'string' ? data.zineId : '';
  const body = typeof data.body === 'string' ? data.body : '';
  const authorUid = typeof data.authorUid === 'string' ? data.authorUid : '';
  if (!zineId || !body || !authorUid) return null;

  return {
    id: typeof data.id === 'string' && data.id ? data.id : docId,
    zineId,
    zineTitle: typeof data.zineTitle === 'string' ? data.zineTitle : 'Published Edition',
    authorUid,
    authorHandle: typeof data.authorHandle === 'string' ? data.authorHandle : 'curator',
    authorDisplayName:
      typeof data.authorDisplayName === 'string' ? data.authorDisplayName : 'Curator',
    authorAvatarUrl: typeof data.authorAvatarUrl === 'string' ? data.authorAvatarUrl : '',
    body,
    visibility: 'public',
    edited: data.edited === true,
    createdAtMs: toTimestampMs(data.createdAt),
    updatedAtMs: toTimestampMs(data.updatedAt),
  };
}

function buildZineCommentsQuery(zineId: string) {
  // Two equality filters without orderBy use Firestore automatic single-field indexes
  // (avoids missing composite index failures) and satisfy Pillar 8 list rules.
  return query(
    collection(db, ZINE_COMMENTS_COLLECTION),
    where('zineId', '==', zineId),
    where('visibility', '==', 'public'),
    limit(MAX_ZINE_COMMENTS_QUERY_LIMIT)
  );
}

/**
 * Subscribe in real time to public comments for a published zine (`zineMetadata.id`).
 */
export function subscribeToZineComments(
  zineId: string,
  onUpdate: (comments: ZineComment[]) => void,
  onError?: (friendlyError: Error) => void,
  sortOrder: ZineCommentSortOrder = 'newest'
): () => void {
  const cleanZineId = typeof zineId === 'string' ? zineId.trim() : '';
  if (!isValidCommentDocId(cleanZineId)) {
    onUpdate([]);
    return () => {};
  }

  const q = buildZineCommentsQuery(cleanZineId);
  return onSnapshot(
    q,
    (snapshot) => {
      const parsed: ZineComment[] = [];
      snapshot.forEach((snapDoc) => {
        const mapped = mapDocToZineComment(snapDoc.id, snapDoc.data());
        if (mapped) {
          parsed.push(mapped);
        }
      });
      onUpdate(sortZineComments(parsed, sortOrder));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, ZINE_COMMENTS_COLLECTION);
      } catch (wrapped) {
        if (onError) {
          onError(new Error(formatCommentErrorMessage(wrapped)));
        }
      }
    }
  );
}

/**
 * Fetch public comments once for a published zine (`zineMetadata.id`).
 */
export async function fetchZineComments(
  zineId: string,
  sortOrder: ZineCommentSortOrder = 'newest'
): Promise<ZineComment[]> {
  const cleanZineId = typeof zineId === 'string' ? zineId.trim() : '';
  if (!isValidCommentDocId(cleanZineId)) {
    return [];
  }

  try {
    const snapshot = await getDocs(buildZineCommentsQuery(cleanZineId));
    const parsed: ZineComment[] = [];
    snapshot.forEach((snapDoc) => {
      const mapped = mapDocToZineComment(snapDoc.id, snapDoc.data());
      if (mapped) {
        parsed.push(mapped);
      }
    });
    return sortZineComments(parsed, sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, ZINE_COMMENTS_COLLECTION);
  }
}

/**
 * Create a new comment in `/comments/{commentId}` linked to `zineMetadata.id`.
 * Requires an authenticated, verified Firebase user.
 */
export async function createZineComment(
  input: CreateZineCommentInput
): Promise<ZineComment> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.isAnonymous) {
    throw new Error('Sign in with an account to leave a comment on published editions.');
  }
  if (!currentUser.emailVerified) {
    throw new Error('Verify your account email before commenting on published editions.');
  }

  const cleanZineId = String(input.zineId || '').trim();
  if (!isValidCommentDocId(cleanZineId)) {
    throw new Error('This edition cannot accept comments right now.');
  }

  const validation = validateZineCommentBody(input.body);
  if (!validation.valid) {
    throw new Error(validation.error || 'Enter a valid comment.');
  }

  const commentId = buildZineCommentId();
  const sanitizedAuthor = sanitizeZineCommentAuthor({
    handle: input.authorHandle,
    displayName: input.authorDisplayName || currentUser.displayName,
    avatarUrl: input.authorAvatarUrl || currentUser.photoURL,
    zineTitle: input.zineTitle,
  });

  const payload = {
    id: commentId,
    zineId: cleanZineId,
    zineTitle: sanitizedAuthor.zineTitle,
    authorUid: currentUser.uid,
    authorHandle: sanitizedAuthor.authorHandle,
    authorDisplayName: sanitizedAuthor.authorDisplayName,
    authorAvatarUrl: sanitizedAuthor.authorAvatarUrl,
    body: validation.sanitized,
    visibility: 'public' as const,
    edited: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const path = `${ZINE_COMMENTS_COLLECTION}/${commentId}`;
  try {
    await setDoc(doc(db, ZINE_COMMENTS_COLLECTION, commentId), payload);
    const now = Date.now();
    return {
      id: commentId,
      zineId: cleanZineId,
      zineTitle: sanitizedAuthor.zineTitle,
      authorUid: currentUser.uid,
      authorHandle: sanitizedAuthor.authorHandle,
      authorDisplayName: sanitizedAuthor.authorDisplayName,
      authorAvatarUrl: sanitizedAuthor.authorAvatarUrl,
      body: validation.sanitized,
      visibility: 'public',
      edited: false,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Edit an existing comment body (author-only per Firestore security rules).
 */
export async function updateZineComment(
  commentId: string,
  nextBody: string
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.isAnonymous) {
    throw new Error('Sign in with your account to edit this comment.');
  }

  const cleanCommentId = String(commentId || '').trim();
  if (!isValidCommentDocId(cleanCommentId)) {
    throw new Error('Invalid comment identifier.');
  }

  const validation = validateZineCommentBody(nextBody);
  if (!validation.valid) {
    throw new Error(validation.error || 'Enter a valid comment.');
  }

  const path = `${ZINE_COMMENTS_COLLECTION}/${cleanCommentId}`;
  try {
    await updateDoc(doc(db, ZINE_COMMENTS_COLLECTION, cleanCommentId), {
      body: validation.sanitized,
      edited: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Delete a comment (allowed for comment author, zine owner, or admin).
 */
export async function deleteZineComment(commentId: string): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.isAnonymous) {
    throw new Error('Sign in with your account to remove this comment.');
  }

  const cleanCommentId = String(commentId || '').trim();
  if (!isValidCommentDocId(cleanCommentId)) {
    throw new Error('Invalid comment identifier.');
  }

  const path = `${ZINE_COMMENTS_COLLECTION}/${cleanCommentId}`;
  try {
    await deleteDoc(doc(db, ZINE_COMMENTS_COLLECTION, cleanCommentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
