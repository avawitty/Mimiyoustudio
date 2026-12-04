import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  Loader2,
  Lock,
  Send,
  Share2,
  Shield,
  SlidersHorizontal,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  PublicationStatus,
  type PublicationVisibility,
  type ZineMetadata,
} from '../types';
import type { FriendUser } from '../services/friendSystem';
import { useUser } from '../contexts/UserContext';
import {
  buildZineSlug,
  getZinePublication,
  saveZineLocally,
  saveZinePublication,
} from '../services/localArchive';
import { projectPublicAperture } from '../utils/publicAperture';
import {
  isCloudSocialReady,
  sendDirectShareToFriends,
  subscribeToMyFriendships,
} from '../services/socialGraphService';
import { createEditorialSvgDataUri } from '../utils/zineLogic';

export interface ShareableZineUrlBundle {
  url: string;
  slug: string;
  canonicalPublicUrl: string;
  unlistedUrl: string;
  shareToken: string;
}

/**
 * Generates a deterministic public (and unlisted) sharable URL for a given zineMetadata.id.
 */
export function buildShareableZineUrl(
  zineMetadata: Pick<ZineMetadata, 'id' | 'title' | 'slug'>,
  options?: {
    origin?: string;
    visibility?: 'public' | 'unlisted';
    shareToken?: string;
  }
): ShareableZineUrlBundle {
  const existingPub =
    typeof window !== 'undefined' ? getZinePublication(zineMetadata.id) : null;
  const slug = buildZineSlug(
    zineMetadata.title || 'Untitled Edition',
    zineMetadata.id,
    zineMetadata.slug || existingPub?.slug
  );
  const shareToken = options?.shareToken || existingPub?.shareToken || `shr_${zineMetadata.id}`;
  const rawOrigin =
    options?.origin ||
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://www.mimi.you');
  const origin = rawOrigin.replace(/\/+$/, '');
  const canonicalPublicUrl = `${origin}/z/${slug}`;
  const unlistedUrl = `${origin}/s/${shareToken}`;
  const mode = options?.visibility === 'unlisted' ? 'unlisted' : 'public';

  return {
    url: mode === 'unlisted' ? unlistedUrl : canonicalPublicUrl,
    slug,
    canonicalPublicUrl,
    unlistedUrl,
    shareToken,
  };
}

export interface ShareZineModalProps {
  isOpen: boolean;
  onClose: () => void;
  zineMetadata: ZineMetadata;
  initialTab?: 'public' | 'friends';
  onPublished?: (updated: ZineMetadata) => void;
  onOpenEmbed?: () => void;
  onOpenPermissions?: () => void;
}

const SWAN_MARK_FALLBACK = createEditorialSvgDataUri('Mimi::you', 'Curator', '#141413');

export const ShareZineModal: React.FC<ShareZineModalProps> = ({
  isOpen,
  onClose,
  zineMetadata,
  initialTab = 'public',
  onPublished,
  onOpenEmbed,
  onOpenPermissions,
}) => {
  const { user, profile, activeTier, linkAccount } = useUser();
  const uid = user?.uid || profile?.uid || 'ghost_user';
  const isCloudSignedIn = isCloudSocialReady(uid);

  const [activeTab, setActiveTab] = useState<'public' | 'friends'>(initialTab);
  const [linkVisibility, setLinkVisibility] = useState<'public' | 'unlisted'>(() => {
    const existingPub = getZinePublication(zineMetadata.id);
    if (existingPub?.visibility === 'unlisted') return 'unlisted';
    return 'public';
  });
  const [isSyncingLink, setIsSyncingLink] = useState(false);
  const [linkSynced, setLinkSynced] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedHandshake, setCopiedHandshake] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Friend-gated dispatch state
  const [friends, setFriends] = useState<FriendUser[]>([]);
  const [selectedFriendUids, setSelectedFriendUids] = useState<string[]>([]);
  const [friendNote, setFriendNote] = useState('');
  const [isSendingToFriends, setIsSendingToFriends] = useState(false);
  const [friendFeedback, setFriendFeedback] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setCopiedLink(false);
      setCopiedHandshake(false);
      setStatusNotice(null);
      setFriendFeedback(null);
      setSelectedFriendUids([]);
      setFriendNote('');
    }
  }, [isOpen, initialTab, zineMetadata.id]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  // Subscribe to real Firestore mutual friends for friend-gated sharing
  useEffect(() => {
    if (!isOpen || !isCloudSignedIn) {
      setFriends([]);
      return;
    }
    const unsub = subscribeToMyFriendships(uid, (nextFriends) => {
      setFriends(nextFriends);
    });
    return () => unsub();
  }, [isOpen, isCloudSignedIn, uid]);

  const urlBundle = useMemo(
    () =>
      buildShareableZineUrl(zineMetadata, {
        visibility: linkVisibility,
      }),
    [zineMetadata, linkVisibility]
  );

  // IdentityShareModal curator identity details
  const cleanHandle = (profile?.handle || 'subject_01').replace(/^@+/, '');
  const identityOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://www.mimi.you';
  const handshakeLink = `${identityOrigin}/#handshake/@${cleanHandle}`;
  const isPaidMember =
    activeTier === 'patron' || activeTier === 'atelier' || activeTier === 'corps';
  const tierDisplayName =
    activeTier === 'patron'
      ? 'Proscenium Patron'
      : activeTier === 'atelier'
      ? 'Atelier'
      : activeTier === 'corps'
      ? 'The Corps'
      : 'Reader & Local Atelier';

  // Ensure the public/unlisted publication snapshot is persisted locally & on Mimi's publication server
  const syncShareablePublication = async (
    targetMode: 'public' | 'unlisted' = linkVisibility
  ): Promise<ShareableZineUrlBundle> => {
    setIsSyncingLink(true);
    const existingPub = getZinePublication(zineMetadata.id);
    const bundle = buildShareableZineUrl(zineMetadata, { visibility: targetMode });
    const targetVisibility: PublicationVisibility = targetMode;

    const mergedAliases = Array.from(
      new Set([
        ...(Array.isArray(zineMetadata.slugAliases) ? zineMetadata.slugAliases : []),
        ...(zineMetadata.slug && zineMetadata.slug !== bundle.slug ? [zineMetadata.slug] : []),
      ])
    );

    const syncedZine: ZineMetadata = {
      ...zineMetadata,
      slug: bundle.slug,
      ...(mergedAliases.length > 0 ? { slugAliases: mergedAliases } : {}),
      visibility: targetVisibility,
      isPublic: targetVisibility === 'public',
      publicationStatus:
        targetVisibility === 'public' ? PublicationStatus.PROSCENIUM : PublicationStatus.MAISON,
    };

    try {
      saveZineLocally(syncedZine, zineMetadata.userId || profile?.uid);
      saveZinePublication({
        id: `pub_${zineMetadata.id}`,
        zineId: zineMetadata.id,
        revisionId: `rev_${zineMetadata.revisionNumber || 1}`,
        slug: bundle.slug,
        visibility: targetVisibility,
        shareToken: bundle.shareToken,
        canonicalUrl: bundle.canonicalPublicUrl,
        unlistedShareUrl: bundle.unlistedUrl,
        publishedAt: existingPub?.publishedAt || new Date().toISOString(),
        allowComments: existingPub?.allowComments ?? true,
        allowDownload: existingPub?.allowDownload ?? true,
      });

      if (typeof window !== 'undefined' && typeof fetch === 'function') {
        const { zine: publicZine } = projectPublicAperture(syncedZine, {
          visibility: targetVisibility,
        });
        await fetch('/api/publications/publish', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            zine: {
              ...publicZine,
              ...(mergedAliases.length > 0 ? { slugAliases: mergedAliases } : {}),
            },
            visibility: targetVisibility,
            allowComments: existingPub?.allowComments ?? true,
            allowDownload: existingPub?.allowDownload ?? true,
          }),
        }).catch(() => {});
      }

      setLinkSynced(true);
      onPublished?.(syncedZine);
    } finally {
      setIsSyncingLink(false);
    }

    return bundle;
  };

  // Automatically ensure the public share URL resolves live when the modal opens
  useEffect(() => {
    if (!isOpen) return;
    syncShareablePublication(linkVisibility).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, zineMetadata.id, linkVisibility]);

  if (!isOpen) return null;

  const copyTextToClipboard = async (value: string): Promise<boolean> => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        return true;
      }
    } catch {
      // Fall back to execCommand below
    }
    try {
      const textarea = document.createElement('textarea');
      textarea.value = value;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  };

  const handleCopyPublicLink = async () => {
    const bundle = linkSynced ? urlBundle : await syncShareablePublication(linkVisibility);
    const ok = await copyTextToClipboard(bundle.url);
    if (ok) {
      setCopiedLink(true);
      setStatusNotice(
        linkVisibility === 'public'
          ? 'Public share link copied to clipboard.'
          : 'Unlisted share link copied to clipboard.'
      );
      window.setTimeout(() => setCopiedLink(false), 2200);
    } else {
      setStatusNotice('Select the URL above to copy manually.');
    }
  };

  const zineSummary =
    zineMetadata.content?.oracular_mirror ||
    zineMetadata.content?.culturalContext ||
    zineMetadata.content?.expanded_reflection ||
    `Read "${zineMetadata.title}" on Mimi::you`;

  const handleNativeShare = async () => {
    const bundle = linkSynced ? urlBundle : await syncShareablePublication(linkVisibility);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${zineMetadata.title} — Mimi::you Zine`,
          text: zineSummary.slice(0, 240),
          url: bundle.url,
        });
        setStatusNotice('Shared via system share sheet.');
        return;
      } catch {
        // User dismissed native share sheet
      }
    }
    await handleCopyPublicLink();
  };

  const handleOpenLiveReader = async () => {
    const bundle = linkSynced ? urlBundle : await syncShareablePublication(linkVisibility);
    onClose();
    try {
      const parsed = new URL(bundle.url);
      window.history.pushState({}, '', `${parsed.pathname}${parsed.search}`);
      window.dispatchEvent(new PopStateEvent('popstate'));
    } catch {
      // Ignore malformed URL
    }
  };

  const handleCopyHandshakeLink = async () => {
    const ok = await copyTextToClipboard(handshakeLink);
    if (ok) {
      setCopiedHandshake(true);
      window.setTimeout(() => setCopiedHandshake(false), 2200);
    }
  };

  const handleOpenIdentityVault = () => {
    onClose();
    window.dispatchEvent(new CustomEvent('mimi:open-vault-focus', { detail: 'identity' }));
  };

  const toggleFriendSelection = (friendUid: string) => {
    setSelectedFriendUids((prev) =>
      prev.includes(friendUid) ? prev.filter((id) => id !== friendUid) : [...prev, friendUid]
    );
  };

  const handleSendToFriends = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCloudSignedIn || selectedFriendUids.length === 0) return;
    setIsSendingToFriends(true);
    setFriendFeedback(null);
    try {
      const bundle = await syncShareablePublication(linkVisibility);
      const recipients = friends.filter((f) => selectedFriendUids.includes(f.uid));

      const res = await sendDirectShareToFriends({
        sender: {
          uid,
          handle: cleanHandle,
          displayName: profile?.displayName || `@${cleanHandle}`,
          avatarUrl: profile?.avatarUrl || '',
        },
        recipients,
        targetKind: 'zine',
        targetId: zineMetadata.id,
        title: zineMetadata.title,
        summary: zineSummary.slice(0, 400),
        coverUrl: zineMetadata.coverImageUrl || '',
        shareUrl: bundle.url,
        audience: 'clique',
        note: friendNote.trim(),
      });

      if (res.sentCount > 0) {
        setFriendFeedback({
          tone: 'success',
          text: `Dispatched to ${res.sentCount} ${
            res.sentCount === 1 ? 'friend' : 'friends'
          } with friend-gated access.`,
        });
        setSelectedFriendUids([]);
        setFriendNote('');
      } else {
        setFriendFeedback({
          tone: 'error',
          text: res.error || 'Could not dispatch to selected friends.',
        });
      }
    } catch (err: any) {
      setFriendFeedback({
        tone: 'error',
        text: err?.message || 'Failed to send friend-gated zine share.',
      });
    } finally {
      setIsSendingToFriends(false);
    }
  };

  const archetypeLabel =
    zineMetadata.content?.archetype_identity || zineMetadata.tone || 'Editorial Edition';
  const coverImage =
    zineMetadata.coverImageUrl ||
    zineMetadata.content?.pages?.find((p) => p.originalMediaUrl)?.originalMediaUrl ||
    '';

  return (
    <div
      data-testid="share-zine-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-zine-modal-title"
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl rounded-3xl bg-[#FAF8F5] dark:bg-zinc-950 border border-nous-border shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <header className="px-6 py-4 border-b border-nous-border flex items-start justify-between gap-4 bg-nous-surface/70">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400">
              <Share2 size={12} aria-hidden="true" />
              <span>Share Edition</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{archetypeLabel}</span>
            </div>
            <h2
              id="share-zine-modal-title"
              className="font-serif italic text-xl sm:text-2xl text-nous-text leading-snug truncate"
            >
              {zineMetadata.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Share Zine modal"
            className="p-2 rounded-full text-nous-subtle hover:text-nous-text hover:bg-nous-panel transition-colors cursor-pointer shrink-0"
          >
            <X size={16} />
          </button>
        </header>

        {/* Edition Strip + Mode Tabs */}
        <div className="px-6 pt-4 pb-3 border-b border-nous-border/70 space-y-3 bg-nous-base/40">
          <div className="flex items-center gap-3">
            {coverImage ? (
              <img
                src={coverImage}
                alt=""
                className="w-11 h-14 rounded-lg object-cover border border-nous-border shrink-0"
              />
            ) : (
              <div className="w-11 h-14 rounded-lg bg-nous-panel border border-nous-border flex items-center justify-center text-nous-subtle shrink-0">
                <Link2 size={16} />
              </div>
            )}
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="font-sans text-xs font-medium text-nous-text truncate">
                {zineMetadata.content?.oracular_mirror || zineMetadata.title}
              </p>
              <p className="font-mono text-[10px] text-nous-subtle tabular-nums truncate">
                ID: {zineMetadata.id} · @{cleanHandle}
              </p>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Sharing mode"
            className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-nous-panel border border-nous-border"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'public'}
              data-testid="share-zine-tab-public"
              onClick={() => setActiveTab('public')}
              className={`px-3 py-2 rounded-lg font-mono text-[10.5px] uppercase tracking-[0.14em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'public'
                  ? 'bg-nous-text text-nous-base font-semibold'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              <Globe size={12} aria-hidden="true" />
              <span>Public Link</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'friends'}
              data-testid="share-zine-tab-friends"
              onClick={() => setActiveTab('friends')}
              className={`px-3 py-2 rounded-lg font-mono text-[10.5px] uppercase tracking-[0.14em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'friends'
                  ? 'bg-nous-text text-nous-base font-semibold'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              <Users size={12} aria-hidden="true" />
              <span>Friend-Gated &amp; Identity</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {activeTab === 'public' ? (
            <div className="space-y-4">
              {/* Visibility toggle: Public vs Unlisted */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  data-testid="share-zine-visibility-public"
                  onClick={() => setLinkVisibility('public')}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    linkVisibility === 'public'
                      ? 'border-[#109E6C] bg-[#109E6C]/8 text-nous-text'
                      : 'border-nous-border bg-nous-surface text-nous-subtle hover:border-nous-text'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider font-semibold">
                    <Globe size={12} className="text-[#109E6C]" />
                    <span>Public Reader Link</span>
                  </div>
                  <p className="font-sans text-[11px] text-nous-subtle mt-1 leading-snug">
                    Canonical <code>/z/…</code> edition link anyone can open and read.
                  </p>
                </button>

                <button
                  type="button"
                  data-testid="share-zine-visibility-unlisted"
                  onClick={() => setLinkVisibility('unlisted')}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    linkVisibility === 'unlisted'
                      ? 'border-[#109E6C] bg-[#109E6C]/8 text-nous-text'
                      : 'border-nous-border bg-nous-surface text-nous-subtle hover:border-nous-text'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider font-semibold">
                    <Lock size={12} className="text-[#109E6C]" />
                    <span>Unlisted Link</span>
                  </div>
                  <p className="font-sans text-[11px] text-nous-subtle mt-1 leading-snug">
                    Private <code>/s/…</code> capability link hidden from public feeds.
                  </p>
                </button>
              </div>

              {/* Sharable URL + Copy Link */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="share-zine-public-url-input"
                    className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle font-semibold"
                  >
                    {linkVisibility === 'public' ? 'Public Sharable URL' : 'Unlisted Sharable URL'}
                  </label>
                  <span className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-400">
                    {isSyncingLink ? 'Syncing link…' : linkSynced ? 'Live & ready' : 'Ready'}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    id="share-zine-public-url-input"
                    data-testid="share-zine-public-url-input"
                    type="text"
                    readOnly
                    value={urlBundle.url}
                    onFocus={(e) => e.currentTarget.select()}
                    className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-nous-surface border border-nous-border font-mono text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                  />
                  <button
                    type="button"
                    data-testid="share-zine-copy-link-btn"
                    onClick={handleCopyPublicLink}
                    disabled={isSyncingLink}
                    className="px-4 py-2.5 rounded-xl bg-nous-text text-nous-base hover:opacity-90 font-sans text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-opacity cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
                  >
                    {isSyncingLink ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : copiedLink ? (
                      <Check size={13} className="text-emerald-400" />
                    ) : (
                      <Copy size={13} />
                    )}
                    <span>{copiedLink ? 'Link Copied' : 'Copy Link'}</span>
                  </button>
                </div>

                {statusNotice && (
                  <p
                    role="status"
                    className="font-sans text-xs text-[#0D7A53] dark:text-emerald-400"
                  >
                    {statusNotice}
                  </p>
                )}
              </div>

              {/* Action bar */}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-nous-border/70">
                <button
                  type="button"
                  onClick={handleOpenLiveReader}
                  className="px-3.5 py-2 rounded-xl border border-[#109E6C] bg-[#109E6C]/10 text-[#0D7A53] dark:text-emerald-300 hover:bg-[#109E6C] hover:text-white font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>Open Live Reader</span>
                  <ExternalLink size={12} />
                </button>

                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-surface hover:border-nous-text font-sans text-xs font-medium text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Share2 size={12} />
                  <span>Share Sheet</span>
                </button>

                {onOpenEmbed && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenEmbed();
                    }}
                    className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-surface hover:border-[#109E6C] font-sans text-xs font-medium text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Code2 size={12} />
                    <span>Embed</span>
                  </button>
                )}

                {onOpenPermissions && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPermissions();
                    }}
                    className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-surface hover:border-nous-text font-sans text-xs font-medium text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <SlidersHorizontal size={12} />
                    <span>Permissions &amp; Export</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Friend-Gated Direct Dispatch */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
                    01 · Send to Connected Friends
                  </span>
                  <span className="font-mono text-[10px] text-nous-subtle tabular-nums">
                    {friends.length} mutual {friends.length === 1 ? 'friend' : 'friends'}
                  </span>
                </div>

                {!isCloudSignedIn ? (
                  <div className="p-4 rounded-xl bg-nous-surface border border-nous-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                      Sign in with a verified account to share editions directly to connected
                      friends and manage your curator handshake link.
                    </p>
                    <button
                      type="button"
                      onClick={() => linkAccount().catch(() => {})}
                      className="px-4 py-2 rounded-xl bg-nous-text text-nous-base hover:opacity-90 font-sans text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Sign In
                    </button>
                  </div>
                ) : friends.length === 0 ? (
                  <div className="p-4 rounded-xl bg-nous-surface border border-dashed border-nous-border space-y-2">
                    <p className="font-sans text-xs text-nous-text font-medium">
                      No mutual friends connected yet
                    </p>
                    <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                      Share your Profile Handshake Link below so curators can send a friend request,
                      or accept incoming requests in the Proscenium.
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleSendToFriends} className="space-y-3">
                    <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                      {friends.map((friend) => {
                        const checked = selectedFriendUids.includes(friend.uid);
                        return (
                          <label
                            key={friend.uid}
                            className={`flex items-center justify-between gap-3 px-3 py-2 rounded-xl border cursor-pointer transition-colors ${
                              checked
                                ? 'border-[#109E6C] bg-[#109E6C]/8'
                                : 'border-nous-border bg-nous-surface hover:border-nous-text/40'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleFriendSelection(friend.uid)}
                                className="h-3.5 w-3.5 accent-[#109E6C] cursor-pointer"
                              />
                              <div className="min-w-0">
                                <span className="block font-sans text-xs font-medium text-nous-text truncate">
                                  {friend.displayName || `@${friend.handle}`}
                                </span>
                                <span className="block font-mono text-[10px] text-nous-subtle truncate">
                                  @{friend.handle}
                                </span>
                              </div>
                            </div>
                            <span className="font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle shrink-0">
                              Mutual
                            </span>
                          </label>
                        );
                      })}
                    </div>

                    <input
                      type="text"
                      value={friendNote}
                      onChange={(e) => setFriendNote(e.target.value)}
                      maxLength={320}
                      placeholder="Optional curatorial margin note for selected friends…"
                      className="w-full px-3.5 py-2 rounded-xl bg-nous-surface border border-nous-border font-sans text-xs text-nous-text placeholder:text-nous-subtle/70 focus:outline-none focus:border-[#109E6C]"
                    />

                    <div className="flex items-center justify-between gap-3">
                      <span className="font-mono text-[10px] text-nous-subtle tabular-nums">
                        {selectedFriendUids.length} selected
                      </span>
                      <button
                        type="submit"
                        data-testid="share-zine-send-friends-btn"
                        disabled={isSendingToFriends || selectedFriendUids.length === 0}
                        className="px-4 py-2 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {isSendingToFriends ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Send size={12} />
                        )}
                        <span>Dispatch to Friends</span>
                      </button>
                    </div>
                  </form>
                )}

                {friendFeedback && (
                  <p
                    role={friendFeedback.tone === 'error' ? 'alert' : 'status'}
                    className={`font-sans text-xs ${
                      friendFeedback.tone === 'error'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-[#0D7A53] dark:text-emerald-400'
                    }`}
                  >
                    {friendFeedback.text}
                  </p>
                )}
              </div>

              {/* Integrated IdentityShareModal Handshake & Curator Card */}
              <div
                data-testid="share-zine-identity-handshake"
                className="pt-4 border-t border-nous-border space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle font-semibold flex items-center gap-1.5">
                    <Shield size={11} className="text-[#109E6C]" />
                    <span>02 · Curator Identity &amp; Friend Handshake</span>
                  </span>
                  <span className="font-mono text-[10px] text-nous-subtle">
                    {tierDisplayName}
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-nous-surface border border-nous-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-nous-panel border border-nous-border overflow-hidden flex items-center justify-center shrink-0">
                      <img
                        src={profile?.avatarUrl || SWAN_MARK_FALLBACK}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-serif italic text-sm text-nous-text truncate">
                          @{cleanHandle}
                        </span>
                        {isPaidMember && (
                          <span className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-400">
                            · Verified
                          </span>
                        )}
                      </div>
                      <span className="block font-mono text-[10px] text-nous-subtle truncate">
                        {handshakeLink}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      data-testid="share-zine-copy-handshake-btn"
                      onClick={handleCopyHandshakeLink}
                      className="px-3 py-1.5 rounded-xl border border-nous-border bg-nous-base hover:border-[#109E6C] font-sans text-xs font-medium text-nous-text inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      {copiedHandshake ? (
                        <Check size={12} className="text-[#109E6C]" />
                      ) : (
                        <UserPlus size={12} />
                      )}
                      <span>{copiedHandshake ? 'Copied' : 'Copy Handshake'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleOpenIdentityVault}
                      className="px-3 py-1.5 rounded-xl border border-nous-border bg-nous-base hover:border-nous-text font-sans text-xs font-medium text-nous-subtle hover:text-nous-text cursor-pointer whitespace-nowrap"
                    >
                      Identity Vault
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
