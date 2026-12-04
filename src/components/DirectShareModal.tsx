import React, { useEffect, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Globe,
  Loader2,
  Send,
  Share2,
  Users,
  X,
} from 'lucide-react';
import type { FriendUser } from '../services/friendSystem';
import { isCloudSocialReady, sendDirectShareToFriends } from '../services/socialGraphService';
import { createEditorialSvgDataUri } from '../utils/zineLogic';

export interface DirectShareTarget {
  kind: 'zine' | 'digest';
  id: string;
  title: string;
  summary?: string;
  coverUrl?: string;
  shareUrl: string;
  audience: 'clique' | 'maison' | 'proscenium';
  canEmbed?: boolean;
}

interface DirectShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  target: DirectShareTarget | null;
  sender: {
    uid: string;
    handle: string;
    displayName: string;
    avatarUrl?: string;
  };
  friends: FriendUser[];
  onOpenEmbed?: () => void;
  onOpenFriendsDrawer?: () => void;
}

export const DirectShareModal: React.FC<DirectShareModalProps> = ({
  isOpen,
  onClose,
  target,
  sender,
  friends,
  onOpenEmbed,
  onOpenFriendsDrawer,
}) => {
  const [selectedUids, setSelectedUids] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const cloudReady = isCloudSocialReady(sender.uid);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedUids([]);
    setNote('');
    setFeedback(null);
    setCopiedLink(false);
  }, [isOpen, target?.id]);

  if (!isOpen || !target) return null;

  const toggleRecipient = (uid: string) => {
    setSelectedUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleCopyPublicLink = async () => {
    if (!target.shareUrl) return;
    try {
      await navigator.clipboard.writeText(target.shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setFeedback({ tone: 'err', text: 'Clipboard unavailable in this browser context.' });
    }
  };

  const handleNativeShare = async () => {
    if (!target.shareUrl) return;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: target.title,
          text: target.summary || `Shared from Mimi::you by @${sender.handle}`,
          url: target.shareUrl,
        });
        setFeedback({ tone: 'ok', text: 'Shared via system share sheet.' });
        return;
      } catch {
        // User cancelled or unsupported; fallback to copy
      }
    }
    await handleCopyPublicLink();
  };

  const handleSendToFriends = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedUids.length === 0) return;

    const recipients = friends.filter((f) => selectedUids.includes(f.uid));
    if (recipients.length === 0) return;

    setIsSending(true);
    setFeedback(null);
    try {
      const res = await sendDirectShareToFriends({
        sender,
        recipients,
        targetKind: target.kind,
        targetId: target.id,
        title: target.title,
        summary: target.summary || '',
        coverUrl: target.coverUrl || '',
        shareUrl: target.shareUrl,
        audience: target.audience,
        note: note.trim(),
      });
      if (res.sentCount > 0) {
        setFeedback({
          tone: 'ok',
          text: `Dispatched to ${res.sentCount} connected friend${res.sentCount === 1 ? '' : 's'}.`,
        });
        setSelectedUids([]);
        setNote('');
      } else {
        setFeedback({
          tone: 'err',
          text: res.error || 'Could not dispatch direct share.',
        });
      }
    } catch (err: any) {
      setFeedback({
        tone: 'err',
        text: err?.message || 'Direct share failed.',
      });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="direct-share-modal-title"
      data-testid="direct-share-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl bg-nous-surface paper-card border border-nous-border text-nous-text p-6 sm:p-7 space-y-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-nous-border/70 pb-4">
          <div className="space-y-1 min-w-0">
            <span className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#0D7A53] dark:text-emerald-300 block">
              CIRCULATION & DIRECT DISPATCH
            </span>
            <h3
              id="direct-share-modal-title"
              className="font-serif italic text-2xl sm:text-3xl text-nous-text leading-snug truncate"
            >
              {target.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="p-2 rounded-xl border border-nous-border text-nous-subtle hover:text-nous-text cursor-pointer shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Public Link & Embed Bar */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle">
            <span className="flex items-center gap-1.5">
              <Globe size={12} />
              <span>CANONICAL LINK & EXTERNAL SHARE</span>
            </span>
            <span>{target.audience === 'proscenium' ? 'PUBLIC' : 'FRIEND-GATED'}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              readOnly
              value={target.shareUrl || 'Private circulation (friends-only dispatch)'}
              aria-label="Canonical share URL"
              className="flex-1 min-w-[200px] rounded-xl bg-nous-base border border-nous-border px-3 py-2 font-mono text-[11px] text-nous-text/90 focus:outline-none"
            />
            {target.shareUrl && (
              <>
                <button
                  type="button"
                  data-testid="direct-share-copy-link-btn"
                  onClick={handleCopyPublicLink}
                  className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-base hover:border-nous-text font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {copiedLink ? (
                    <>
                      <Check size={12} className="text-[#109E6C]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy size={12} />
                      <span>Copy</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-base hover:border-nous-text font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Share2 size={12} />
                  <span>Share</span>
                </button>
              </>
            )}
            {target.canEmbed && onOpenEmbed && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenEmbed();
                }}
                className="px-3.5 py-2 rounded-xl border border-[#0D7A53]/50 bg-[#E6F7F0]/60 dark:bg-emerald-950/40 text-[#0D7A53] dark:text-emerald-300 font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 hover:bg-[#0D7A53] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <Code2 size={12} />
                <span>Embed</span>
              </button>
            )}
          </div>
        </div>

        {/* Direct Share to Connected Friends */}
        <form onSubmit={handleSendToFriends} className="space-y-4 pt-4 border-t border-nous-border/70">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle flex items-center gap-1.5">
              <Users size={12} />
              <span>SEND DIRECTLY TO CONNECTED FRIENDS ({friends.length})</span>
            </span>
            {selectedUids.length > 0 && (
              <span className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300 tabular-nums">
                {selectedUids.length} selected
              </span>
            )}
          </div>

          {!cloudReady ? (
            <div className="rounded-2xl border border-dashed border-nous-border p-4 text-xs font-serif italic text-nous-subtle">
              Sign in with a verified account to dispatch issues and digests directly into your connected friends’ Proscenium inbox.
            </div>
          ) : friends.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-nous-border p-4 space-y-2">
              <p className="font-serif italic text-sm text-nous-subtle">
                You don’t have any connected friends yet. Invite curators by @handle to enable direct friend-gated sharing.
              </p>
              {onOpenFriendsDrawer && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenFriendsDrawer();
                  }}
                  className="font-mono text-[10px] uppercase tracking-wider text-[#6E1E24] dark:text-rose-300 underline cursor-pointer"
                >
                  Open Friends & Invites Drawer
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="max-h-48 overflow-y-auto divide-y divide-nous-border/50 rounded-2xl border border-nous-border/70 bg-nous-base/60 px-3">
                {friends.map((friend) => {
                  const isChecked = selectedUids.includes(friend.uid);
                  return (
                    <label
                      key={friend.uid}
                      className="py-2.5 flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleRecipient(friend.uid)}
                          className="accent-[#0D7A53] w-4 h-4 rounded cursor-pointer"
                        />
                        <img
                          src={
                            friend.avatarUrl ||
                            createEditorialSvgDataUri(friend.handle, 'Editorial')
                          }
                          alt={friend.displayName}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-lg object-cover border border-nous-border shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-serif italic text-sm text-nous-text truncate">
                            {friend.displayName}
                          </div>
                          <div className="font-mono text-[10px] text-nous-subtle truncate">
                            @{friend.handle}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle shrink-0">
                        {isChecked ? 'Selected' : 'Friend'}
                      </span>
                    </label>
                  );
                })}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="direct-share-note"
                  className="block font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle"
                >
                  Curatorial Note (Optional)
                </label>
                <textarea
                  id="direct-share-note"
                  rows={2}
                  maxLength={400}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Add a brief margin note for your friend..."
                  className="w-full rounded-xl bg-nous-base border border-nous-border px-3.5 py-2.5 font-serif text-sm text-nous-text focus:outline-none focus:border-[#0D7A53]"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-nous-border font-mono text-[10px] uppercase tracking-wider cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  data-testid="direct-share-send-btn"
                  disabled={isSending || selectedUids.length === 0}
                  className="px-5 py-2 rounded-xl bg-[#0D7A53] hover:bg-[#109E6C] text-white font-mono text-[10px] font-semibold uppercase tracking-widest flex items-center gap-1.5 disabled:opacity-45 transition-colors cursor-pointer"
                >
                  {isSending ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
                  <span>
                    {isSending
                      ? 'Dispatching...'
                      : `Send to ${selectedUids.length || ''} Friend${selectedUids.length === 1 ? '' : 's'}`}
                  </span>
                </button>
              </div>
            </>
          )}

          {feedback && (
            <p
              role="status"
              className={`font-mono text-[10px] uppercase tracking-wider ${
                feedback.tone === 'ok'
                  ? 'text-[#0D7A53] dark:text-emerald-300'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {feedback.text}
            </p>
          )}
        </form>
      </div>
    </div>
  );
};
