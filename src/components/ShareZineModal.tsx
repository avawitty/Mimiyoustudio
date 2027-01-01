import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Hash,
  Image as ImageIcon,
  Layers,
  Link2,
  Loader2,
  Lock,
  QrCode,
  RefreshCw,
  Send,
  Share2,
  Shield,
  SlidersHorizontal,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { PrintableQrCodeModal } from './PrintableQrCodeModal';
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
import { publishConfirmedEdition } from '../services/publicationClient';
import {
  fetchSharedPublicationFromCloud,
  getOrCreateStableShareToken,
  getStoredStableShareToken,
  isValidShareToken,
  normalizeSharedSlug,
  type PublicationProgressStage,
} from '../services/sharedPublicationStore';
import {
  isCloudSocialReady,
  sendDirectShareToFriends,
  subscribeToMyFriendships,
} from '../services/socialGraphService';
import { createEditorialSvgDataUri } from '../utils/zineLogic';
import {
  copyPngAssetToClipboard,
  createPngExportAsset,
  ExportSocialAspect,
  ExportVisualTheme,
  resolveExportDimensions,
  sanitizePngFilename,
  triggerPngBlobDownload,
} from '../utils/pngExportEngine';
import {
  buildSocialShareTargets,
  buildZineSharePayload,
} from '../utils/zineShare';
import {
  buildSocialPostCaption,
  buildZineSocialCarouselSpecs,
  openSocialCarouselPack,
  renderSocialShareCardToPngBlob,
} from '../utils/socialShareCard9x16';
import { exportZineAsPrintReadyPdf } from '../utils/exportUtils';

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
  const slug = normalizeSharedSlug(
    zineMetadata.title || 'Untitled Edition',
    zineMetadata.id,
    zineMetadata.slug || existingPub?.slug
  );
  const preferredToken = isValidShareToken(options?.shareToken)
    ? options?.shareToken
    : isValidShareToken(existingPub?.shareToken)
    ? existingPub?.shareToken
    : undefined;
  const shareToken = getOrCreateStableShareToken(zineMetadata.id, preferredToken);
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
  initialTab?: 'social' | 'public' | 'friends';
  onPublished?: (updated: ZineMetadata) => void;
  onOpenQrCode?: () => void;
  onOpenEmbed?: () => void;
  onOpenPermissions?: () => void;
}

const SWAN_MARK_FALLBACK = createEditorialSvgDataUri('Mimi::you', 'Curator', '#141413');

const SOCIAL_ASPECTS: Array<{ id: ExportSocialAspect; label: string; sub: string }> = [
  { id: '4:5', label: '4:5 Feed', sub: 'IG / Carousel' },
  { id: '9:16', label: '9:16 Story', sub: 'Reels / TikTok' },
  { id: '1:1', label: '1:1 Square', sub: 'Grid / Post' },
  { id: '16:9', label: '16:9 Wide', sub: 'X / LinkedIn' },
];

const SOCIAL_THEMES: Array<{
  id: ExportVisualTheme;
  label: string;
  swatchBg: string;
  swatchBorder: string;
  dotColor: string;
}> = [
  {
    id: 'alabaster',
    label: 'Alabaster',
    swatchBg: '#FFFFFF',
    swatchBorder: '#D8D3CA',
    dotColor: '#0D7A53',
  },
  {
    id: 'obsidian',
    label: 'Obsidian',
    swatchBg: '#141413',
    swatchBorder: '#302F2B',
    dotColor: '#27B882',
  },
  {
    id: 'fullbleed',
    label: 'Full-Bleed',
    swatchBg: 'linear-gradient(155deg, #2D3330 0%, #10100F 100%)',
    swatchBorder: '#404542',
    dotColor: '#4BE0A8',
  },
  {
    id: 'parchment',
    label: 'Parchment',
    swatchBg: '#F6EFE2',
    swatchBorder: '#D7CCB9',
    dotColor: '#0F7A52',
  },
];

export const ShareZineModal: React.FC<ShareZineModalProps> = ({
  isOpen,
  onClose,
  zineMetadata,
  initialTab = 'social',
  onPublished,
  onOpenQrCode,
  onOpenEmbed,
  onOpenPermissions,
}) => {
  const { user, profile, activeTier, linkAccount } = useUser();
  const uid = user?.uid || profile?.uid || 'ghost_user';
  const isCloudSignedIn = isCloudSocialReady(uid);

  const [activeTab, setActiveTab] = useState<'social' | 'public' | 'friends'>(initialTab);
  const [showLocalQrModal, setShowLocalQrModal] = useState(false);
  const [linkVisibility, setLinkVisibility] = useState<'public' | 'unlisted'>(() => {
    const existingPub = getZinePublication(zineMetadata.id);
    if (existingPub?.visibility === 'unlisted' || zineMetadata.visibility === 'unlisted') {
      return 'unlisted';
    }
    if (existingPub?.visibility === 'public' || zineMetadata.visibility === 'public' || zineMetadata.isPublic) {
      return 'public';
    }
    return 'unlisted';
  });
  const [liveVisibility, setLiveVisibility] = useState<PublicationVisibility>(() => {
    const existingPub = getZinePublication(zineMetadata.id);
    if (existingPub?.visibility === 'public' || existingPub?.visibility === 'unlisted') {
      return existingPub.visibility;
    }
    if (zineMetadata.visibility === 'public' || zineMetadata.isPublic) return 'public';
    if (zineMetadata.visibility === 'unlisted') return 'unlisted';
    return 'private';
  });
  const [isSyncingLink, setIsSyncingLink] = useState(false);
  const [syncStage, setSyncStage] = useState<PublicationProgressStage | null>(null);
  const [isCheckingCloudStatus, setIsCheckingCloudStatus] = useState(false);
  const [linkSynced, setLinkSynced] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [confirmedBundle, setConfirmedBundle] = useState<ShareableZineUrlBundle | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedUnlistedLink, setCopiedUnlistedLink] = useState(false);
  const [copiedHandshake, setCopiedHandshake] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [includeSourceNotesInShare, setIncludeSourceNotesInShare] = useState<boolean>(
    () => (zineMetadata.shareSourceNotes ?? zineMetadata.content?.shareSourceNotes) !== false
  );

  useEffect(() => {
    setIncludeSourceNotesInShare(
      (zineMetadata.shareSourceNotes ?? zineMetadata.content?.shareSourceNotes) !== false
    );
  }, [zineMetadata.id, zineMetadata.shareSourceNotes, zineMetadata.content?.shareSourceNotes]);

  // Social Post Studio state
  const [socialAspect, setSocialAspect] = useState<ExportSocialAspect>('4:5');
  const [socialTheme, setSocialTheme] = useState<ExportVisualTheme>('alabaster');
  const [slideIndex, setSlideIndex] = useState(0);
  const [includeHashtags, setIncludeHashtags] = useState(true);
  const [captionDraft, setCaptionDraft] = useState('');
  const [captionManuallyEdited, setCaptionManuallyEdited] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [isRenderingSlide, setIsRenderingSlide] = useState(false);
  const [isCopyingSlide, setIsCopyingSlide] = useState(false);
  const [socialStatus, setSocialStatus] = useState<string | null>(null);

  // Friend-gated dispatch state
  const [friends, setFriends] = useState<FriendUser[]>([]);
  const [selectedFriendUids, setSelectedFriendUids] = useState<string[]>([]);
  const [friendNote, setFriendNote] = useState('');
  const [isSendingToFriends, setIsSendingToFriends] = useState(false);
  const [friendFeedback, setFriendFeedback] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);

  const fallbackBundle = useMemo(
    () =>
      buildShareableZineUrl(zineMetadata, {
        visibility: linkVisibility,
      }),
    [zineMetadata, linkVisibility]
  );

  const urlBundle = useMemo<ShareableZineUrlBundle>(() => {
    if (!confirmedBundle) return fallbackBundle;
    return {
      ...confirmedBundle,
      url: linkVisibility === 'unlisted' ? confirmedBundle.unlistedUrl : confirmedBundle.canonicalPublicUrl,
    };
  }, [confirmedBundle, fallbackBundle, linkVisibility]);

  const carouselSlides = useMemo(
    () => buildZineSocialCarouselSpecs(zineMetadata),
    [zineMetadata]
  );

  const safeSlideIndex = Math.min(slideIndex, Math.max(0, carouselSlides.length - 1));
  const activeSlide = carouselSlides[safeSlideIndex] || carouselSlides[0];

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setCopiedLink(false);
      setCopiedHandshake(false);
      setStatusNotice(null);
      setSocialStatus(null);
      setFriendFeedback(null);
      setSelectedFriendUids([]);
      setFriendNote('');
      setSlideIndex(0);
      setCaptionManuallyEdited(false);
      setCopiedCaption(false);
    }
  }, [isOpen, initialTab, zineMetadata.id]);

  // Keep caption draft fresh unless curator edited it manually
  useEffect(() => {
    if (!isOpen || !activeSlide || captionManuallyEdited) return;
    const baseSpec = carouselSlides[0] || activeSlide;
    setCaptionDraft(
      buildSocialPostCaption(
        {
          ...baseSpec,
          canonicalUrl: urlBundle.url.replace(/^https?:\/\//i, ''),
        },
        {
          includeUrl: true,
          includeTags: includeHashtags,
          slideCount: carouselSlides.length,
        }
      )
    );
  }, [isOpen, carouselSlides, activeSlide, urlBundle.url, includeHashtags, captionManuallyEdited]);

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

  const stageProgressLabel = useMemo(() => {
    switch (syncStage) {
      case 'preparing':
        return 'Preparing edition…';
      case 'saving':
        return 'Saving publication…';
      case 'verifying':
        return 'Verifying link…';
      case 'revoking':
        return 'Revoking external links…';
      default:
        return 'Saving publication…';
    }
  }, [syncStage]);

  // Explicit creator-initiated publish / update / token-rotation to Firestore /shared_publications
  const syncShareablePublication = async (
    targetMode: 'public' | 'unlisted' = linkVisibility,
    options: { rotateToken?: boolean } = {}
  ): Promise<ShareableZineUrlBundle> => {
    if (!user || user.isAnonymous) {
      const msg = 'Sign in with your account before publishing or creating external share links.';
      setSyncError(msg);
      throw new Error(msg);
    }
    setIsSyncingLink(true);
    setSyncStage('preparing');
    setSyncError(null);
    setStatusNotice(null);
    const existingPub = getZinePublication(zineMetadata.id);
    const initialBundle = buildShareableZineUrl(zineMetadata, {
      visibility: targetMode,
      shareToken: confirmedBundle?.shareToken || existingPub?.shareToken,
    });
    const targetVisibility: PublicationVisibility = targetMode;
    const effectiveAllowSearchIndexing = targetVisibility === 'public';

    try {
      const zineForPublish: ZineMetadata = {
        ...zineMetadata,
        userHandle: profile?.handle || zineMetadata.userHandle,
        slug: confirmedBundle?.slug || existingPub?.slug || zineMetadata.slug || initialBundle.slug,
        shareSourceNotes: includeSourceNotesInShare,
        content: {
          ...zineMetadata.content,
          shareSourceNotes: includeSourceNotesInShare,
        },
      };
      const confirmed = await publishConfirmedEdition(
        zineForPublish,
        targetVisibility,
        {
          allowComments: existingPub?.allowComments ?? true,
          allowDownload: existingPub?.allowDownload ?? true,
          allowEmbed: true,
          allowSearchIndexing: effectiveAllowSearchIndexing,
          existingShareToken: confirmedBundle?.shareToken || existingPub?.shareToken || getStoredStableShareToken(zineMetadata.id),
          existingSlug: confirmedBundle?.slug || existingPub?.slug || zineMetadata.slug,
          rotateToken: Boolean(options.rotateToken),
          onProgress: (stage) => setSyncStage(stage),
        }
      );

      const confirmedSlug = confirmed.publication.slug || initialBundle.slug;
      const confirmedToken = confirmed.publication.shareToken || initialBundle.shareToken;
      const origin = (
        typeof window !== 'undefined' && window.location?.origin
          ? window.location.origin
          : 'https://www.mimi.you'
      ).replace(/\/+$/, '');
      const nextBundle: ShareableZineUrlBundle = {
        slug: confirmedSlug,
        shareToken: confirmedToken,
        canonicalPublicUrl: `${origin}/z/${confirmedSlug}`,
        unlistedUrl: `${origin}/s/${confirmedToken}`,
        url: targetVisibility === 'unlisted' ? `${origin}/s/${confirmedToken}` : `${origin}/z/${confirmedSlug}`,
      };

      const mergedAliases = Array.from(
        new Set([
          ...(Array.isArray(zineMetadata.slugAliases) ? zineMetadata.slugAliases : []),
          ...(zineMetadata.slug && zineMetadata.slug !== confirmedSlug ? [zineMetadata.slug] : []),
        ])
      );

      const syncedZine: ZineMetadata = {
        ...zineMetadata,
        userId: user?.uid || zineMetadata.userId,
        slug: confirmedSlug,
        ...(mergedAliases.length > 0 ? { slugAliases: mergedAliases } : {}),
        visibility: targetVisibility,
        isPublic: targetVisibility === 'public',
        shareSourceNotes: includeSourceNotesInShare,
        content: {
          ...zineMetadata.content,
          shareSourceNotes: includeSourceNotesInShare,
        },
        publicationStatus:
          targetVisibility === 'public' ? PublicationStatus.PROSCENIUM : PublicationStatus.MAISON,
      };

      saveZineLocally(syncedZine, user?.uid || zineMetadata.userId || profile?.uid);
      saveZinePublication({
        id: confirmed.publication.id || `pub_${zineMetadata.id}`,
        zineId: zineMetadata.id,
        revisionId: `rev_${zineMetadata.revisionNumber || 1}`,
        slug: confirmedSlug,
        visibility: targetVisibility,
        shareToken: confirmedToken,
        canonicalUrl: targetVisibility === 'public' ? nextBundle.canonicalPublicUrl : undefined,
        unlistedShareUrl: nextBundle.unlistedUrl,
        publishedAt: confirmed.publication.publishedAt || existingPub?.publishedAt || new Date().toISOString(),
        allowComments: existingPub?.allowComments ?? true,
        allowDownload: existingPub?.allowDownload ?? true,
        allowEmbed: true,
        allowSearchIndexing: effectiveAllowSearchIndexing,
      });

      setConfirmedBundle(nextBundle);
      setLiveVisibility(targetVisibility);
      setLinkVisibility(targetMode);
      setLinkSynced(true);
      setStatusNotice(
        options.rotateToken
          ? 'Unlisted link regenerated — previous link has been revoked.'
          : targetVisibility === 'public'
          ? 'Published live on Proscenium and verified for external readers and search indexing.'
          : 'Unlisted link (/s/) is live across devices — excluded from Proscenium, search engines, and sitemap.'
      );
      onPublished?.(syncedZine);
      return nextBundle;
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Could not publish this edition to cloud storage. Check your connection and retry.';
      setSyncError(message);
      throw err;
    } finally {
      setIsSyncingLink(false);
      setSyncStage(null);
    }
  };

  // Explicit creator-initiated revocation back to Private
  const handleRevokeToPrivate = async () => {
    if (!user || user.isAnonymous) {
      setSyncError('Sign in to the owning account before revoking publication links.');
      return;
    }
    setIsSyncingLink(true);
    setSyncStage('revoking');
    setSyncError(null);
    setStatusNotice(null);
    const existingPub = getZinePublication(zineMetadata.id);
    try {
      await publishConfirmedEdition(
        {
          ...zineMetadata,
          slug: confirmedBundle?.slug || existingPub?.slug || zineMetadata.slug,
        },
        'private',
        {
          existingShareToken: confirmedBundle?.shareToken || existingPub?.shareToken || getStoredStableShareToken(zineMetadata.id),
          existingSlug: confirmedBundle?.slug || existingPub?.slug || zineMetadata.slug,
          onProgress: (stage) => setSyncStage(stage),
        }
      );

      const privateZine: ZineMetadata = {
        ...zineMetadata,
        userId: user.uid || zineMetadata.userId,
        visibility: 'private',
        isPublic: false,
        publicationStatus: PublicationStatus.PRIVATE,
      };
      saveZineLocally(privateZine, user.uid || zineMetadata.userId || profile?.uid);
      saveZinePublication({
        id: existingPub?.id || `pub_${zineMetadata.id}`,
        zineId: zineMetadata.id,
        revisionId: `rev_${zineMetadata.revisionNumber || 1}`,
        slug: confirmedBundle?.slug || existingPub?.slug || zineMetadata.slug || fallbackBundle.slug,
        visibility: 'private',
        shareToken: confirmedBundle?.shareToken || existingPub?.shareToken || fallbackBundle.shareToken,
        publishedAt: new Date().toISOString(),
        allowComments: false,
        allowDownload: false,
        allowEmbed: false,
        allowSearchIndexing: false,
      });

      setConfirmedBundle(null);
      setLiveVisibility('private');
      setLinkSynced(false);
      setStatusNotice('Set to Private — all public and unlisted external links have been revoked.');
      onPublished?.(privateZine);
    } catch (err) {
      setSyncError(
        err instanceof Error
          ? err.message
          : 'Could not revoke the live publication links. Please retry.'
      );
    } finally {
      setIsSyncingLink(false);
      setSyncStage(null);
    }
  };

  // Read-only cloud verification when modal opens: NEVER auto-publishes private drafts!
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setSyncError(null);
    setStatusNotice(null);

    const existingPub = getZinePublication(zineMetadata.id);
    const candidateSlug = existingPub?.slug || zineMetadata.slug;
    const candidateToken = existingPub?.shareToken || getStoredStableShareToken(zineMetadata.id);
    const origin = (
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://www.mimi.you'
    ).replace(/\/+$/, '');

    const probeExistingCloudState = async () => {
      setIsCheckingCloudStatus(true);
      try {
        // Check public slug first, then unlisted token — strictly read-only!
        const publicCloud = candidateSlug
          ? await fetchSharedPublicationFromCloud(candidateSlug)
          : null;
        if (!cancelled && publicCloud?.publication?.visibility === 'public' && publicCloud.publication.zineId === zineMetadata.id) {
          const resolvedTok =
            (isValidShareToken(candidateToken) ? candidateToken : undefined) ||
            getOrCreateStableShareToken(zineMetadata.id);
          setConfirmedBundle({
            slug: publicCloud.publication.slug,
            shareToken: resolvedTok,
            canonicalPublicUrl: `${origin}/z/${publicCloud.publication.slug}`,
            unlistedUrl: `${origin}/s/${resolvedTok}`,
            url: `${origin}/z/${publicCloud.publication.slug}`,
          });
          setLiveVisibility('public');
          setLinkVisibility('public');
          setLinkSynced(true);
          return;
        }

        const unlistedCloud = candidateToken
          ? await fetchSharedPublicationFromCloud(candidateToken)
          : null;
        if (!cancelled && unlistedCloud?.publication?.visibility === 'unlisted' && unlistedCloud.publication.zineId === zineMetadata.id) {
          setConfirmedBundle({
            slug: unlistedCloud.publication.slug,
            shareToken: candidateToken!,
            canonicalPublicUrl: `${origin}/z/${unlistedCloud.publication.slug}`,
            unlistedUrl: `${origin}/s/${candidateToken}`,
            url: `${origin}/s/${candidateToken}`,
          });
          setLiveVisibility('unlisted');
          setLinkVisibility('unlisted');
          setLinkSynced(true);
          return;
        }

        if (!cancelled) {
          setConfirmedBundle(null);
          setLiveVisibility('private');
          setLinkSynced(false);
        }
      } catch {
        if (!cancelled) {
          setConfirmedBundle(null);
          setLinkSynced(false);
        }
      } finally {
        if (!cancelled) {
          setIsCheckingCloudStatus(false);
        }
      }
    };

    void probeExistingCloudState();
    return () => {
      cancelled = true;
    };
  }, [isOpen, zineMetadata.id, zineMetadata.slug]);

  if (!isOpen) return null;

  const isSelectedModeLive =
    linkSynced && Boolean(confirmedBundle) && liveVisibility === linkVisibility;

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
    if (!isSelectedModeLive || !confirmedBundle) {
      setSyncError(
        linkVisibility === 'public'
          ? 'Publish this edition to Proscenium first to activate its canonical /z/ link.'
          : 'Create an unlisted link first before copying.'
      );
      return;
    }
    const targetUrl =
      linkVisibility === 'public' ? confirmedBundle.canonicalPublicUrl : confirmedBundle.unlistedUrl;
    const ok = await copyTextToClipboard(targetUrl);
    if (ok) {
      setCopiedLink(true);
      setStatusNotice(
        linkVisibility === 'public'
          ? 'Public Proscenium link copied to clipboard.'
          : 'Unlisted circulation link copied to clipboard.'
      );
      window.setTimeout(() => setCopiedLink(false), 2200);
    } else {
      setStatusNotice('Select the URL above to copy manually.');
    }
  };

  const handleCopyUnlistedBackupLink = async () => {
    if (!confirmedBundle?.unlistedUrl) return;
    const ok = await copyTextToClipboard(confirmedBundle.unlistedUrl);
    if (ok) {
      setCopiedUnlistedLink(true);
      setStatusNotice('Unlisted circulation link copied to clipboard.');
      window.setTimeout(() => setCopiedUnlistedLink(false), 2200);
    }
  };

  const handleCopyCaption = async () => {
    if (!captionDraft.trim()) return;
    const ok = await copyTextToClipboard(captionDraft.trim());
    if (ok) {
      setCopiedCaption(true);
      setSocialStatus('Caption copied — ready to paste into your post.');
      window.setTimeout(() => setCopiedCaption(false), 2200);
    }
  };

  const handleDownloadActiveSlidePng = async () => {
    if (!activeSlide || isRenderingSlide) return;
    setIsRenderingSlide(true);
    setSocialStatus(null);
    try {
      const rendered = await renderSocialShareCardToPngBlob(activeSlide, {
        aspect: socialAspect,
        theme: socialTheme,
      });
      if (!rendered?.blob) {
        setSocialStatus('Unable to render social card PNG in this browser.');
        return;
      }
      const slideTag = String(safeSlideIndex + 1).padStart(2, '0');
      const filename = sanitizePngFilename(
        `mimi_${urlBundle.slug}_${socialAspect.replace(':', 'x')}_slide_${slideTag}`
      );
      triggerPngBlobDownload(rendered.blob, filename);
      setSocialStatus(
        `Saved Slide ${slideTag} (${rendered.width} × ${rendered.height} px · ${socialAspect}).`
      );
    } finally {
      setIsRenderingSlide(false);
    }
  };

  const handleCopyActiveSlideImage = async () => {
    if (!activeSlide || isCopyingSlide) return;
    setIsCopyingSlide(true);
    setSocialStatus(null);
    try {
      const rendered = await renderSocialShareCardToPngBlob(activeSlide, {
        aspect: socialAspect,
        theme: socialTheme,
      });
      if (!rendered?.blob) {
        setSocialStatus('Unable to render PNG for clipboard.');
        return;
      }
      const asset = await createPngExportAsset({
        blob: rendered.blob,
        filename: sanitizePngFilename(`mimi_${urlBundle.slug}_${socialAspect.replace(':', 'x')}`),
        width: rendered.width,
        height: rendered.height,
        label: activeSlide.title,
        formatTag: rendered.formatTag,
      });
      const copied = await copyPngAssetToClipboard(asset);
      setSocialStatus(
        copied.ok
          ? 'Card PNG copied to clipboard — paste directly into any post or message.'
          : copied.reason || 'Clipboard image copy unavailable — use Download PNG instead.'
      );
    } finally {
      setIsCopyingSlide(false);
    }
  };

  const handleOpenCarouselStudio = async () => {
    onClose();
    await openSocialCarouselPack(zineMetadata, undefined, {
      initialAspect: socialAspect,
      initialTheme: socialTheme,
    });
  };

  const handleOpenPdfStudio = async (preset: 'social-book' | 'monograph') => {
    onClose();
    await exportZineAsPrintReadyPdf({
      zine: zineMetadata,
      layoutPreset: preset,
      pdfTheme: socialTheme === 'obsidian' ? 'obsidian' : socialTheme === 'parchment' ? 'parchment' : 'alabaster',
    });
  };

  const zineSummary =
    zineMetadata.content?.oracular_mirror ||
    zineMetadata.content?.culturalContext ||
    zineMetadata.content?.expanded_reflection ||
    `Read "${zineMetadata.title}" on Mimi::you`;

  const handleNativeShare = async () => {
    let bundle: ShareableZineUrlBundle;
    try {
      bundle = linkSynced ? urlBundle : await syncShareablePublication(linkVisibility);
    } catch {
      return;
    }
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
    let bundle: ShareableZineUrlBundle;
    try {
      bundle = linkSynced ? urlBundle : await syncShareablePublication(linkVisibility);
    } catch {
      return;
    }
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
    try {
      sessionStorage.setItem(
        'mimi_pending_vault_focus',
        JSON.stringify({ tab: 'account', sectionId: 'vault-doll-passport' })
      );
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(
      new CustomEvent('mimi:open-vault-focus', {
        detail: { tab: 'account', sectionId: 'vault-doll-passport' },
      })
    );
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

  const previewAspectClass =
    socialAspect === '4:5'
      ? 'aspect-[4/5] max-w-[260px]'
      : socialAspect === '9:16'
      ? 'aspect-[9/16] max-w-[200px]'
      : socialAspect === '1:1'
      ? 'aspect-square max-w-[260px]'
      : 'aspect-[16/9] max-w-[320px]';

  const previewThemeClasses =
    socialTheme === 'obsidian'
      ? {
          frame: 'bg-[#0C0C0B] p-2.5',
          card: 'bg-[#151513] border-[#2B2A27] text-[#F7F4EE]',
          rule: 'border-[#2B2A27]',
          muted: 'text-[#9A958C]',
          accent: 'text-[#27B882]',
          body: 'text-[#D8D3CA]',
        }
      : socialTheme === 'parchment'
      ? {
          frame: 'bg-[#EAE2D4] p-2.5',
          card: 'bg-[#FAF6EE] border-[#DDD4C3] text-[#1C1915]',
          rule: 'border-[#DDD4C3]',
          muted: 'text-[#786F63]',
          accent: 'text-[#0F7A52]',
          body: 'text-[#3A342D]',
        }
      : {
          frame: 'bg-[#F2EFE9] p-2.5',
          card: 'bg-white border-[#E5E0D8] text-[#141413]',
          rule: 'border-[#E5E0D8]',
          muted: 'text-[#6E6A63]',
          accent: 'text-[#0D7A53]',
          body: 'text-[#2C2A27]',
        };

  return (
    <div
      data-testid="share-zine-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-zine-modal-title"
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl rounded-3xl bg-[#FAF8F5] dark:bg-zinc-950 border border-nous-border shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <header className="px-5 sm:px-6 py-4 border-b border-nous-border flex items-start justify-between gap-4 bg-nous-surface/75">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400">
              <Share2 size={12} aria-hidden="true" />
              <span>Share &amp; Post Studio</span>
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

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyPublicLink}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-nous-border bg-nous-base hover:border-[#109E6C] font-mono text-[10px] text-nous-text transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedLink ? <Check size={12} className="text-[#109E6C]" /> : <Link2 size={12} />}
              <span>{copiedLink ? 'Link Copied' : 'Copy Link'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Share Zine modal"
              className="p-2 rounded-full text-nous-subtle hover:text-nous-text hover:bg-nous-panel transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </header>

        {/* Mode Tabs */}
        <div className="px-5 sm:px-6 py-3 border-b border-nous-border/70 bg-nous-base/40">
          <div
            role="tablist"
            aria-label="Sharing mode"
            className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-nous-panel border border-nous-border"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'social'}
              data-testid="share-zine-tab-social"
              onClick={() => setActiveTab('social')}
              className={`px-3 py-2 rounded-lg font-mono text-[10px] uppercase tracking-[0.14em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'social'
                  ? 'bg-nous-text text-nous-base font-semibold'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              <Sparkles size={12} aria-hidden="true" />
              <span>Social &amp; Post</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'public'}
              data-testid="share-zine-tab-public"
              onClick={() => setActiveTab('public')}
              className={`px-3 py-2 rounded-lg font-mono text-[10px] uppercase tracking-[0.14em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'public'
                  ? 'bg-nous-text text-nous-base font-semibold'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              <Globe size={12} aria-hidden="true" />
              <span>Share Link</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'friends'}
              data-testid="share-zine-tab-friends"
              onClick={() => setActiveTab('friends')}
              className={`px-3 py-2 rounded-lg font-mono text-[10px] uppercase tracking-[0.14em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'friends'
                  ? 'bg-nous-text text-nous-base font-semibold'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              <Users size={12} aria-hidden="true" />
              <span>Friends &amp; ID</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {activeTab === 'social' ? (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              {/* Left Column: Live Interactive Social Card Preview */}
              <div className="md:col-span-5 flex flex-col items-center gap-3">
                <div className="w-full rounded-2xl border border-nous-border bg-nous-panel/70 p-4 flex flex-col items-center justify-center gap-3">
                  <div className="relative w-full flex items-center justify-center">
                    {carouselSlides.length > 1 && (
                      <button
                        type="button"
                        aria-label="Previous preview slide"
                        onClick={() =>
                          setSlideIndex(
                            (prev) => (prev - 1 + carouselSlides.length) % carouselSlides.length
                          )
                        }
                        className="absolute left-0 z-10 w-7 h-7 rounded-full bg-nous-surface/90 border border-nous-border text-nous-text hover:border-nous-text flex items-center justify-center shadow-xs cursor-pointer"
                      >
                        <ChevronLeft size={14} />
                      </button>
                    )}

                    {/* Live HTML Preview Card matching Aspect + Theme */}
                    {activeSlide &&
                      (socialTheme === 'fullbleed' ? (
                        <div
                          data-testid="share-social-live-preview"
                          className={`w-full ${previewAspectClass} relative rounded-lg overflow-hidden border border-black/25 bg-[#121211] text-white shadow-md flex flex-col justify-between p-3.5 transition-all duration-200`}
                        >
                          {activeSlide.imageUrl && (
                            <img
                              src={activeSlide.imageUrl}
                              alt=""
                              className="absolute inset-0 w-full h-full object-cover"
                            />
                          )}
                          <div
                            aria-hidden="true"
                            className="absolute inset-0 bg-gradient-to-b from-black/65 via-black/20 to-black/92"
                          />

                          <div className="relative z-10 flex items-center justify-between font-mono text-[7px] uppercase tracking-[0.18em] text-white/85">
                            <span className="truncate max-w-[70%]">
                              {activeSlide.eyebrow || 'MIMI::YOU'}
                            </span>
                            <span className="text-[#4BE0A8] font-semibold">
                              {String(safeSlideIndex + 1).padStart(2, '0')}/
                              {String(carouselSlides.length).padStart(2, '0')}
                            </span>
                          </div>

                          <div className="relative z-10 space-y-1.5 mt-auto">
                            {activeSlide.subtitle && (
                              <span className="block font-mono text-[6.5px] uppercase tracking-[0.2em] text-[#4BE0A8] truncate">
                                {activeSlide.subtitle}
                              </span>
                            )}
                            <h3 className="font-serif italic text-base leading-tight text-white line-clamp-3">
                              {activeSlide.title}
                            </h3>
                            {activeSlide.excerpt && (
                              <p className="font-serif text-[10px] leading-snug text-white/85 line-clamp-3">
                                {activeSlide.excerpt}
                              </p>
                            )}
                            <div className="pt-1.5 border-t border-white/20 flex items-center justify-between font-mono text-[6.5px] text-white/75">
                              <span>@{cleanHandle}</span>
                              <span>mimi.you</span>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div
                          data-testid="share-social-live-preview"
                          className={`w-full ${previewAspectClass} rounded-lg shadow-md ${previewThemeClasses.frame} transition-all duration-200`}
                        >
                          <div
                            className={`w-full h-full rounded-[4px] border ${previewThemeClasses.card} p-3 flex flex-col justify-between overflow-hidden`}
                          >
                            <div
                              className={`flex items-center justify-between border-b ${previewThemeClasses.rule} pb-1.5 font-mono text-[6.5px] uppercase tracking-[0.16em] ${previewThemeClasses.muted}`}
                            >
                              <span className="truncate max-w-[72%]">
                                {activeSlide.eyebrow || 'MIMI::YOU'}
                              </span>
                              <span className={`${previewThemeClasses.accent} font-semibold`}>
                                {String(safeSlideIndex + 1).padStart(2, '0')}/
                                {String(carouselSlides.length).padStart(2, '0')}
                              </span>
                            </div>

                            {socialAspect === '16:9' ? (
                              <div className="flex-1 grid grid-cols-12 gap-2.5 py-2 items-center min-h-0">
                                {activeSlide.imageUrl ? (
                                  <img
                                    src={activeSlide.imageUrl}
                                    alt=""
                                    className="col-span-5 w-full h-full object-cover rounded-[2px]"
                                  />
                                ) : (
                                  <div className="col-span-5 w-full h-full rounded-[2px] bg-[#141413]/90" />
                                )}
                                <div className="col-span-7 space-y-1 min-w-0">
                                  {activeSlide.subtitle && (
                                    <span
                                      className={`block font-mono text-[6px] uppercase tracking-widest ${previewThemeClasses.accent} truncate`}
                                    >
                                      {activeSlide.subtitle}
                                    </span>
                                  )}
                                  <h3 className="font-serif italic text-sm leading-tight line-clamp-2">
                                    {activeSlide.title}
                                  </h3>
                                  {activeSlide.excerpt && (
                                    <p
                                      className={`font-serif text-[8.5px] leading-snug ${previewThemeClasses.body} line-clamp-3`}
                                    >
                                      {activeSlide.excerpt}
                                    </p>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <div className="flex-1 flex flex-col gap-2 py-2 min-h-0">
                                {activeSlide.imageUrl && (
                                  <div className="flex-1 min-h-0 overflow-hidden rounded-[2px]">
                                    <img
                                      src={activeSlide.imageUrl}
                                      alt=""
                                      className="w-full h-full object-cover"
                                    />
                                  </div>
                                )}
                                <div className="space-y-1 shrink-0">
                                  {activeSlide.subtitle && (
                                    <span
                                      className={`block font-mono text-[6px] uppercase tracking-[0.18em] ${previewThemeClasses.accent} truncate`}
                                    >
                                      {activeSlide.subtitle}
                                    </span>
                                  )}
                                  <h3 className="font-serif italic text-sm leading-tight line-clamp-2">
                                    {activeSlide.title}
                                  </h3>
                                  {activeSlide.excerpt && (
                                    <p
                                      className={`font-serif text-[9px] leading-snug ${previewThemeClasses.body} line-clamp-3 border-l-2 border-[#109E6C] pl-2`}
                                    >
                                      {activeSlide.excerpt}
                                    </p>
                                  )}
                                </div>
                              </div>
                            )}

                            <div
                              className={`flex items-center justify-between border-t ${previewThemeClasses.rule} pt-1.5 font-mono text-[6px] uppercase tracking-wider ${previewThemeClasses.muted}`}
                            >
                              <span>@{cleanHandle}</span>
                              <span className={previewThemeClasses.accent}>{socialAspect}</span>
                            </div>
                          </div>
                        </div>
                      ))}

                    {carouselSlides.length > 1 && (
                      <button
                        type="button"
                        aria-label="Next preview slide"
                        onClick={() =>
                          setSlideIndex((prev) => (prev + 1) % carouselSlides.length)
                        }
                        className="absolute right-0 z-10 w-7 h-7 rounded-full bg-nous-surface/90 border border-nous-border text-nous-text hover:border-nous-text flex items-center justify-center shadow-xs cursor-pointer"
                      >
                        <ChevronRight size={14} />
                      </button>
                    )}
                  </div>

                  {/* Carousel Slide Dots */}
                  {carouselSlides.length > 1 && (
                    <div className="flex items-center justify-center gap-1.5 pt-0.5">
                      {carouselSlides.map((_, idx) => (
                        <button
                          key={idx}
                          type="button"
                          aria-label={`Preview slide ${idx + 1}`}
                          onClick={() => setSlideIndex(idx)}
                          className={`h-1.5 rounded-full transition-all cursor-pointer ${
                            idx === safeSlideIndex
                              ? 'w-5 bg-[#109E6C]'
                              : 'w-1.5 bg-nous-border hover:bg-nous-subtle'
                          }`}
                        />
                      ))}
                    </div>
                  )}

                  <div className="font-mono text-[9.5px] text-nous-subtle tabular-nums text-center">
                    Slide {safeSlideIndex + 1} of {carouselSlides.length} ·{' '}
                    {resolveExportDimensions({ format: socialAspect }).width} ×{' '}
                    {resolveExportDimensions({ format: socialAspect }).height} px
                  </div>
                </div>
              </div>

              {/* Right Column: Aspect, Theme, Editable Caption & Export Actions */}
              <div className="md:col-span-7 space-y-4">
                {/* Social Ratio Picker */}
                <div className="space-y-1.5">
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle block">
                    Post Aspect Ratio
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {SOCIAL_ASPECTS.map((opt) => {
                      const active = socialAspect === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          data-testid={`share-social-aspect-${opt.id}`}
                          aria-pressed={active}
                          onClick={() => setSocialAspect(opt.id)}
                          className={`px-2.5 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[#109E6C] bg-[#109E6C]/12 text-nous-text'
                              : 'border-nous-border bg-nous-surface text-nous-subtle hover:border-nous-text/50'
                          }`}
                        >
                          <span className="block font-mono text-[10px] font-semibold">
                            {opt.label}
                          </span>
                          <span className="block font-sans text-[10px] opacity-75">{opt.sub}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Editorial Theme Swatches */}
                <div className="space-y-1.5">
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle block">
                    Card Surface
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {SOCIAL_THEMES.map((t) => {
                      const active = socialTheme === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          data-testid={`share-social-theme-${t.id}`}
                          aria-pressed={active}
                          onClick={() => setSocialTheme(t.id)}
                          className={`px-2.5 py-1.5 rounded-xl border font-mono text-[10px] inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            active
                              ? 'border-[#109E6C] bg-[#109E6C]/12 text-nous-text font-semibold'
                              : 'border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className="w-3.5 h-3.5 rounded-full border shrink-0 flex items-center justify-center"
                            style={{ background: t.swatchBg, borderColor: t.swatchBorder }}
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: t.dotColor }}
                            />
                          </span>
                          <span>{t.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Ready-to-Post Caption Composer */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle">
                      Ready-to-Post Caption
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCaptionManuallyEdited(false);
                          setIncludeHashtags((prev) => !prev);
                        }}
                        className={`px-2 py-0.5 rounded-md border font-mono text-[9px] inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                          includeHashtags
                            ? 'border-[#109E6C]/50 bg-[#109E6C]/10 text-[#0D7A53] dark:text-emerald-400'
                            : 'border-nous-border text-nous-subtle'
                        }`}
                      >
                        <Hash size={10} />
                        <span>Tags {includeHashtags ? 'On' : 'Off'}</span>
                      </button>
                      <button
                        type="button"
                        data-testid="share-social-copy-caption-btn"
                        onClick={() => void handleCopyCaption()}
                        className="px-2.5 py-0.5 rounded-md border border-nous-border bg-nous-surface hover:border-[#109E6C] font-mono text-[9.5px] text-nous-text inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {copiedCaption ? (
                          <Check size={10} className="text-[#109E6C]" />
                        ) : (
                          <Copy size={10} />
                        )}
                        <span>{copiedCaption ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>
                  <textarea
                    data-testid="share-social-caption-input"
                    rows={3}
                    value={captionDraft}
                    onChange={(e) => {
                      setCaptionManuallyEdited(true);
                      setCaptionDraft(e.target.value);
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-nous-surface border border-nous-border font-sans text-xs text-nous-text leading-relaxed focus:outline-none focus:border-[#109E6C] resize-none"
                  />
                </div>

                {socialStatus && (
                  <p
                    role="status"
                    className="font-sans text-xs text-[#0D7A53] dark:text-emerald-400"
                  >
                    {socialStatus}
                  </p>
                )}

                {/* Direct Social & PDF Actions */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    data-testid="share-social-download-png-btn"
                    disabled={isRenderingSlide}
                    onClick={() => void handleDownloadActiveSlidePng()}
                    className="py-2.5 px-3.5 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                  >
                    {isRenderingSlide ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Download size={13} />
                    )}
                    <span>Download Slide PNG</span>
                  </button>

                  <button
                    type="button"
                    data-testid="share-social-copy-image-btn"
                    disabled={isCopyingSlide}
                    onClick={() => void handleCopyActiveSlideImage()}
                    className="py-2.5 px-3.5 rounded-xl bg-nous-text text-nous-base hover:opacity-90 font-sans text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-opacity cursor-pointer whitespace-nowrap disabled:opacity-60"
                  >
                    {isCopyingSlide ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <ImageIcon size={13} />
                    )}
                    <span>Copy Card Image</span>
                  </button>

                  <button
                    type="button"
                    data-testid="share-social-carousel-pack-btn"
                    onClick={() => void handleOpenCarouselStudio()}
                    className="py-2.5 px-3.5 rounded-xl border border-nous-border bg-nous-surface hover:border-[#109E6C] font-sans text-xs font-medium text-nous-text inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Layers size={13} className="text-[#0D7A53]" />
                    <span>Carousel Pack ({carouselSlides.length} Slides)</span>
                  </button>

                  <button
                    type="button"
                    data-testid="share-social-reader-pdf-btn"
                    onClick={() => void handleOpenPdfStudio('social-book')}
                    className="py-2.5 px-3.5 rounded-xl border border-nous-border bg-nous-surface hover:border-nous-text font-sans text-xs font-medium text-nous-text inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <BookOpen size={13} />
                    <span>4:5 Reader / Print PDF</span>
                  </button>
                </div>
              </div>
            </div>
          ) : activeTab === 'public' ? (
            <div className="space-y-4">
              {/* Live Rich Link Unfurl Preview Card */}
              <div className="rounded-2xl border border-nous-border bg-nous-surface overflow-hidden flex flex-col sm:flex-row">
                {coverImage ? (
                  <img
                    src={coverImage}
                    alt=""
                    className="w-full sm:w-36 h-36 sm:h-auto object-cover border-b sm:border-b-0 sm:border-r border-nous-border shrink-0"
                  />
                ) : (
                  <div className="w-full sm:w-36 h-28 sm:h-auto bg-nous-panel border-b sm:border-b-0 sm:border-r border-nous-border flex items-center justify-center text-nous-subtle shrink-0">
                    <Link2 size={20} />
                  </div>
                )}
                <div className="p-4 min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle">
                    <span className="truncate">
                      mimi.you/{linkVisibility === 'public' ? `z/${urlBundle.slug}` : 's/…'}
                    </span>
                    <span className="text-[#0D7A53] dark:text-emerald-400 shrink-0">
                      {linkVisibility === 'public' ? 'Public Card' : 'Unlisted'}
                    </span>
                  </div>
                  <h3 className="font-serif italic text-lg text-nous-text leading-snug truncate">
                    {zineMetadata.title}
                  </h3>
                  <p className="font-sans text-xs text-nous-subtle line-clamp-2 leading-relaxed">
                    {zineSummary}
                  </p>
                  <p className="font-mono text-[9.5px] text-nous-subtle/85 pt-0.5">
                    Curated by @{cleanHandle} · {zineMetadata.content?.pages?.length || 0} plates
                  </p>
                </div>
              </div>

              {/* Visibility selection: Published (Proscenium) vs Unlisted (Circulation) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  data-testid="share-zine-visibility-public"
                  disabled={isSyncingLink}
                  onClick={() => {
                    setLinkVisibility('public');
                    setSyncError(null);
                  }}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    linkVisibility === 'public'
                      ? 'border-[#109E6C] bg-[#109E6C]/8 text-nous-text'
                      : 'border-nous-border bg-nous-surface text-nous-subtle hover:border-nous-text'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 font-mono text-[10px] uppercase tracking-wider font-semibold">
                    <span className="inline-flex items-center gap-1.5">
                      <Globe size={12} className="text-[#109E6C]" />
                      <span>Published · Proscenium</span>
                    </span>
                    {liveVisibility === 'public' && (
                      <span className="text-[9px] text-[#0D7A53] dark:text-emerald-400">LIVE</span>
                    )}
                  </div>
                  <p className="font-sans text-[11px] text-nous-subtle mt-1 leading-snug">
                    Publishes to Proscenium with a canonical <code>/z/…</code> URL, search indexing, sitemap inclusion, and social previews.
                  </p>
                </button>

                <button
                  type="button"
                  data-testid="share-zine-visibility-unlisted"
                  disabled={isSyncingLink}
                  onClick={() => {
                    setLinkVisibility('unlisted');
                    setSyncError(null);
                  }}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    linkVisibility === 'unlisted'
                      ? 'border-[#109E6C] bg-[#109E6C]/8 text-nous-text'
                      : 'border-nous-border bg-nous-surface text-nous-subtle hover:border-nous-text'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 font-mono text-[10px] uppercase tracking-wider font-semibold">
                    <span className="inline-flex items-center gap-1.5">
                      <Link2 size={12} className="text-[#109E6C]" />
                      <span>Unlisted · Circulation Link</span>
                    </span>
                    {liveVisibility === 'unlisted' && (
                      <span className="text-[9px] text-[#0D7A53] dark:text-emerald-400">LIVE</span>
                    )}
                  </div>
                  <p className="font-sans text-[11px] text-nous-subtle mt-1 leading-snug">
                    Private <code>/s/…</code> link anyone can open without an account. Excluded from Proscenium, discovery, search engines (<code>noindex</code>), and sitemap.
                  </p>
                </button>
              </div>

              {/* Explicit Publication Status & Creator Commit Action */}
              <div className="space-y-2.5 p-3.5 rounded-2xl border border-nous-border bg-nous-panel/50">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="share-zine-public-url-input"
                    className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle font-semibold"
                  >
                    {linkVisibility === 'public' ? 'Public Proscenium URL' : 'Unlisted Circulation URL'}
                  </label>
                  <span
                    data-testid="share-zine-live-status"
                    className={`font-mono text-[10px] ${
                      syncError
                        ? 'text-amber-600 dark:text-amber-400'
                        : isSelectedModeLive
                        ? 'text-[#0D7A53] dark:text-emerald-400'
                        : 'text-nous-subtle'
                    }`}
                  >
                    {isSyncingLink
                      ? stageProgressLabel
                      : isCheckingCloudStatus
                      ? 'Checking cloud status…'
                      : isSelectedModeLive
                      ? liveVisibility === 'public'
                        ? 'Live on Proscenium'
                        : 'Unlisted link active'
                      : liveVisibility === 'private'
                      ? 'Private — not yet published'
                      : liveVisibility === 'public'
                      ? 'Currently live on Proscenium'
                      : 'Currently active as Unlisted'}
                  </span>
                </div>

                {isSelectedModeLive && confirmedBundle ? (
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
                      {copiedLink ? (
                        <Check size={13} className="text-emerald-400" />
                      ) : (
                        <Copy size={13} />
                      )}
                      <span>{copiedLink ? 'Link Copied' : 'Copy Link'}</span>
                    </button>
                  </div>
                ) : (
                  <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                    {linkVisibility === 'public'
                      ? 'This edition is not yet live on Proscenium. Click below when you are ready to publish it publicly.'
                      : 'No active unlisted link for this selection yet. Click below to generate a persistent link you can share outside Mimi.'}
                  </p>
                )}

                {/* Source Notes & Uploads Share Visibility Toggle */}
                <div
                  data-testid="share-modal-source-notes-row"
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-nous-surface border border-nous-border/80"
                >
                  <div className="min-w-0 space-y-0.5">
                    <span className="block font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-text font-semibold">
                      Source Notes &amp; Uploads on Share
                    </span>
                    <span className="block font-sans text-[11px] text-nous-subtle leading-snug">
                      {includeSourceNotesInShare
                        ? 'Full source prompt and Studio uploads will be visible on shared links.'
                        : 'Source prompt and Studio uploads will stay private and hidden on shared links.'}
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={includeSourceNotesInShare}
                    data-testid="share-modal-source-notes-toggle"
                    onClick={() => {
                      const next = !includeSourceNotesInShare;
                      setIncludeSourceNotesInShare(next);
                      const updated: ZineMetadata = {
                        ...zineMetadata,
                        shareSourceNotes: next,
                        content: {
                          ...zineMetadata.content,
                          shareSourceNotes: next,
                        },
                      };
                      saveZineLocally(updated, user?.uid || zineMetadata.userId || profile?.uid);
                      onPublished?.(updated);
                      if (liveVisibility !== 'private') {
                        setStatusNotice(
                          next
                            ? 'Source Notes enabled — click Update to apply to your live link.'
                            : 'Source Notes hidden — click Update to apply to your live link.'
                        );
                      }
                    }}
                    className={`px-3 py-1.5 rounded-full border font-mono text-[9.5px] uppercase tracking-[0.16em] font-semibold transition-colors cursor-pointer shrink-0 ${
                      includeSourceNotesInShare
                        ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                        : 'border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    {includeSourceNotesInShare ? 'On' : 'Off'}
                  </button>
                </div>

                {/* Primary Explicit Commit / Update / Regenerate / Revoke Buttons */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {!user || user.isAnonymous ? (
                    <button
                      type="button"
                      onClick={() => linkAccount().catch(() => {})}
                      className="px-4 py-2 rounded-xl bg-nous-text text-nous-base font-sans text-xs font-semibold cursor-pointer"
                    >
                      Sign In to Publish
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        data-testid="share-zine-confirm-publish-btn"
                        disabled={isSyncingLink}
                        onClick={() => void syncShareablePublication(linkVisibility).catch(() => {})}
                        className="px-4 py-2 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {isSyncingLink ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : linkVisibility === 'public' ? (
                          <Globe size={13} />
                        ) : (
                          <Link2 size={13} />
                        )}
                        <span>
                          {isSyncingLink
                            ? stageProgressLabel
                            : linkVisibility === 'public'
                            ? liveVisibility === 'public'
                              ? 'Update Live Edition'
                              : 'Publish to Proscenium'
                            : liveVisibility === 'unlisted'
                            ? 'Update Unlisted Link'
                            : 'Create Unlisted Link'}
                        </span>
                      </button>

                      {linkVisibility === 'unlisted' && isSelectedModeLive && (
                        <button
                          type="button"
                          data-testid="share-zine-rotate-token-btn"
                          disabled={isSyncingLink}
                          onClick={() =>
                            void syncShareablePublication('unlisted', { rotateToken: true }).catch(() => {})
                          }
                          className="px-3 py-2 rounded-xl border border-nous-border bg-nous-surface hover:border-nous-text font-sans text-xs font-medium text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <RefreshCw size={12} />
                          <span>Regenerate Link</span>
                        </button>
                      )}

                      {liveVisibility !== 'private' && (
                        <button
                          type="button"
                          data-testid="share-zine-revoke-private-btn"
                          disabled={isSyncingLink}
                          onClick={() => void handleRevokeToPrivate()}
                          className="px-3 py-2 rounded-xl border border-nous-border bg-nous-surface hover:border-amber-600/60 hover:text-amber-700 dark:hover:text-amber-300 font-sans text-xs font-medium text-nous-subtle inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <Lock size={12} />
                          <span>Set Private &amp; Revoke</span>
                        </button>
                      )}
                    </>
                  )}
                </div>

                {linkVisibility === 'public' && isSelectedModeLive && confirmedBundle && (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-nous-surface/80 border border-nous-border/70">
                    <div className="min-w-0">
                      <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-nous-subtle block">
                        Direct Unlisted Link (noindex · stays active)
                      </span>
                      <span className="font-mono text-[11px] text-nous-text truncate block">
                        {confirmedBundle.unlistedUrl}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyUnlistedBackupLink}
                      className="px-2.5 py-1.5 rounded-lg border border-nous-border bg-nous-surface hover:border-[#109E6C] font-mono text-[10px] uppercase tracking-wider text-nous-text inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      {copiedUnlistedLink ? <Check size={11} className="text-[#109E6C]" /> : <Copy size={11} />}
                      <span>{copiedUnlistedLink ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                )}

                {syncError && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <p className="font-sans text-xs text-amber-800 dark:text-amber-200 leading-snug">
                      {syncError}
                    </p>
                    {!user || user.isAnonymous ? (
                      <button
                        type="button"
                        onClick={() => linkAccount().catch(() => {})}
                        className="px-3 py-1.5 rounded-lg bg-nous-text text-nous-base font-sans text-xs font-semibold cursor-pointer shrink-0"
                      >
                        Sign In
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void syncShareablePublication(linkVisibility).catch(() => {})}
                        className="px-3 py-1.5 rounded-lg border border-amber-600/40 bg-nous-surface font-sans text-xs font-semibold text-nous-text cursor-pointer shrink-0"
                      >
                        Retry
                      </button>
                    )}
                  </div>
                )}

                {statusNotice && !syncError && (
                  <p
                    role="status"
                    className="font-sans text-xs text-[#0D7A53] dark:text-emerald-400"
                  >
                    {statusNotice}
                  </p>
                )}
              </div>

              {/* Action bar & Outside Sharing Channels (only enabled once live in selected mode) */}
              <div className="space-y-2.5 pt-2 border-t border-nous-border/70">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleOpenLiveReader}
                    disabled={isSyncingLink || !isSelectedModeLive}
                    className="px-3.5 py-2 rounded-xl border border-[#109E6C] bg-[#109E6C]/10 text-[#0D7A53] dark:text-emerald-300 hover:bg-[#109E6C] hover:text-white font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-45"
                  >
                    <span>Open Live Reader</span>
                    <ExternalLink size={12} />
                  </button>

                  <button
                    type="button"
                    onClick={handleNativeShare}
                    disabled={isSyncingLink || !isSelectedModeLive}
                    className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-surface hover:border-nous-text font-sans text-xs font-medium text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-45"
                  >
                    <Share2 size={12} />
                    <span>Share Sheet</span>
                  </button>

                  <button
                    type="button"
                    data-testid="share-zine-qr-btn"
                    disabled={isSyncingLink || !isSelectedModeLive}
                    onClick={() => {
                      if (onOpenQrCode) {
                        onClose();
                        onOpenQrCode();
                      } else {
                        setShowLocalQrModal(true);
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-surface hover:border-[#109E6C] font-sans text-xs font-medium text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-45"
                  >
                    <QrCode size={12} className="text-[#0D7A53] dark:text-emerald-400" />
                    <span>Printable QR Code</span>
                  </button>

                  {onOpenEmbed && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenEmbed();
                      }}
                      className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-surface hover:border-[#109E6C] font-sans text-xs font-medium text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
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
                      className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-surface hover:border-nous-text font-sans text-xs font-medium text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <SlidersHorizontal size={12} />
                      <span>Permissions &amp; Export</span>
                    </button>
                  )}
                </div>

                {isSelectedModeLive && confirmedBundle && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-nous-subtle mr-1">
                      Share Outside:
                    </span>
                    {buildSocialShareTargets(
                      buildZineSharePayload(zineMetadata, { url: urlBundle.url })
                    ).map((target) => (
                      <a
                        key={target.id}
                        href={target.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid={`share-zine-external-${target.id}`}
                        className={
                          target.id === 'pinterest'
                            ? 'px-2.5 py-1 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white font-mono text-[10px] font-semibold transition-colors'
                            : 'px-2.5 py-1 rounded-lg border border-nous-border bg-nous-surface hover:border-nous-text font-mono text-[10px] text-nous-text transition-colors'
                        }
                      >
                        {target.id === 'pinterest' ? 'Pin to Pinterest ↗' : `${target.label} ↗`}
                      </a>
                    ))}
                  </div>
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
                        className="px-4 py-2 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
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

      {!onOpenQrCode && (
        <PrintableQrCodeModal
          isOpen={showLocalQrModal}
          onClose={() => setShowLocalQrModal(false)}
          zine={zineMetadata}
          slug={urlBundle.slug}
          publishedUrl={urlBundle.canonicalPublicUrl}
        />
      )}
    </div>
  );
};
