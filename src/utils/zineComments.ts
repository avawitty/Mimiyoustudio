import { PublicationStatus, ZineMetadata } from '../types';
import { isFoundationalPublicEdition } from './embedDistribution';

export const ZINE_COMMENTS_COLLECTION = 'comments';
export const MAX_ZINE_COMMENT_LENGTH = 1200;
export const MAX_ZINE_COMMENTS_QUERY_LIMIT = 100;

export type ZineCommentSortOrder = 'newest' | 'oldest';

export interface ZineComment {
  id: string;
  zineId: string;
  zineTitle: string;
  authorUid: string;
  authorHandle: string;
  authorDisplayName: string;
  authorAvatarUrl: string;
  body: string;
  visibility: 'public';
  edited: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ZineCommentBodyValidation {
  valid: boolean;
  sanitized: string;
  error?: string;
}

const VALID_DOC_ID_RE = /^[a-zA-Z0-9_\-]{1,128}$/;

export function isValidCommentDocId(id: string | null | undefined): boolean {
  if (typeof id !== 'string') return false;
  return VALID_DOC_ID_RE.test(id.trim());
}

export function validateZineCommentBody(rawBody: string): ZineCommentBodyValidation {
  if (typeof rawBody !== 'string') {
    return {
      valid: false,
      sanitized: '',
      error: 'Enter a note before posting.',
    };
  }

  // Strip control characters except newline/tab, normalize line endings, collapse excessive blank lines
  const normalized = rawBody
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (normalized.length === 0) {
    return {
      valid: false,
      sanitized: '',
      error: 'Comment cannot be empty.',
    };
  }

  if (normalized.length > MAX_ZINE_COMMENT_LENGTH) {
    return {
      valid: false,
      sanitized: normalized.slice(0, MAX_ZINE_COMMENT_LENGTH),
      error: `Comments are limited to ${MAX_ZINE_COMMENT_LENGTH} characters.`,
    };
  }

  return {
    valid: true,
    sanitized: normalized,
  };
}

export function sanitizeSafeAvatarUrl(rawUrl?: string | null): string {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2000) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    return parsed.toString().slice(0, 2000);
  } catch {
    return '';
  }
}

export function sanitizeZineCommentAuthor(input: {
  handle?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  zineTitle?: string | null;
}): {
  authorHandle: string;
  authorDisplayName: string;
  authorAvatarUrl: string;
  zineTitle: string;
} {
  const cleanHandle = String(input.handle || '')
    .trim()
    .replace(/^@+/, '')
    .replace(/[^a-zA-Z0-9._\-]/g, '')
    .slice(0, 40);

  const cleanDisplayName = String(input.displayName || '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, 80);

  const cleanTitle = String(input.zineTitle || '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, 180);

  return {
    authorHandle: cleanHandle || 'curator',
    authorDisplayName: cleanDisplayName || (cleanHandle ? `@${cleanHandle}` : 'Curator'),
    authorAvatarUrl: sanitizeSafeAvatarUrl(input.avatarUrl),
    zineTitle: cleanTitle || 'Published Edition',
  };
}

export function buildZineCommentId(): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
  return `cmt_${randomPart}`.slice(0, 64);
}

export function sortZineComments(
  comments: ZineComment[],
  order: ZineCommentSortOrder = 'newest'
): ZineComment[] {
  const direction = order === 'oldest' ? 1 : -1;
  return [...comments].sort((a, b) => {
    const delta = (a.createdAtMs - b.createdAtMs) * direction;
    if (delta !== 0) return delta;
    return a.id.localeCompare(b.id);
  });
}

export function isZineEligibleForComments(zine?: ZineMetadata | null): boolean {
  if (!zine || !isValidCommentDocId(zine.id)) return false;
  if (zine.visibility === 'private' || zine.publicationStatus === PublicationStatus.PRIVATE) {
    return false;
  }
  return (
    isFoundationalPublicEdition(zine) ||
    zine.isPublic === true ||
    zine.visibility === 'public' ||
    zine.publicationStatus === PublicationStatus.PROSCENIUM
  );
}

export function formatCommentRelativeTime(
  timestampMs: number,
  nowMs: number = Date.now()
): string {
  if (!Number.isFinite(timestampMs) || timestampMs <= 0) {
    return 'Just now';
  }
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 14) return `${diffDay}d ago`;
  try {
    return new Date(timestampMs).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Archived';
  }
}

export function formatCommentErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error || '');
  let extracted = raw;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.error === 'string') {
      extracted = parsed.error;
    }
  } catch {
    // Plain error string
  }

  const lower = extracted.toLowerCase();
  if (lower.includes('permission-denied') || lower.includes('missing or insufficient permissions')) {
    return 'Unable to save comment. Sign in with a verified account and ensure this edition is published publicly.';
  }
  if (lower.includes('unauthenticated') || lower.includes('sign in')) {
    return 'Sign in with a verified account to leave a comment.';
  }
  if (lower.includes('unavailable') || lower.includes('offline') || lower.includes('network')) {
    return 'Connection interrupted. Please try again in a moment.';
  }
  return extracted || 'Unable to complete comment action. Please try again.';
}
