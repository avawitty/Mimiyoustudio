import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Edit3,
  Loader2,
  LogIn,
  MailCheck,
  MessageSquare,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { ZineMetadata } from '../types';
import { useUser } from '../contexts/UserContext';
import {
  createZineComment,
  deleteZineComment,
  formatCommentErrorMessage,
  formatCommentRelativeTime,
  isValidCommentDocId,
  isZineEligibleForComments,
  MAX_ZINE_COMMENT_LENGTH,
  sortZineComments,
  subscribeToZineComments,
  updateZineComment,
  validateZineCommentBody,
  type ZineComment,
  type ZineCommentSortOrder,
} from '../services/zineCommentsService';

export interface ZineCommentSectionProps {
  zineMetadata: ZineMetadata;
  publicationRouteKey?: string | null;
  variant?: 'inline' | 'modal';
  onClose?: () => void;
  onCountChange?: (count: number) => void;
  className?: string;
}

export const ZineCommentSection: React.FC<ZineCommentSectionProps> = ({
  zineMetadata,
  publicationRouteKey,
  variant = 'inline',
  onClose,
  onCountChange,
  className = '',
}) => {
  const { user, profile, linkAccount, login, resendEmailVerification, isAdminCurator } = useUser();

  const [comments, setComments] = useState<ZineComment[]>([]);
  const [sortOrder, setSortOrder] = useState<ZineCommentSortOrder>('newest');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [draft, setDraft] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<string>('');
  const [isSavingEdit, setIsSavingEdit] = useState<boolean>(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [isAuthActionPending, setIsAuthActionPending] = useState<boolean>(false);
  const [verificationNotice, setVerificationNotice] = useState<string | null>(null);

  const isSignedInAccount = Boolean(user && !user.isAnonymous);
  const isVerifiedAccount = Boolean(isSignedInAccount && user?.emailVerified !== false);
  const currentUid = user?.uid || null;
  const isZineOwner = Boolean(currentUid && zineMetadata.userId && currentUid === zineMetadata.userId);
  const isEligible = useMemo(() => {
    if (isZineEligibleForComments(zineMetadata)) return true;
    if (!isValidCommentDocId(zineMetadata?.id)) return false;
    if (zineMetadata.visibility === 'unlisted' && zineMetadata.allowComments !== false) return true;
    if (isZineOwner) return true;
    return false;
  }, [zineMetadata, isZineOwner]);

  useEffect(() => {
    if (variant !== 'modal' || !onClose) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [variant, onClose]);

  useEffect(() => {
    if (!isEligible || !zineMetadata?.id) {
      setComments([]);
      setIsLoading(false);
      setLoadError(null);
      return;
    }

    setIsLoading(true);
    setLoadError(null);

    const unsubscribe = subscribeToZineComments(
      zineMetadata.id,
      (incoming) => {
        setComments(incoming);
        setIsLoading(false);
        setLoadError(null);
        onCountChange?.(incoming.length);
      },
      (err) => {
        setIsLoading(false);
        setLoadError(err.message || 'Unable to load reader comments.');
      },
      'newest'
    );

    return () => {
      unsubscribe();
    };
  }, [isEligible, zineMetadata?.id, onCountChange]);

  const sortedComments = useMemo(
    () => sortZineComments(comments, sortOrder),
    [comments, sortOrder]
  );

  const trimmedDraftLength = draft.trim().length;
  const isDraftTooLong = trimmedDraftLength > MAX_ZINE_COMMENT_LENGTH;

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!isEligible || !isVerifiedAccount || isSubmitting) return;

    const validation = validateZineCommentBody(draft);
    if (!validation.valid) {
      setSubmitError(validation.error || 'Enter a comment before posting.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    const effectiveRouteKey =
      publicationRouteKey ||
      zineMetadata.slug ||
      (zineMetadata as { shareToken?: string }).shareToken ||
      undefined;

    try {
      await createZineComment({
        zineId: zineMetadata.id,
        zineTitle: zineMetadata.title || 'Published Edition',
        body: validation.sanitized,
        authorHandle: profile?.handle || undefined,
        authorDisplayName: profile?.displayName || profile?.handle || undefined,
        authorAvatarUrl: profile?.photoURL || profile?.avatarUrl || undefined,
        publicationRouteKey: effectiveRouteKey,
      });
      setDraft('');
    } catch (err) {
      setSubmitError(formatCommentErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      void handleSubmit();
    }
  };

  const handleStartEdit = (comment: ZineComment) => {
    setConfirmDeleteId(null);
    setSubmitError(null);
    setEditingId(comment.id);
    setEditDraft(comment.body);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditDraft('');
  };

  const handleSaveEdit = async (commentId: string) => {
    if (isSavingEdit) return;
    const validation = validateZineCommentBody(editDraft);
    if (!validation.valid) {
      setSubmitError(validation.error || 'Comment cannot be empty.');
      return;
    }

    setIsSavingEdit(true);
    setSubmitError(null);
    try {
      await updateZineComment(commentId, validation.sanitized);
      setEditingId(null);
      setEditDraft('');
    } catch (err) {
      setSubmitError(formatCommentErrorMessage(err));
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleConfirmDelete = async (commentId: string) => {
    if (deletingId) return;
    setDeletingId(commentId);
    setSubmitError(null);
    try {
      await deleteZineComment(commentId);
      setConfirmDeleteId(null);
      if (editingId === commentId) {
        setEditingId(null);
        setEditDraft('');
      }
    } catch (err) {
      setSubmitError(formatCommentErrorMessage(err));
    } finally {
      setDeletingId(null);
    }
  };

  const handleSignIn = async () => {
    if (isAuthActionPending) return;
    setIsAuthActionPending(true);
    setSubmitError(null);
    try {
      if (user?.isAnonymous) {
        await linkAccount();
      } else {
        await login();
      }
    } catch (err) {
      setSubmitError(formatCommentErrorMessage(err));
    } finally {
      setIsAuthActionPending(false);
    }
  };

  const handleResendVerification = async () => {
    if (isAuthActionPending) return;
    setIsAuthActionPending(true);
    setSubmitError(null);
    setVerificationNotice(null);
    try {
      await resendEmailVerification();
      setVerificationNotice('Verification link dispatched. Refresh once confirmed.');
    } catch (err) {
      setSubmitError(formatCommentErrorMessage(err));
    } finally {
      setIsAuthActionPending(false);
    }
  };

  const isModal = variant === 'modal';
  const editionAuthor = zineMetadata.authorCredit || (zineMetadata.userHandle ? `@${zineMetadata.userHandle}` : 'Proscenium Archive');

  return (
    <section
      aria-label={`Reader comments for ${zineMetadata.title}`}
      className={
        isModal
          ? `flex flex-col h-full max-h-[85vh] bg-[#FBF9F5] text-charcoal ${className}`
          : `w-full max-w-4xl mx-auto border-t border-charcoal/15 pt-10 pb-12 px-4 sm:px-6 text-charcoal ${className}`
      }
    >
      {/* Header */}
      <header
        className={
          isModal
            ? 'flex items-start justify-between gap-4 px-6 py-5 border-b border-charcoal/12 bg-white/80 shrink-0'
            : 'flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-charcoal/12'
        }
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.22em] text-charcoal/55">
            <MessageSquare className="w-3.5 h-3.5 text-jade shrink-0" />
            <span>Proscenium Reader Margin</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {comments.length} {comments.length === 1 ? 'Note' : 'Notes'}
            </span>
          </div>
          <h3 className="mt-1.5 font-serif text-2xl sm:text-[26px] leading-tight tracking-tight text-charcoal truncate">
            {isModal ? zineMetadata.title : 'Reader Discourse'}
          </h3>
          {isModal && (
            <p className="mt-1 text-[11px] font-mono uppercase tracking-[0.14em] text-charcoal/50 truncate">
              {editionAuthor} · Published Edition
            </p>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {comments.length > 1 && (
            <div
              role="group"
              aria-label="Sort comments"
              className="inline-flex items-center border border-charcoal/15 divide-x divide-charcoal/15 text-[10px] font-mono uppercase tracking-[0.16em]"
            >
              <button
                type="button"
                onClick={() => setSortOrder('newest')}
                className={`px-2.5 py-1.5 whitespace-nowrap transition-colors ${
                  sortOrder === 'newest'
                    ? 'bg-charcoal text-[#FBF9F5]'
                    : 'bg-transparent text-charcoal/60 hover:text-charcoal'
                }`}
              >
                Newest
              </button>
              <button
                type="button"
                onClick={() => setSortOrder('oldest')}
                className={`px-2.5 py-1.5 whitespace-nowrap transition-colors ${
                  sortOrder === 'oldest'
                    ? 'bg-charcoal text-[#FBF9F5]'
                    : 'bg-transparent text-charcoal/60 hover:text-charcoal'
                }`}
              >
                Oldest
              </button>
            </div>
          )}

          {isModal && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close comments"
              className="p-2 border border-charcoal/15 text-charcoal/60 hover:text-charcoal hover:border-charcoal/40 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Body Container */}
      <div className={isModal ? 'flex-1 overflow-y-auto px-6 py-5 space-y-6' : 'pt-6 space-y-8'}>
        {/* Eligibility Gate */}
        {!isEligible ? (
          <div className="border border-charcoal/12 bg-white/70 px-5 py-6 text-sm text-charcoal/70 font-sans">
            Comments open once this edition is published publicly on the Proscenium stage.
          </div>
        ) : (
          <>
            {/* Composer / Auth Gate */}
            <div className="border border-charcoal/12 bg-white/90 p-4 sm:p-5">
              {isVerifiedAccount ? (
                <form onSubmit={handleSubmit} className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.16em] text-charcoal/55">
                    <span>
                      Posting as{' '}
                      <strong className="font-semibold text-charcoal">
                        {profile?.displayName || (profile?.handle ? `@${profile.handle}` : 'Curator')}
                      </strong>
                      {profile?.handle ? ` · @${profile.handle.replace(/^@/, '')}` : ''}
                    </span>
                    <span
                      className={`tabular-nums ${
                        isDraftTooLong ? 'text-rose-700 font-semibold' : 'text-charcoal/45'
                      }`}
                    >
                      {trimmedDraftLength} / {MAX_ZINE_COMMENT_LENGTH}
                    </span>
                  </div>

                  <label htmlFor={`zine-comment-input-${zineMetadata.id}`} className="sr-only">
                    Leave a comment on {zineMetadata.title}
                  </label>
                  <textarea
                    id={`zine-comment-input-${zineMetadata.id}`}
                    value={draft}
                    onChange={(e) => {
                      setDraft(e.target.value);
                      if (submitError) setSubmitError(null);
                    }}
                    onKeyDown={handleComposerKeyDown}
                    rows={3}
                    maxLength={MAX_ZINE_COMMENT_LENGTH + 40}
                    placeholder="Add a critical reflection, citation, or note to this edition..."
                    className="w-full resize-y bg-[#FBF9F5] border border-charcoal/15 px-3.5 py-2.5 text-sm text-charcoal placeholder:text-charcoal/40 focus:outline-none focus:border-charcoal/45 transition-colors leading-relaxed"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-charcoal/45">
                      Public Proscenium note · Ctrl/⌘ + Enter to post
                    </span>
                    <button
                      type="submit"
                      disabled={isSubmitting || trimmedDraftLength === 0 || isDraftTooLong}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-charcoal text-[#FBF9F5] text-[10px] font-mono uppercase tracking-[0.18em] whitespace-nowrap hover:bg-jade disabled:opacity-40 disabled:hover:bg-charcoal transition-colors"
                    >
                      {isSubmitting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>{isSubmitting ? 'Posting' : 'Post Comment'}</span>
                    </button>
                  </div>
                </form>
              ) : isSignedInAccount ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-mono uppercase tracking-[0.16em] text-charcoal">
                      Email Verification Required
                    </p>
                    <p className="text-sm text-charcoal/65 leading-relaxed">
                      Confirm your account email before publishing notes to the Proscenium margin.
                    </p>
                    {verificationNotice && (
                      <p className="text-xs font-mono text-jade pt-1">{verificationNotice}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleResendVerification}
                    disabled={isAuthActionPending}
                    className="inline-flex items-center gap-2 px-4 py-2 border border-charcoal/25 text-charcoal text-[10px] font-mono uppercase tracking-[0.16em] whitespace-nowrap hover:bg-charcoal hover:text-[#FBF9F5] disabled:opacity-50 transition-colors shrink-0"
                  >
                    {isAuthActionPending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <MailCheck className="w-3.5 h-3.5" />
                    )}
                    <span>Resend Verification</span>
                  </button>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-mono uppercase tracking-[0.16em] text-charcoal">
                      Sign In To Contribute
                    </p>
                    <p className="text-sm text-charcoal/65 leading-relaxed">
                      Authenticated curators may leave permanent notes on published Proscenium editions.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSignIn}
                    disabled={isAuthActionPending}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-charcoal text-[#FBF9F5] text-[10px] font-mono uppercase tracking-[0.18em] whitespace-nowrap hover:bg-jade disabled:opacity-50 transition-colors shrink-0"
                  >
                    {isAuthActionPending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <LogIn className="w-3.5 h-3.5" />
                    )}
                    <span>Sign In</span>
                  </button>
                </div>
              )}

              {submitError && (
                <div
                  role="alert"
                  className="mt-3 flex items-start gap-2 border-t border-rose-200 pt-3 text-xs text-rose-800"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" />
                  <span>{submitError}</span>
                </div>
              )}
            </div>

            {/* Comments Thread */}
            {isLoading ? (
              <div className="flex items-center justify-center gap-2.5 py-10 text-xs font-mono uppercase tracking-[0.18em] text-charcoal/50">
                <Loader2 className="w-4 h-4 animate-spin text-jade" />
                <span>Retrieving Reader Notes</span>
              </div>
            ) : loadError ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 border border-rose-200 bg-rose-50/70 px-4 py-3.5 text-xs text-rose-900"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" />
                <span>{loadError}</span>
              </div>
            ) : sortedComments.length === 0 ? (
              <div className="border-t border-b border-charcoal/10 py-10 text-center space-y-1.5">
                <p className="font-serif italic text-lg text-charcoal/75">
                  The margin for this edition is open.
                </p>
                <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-charcoal/45">
                  Be the first curator to record a note on {zineMetadata.title}
                </p>
              </div>
            ) : (
              <ol className="divide-y divide-charcoal/10 border-t border-b border-charcoal/10">
                {sortedComments.map((comment) => {
                  const isAuthor = Boolean(currentUid && currentUid === comment.authorUid);
                  const canDelete = isAuthor || isZineOwner || isAdminCurator;
                  const isEditing = editingId === comment.id;
                  const isConfirmingDelete = confirmDeleteId === comment.id;
                  const isDeleting = deletingId === comment.id;
                  const initials = (comment.authorDisplayName || comment.authorHandle || 'C')
                    .trim()
                    .charAt(0)
                    .toUpperCase();

                  return (
                    <li key={comment.id} className="py-5 first:pt-4 last:pb-4">
                      <div className="flex items-start gap-3.5">
                        {/* Avatar / Monogram */}
                        {comment.authorAvatarUrl ? (
                          <img
                            src={comment.authorAvatarUrl}
                            alt={comment.authorDisplayName}
                            className="w-8 h-8 object-cover border border-charcoal/15 shrink-0 bg-bone"
                            loading="lazy"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div
                            aria-hidden="true"
                            className="w-8 h-8 border border-charcoal/15 bg-white flex items-center justify-center font-serif text-sm text-charcoal/70 shrink-0"
                          >
                            {initials}
                          </div>
                        )}

                        <div className="flex-1 min-w-0">
                          {/* Metadata Row (Zero-pill editorial line) */}
                          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-charcoal/60 min-w-0">
                              <span className="font-sans font-semibold text-sm text-charcoal truncate max-w-[200px]">
                                {comment.authorDisplayName}
                              </span>
                              <span className="text-charcoal/45 truncate">
                                @{comment.authorHandle.replace(/^@/, '')}
                              </span>
                              <span aria-hidden="true">·</span>
                              <time
                                dateTime={new Date(comment.createdAtMs).toISOString()}
                                className="tabular-nums text-[10px] uppercase tracking-[0.12em] text-charcoal/50"
                              >
                                {formatCommentRelativeTime(comment.createdAtMs)}
                              </time>
                              {comment.edited && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-[10px] uppercase tracking-[0.12em] text-charcoal/40">
                                    Edited
                                  </span>
                                </>
                              )}
                            </div>

                            {/* Action Controls */}
                            {!isEditing && (isAuthor || canDelete) && (
                              <div className="flex items-center gap-2.5 text-[10px] font-mono uppercase tracking-[0.14em]">
                                {isAuthor && !isConfirmingDelete && (
                                  <button
                                    type="button"
                                    onClick={() => handleStartEdit(comment)}
                                    className="inline-flex items-center gap-1 text-charcoal/50 hover:text-charcoal transition-colors"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                    <span>Edit</span>
                                  </button>
                                )}

                                {canDelete && !isConfirmingDelete && (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(comment.id)}
                                    className="inline-flex items-center gap-1 text-charcoal/45 hover:text-rose-700 transition-colors"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    <span>Delete</span>
                                  </button>
                                )}

                                {canDelete && isConfirmingDelete && (
                                  <div className="inline-flex items-center gap-2">
                                    <button
                                      type="button"
                                      disabled={isDeleting}
                                      onClick={() => void handleConfirmDelete(comment.id)}
                                      className="inline-flex items-center gap-1 text-rose-700 font-semibold hover:text-rose-900 disabled:opacity-50"
                                    >
                                      {isDeleting ? (
                                        <Loader2 className="w-3 h-3 animate-spin" />
                                      ) : (
                                        <Check className="w-3 h-3" />
                                      )}
                                      <span>Confirm</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isDeleting}
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="text-charcoal/50 hover:text-charcoal"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Body or Inline Editor */}
                          {isEditing ? (
                            <div className="mt-2.5 space-y-2.5">
                              <textarea
                                value={editDraft}
                                onChange={(e) => setEditDraft(e.target.value)}
                                rows={3}
                                maxLength={MAX_ZINE_COMMENT_LENGTH + 40}
                                className="w-full resize-y bg-white border border-charcoal/25 px-3 py-2 text-sm text-charcoal focus:outline-none focus:border-charcoal/60 leading-relaxed"
                              />
                              <div className="flex items-center justify-between gap-3">
                                <span className="text-[10px] font-mono tabular-nums text-charcoal/45">
                                  {editDraft.trim().length} / {MAX_ZINE_COMMENT_LENGTH}
                                </span>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={isSavingEdit}
                                    onClick={handleCancelEdit}
                                    className="px-3 py-1.5 border border-charcoal/20 text-[10px] font-mono uppercase tracking-[0.16em] text-charcoal/65 hover:text-charcoal"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    disabled={
                                      isSavingEdit ||
                                      editDraft.trim().length === 0 ||
                                      editDraft.trim().length > MAX_ZINE_COMMENT_LENGTH
                                    }
                                    onClick={() => void handleSaveEdit(comment.id)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-charcoal text-[#FBF9F5] text-[10px] font-mono uppercase tracking-[0.16em] hover:bg-jade disabled:opacity-40 transition-colors"
                                  >
                                    {isSavingEdit && <Loader2 className="w-3 h-3 animate-spin" />}
                                    <span>Save</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <p className="mt-2 text-sm text-charcoal/85 leading-relaxed whitespace-pre-wrap break-words font-sans">
                              {comment.body}
                            </p>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </>
        )}
      </div>
    </section>
  );
};

export default ZineCommentSection;
