import { ChamberInterior } from './ChamberInterior';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ZineMetadata,
  CliqueRole,
  FoundationalOverrideRecord,
  PublicationStatus,
  SeasonalStudioBridgePayload,
  TreatmentRecipe,
  StageCurationRecord,
  EditorialDispatchRecord,
} from '../types';
import {
  applyStageCurations,
  clearStageCurationInCloud,
  EDITORIAL_DISPATCHES_CHANGED_EVENT,
  fetchEditorialDispatchesFromCloud,
  fetchStageCurationsFromCloud,
  getCachedEditorialDispatches,
  getCachedStageCurations,
  setStageCurationInCloud,
  STAGE_CURATIONS_CHANGED_EVENT,
} from '../services/adminGovernance';
import {
  fetchCommunityZines,
  fetchUserZines,
  saveFoundationalOverrideToCloud,
  fetchFoundationalOverridesFromCloud,
  promoteEditionToFieldGuideInCloud,
  removeEditionFromFieldGuideInCloud,
  fetchFieldGuidePromotionsFromCloud,
  fetchPublicZineBySlugOrIdFromCloud,
} from '../services/firebase';
import {
  subscribeToPublicProsceniumEditions,
  getStoredStableShareToken,
  revokeSharedPublicationAsAdmin,
} from '../services/sharedPublicationStore';
import { getDirectFallbackMediaUrl, resolveCdnMediaUrl, resolveZineCoverUrl } from '../services/mediaCdn';
import { LivingMotionCover, isMotionVideoUrl } from './LivingMotionCover';
import { QuickActionToolbar } from './QuickActionToolbar';
import {
  getFieldGuideCollection,
  getFoundationalOverrides,
  getLocalZines,
  getZinePublication,
  saveZinePublication,
  resetFoundationalOverride,
  buildZineSlug,
  buildCanonicalZinePath,
  buildCanonicalZineUrl,
} from '../services/localArchive';
import { useUser } from '../contexts/UserContext';
import { computeCliqueRole, createEditorialSvgDataUri } from '../utils/zineLogic';
import {
  getCuratedCollectionEditions,
  getCuratedCollections,
  getCuratedTreatmentPackById,
  getCuratedTreatmentRecipesForPack,
} from '../data/editorialCollections';
import { saveCompleteTreatmentRecipe } from '../services/workspaceRecords';
import { PublicationCard } from './PublicationCard';
import { DigestComposer } from './DigestComposer';
import { SeasonalIntelligencePanel } from './SeasonalIntelligencePanel';
import { ProsceniumRotationReading } from './ProsceniumRotationReading';
import { CuratedSuiteShowcase } from './CuratedSuiteShowcase';
import { ProsceniumMintShelf } from './ProsceniumMintShelf';
import {
  buildPendingContinuumBridgeFromZine,
  stagePendingContinuumBridge,
} from '../utils/continuumBridge';
import { buildEnclosureHandoffPayload } from '../utils/monographEnclosure';
import {
  FriendUser,
  FriendRequest,
  FriendDigest,
  getFriendsList,
  getFriendRequests,
  getBlockedUsers,
  sendFriendRequest,
  respondToFriendRequest,
  toggleBlockUser,
  getFriendDigests,
  likeFriendDigest,
} from '../services/friendSystem';
import {
  getCirculatedPublications,
  circulateZineDraft,
  CirculatedPublicationSnapshot,
} from '../services/publication';
import {
  CanonicalProsceniumTab,
  CirculationScopeFilter,
  UnifiedCirculationEntry,
  normalizeProsceniumTab,
  buildAndFilterCirculationFeed,
} from '../utils/circulationVisibility';
import { describeProsceniumExhibitionScope } from '../utils/interiorContinuity';
import {
  extractDiscoveryKeywords,
  scoreZineDiscoveryMatch,
} from '../utils/unlistedDiscoveryIndex';
import {
  Globe,
  Users,
  BookOpen,
  Sparkles,
  Search,
  UserPlus,
  UserCheck,
  UserMinus,
  ShieldBan,
  Send,
  Mail,
  Check,
  X,
  Loader2,
  ChevronDown,
  ChevronUp,
  Share2,
  Heart,
  Plus,
  ExternalLink,
  Layers,
  Compass,
  Edit3,
  RotateCcw,
  Upload,
  Code2,
  MessageSquare,
  Lock,
  Award,
} from 'lucide-react';
import { EmbedDistributionModal } from './EmbedDistributionModal';
import { DirectShareModal, type DirectShareTarget } from './DirectShareModal';
import { ZineCommentSection } from './ZineCommentSection';
import { isFoundationalPublicEdition } from '../utils/embedDistribution';
import {
  acceptCloudFriendRequest,
  blockCloudCurator,
  buildDiscoverableCuratorCollections,
  cancelCloudFriendRequest,
  declineCloudFriendRequest,
  deleteDirectShare,
  fetchFriendDigestById,
  followCuratorCollection,
  getLocalFollows,
  isCloudSocialReady,
  lookupCuratorByHandle,
  markDirectShareRead,
  recordCloudDigestResonance,
  removeCloudFriend,
  sendCloudFriendRequest,
  subscribeToDirectShares,
  subscribeToDiscoverableCurators,
  subscribeToMyBlocks,
  subscribeToMyFollows,
  subscribeToMyFriendRequests,
  subscribeToMyFriendships,
  subscribeToSocialDigests,
  syncMyPublicCuratorProfile,
  unblockCloudCurator,
  unfollowCuratorCollection,
  type BlockedCuratorRecord,
  type CuratorFollow,
  type DirectShareRecord,
  type HandleLookupResult,
  type PublicCuratorProfile,
} from '../services/socialGraphService';

export type ProsceniumTab = 'field-guide' | 'stage' | 'clique' | 'circulation';

interface ProsceniumViewProps {
  onSelectZine: (zine: ZineMetadata) => void;
  initialTab?: ProsceniumTab;
  onOpenCanonicalReader?: (slugOrId: string) => void;
  onBridgeToStudio?: (payload: SeasonalStudioBridgePayload, mode: 'studio' | 'zine') => void;
  onBridgeToDarkroom?: (recipe: TreatmentRecipe) => void;
  onBridgeToScry?: (seedQuery: string) => void;
  onOpenDollPassport?: () => void;
}

export const ProsceniumView: React.FC<ProsceniumViewProps> = ({
  onSelectZine,
  initialTab = 'field-guide',
  onOpenCanonicalReader,
  onBridgeToStudio,
  onBridgeToDarkroom,
  onBridgeToScry,
  onOpenDollPassport,
}) => {
  const { user, profile, isAdminCurator } = useUser();
  const uid = user?.uid || profile?.uid || 'ghost_user';
  const handle = profile?.handle || 'subject_01';
  const canEditFoundational = Boolean(user && !user.isAnonymous && isAdminCurator);

  // Navigation tab inside Chamber 09 (legacy 'clique' seamlessly resolves to 'circulation')
  const [activeTab, setActiveTab] = useState<CanonicalProsceniumTab>(() =>
    normalizeProsceniumTab(initialTab)
  );
  const [savedCuratedPackIds, setSavedCuratedPackIds] = useState<Record<string, boolean>>({});
  const [focusedSuiteSlug, setFocusedSuiteSlug] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('suite');
  });
  const curatedCollections = useMemo(
    () => getCuratedCollections({ includeDrafts: true }),
    []
  );

  useEffect(() => {
    if (initialTab) {
      setActiveTab(normalizeProsceniumTab(initialTab));
    }
  }, [initialTab]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const slug = new URLSearchParams(window.location.search).get('suite');
    if (slug) {
      setFocusedSuiteSlug(slug);
      setActiveTab('field-guide');
      window.setTimeout(() => {
        const target = document.getElementById(`suite-${slug}`);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 120);
    }
  }, []);

  // Field Guide Collection state
  const [fieldGuideRevision, setFieldGuideRevision] = useState(0);
  const [disciplineFilter, setDisciplineFilter] = useState<string>('all');
  const [editingEdition, setEditingEdition] = useState<ZineMetadata | null>(null);
  const [overrideForm, setOverrideForm] = useState<{
    title: string;
    subtitle: string;
    abstract: string;
    conceptualThesis: string;
    authorCredit: string;
    oracular_mirror: string;
    coverImageUrl: string;
  }>({
    title: '',
    subtitle: '',
    abstract: '',
    conceptualThesis: '',
    authorCredit: '',
    oracular_mirror: '',
    coverImageUrl: '',
  });
  const [isSavingOverride, setIsSavingOverride] = useState(false);
  const [copiedSlugNotice, setCopiedSlugNotice] = useState<string | null>(null);
  const [promotingTargetZine, setPromotingTargetZine] = useState<ZineMetadata | null>(null);
  const [promotionForm, setPromotionForm] = useState<{
    curatorialNote: string;
    disciplinesText: string;
    featured: boolean;
  }>({
    curatorialNote: '',
    disciplinesText: '',
    featured: false,
  });
  const [isSavingPromotion, setIsSavingPromotion] = useState(false);
  const [promotionError, setPromotionError] = useState<string | null>(null);
  const [embedTargetZine, setEmbedTargetZine] = useState<ZineMetadata | null>(null);
  const [commentTargetZine, setCommentTargetZine] = useState<ZineMetadata | null>(null);
  const overrideCoverInputRef = useRef<HTMLInputElement | null>(null);

  // Data states
  const [communityZines, setCommunityZines] = useState<ZineMetadata[]>([]);
  const [liveCloudPublicZines, setLiveCloudPublicZines] = useState<ZineMetadata[] | null>(null);
  const [searchableUnlistedZines, setSearchableUnlistedZines] = useState<ZineMetadata[]>([]);
  const [stageSyncError, setStageSyncError] = useState<string | null>(null);
  const [isLoadingZines, setIsLoadingZines] = useState(true);

  // Filter & Search state for The Stage
  const [stageFilter, setStageFilter] = useState<string>('all');
  const [stageFeedScope, setStageFeedScope] = useState<'all' | 'following'>('all');
  const [stageSearchQuery, setStageSearchQuery] = useState<string>('');

  // Cloud Social Graph & Unified Circulation states
  const cloudSocialActive = isCloudSocialReady(uid);
  const [friends, setFriends] = useState<FriendUser[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [blockedRecords, setBlockedRecords] = useState<BlockedCuratorRecord[]>([]);
  const [blockedUids, setBlockedUids] = useState<string[]>([]);
  const [friendDigests, setFriendDigests] = useState<FriendDigest[]>([]);
  const [cloudCurators, setCloudCurators] = useState<PublicCuratorProfile[]>([]);
  const [follows, setFollows] = useState<CuratorFollow[]>([]);
  const [directShares, setDirectShares] = useState<DirectShareRecord[]>([]);
  const [isDiscoverable, setIsDiscoverable] = useState(true);
  const [myPublications, setMyPublications] = useState<CirculatedPublicationSnapshot[]>([]);
  const [circulationQuery, setCirculationQuery] = useState('');
  const [circulationScope, setCirculationScope] = useState<CirculationScopeFilter>('all');
  const [isPeersDrawerOpen, setIsPeersDrawerOpen] = useState(false);
  const [expandedDigestIds, setExpandedDigestIds] = useState<Record<string, boolean>>({});
  const [copiedCirculationId, setCopiedCirculationId] = useState<string | null>(null);
  const [newFriendHandle, setNewFriendHandle] = useState('');
  const [isLookingUpHandle, setIsLookingUpHandle] = useState(false);
  const [lookedUpCurator, setLookedUpCurator] = useState<HandleLookupResult | null>(null);
  const [requestSentNotice, setRequestSentNotice] = useState<{
    tone: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [directShareTarget, setDirectShareTarget] = useState<DirectShareTarget | null>(null);
  const [directShareEmbedZine, setDirectShareEmbedZine] = useState<ZineMetadata | null>(null);
  const [myRecentZines, setMyRecentZines] = useState<ZineMetadata[]>([]);
  const [loadingMyRecentZines, setLoadingMyRecentZines] = useState(false);
  const [quickPublishingId, setQuickPublishingId] = useState<string | null>(null);
  const [makingPrivateZineId, setMakingPrivateZineId] = useState<string | null>(null);
  const [confirmingShelfPrivateId, setConfirmingShelfPrivateId] = useState<string | null>(null);
  const [confirmingCirculationPrivateId, setConfirmingCirculationPrivateId] = useState<string | null>(null);
  const [quickPublishFeedback, setQuickPublishFeedback] = useState<{
    zineId: string;
    tone: 'ok' | 'err';
    message: string;
    publicUrl?: string;
    slug?: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    const loadRecent = async () => {
      setLoadingMyRecentZines(true);
      try {
        const local = getLocalZines(uid);
        const cloud = await fetchUserZines(uid).catch(() => [] as ZineMetadata[]);
        if (!active) return;
        const byId = new Map<string, ZineMetadata>();
        for (const item of [...cloud, ...local]) {
          if (!item?.id) continue;
          const existing = byId.get(item.id);
          if (!existing || (item.timestamp || 0) >= (existing.timestamp || 0)) {
            byId.set(item.id, item);
          }
        }
        const sorted = Array.from(byId.values())
          .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
          .slice(0, 8);
        setMyRecentZines(sorted);
      } finally {
        if (active) setLoadingMyRecentZines(false);
      }
    };
    void loadRecent();
    const onRefresh = () => void loadRecent();
    window.addEventListener('storage', onRefresh);
    return () => {
      active = false;
      window.removeEventListener('storage', onRefresh);
    };
  }, [uid]);

  const handleQuickPublishToPublic = async (zine: ZineMetadata) => {
    if (quickPublishingId) return;
    setQuickPublishingId(zine.id);
    setQuickPublishFeedback(null);
    try {
      const snapshot = await circulateZineDraft(zine, 'proscenium', {
        authorHandle: handle,
        allowAnnotations: true,
        allowSearchIndexing: true,
        sourceType: 'issue',
        existingSlug: zine.slug,
      });
      const updatedZine: ZineMetadata = {
        ...zine,
        isPublic: true,
        visibility: 'public',
        publicationStatus: snapshot.publicationStatus,
        slug: snapshot.shareSlug,
        publishedUrl: snapshot.publishedUrl,
      };
      setMyRecentZines((prev) => prev.map((item) => (item.id === zine.id ? updatedZine : item)));
      setMyPublications(getCirculatedPublications());
      setCommunityZines((prev) => {
        const filtered = prev.filter((item) => item.id !== zine.id);
        return [updatedZine, ...filtered];
      });
      setQuickPublishFeedback({
        zineId: zine.id,
        tone: 'ok',
        message: `Published to the public Proscenium at /z/${snapshot.shareSlug}`,
        publicUrl: snapshot.publishedUrl,
        slug: snapshot.shareSlug,
      });
    } catch (error) {
      const message =
        error instanceof Error && error.message
          ? error.message
          : 'Could not publish this edition to the cloud. Sign in and try again.';
      setQuickPublishFeedback({
        zineId: zine.id,
        tone: 'err',
        message,
      });
    } finally {
      setQuickPublishingId(null);
    }
  };

  const handleMakeZinePrivate = async (zine: ZineMetadata) => {
    if (makingPrivateZineId) return;
    setMakingPrivateZineId(zine.id);
    setQuickPublishFeedback(null);
    const isForeignOwner =
      Boolean(zine.userId) &&
      zine.userId !== uid &&
      zine.userId !== 'local_user' &&
      zine.userId !== 'public_edition';

    try {
      if (isForeignOwner && canEditFoundational) {
        const result = await revokeSharedPublicationAsAdmin(zine);
        if (result.revokedCount > 0) {
          try {
            const { getAuthenticatedBearerHeaders } = await import('../services/commerceClient');
            const headers = await getAuthenticatedBearerHeaders();
            if (headers) {
              await fetch('/api/publications/cache-invalidate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...headers },
                body: JSON.stringify({
                  routeKeys: result.routeKeys,
                  authorHandle: zine.userHandle || '',
                  ownerId: zine.userId || '',
                }),
              }).catch(() => null);
            }
          } catch {
            // Non-fatal; Firestore revocation is already committed.
          }
          setCommunityZines((prev) => prev.filter((item) => item.id !== zine.id));
          setLiveCloudPublicZines((prev) => (prev ? prev.filter((item) => item.id !== zine.id) : prev));
          showNotice(`“${zine.title || 'Edition'}” unpublished from the public Stage.`);
          setQuickPublishFeedback({
            zineId: zine.id,
            tone: 'ok',
            message: 'Unpublished from public Proscenium Stage — author draft kept.',
          });
        } else {
          await setStageCurationInCloud({
            editionId: zine.id,
            action: 'hidden',
            reason: 'Removed from public Stage by admin',
            curatorHandle: handle,
          });
          setStageCurations(getCachedStageCurations());
          showNotice(`Hidden “${zine.title || 'Edition'}” from the public Stage.`);
          setQuickPublishFeedback({
            zineId: zine.id,
            tone: 'ok',
            message: 'No live shared route found — hidden from the public Stage.',
          });
        }
        return;
      }

      const existingPub = getZinePublication(zine.id);
      const snapshot = await circulateZineDraft(zine, 'private', {
        authorHandle: handle,
        sourceType: 'issue',
        existingSlug: existingPub?.slug || zine.slug,
        existingShareToken:
          existingPub?.shareToken || getStoredStableShareToken(zine.id),
      });
      saveZinePublication({
        id: existingPub?.id || `pub_${zine.id}`,
        zineId: zine.id,
        revisionId: `rev_${zine.revisionNumber || 1}`,
        slug: snapshot.shareSlug || existingPub?.slug || zine.slug || buildZineSlug(zine.title, zine.id),
        visibility: 'private',
        shareToken: snapshot.shareToken || existingPub?.shareToken || getStoredStableShareToken(zine.id) || '',
        publishedAt: new Date().toISOString(),
        allowComments: false,
        allowDownload: false,
        allowEmbed: false,
        allowSearchIndexing: false,
      });

      const privateZine: ZineMetadata = {
        ...zine,
        isPublic: false,
        visibility: 'private',
        publicationStatus: PublicationStatus.PRIVATE,
      };
      setCommunityZines((prev) => prev.filter((item) => item.id !== zine.id));
      setLiveCloudPublicZines((prev) => (prev ? prev.filter((item) => item.id !== zine.id) : prev));
      setMyRecentZines((prev) => prev.map((item) => (item.id === zine.id ? privateZine : item)));
      setMyPublications(getCirculatedPublications());
      setConfirmingShelfPrivateId(null);
      setConfirmingCirculationPrivateId(null);
      showNotice(`“${zine.title || 'Edition'}” removed from Proscenium and set to Private.`);
      setQuickPublishFeedback({
        zineId: zine.id,
        tone: 'ok',
        message: 'Removed from Proscenium and set to Private — external links revoked.',
      });
    } catch (error) {
      const message =
        error instanceof Error && error.message
          ? error.message
          : 'Could not revoke this edition right now. Check your connection and retry.';
      showNotice(message, 'err');
      setQuickPublishFeedback({
        zineId: zine.id,
        tone: 'err',
        message,
      });
    } finally {
      setMakingPrivateZineId(null);
    }
  };

  const myRole: CliqueRole = useMemo(
    () => computeCliqueRole(handle, new Date().getDate()),
    [handle]
  );

  // Hydrate Field Guide & listen for override + promotion updates
  const fieldGuide = useMemo(() => {
    void fieldGuideRevision;
    return getFieldGuideCollection(communityZines);
  }, [fieldGuideRevision, communityZines]);

  const promotedFieldGuideIdSet = useMemo(
    () => new Set(fieldGuide.promotedIds || []),
    [fieldGuide.promotedIds]
  );

  const activeOverridesMap = useMemo(() => {
    void fieldGuideRevision;
    return getFoundationalOverrides();
  }, [fieldGuideRevision]);

  const [stageCurations, setStageCurations] = useState<Record<string, StageCurationRecord>>(() =>
    getCachedStageCurations()
  );
  const [publishedDispatches, setPublishedDispatches] = useState<EditorialDispatchRecord[]>(() =>
    getCachedEditorialDispatches()
  );

  useEffect(() => {
    const onFieldGuideChanged = () => setFieldGuideRevision((r) => r + 1);
    const onStageCurationsChanged = () => setStageCurations(getCachedStageCurations());
    const onDispatchesChanged = () => setPublishedDispatches(getCachedEditorialDispatches());
    window.addEventListener('mimi:foundational-overrides-changed', onFieldGuideChanged);
    window.addEventListener('mimi:field-guide-promotions-changed', onFieldGuideChanged);
    window.addEventListener(STAGE_CURATIONS_CHANGED_EVENT, onStageCurationsChanged);
    window.addEventListener(EDITORIAL_DISPATCHES_CHANGED_EVENT, onDispatchesChanged);
    Promise.all([
      fetchFoundationalOverridesFromCloud().catch(() => {}),
      fetchFieldGuidePromotionsFromCloud().catch(() => {}),
      fetchStageCurationsFromCloud().then(setStageCurations).catch(() => {}),
      fetchEditorialDispatchesFromCloud(false).then(setPublishedDispatches).catch(() => {}),
    ]).then(() => setFieldGuideRevision((r) => r + 1));
    return () => {
      window.removeEventListener('mimi:foundational-overrides-changed', onFieldGuideChanged);
      window.removeEventListener('mimi:field-guide-promotions-changed', onFieldGuideChanged);
      window.removeEventListener(STAGE_CURATIONS_CHANGED_EVENT, onStageCurationsChanged);
      window.removeEventListener(EDITORIAL_DISPATCHES_CHANGED_EVENT, onDispatchesChanged);
    };
  }, []);

  const allDisciplines = useMemo(() => {
    const set = new Set<string>();
    fieldGuide.editions.forEach((ed) => {
      (ed.disciplines || []).forEach((d) => set.add(d));
    });
    return ['all', ...Array.from(set)];
  }, [fieldGuide.editions]);

  const filteredFoundationalEditions = useMemo(() => {
    if (disciplineFilter === 'all') return fieldGuide.editions;
    return fieldGuide.editions.filter((ed) =>
      (ed.disciplines || []).some((d) => d.toLowerCase() === disciplineFilter.toLowerCase())
    );
  }, [fieldGuide.editions, disciplineFilter]);

  const featuredFoundational = useMemo(() => {
    return (
      filteredFoundationalEditions.find((e) => e.id === fieldGuide.collection.featuredEditionId) ||
      filteredFoundationalEditions[0] ||
      null
    );
  }, [filteredFoundationalEditions, fieldGuide.collection.featuredEditionId]);

  const secondaryFoundational = useMemo(() => {
    if (!featuredFoundational) return [];
    return filteredFoundationalEditions.filter((e) => e.id !== featuredFoundational.id);
  }, [filteredFoundationalEditions, featuredFoundational]);

  const openCanonicalOrStudio = (edition: ZineMetadata) => {
    const slug = buildZineSlug(edition.title, edition.id, edition.slug);
    if (onOpenCanonicalReader) {
      onOpenCanonicalReader(slug);
    } else {
      onSelectZine(edition);
    }
  };

  const handleCopyEditionUrl = (edition: ZineMetadata) => {
    const url = buildCanonicalZineUrl(edition);
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedSlugNotice(edition.id);
    setTimeout(() => setCopiedSlugNotice(null), 2000);
  };

  const openOverrideEditor = (edition: ZineMetadata) => {
    if (!canEditFoundational) return;
    setEditingEdition(edition);
    setOverrideForm({
      title: edition.title || '',
      subtitle: edition.subtitle || '',
      abstract: edition.abstract || '',
      conceptualThesis: edition.conceptualThesis || '',
      authorCredit: edition.authorCredit || '',
      oracular_mirror: edition.content?.oracular_mirror || '',
      coverImageUrl: edition.coverImageUrl || edition.content?.coverMediaUrl || '',
    });
  };

  const handleSaveOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditFoundational || !editingEdition) return;
    setIsSavingOverride(true);
    try {
      const record: FoundationalOverrideRecord = {
        editionId: editingEdition.id,
        curatorUid: uid,
        title: overrideForm.title.trim() || editingEdition.title,
        subtitle: overrideForm.subtitle.trim(),
        abstract: overrideForm.abstract.trim(),
        conceptualThesis: overrideForm.conceptualThesis.trim(),
        authorCredit: overrideForm.authorCredit.trim(),
        oracular_mirror: overrideForm.oracular_mirror.trim(),
        coverImageUrl: overrideForm.coverImageUrl.trim(),
        updatedAt: Date.now(),
      };
      await saveFoundationalOverrideToCloud(record);
      setFieldGuideRevision((r) => r + 1);
      setEditingEdition(null);
    } finally {
      setIsSavingOverride(false);
    }
  };

  const handleResetOverride = (editionId: string) => {
    if (!canEditFoundational) return;
    resetFoundationalOverride(editionId);
    setFieldGuideRevision((r) => r + 1);
    setEditingEdition(null);
  };

  const openPromoteModal = (zine: ZineMetadata) => {
    if (!canEditFoundational) return;
    const existingPromo = fieldGuide.promotionsById?.[zine.id];
    setPromotionError(null);
    setPromotingTargetZine(zine);
    setPromotionForm({
      curatorialNote: existingPromo?.curatorialNote || zine.conceptualThesis || '',
      disciplinesText: (
        existingPromo?.disciplines ||
        zine.disciplines ||
        [zine.tone || 'Editorial Monograph']
      ).join(', '),
      featured: Boolean(existingPromo?.featured),
    });
  };

  const handleConfirmPromoteToFieldGuide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditFoundational || !promotingTargetZine) return;
    setIsSavingPromotion(true);
    setPromotionError(null);
    try {
      const disciplines = promotionForm.disciplinesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 6);
      await promoteEditionToFieldGuideInCloud(promotingTargetZine, {
        curatorialNote: promotionForm.curatorialNote.trim(),
        disciplines: disciplines.length > 0 ? disciplines : [promotingTargetZine.tone || 'Editorial Monograph'],
        featured: promotionForm.featured,
        curatorHandle: handle,
      });
      setFieldGuideRevision((r) => r + 1);
      showNotice(`Promoted “${promotingTargetZine.title}” to the Field Guide.`);
      setPromotingTargetZine(null);
    } catch (err: any) {
      setPromotionError(
        err?.message || 'Unable to promote edition. Verify your admin role is active.'
      );
    } finally {
      setIsSavingPromotion(false);
    }
  };

  const handleRemoveFromFieldGuide = async (editionId: string, title?: string) => {
    if (!canEditFoundational) return;
    setIsSavingPromotion(true);
    setPromotionError(null);
    try {
      await removeEditionFromFieldGuideInCloud(editionId);
      setFieldGuideRevision((r) => r + 1);
      showNotice(`Removed “${title || editionId}” from the Field Guide.`);
      setPromotingTargetZine(null);
    } catch (err: any) {
      setPromotionError(
        err?.message || 'Unable to remove promotion. Verify your admin role is active.'
      );
    } finally {
      setIsSavingPromotion(false);
    }
  };

  const handleToggleStageSpotlight = async (zine: ZineMetadata) => {
    if (!canEditFoundational) return;
    const current = stageCurations[zine.id]?.action || null;
    try {
      if (current === 'spotlight') {
        await clearStageCurationInCloud(zine.id);
        setStageCurations(getCachedStageCurations());
        showNotice(`Unpinned “${zine.title}” from Stage Spotlight.`);
      } else {
        await setStageCurationInCloud({
          editionId: zine.id,
          action: 'spotlight',
          reason: 'Pinned to Stage Tier 01 Spotlight',
          curatorHandle: handle,
        });
        setStageCurations(getCachedStageCurations());
        showNotice(`Pinned “${zine.title}” to Stage Spotlight.`);
      }
    } catch (err: any) {
      showNotice(err?.message || 'Could not update Stage Spotlight.');
    }
  };

  const handleToggleStageHidden = async (zine: ZineMetadata) => {
    if (!canEditFoundational) return;
    const current = stageCurations[zine.id]?.action || null;
    try {
      if (current === 'hidden') {
        await clearStageCurationInCloud(zine.id);
        setStageCurations(getCachedStageCurations());
        showNotice(`Restored “${zine.title}” to the public Stage.`);
      } else {
        await setStageCurationInCloud({
          editionId: zine.id,
          action: 'hidden',
          reason: 'Unlisted from public Stage by curator',
          curatorHandle: handle,
        });
        setStageCurations(getCachedStageCurations());
        showNotice(`Hidden “${zine.title}” from the public Stage (author copy kept).`);
      }
    } catch (err: any) {
      showNotice(err?.message || 'Could not update Stage visibility.');
    }
  };

  const handleInspectFieldGuideEdition = async (edition: ZineMetadata) => {
    if (edition.content?.pages && edition.content.pages.length > 0) {
      onSelectZine(edition);
      return;
    }
    const hydrated = await fetchPublicZineBySlugOrIdFromCloud(edition.id).catch(() => null);
    onSelectZine(hydrated || edition);
  };

  const handleOverrideCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setOverrideForm((prev) => ({ ...prev, coverImageUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  // Load community zines + live Firestore Proscenium & Searchable Unlisted subscriptions
  useEffect(() => {
    let isMounted = true;
    const loadCommunity = async () => {
      setIsLoadingZines(true);
      try {
        const list = await fetchCommunityZines(60);
        if (!isMounted) return;
        setCommunityZines(list);
      } catch (err) {
        console.warn('Proscenium community fetch fallback:', err);
        if (isMounted) {
          setStageSyncError('Could not load the latest Proscenium editions. Try refreshing.');
        }
      } finally {
        if (isMounted) setIsLoadingZines(false);
      }
    };
    void loadCommunity();

    const unsubPublic = subscribeToPublicProsceniumEditions(
      (liveEditions) => {
        if (!isMounted) return;
        setLiveCloudPublicZines(liveEditions);
        setStageSyncError(null);
        setIsLoadingZines(false);
      },
      () => {
        if (!isMounted) return;
        setStageSyncError('Live Proscenium sync paused — showing last loaded editions.');
      },
      60
    );

    return () => {
      isMounted = false;
      unsubPublic();
    };
  }, [fieldGuideRevision]);

  const showNotice = (text: string, tone: 'ok' | 'err' = 'ok') => {
    setRequestSentNotice({ tone, text });
    setTimeout(() => {
      setRequestSentNotice((prev) => (prev?.text === text ? null : prev));
    }, 4200);
  };

  // Sync authenticated curator's PII-free discovery card to /public_curators/{uid}
  useEffect(() => {
    if (!cloudSocialActive) return;
    const myPublicZines = communityZines.filter(
      (z) => z.userId === uid && z.isPublic !== false && z.edition !== 'foundational'
    );
    const featured = myPublicZines[0];
    void syncMyPublicCuratorProfile({
      uid,
      handle,
      displayName: profile?.displayName || `@${handle}`,
      bio: profile?.coreNeed || '',
      avatarUrl: profile?.avatarUrl || '',
      paletteName: profile?.tasteProfile?.primary_palette?.[0] || '',
      discoverable: isDiscoverable,
      publicZineCount: myPublicZines.length,
      featuredZineTitle: featured?.title || '',
      featuredZineCoverUrl: resolveZineCoverUrl(featured) || '',
    });
  }, [
    cloudSocialActive,
    uid,
    handle,
    profile?.displayName,
    profile?.coreNeed,
    profile?.avatarUrl,
    profile?.tasteProfile?.primary_palette,
    isDiscoverable,
    communityZines,
  ]);

  // Live Firestore subscriptions for signed-in verified accounts; local read-only fallback for guests
  useEffect(() => {
    const refreshLocal = () => {
      setMyPublications(getCirculatedPublications());
      if (!cloudSocialActive) {
        setFriends(getFriendsList(uid));
        setFriendRequests(getFriendRequests(uid));
        const localBlocked = getBlockedUsers(uid);
        setBlockedUids(localBlocked);
        setBlockedRecords(
          localBlocked.map((bUid) => ({
            blockerUid: uid,
            blockedUid: bUid,
            blockedHandle: bUid,
            createdAtMs: Date.now(),
          }))
        );
        setFriendDigests(getFriendDigests(uid));
        setFollows(getLocalFollows(uid));
        setDirectShares([]);
      }
    };
    const handleProsceniumUpdated = () => {
      refreshLocal();
      setFieldGuideRevision((r) => r + 1);
    };
    refreshLocal();
    window.addEventListener('mimi:proscenium-updated', handleProsceniumUpdated);

    if (!cloudSocialActive) {
      return () => {
        window.removeEventListener('mimi:proscenium-updated', handleProsceniumUpdated);
      };
    }

    const unsubs = [
      subscribeToDiscoverableCurators(setCloudCurators),
      subscribeToMyFollows(uid, setFollows),
      subscribeToMyFriendships(uid, setFriends),
      subscribeToMyFriendRequests(uid, setFriendRequests),
      subscribeToMyBlocks(uid, (records) => {
        setBlockedRecords(records);
        setBlockedUids(records.map((r) => r.blockedUid));
      }),
      subscribeToSocialDigests(uid, setFriendDigests),
      subscribeToDirectShares(uid, setDirectShares),
    ];

    return () => {
      window.removeEventListener('mimi:proscenium-updated', handleProsceniumUpdated);
      unsubs.forEach((u) => u());
    };
  }, [uid, cloudSocialActive]);

  const followedUidSet = useMemo(() => new Set(follows.map((f) => f.targetUid)), [follows]);
  const followedHandleSet = useMemo(
    () => new Set(follows.map((f) => f.targetHandle.toLowerCase())),
    [follows]
  );
  const blockedUidSet = useMemo(() => new Set(blockedUids), [blockedUids]);
  const friendUidSet = useMemo(() => new Set(friends.map((f) => f.uid)), [friends]);

  const discoverableCurators = useMemo(
    () =>
      buildDiscoverableCuratorCollections({
        cloudCurators,
        communityZines,
        viewerUid: uid,
        blockedUids: blockedUidSet,
      }),
    [cloudCurators, communityZines, uid, blockedUidSet]
  );

  const unreadDirectSharesCount = useMemo(
    () => directShares.filter((s) => s.recipientUid === uid && !s.read).length,
    [directShares, uid]
  );

  const handleToggleFollow = async (target: {
    uid: string;
    handle: string;
    displayName: string;
    avatarUrl?: string;
  }) => {
    if (!target.uid || target.uid === uid) return;
    const isCurrentlyFollowing = followedUidSet.has(target.uid);
    try {
      if (isCurrentlyFollowing) {
        await unfollowCuratorCollection(uid, target.uid);
        if (!cloudSocialActive) {
          setFollows((prev) => prev.filter((f) => f.targetUid !== target.uid));
        }
        showNotice(`Unfollowed @${target.handle}’s collection`);
      } else {
        const created = await followCuratorCollection(uid, target);
        if (!cloudSocialActive) {
          setFollows((prev) => [created, ...prev.filter((f) => f.targetUid !== target.uid)]);
        }
        showNotice(`Following @${target.handle}’s zine collection`);
      }
    } catch (err: any) {
      showNotice(err?.message || 'Unable to update follow state.', 'err');
    }
  };

  const handleLookupHandleInSearch = async (rawHandle: string) => {
    const clean = rawHandle.trim().replace(/^@+/, '');
    if (!clean) {
      setLookedUpCurator(null);
      return;
    }
    setIsLookingUpHandle(true);
    try {
      const res = await lookupCuratorByHandle(clean, communityZines);
      setLookedUpCurator(res);
      if (!res.found) {
        showNotice(res.error || `No Mimi curator found for @${clean}.`, 'err');
      }
    } finally {
      setIsLookingUpHandle(false);
    }
  };

  const dispatchFriendRequestToHandle = async (
    rawTargetHandle: string,
    explicitTarget?: { uid?: string; displayName?: string }
  ) => {
    const cleanHandle = rawTargetHandle.trim().replace(/^@+/, '');
    if (!cleanHandle) return;

    if (!cloudSocialActive) {
      showNotice(
        'Sign in with a verified account to send real cross-account friend invites.',
        'err'
      );
      return;
    }

    setIsLookingUpHandle(true);
    try {
      const res = await sendCloudFriendRequest({
        fromUid: uid,
        fromHandle: handle,
        fromDisplayName: profile?.displayName || `@${handle}`,
        fromAvatarUrl: profile?.avatarUrl || '',
        targetHandle: cleanHandle,
        targetUid: explicitTarget?.uid,
        targetDisplayName: explicitTarget?.displayName,
        communityZines,
      });
      if (res.ok) {
        showNotice(`Connection invite sent to @${res.request?.toHandle || cleanHandle}`);
        setNewFriendHandle('');
      } else {
        showNotice(res.error || `Could not invite @${cleanHandle}.`, 'err');
      }
    } catch (err: any) {
      showNotice(err?.message || 'Friend request failed.', 'err');
    } finally {
      setIsLookingUpHandle(false);
    }
  };

  // Friend actions
  const handleSendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    await dispatchFriendRequestToHandle(newFriendHandle);
  };

  const handleRespondRequest = async (reqId: string, action: 'accepted' | 'declined') => {
    if (!cloudSocialActive) {
      respondToFriendRequest(uid, reqId, action);
      setFriendRequests(getFriendRequests(uid));
      setFriends(getFriendsList(uid));
      return;
    }
    const targetReq = friendRequests.find((r) => r.id === reqId);
    if (!targetReq) return;
    try {
      if (action === 'accepted') {
        await acceptCloudFriendRequest({
          acceptorUid: uid,
          acceptorHandle: handle,
          acceptorDisplayName: profile?.displayName || `@${handle}`,
          acceptorAvatarUrl: profile?.avatarUrl || '',
          request: targetReq,
        });
        showNotice(`Connected with @${targetReq.fromHandle} — friends-only circulation unlocked.`);
      } else {
        await declineCloudFriendRequest(reqId);
        showNotice(`Declined invite from @${targetReq.fromHandle}.`);
      }
    } catch (err: any) {
      showNotice(err?.message || 'Could not update friend request.', 'err');
    }
  };

  const handleCancelOutgoingRequest = async (reqId: string, toHandle: string) => {
    if (!cloudSocialActive) return;
    try {
      await cancelCloudFriendRequest(reqId);
      showNotice(`Cancelled outgoing invite to @${toHandle}.`);
    } catch (err: any) {
      showNotice(err?.message || 'Could not cancel request.', 'err');
    }
  };

  const handleUnfriend = async (targetUid: string, targetHandle: string) => {
    if (!cloudSocialActive) {
      toggleBlockUser(uid, targetUid);
      setFriends(getFriendsList(uid));
      return;
    }
    try {
      await removeCloudFriend(uid, targetUid);
      showNotice(`Removed @${targetHandle} from connected friends.`);
    } catch (err: any) {
      showNotice(err?.message || 'Could not remove friend.', 'err');
    }
  };

  const handleToggleBlock = async (targetUid: string, targetHandle = '') => {
    if (!cloudSocialActive) {
      toggleBlockUser(uid, targetUid);
      setFriends(getFriendsList(uid));
      setBlockedUids(getBlockedUsers(uid));
      setFriendDigests(getFriendDigests(uid));
      return;
    }
    try {
      if (blockedUidSet.has(targetUid)) {
        await unblockCloudCurator(uid, targetUid);
        showNotice(`Unblocked @${targetHandle || targetUid}.`);
      } else {
        await blockCloudCurator(uid, targetUid, targetHandle);
        showNotice(`Blocked @${targetHandle || targetUid} and severed shared access.`);
      }
    } catch (err: any) {
      showNotice(err?.message || 'Could not update block status.', 'err');
    }
  };

  const handleLikeDigest = async (digestId: string) => {
    if (cloudSocialActive) {
      const ok = await recordCloudDigestResonance(digestId, uid);
      if (ok) showNotice('Resonance logged.');
      return;
    }
    likeFriendDigest(digestId);
    setFriendDigests(getFriendDigests(uid));
  };

  const openShareModalForZine = (zine: ZineMetadata) => {
    const isPublic =
      isFoundationalPublicEdition(zine) || zine.isPublic === true || zine.visibility === 'public';
    setDirectShareEmbedZine(isPublic ? zine : null);
    setDirectShareTarget({
      kind: 'zine',
      id: zine.id,
      title: zine.title || 'Untitled Monograph',
      summary: zine.abstract || zine.content?.oracular_mirror || '',
      coverUrl: resolveZineCoverUrl(zine) || '',
      shareUrl: isPublic ? buildCanonicalZineUrl(zine) : '',
      audience: isPublic ? 'proscenium' : 'clique',
      canEmbed: isPublic,
    });
  };

  const openShareModalForCirculation = (entry: UnifiedCirculationEntry) => {
    if (entry.sourceZine) {
      openShareModalForZine(entry.sourceZine);
      return;
    }
    setDirectShareEmbedZine(null);
    setDirectShareTarget({
      kind: entry.kind === 'digest' ? 'digest' : 'zine',
      id: entry.sourceDigest?.id || entry.sourcePublication?.sourceZineId || entry.id,
      title: entry.title,
      summary: entry.summary,
      coverUrl: entry.coverUrl || '',
      shareUrl: entry.shareUrl,
      audience: entry.audience === 'private' ? 'clique' : entry.audience,
      canEmbed: false,
    });
  };

  // Convert a circulated snapshot to ZineMetadata for viewing
  const handleOpenCirculated = (pub: CirculatedPublicationSnapshot) => {
    const meta: ZineMetadata = {
      id: pub.sourceZineId,
      userId: pub.authorUid || 'anon',
      title: pub.title,
      tone: 'Editorial',
      userHandle: pub.authorHandle,
      coverImageUrl: resolveZineCoverUrl({ content: pub.contentSnapshot }) || undefined,
      content: pub.contentSnapshot,
      timestamp: pub.publishedAt,
      likes: 0,
      isPublic: pub.audience === 'proscenium',
      publicationStatus: pub.publicationStatus,
      audiencePermission: pub.audience,
    };
    onSelectZine(meta);
  };

  const handleOpenCirculationEntry = async (entry: UnifiedCirculationEntry) => {
    if (entry.sourceDirectShare) {
      if (!entry.sourceDirectShare.read && entry.sourceDirectShare.recipientUid === uid) {
        void markDirectShareRead(entry.sourceDirectShare.id).catch(() => {});
      }
      if (entry.sourceDirectShare.targetKind === 'digest') {
        const loaded = await fetchFriendDigestById(entry.sourceDirectShare.targetId);
        if (loaded) {
          setFriendDigests((prev) => [loaded, ...prev.filter((d) => d.id !== loaded.id)]);
          setExpandedDigestIds((prev) => ({ ...prev, [`digest:${loaded.id}`]: true }));
        }
      } else {
        const matchedZine = communityZines.find((z) => z.id === entry.sourceDirectShare!.targetId);
        if (matchedZine) {
          onSelectZine(matchedZine);
          return;
        }
        if (entry.sourceDirectShare.shareUrl && onOpenCanonicalReader) {
          const slugMatch = entry.sourceDirectShare.shareUrl.split('/z/')[1];
          if (slugMatch) {
            onOpenCanonicalReader(slugMatch);
            return;
          }
        }
      }
    }
    if (entry.sourcePublication) {
      handleOpenCirculated(entry.sourcePublication);
      return;
    }
    if (entry.sourceZine) {
      onSelectZine(entry.sourceZine);
      return;
    }
    if (entry.sourceDigest) {
      setExpandedDigestIds((prev) => ({
        ...prev,
        [entry.id]: !prev[entry.id],
      }));
    }
  };

  const handleCopyCirculationLink = (entry: UnifiedCirculationEntry) => {
    navigator.clipboard?.writeText(entry.shareUrl).catch(() => {});
    setCopiedCirculationId(entry.id);
    setTimeout(() => setCopiedCirculationId(null), 2000);
  };

  // Merge live Firestore Proscenium snapshots on top of baseline/legacy community zines so edits & new pushes appear immediately
  const liveCommunityZines = useMemo(() => {
    const merged = new Map<string, ZineMetadata>();
    if (liveCloudPublicZines) {
      liveCloudPublicZines.forEach((z) => {
        if (z?.id) merged.set(z.id, z);
      });
    }
    communityZines.forEach((z) => {
      if (!z?.id) return;
      // If live snapshot already synced, skip stale cloud-shared copies that were revoked/taken down
      if (liveCloudPublicZines && (z as any).__cloudSharedRouteKey && !merged.has(z.id)) {
        return;
      }
      if (!merged.has(z.id)) {
        merged.set(z.id, z);
      }
    });
    return Array.from(merged.values()).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  }, [liveCloudPublicZines, communityZines]);

  // Ranked Stage discovery search (strictly published Public Proscenium editions only)
  const normalizedStageQuery = stageSearchQuery.trim().toLowerCase();

  const topDiscoveryTopics = useMemo(() => {
    const counts = new Map<string, number>();
    const pool = liveCommunityZines;
    for (const z of pool) {
      if (!z || blockedUidSet.has(z.userId)) continue;
      const storedKeywords = Array.isArray((z as any).__searchKeywords)
        ? ((z as any).__searchKeywords as string[])
        : [];
      const keywords =
        storedKeywords.length > 0 ? storedKeywords : extractDiscoveryKeywords(z, 10);
      const seenForZine = new Set<string>();
      for (const kw of keywords) {
        const clean = kw.trim().toLowerCase();
        if (!clean || clean.length < 3 || seenForZine.has(clean)) continue;
        seenForZine.add(clean);
        counts.set(clean, (counts.get(clean) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 8)
      .map(([topic]) => topic);
  }, [liveCommunityZines, blockedUidSet]);

  const filteredStageZines = useMemo(() => {
    const visible = liveCommunityZines.filter((z) => !blockedUidSet.has(z.userId));
    const scoped =
      stageFeedScope === 'following'
        ? visible.filter(
            (z) =>
              followedUidSet.has(z.userId) ||
              friendUidSet.has(z.userId) ||
              followedHandleSet.has((z.userHandle || '').toLowerCase())
          )
        : visible;
    const byTheme =
      stageFilter === 'all'
        ? scoped
        : scoped.filter((z) => {
            const matchTone = z.tone?.toLowerCase().includes(stageFilter.toLowerCase());
            const matchTitle = z.title?.toLowerCase().includes(stageFilter.toLowerCase());
            const matchTag = z.tags?.some((t) => t.toLowerCase().includes(stageFilter.toLowerCase()));
            return matchTone || matchTitle || matchTag;
          });
    const baseList = !normalizedStageQuery
      ? byTheme
      : byTheme
          .map((z) => ({
            zine: z,
            match: scoreZineDiscoveryMatch(
              z,
              normalizedStageQuery,
              Array.isArray((z as any).__searchKeywords) ? (z as any).__searchKeywords : undefined
            ),
          }))
          .filter((entry) => entry.match.score > 0)
          .sort(
            (a, b) =>
              b.match.score - a.match.score || (b.zine.timestamp || 0) - (a.zine.timestamp || 0)
          )
          .map((entry) => entry.zine);

    return applyStageCurations(baseList, stageCurations, canEditFoundational).ordered;
  }, [
    liveCommunityZines,
    stageFilter,
    stageFeedScope,
    normalizedStageQuery,
    blockedUidSet,
    followedUidSet,
    friendUidSet,
    followedHandleSet,
    stageCurations,
    canEditFoundational,
  ]);

  // Unlisted editions (/s/{token}) are strictly excluded from Proscenium and public discovery search.
  const matchedSearchableUnlistedEntries = useMemo(() => [] as Array<{ zine: ZineMetadata; match: ReturnType<typeof scoreZineDiscoveryMatch> }>, []);

  const matchedSearchableUnlistedZines = useMemo(
    () => [] as ZineMetadata[],
    []
  );

  const featuredZine =
    !normalizedStageQuery
      ? filteredStageZines[0] || (stageFeedScope === 'all' ? liveCommunityZines[0] : undefined)
      : undefined;
  const gridZines = normalizedStageQuery ? filteredStageZines : filteredStageZines.slice(1);

  const pendingIncomingRequests = useMemo(
    () => friendRequests.filter((r) => r.status === 'pending' && r.fromUid !== uid),
    [friendRequests, uid]
  );

  const pendingOutgoingRequests = useMemo(
    () => friendRequests.filter((r) => r.status === 'pending' && r.fromUid === uid),
    [friendRequests, uid]
  );

  // Unified friend-gated circulation directory, followed collections & direct shares
  const circulationFeed = useMemo(
    () =>
      buildAndFilterCirculationFeed({
        viewerUid: uid,
        viewerHandle: handle,
        viewerDisplayName: profile?.displayName,
        myPublications,
        communityZines,
        digests: friendDigests,
        friends,
        friendRequests,
        blockedUids,
        followedUids: follows.map((f) => f.targetUid),
        followedHandles: follows.map((f) => f.targetHandle),
        directShares,
        searchQuery: circulationQuery,
        scope: circulationScope,
      }),
    [
      uid,
      handle,
      profile?.displayName,
      myPublications,
      communityZines,
      friendDigests,
      friends,
      friendRequests,
      blockedUids,
      follows,
      directShares,
      circulationQuery,
      circulationScope,
    ]
  );

  const formatAudienceLabel = (aud: UnifiedCirculationEntry['audience']): string => {
    if (aud === 'clique') return 'Friends Only';
    if (aud === 'maison') return 'Maison Circle';
    if (aud === 'private') return 'Private Vault';
    return 'Public Stage';
  };

  return (
    <ChamberInterior chamber="clique" className="min-h-screen max-w-[1440px] mx-auto bg-nous-base text-nous-text px-4 sm:px-8 md:px-12 lg:px-14 py-6 sm:py-9 lg:py-12 space-y-8 lg:space-y-10 transition-colors duration-300">
      {/* Chamber Header */}
      <header className="border-b border-nous-border pb-6 flex flex-col md:flex-row md:items-end justify-between gap-6 relative overflow-hidden">
        <div className="space-y-2.5 min-w-0 flex-1">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.26em] text-[#0D7A53] dark:text-emerald-300">
            <span>CHAMBER 09 · INSTITUTION · THE PROSCENIUM</span>
          </div>

          <div className="flex items-center gap-4">
            {/* Understated Architectural Proscenium Arch SVG Motif */}
            <div className="shrink-0 w-12 h-14 sm:w-16 sm:h-18 flex items-center justify-center text-[#109E6C] opacity-80">
              <svg viewBox="0 0 64 72" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full stroke-current stroke-[1.5]">
                <path d="M6 66V28C6 14.7452 17.6421 4 32 4C46.3579 4 58 14.7452 58 28V66" strokeLinecap="round" />
                <path d="M14 66V30C14 20.0589 22.0589 12 32 12C41.9411 12 50 20.0589 50 30V66" strokeDasharray="3 3" opacity="0.6" strokeLinecap="round" />
                <line x1="2" y1="66" x2="62" y2="66" strokeWidth="2" strokeLinecap="round" />
                <circle cx="32" cy="4" r="2.5" fill="currentColor" stroke="none" />
              </svg>
            </div>

            <div>
              <h1 className="font-serif italic text-4xl sm:text-5xl md:text-6xl text-nous-text tracking-tight">
                The Proscenium
              </h1>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400 mt-0.5">
                pro·sce·ni·um /prəʊˈsiːnɪəm/ · noun
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-nous-surface border border-nous-border/80 max-w-2xl space-y-1">
            <p className="font-serif italic text-xs sm:text-sm text-nous-text leading-relaxed">
              “The architectural arch framing a stage—a threshold separating private rehearsal from public exhibition, where foundational editions and peer monographs enter permanent circulation.”
            </p>
          </div>
        </div>

        {/* Curatorial Role & Account Status */}
        <div className="rounded-2xl border border-nous-border/80 bg-nous-surface paper-card p-5 space-y-2 min-w-[260px] shadow-xs">
          <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-nous-subtle">
            <span>CURATORIAL ASSIGNMENT</span>
            <span className="text-[#0D7A53] dark:text-emerald-300 font-semibold">
              {myRole}
            </span>
          </div>
          <p className="font-serif italic text-xs text-nous-text">
            {myRole === 'Editor'
              ? 'Full editorial annotation and issue curation enabled.'
              : myRole === 'Witness'
              ? 'Resonance logging and archival observation active.'
              : 'Observing the seasonal exhibition in quietude.'}
          </p>
          <div className="pt-1 flex items-center justify-between gap-2 text-[9px] font-mono text-nous-subtle tabular-nums">
            <span>@{handle}</span>
            <span>
              {friends.length} FRIENDS · {follows.length} FOLLOWING
            </span>
          </div>
          {cloudSocialActive && (
            <div className="pt-2 border-t border-nous-border/60 flex items-center justify-between gap-2">
              <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                Collection Directory
              </span>
              <button
                type="button"
                data-testid="proscenium-discoverable-toggle"
                onClick={() => setIsDiscoverable((prev) => !prev)}
                className={`px-2 py-0.5 rounded-lg border font-mono text-[9px] uppercase tracking-wider transition-colors cursor-pointer ${
                  isDiscoverable
                    ? 'border-[#0D7A53]/50 bg-[#E6F7F0]/70 dark:bg-emerald-950/40 text-[#0D7A53] dark:text-emerald-300'
                    : 'border-nous-border text-nous-subtle'
                }`}
              >
                {isDiscoverable ? 'Discoverable' : 'Unlisted'}
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Navigation Sub-Tabs: Field Guide | The Stage | My Circulation */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-nous-border pb-4">
        <div role="tablist" aria-label="Proscenium Exhibition Views" className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'field-guide'}
            onClick={() => setActiveTab('field-guide')}
            className={`min-h-[44px] px-4 sm:px-5 py-2.5 rounded-xl font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.18em] flex items-center gap-2 transition-all border cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'field-guide'
                ? 'bg-[#109E6C] text-white border-[#109E6C] font-semibold shadow-sm'
                : 'bg-nous-surface text-nous-subtle border-nous-border hover:text-nous-text'
            }`}
          >
            <Compass size={13} />
            <span>00 · FIELD GUIDE</span>
            <span className="font-mono text-[9px] opacity-80 tabular-nums">({fieldGuide.editions.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'stage'}
            onClick={() => setActiveTab('stage')}
            className={`min-h-[44px] px-4 sm:px-5 py-2.5 rounded-xl font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.18em] flex items-center gap-2 transition-all border cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'stage'
                ? 'bg-[#109E6C] text-white border-[#109E6C] font-semibold shadow-sm'
                : 'bg-nous-surface text-nous-subtle border-nous-border hover:text-nous-text'
            }`}
          >
            <Globe size={13} />
            <span>01 · THE STAGE</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'circulation'}
            onClick={() => setActiveTab('circulation')}
            className={`min-h-[44px] px-4 sm:px-5 py-2.5 rounded-xl font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.18em] flex items-center gap-2 transition-all border cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'circulation'
                ? 'bg-[#109E6C] text-white border-[#109E6C] font-semibold shadow-sm'
                : 'bg-nous-surface text-nous-subtle border-nous-border hover:text-nous-text'
            }`}
          >
            <Layers size={13} />
            <span>02 · MY CIRCULATION</span>
            <span className="font-mono text-[9px] opacity-80 tabular-nums">
              ({circulationFeed.counts.all})
            </span>
          </button>
        </div>

        {activeTab === 'circulation' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-expanded={isPeersDrawerOpen}
              onClick={() => setIsPeersDrawerOpen((prev) => !prev)}
              className={`min-h-[44px] px-4 py-2.5 rounded-xl font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isPeersDrawerOpen
                  ? 'bg-nous-text text-nous-base border-nous-text font-semibold'
                  : 'bg-nous-surface text-nous-text border-nous-border hover:border-nous-text'
              }`}
            >
              <Users size={13} />
              <span className="tabular-nums">
                Friends ({friends.length}
                {pendingIncomingRequests.length > 0
                  ? ` · ${pendingIncomingRequests.length} Invite`
                  : ''}
                )
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsComposerOpen(true)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-nous-text text-nous-base font-mono text-[10px] font-semibold uppercase tracking-widest flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus size={13} />
              <span>Compose Digest</span>
            </button>
          </div>
        )}
      </div>

      {/* Exhibition Provenance & Publication Access Scope Banner (Section 09) */}
      {(() => {
        const scope = describeProsceniumExhibitionScope(activeTab);
        return (
          <div
            data-testid="proscenium-scope-banner"
            className="rounded-2xl border border-nous-border/80 bg-nous-surface/90 px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
          >
            <div className="space-y-1 max-w-3xl">
              <span className="block font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
                {scope.hierarchyLabel}
              </span>
              <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                {scope.evidenceBoundary} {scope.accessBoundary}
              </p>
            </div>
            <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle shrink-0">
              Server-validated publication controls
            </span>
          </div>
        );
      })()}

      {/* My Recent Zines — Quick Publish to Public Proscenium */}
      <section
        data-testid="proscenium-my-recent-zines"
        className="rounded-2xl border border-nous-border bg-nous-surface/85 p-5 sm:p-6 space-y-4 shadow-xs"
      >
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-nous-border/70 pb-3.5">
          <div className="space-y-1">
            <span className="block font-mono text-[10px] uppercase tracking-[0.22em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
              My Recent Zines · Creator Desk
            </span>
            <h2 className="font-serif italic text-xl sm:text-2xl text-nous-text">
              Quick-publish your latest editions to the Proscenium
            </h2>
          </div>
          <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle tabular-nums">
            {loadingMyRecentZines
              ? 'Loading editions…'
              : `${myRecentZines.length} Recent ${myRecentZines.length === 1 ? 'Issue' : 'Issues'}`}
          </span>
        </div>

        {quickPublishFeedback && (
          <div
            role={quickPublishFeedback.tone === 'err' ? 'alert' : 'status'}
            data-testid="proscenium-quick-publish-feedback"
            className={`rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs ${
              quickPublishFeedback.tone === 'ok'
                ? 'border-[#109E6C]/45 bg-[#E6F7F0]/75 dark:bg-emerald-950/35 text-[#0D7A53] dark:text-emerald-200'
                : 'border-rose-300 dark:border-rose-500/40 bg-rose-50/90 dark:bg-rose-950/35 text-rose-800 dark:text-rose-200'
            }`}
          >
            <span className="font-sans leading-relaxed">{quickPublishFeedback.message}</span>
            <div className="flex items-center gap-2 shrink-0">
              {quickPublishFeedback.publicUrl && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(quickPublishFeedback.publicUrl!).catch(() => {});
                  }}
                  className="px-2.5 py-1 rounded-lg border border-current/30 font-mono text-[9.5px] uppercase tracking-wider hover:bg-white/40 cursor-pointer"
                >
                  Copy URL
                </button>
              )}
              {quickPublishFeedback.slug && onOpenCanonicalReader && (
                <button
                  type="button"
                  onClick={() => onOpenCanonicalReader(quickPublishFeedback.slug!)}
                  className="px-2.5 py-1 rounded-lg bg-[#109E6C] text-white font-mono text-[9.5px] uppercase tracking-wider cursor-pointer"
                >
                  Open Public Page
                </button>
              )}
              <button
                type="button"
                onClick={() => setQuickPublishFeedback(null)}
                aria-label="Dismiss publication notice"
                className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X size={13} />
              </button>
            </div>
          </div>
        )}

        {loadingMyRecentZines ? (
          <div className="py-8 flex items-center justify-center gap-2 text-xs font-mono uppercase tracking-wider text-nous-subtle">
            <Loader2 size={14} className="animate-spin" />
            <span>Gathering your recent zines…</span>
          </div>
        ) : myRecentZines.length === 0 ? (
          <p className="font-serif italic text-sm text-nous-subtle py-2">
            Compose an edition in the Studio and it will appear here ready for 1-click public circulation.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {myRecentZines.map((zine) => {
              const isPublicNow =
                zine.visibility === 'public' ||
                (zine.isPublic && zine.visibility !== 'unlisted' && zine.visibility !== 'private');
              const isUnlistedNow = zine.visibility === 'unlisted';
              const isPublishingThis = quickPublishingId === zine.id;
              const coverThumb = resolveZineCoverUrl(zine) || null;
              const coverSvg = createEditorialSvgDataUri(zine.title || 'Untitled', zine.tone || 'Editorial');
              const directCoverFallback = coverThumb ? getDirectFallbackMediaUrl(coverThumb) : '';
              const zineSlug = buildZineSlug(zine.title, zine.id, zine.slug);

              return (
                <article
                  key={zine.id}
                  data-testid={`proscenium-recent-zine-${zine.id}`}
                  className="rounded-xl border border-nous-border bg-nous-base/75 p-3.5 flex items-center gap-3.5 min-w-0 hover:border-nous-text/30 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectZine(zine)}
                    className="w-14 h-18 rounded-lg overflow-hidden border border-nous-border/70 bg-nous-surface shrink-0 cursor-pointer"
                    title={`Open "${zine.title}"`}
                  >
                    <img
                      src={
                        coverThumb
                          ? resolveCdnMediaUrl(coverThumb, { width: 160, quality: 78 }) || coverThumb
                          : coverSvg
                      }
                      alt={zine.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (
                          directCoverFallback &&
                          img.dataset.cdnFallbackApplied !== '1' &&
                          img.src !== directCoverFallback
                        ) {
                          img.dataset.cdnFallbackApplied = '1';
                          img.src = directCoverFallback;
                          return;
                        }
                        if (img.dataset.svgFallbackApplied !== '1' && img.src !== coverSvg) {
                          img.dataset.svgFallbackApplied = '1';
                          img.src = coverSvg;
                        }
                      }}
                      className="w-full h-full object-cover"
                    />
                  </button>

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-md font-mono text-[8.5px] uppercase tracking-[0.14em] font-semibold ${
                            isPublicNow
                              ? 'bg-[#E6F7F0] dark:bg-emerald-950/50 text-[#0D7A53] dark:text-emerald-300'
                              : isUnlistedNow
                              ? 'bg-amber-100/80 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                              : 'bg-nous-surface text-nous-subtle border border-nous-border/70'
                          }`}
                        >
                          {isPublicNow ? 'Public' : isUnlistedNow ? 'Unlisted' : 'Private'}
                        </span>
                        <span className="font-mono text-[9px] text-nous-subtle tabular-nums shrink-0">
                          {zine.timestamp
                            ? new Date(zine.timestamp).toLocaleDateString(undefined, {
                                month: 'short',
                                day: 'numeric',
                              })
                            : 'Recent'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectZine(zine)}
                        className="block w-full text-left font-serif italic text-base text-nous-text hover:text-[#0D7A53] truncate cursor-pointer"
                        title={zine.title}
                      >
                        {zine.title || 'Untitled Edition'}
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {isPublicNow ? (
                        <>
                          <button
                            type="button"
                            onClick={() => openCanonicalOrStudio(zine)}
                            className="px-2.5 py-1 rounded-lg border border-[#109E6C]/45 bg-[#E6F7F0]/70 dark:bg-emerald-950/35 text-[#0D7A53] dark:text-emerald-300 font-mono text-[9px] font-semibold uppercase tracking-wider inline-flex items-center gap-1 hover:bg-[#E6F7F0] transition-colors cursor-pointer"
                          >
                            <ExternalLink size={10} />
                            <span>View Public</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyEditionUrl({ ...zine, slug: zineSlug })}
                            className="px-2.5 py-1 rounded-lg border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text font-mono text-[9px] uppercase tracking-wider inline-flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            {copiedSlugNotice === zine.id ? <Check size={10} /> : <Share2 size={10} />}
                            <span>{copiedSlugNotice === zine.id ? 'Copied' : 'Copy Link'}</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          data-testid={`quick-publish-public-${zine.id}`}
                          onClick={() => void handleQuickPublishToPublic(zine)}
                          disabled={Boolean(quickPublishingId) || Boolean(makingPrivateZineId)}
                          className="px-2.5 py-1 rounded-lg bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[9px] font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {isPublishingThis ? (
                            <Loader2 size={10} className="animate-spin" />
                          ) : (
                            <Globe size={10} />
                          )}
                          <span>{isPublishingThis ? 'Publishing…' : 'Publish to Public'}</span>
                        </button>
                      )}
                      {(isPublicNow || isUnlistedNow) && (
                        confirmingShelfPrivateId === zine.id ? (
                          <>
                            <button
                              type="button"
                              data-testid={`quick-confirm-private-${zine.id}`}
                              disabled={makingPrivateZineId === zine.id}
                              onClick={() => void handleMakeZinePrivate(zine)}
                              className="px-2.5 py-1 rounded-lg bg-[#6E1E24] hover:bg-[#85252c] text-white font-mono text-[9px] font-semibold uppercase tracking-wider inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-60"
                            >
                              {makingPrivateZineId === zine.id ? (
                                <Loader2 size={10} className="animate-spin" />
                              ) : (
                                <Lock size={10} />
                              )}
                              <span>{makingPrivateZineId === zine.id ? 'Removing…' : 'Confirm Private'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={makingPrivateZineId === zine.id}
                              onClick={() => setConfirmingShelfPrivateId(null)}
                              className="px-2 py-1 rounded-lg border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text font-mono text-[9px] uppercase tracking-wider transition-colors cursor-pointer"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            data-testid={`quick-make-private-${zine.id}`}
                            disabled={Boolean(makingPrivateZineId)}
                            onClick={() => setConfirmingShelfPrivateId(zine.id)}
                            className="px-2.5 py-1 rounded-lg border border-nous-border bg-nous-surface text-nous-subtle hover:border-[#6E1E24]/60 hover:text-[#6E1E24] dark:hover:text-rose-300 font-mono text-[9px] uppercase tracking-wider inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                            title="Remove from Proscenium and revoke external links"
                          >
                            <Lock size={10} />
                            <span>Make Private</span>
                          </button>
                        )
                      )}
                      <button
                        type="button"
                        onClick={() => onSelectZine(zine)}
                        className="px-2.5 py-1 rounded-lg border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text font-mono text-[9px] uppercase tracking-wider transition-colors cursor-pointer"
                      >
                        Open
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* =====================================================================
          TAB 0: FIELD GUIDE (Curated Foundational Editions & Authored Worlds)
          ===================================================================== */}
      {activeTab === 'field-guide' && (
        <section className="space-y-12" data-testid="proscenium-field-guide">
          <ProsceniumMintShelf />
          {/* Curated Collection Masthead */}
          <div className="border-b border-nous-border pb-8 grid lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-8 space-y-3">
              <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] uppercase tracking-[0.26em] text-[#0D7A53] dark:text-emerald-300">
                <span>CURATED ARCHIVE COLLECTION</span>
                <span className="text-nous-subtle">·</span>
                <span>PERMANENT EDITIONS</span>
              </div>
              <h2 className="font-serif italic text-3xl sm:text-5xl text-nous-text tracking-tight">
                {fieldGuide.collection.title} — {fieldGuide.collection.subtitle}
              </h2>
              <p className="font-serif text-base sm:text-lg text-nous-text/85 leading-relaxed max-w-3xl">
                {fieldGuide.collection.curatorialStatement}
              </p>
            </div>

            <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col items-start lg:items-end justify-end gap-2">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-subtle">
                FILTER BY PRACTICE DISCIPLINE
              </span>
              <div className="flex flex-wrap gap-1.5 justify-start lg:justify-end">
                {allDisciplines.map((disc) => (
                  <button
                    key={disc}
                    type="button"
                    onClick={() => setDisciplineFilter(disc)}
                    className={`px-3 py-1 rounded-lg font-mono text-[9.5px] uppercase tracking-wider border transition-colors cursor-pointer ${
                      disciplineFilter === disc
                        ? 'bg-nous-text text-nous-base border-nous-text font-semibold shadow-2xs'
                        : 'bg-nous-surface text-nous-subtle border-nous-border/80 hover:text-nous-text'
                    }`}
                  >
                    {disc}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Tier 1: Flagship Foundational Edition */}
          {featuredFoundational && (
            <article className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card shadow-md overflow-hidden grid lg:grid-cols-12">
              <div className="lg:col-span-5 relative bg-[#121214] min-h-[340px] lg:min-h-[480px] overflow-hidden">
                {(() => {
                  const rawCover = resolveZineCoverUrl(featuredFoundational);
                  const fallbackSvg = createEditorialSvgDataUri(
                    featuredFoundational.title,
                    featuredFoundational.tone || 'Foundational'
                  );
                  const coverToUse = rawCover || fallbackSvg;
                  const directFallback = rawCover ? getDirectFallbackMediaUrl(rawCover) : '';
                  const hasMotion = Boolean(
                    featuredFoundational.mediaBindings?.livingCoverEnabled !== false &&
                      isMotionVideoUrl(featuredFoundational.mediaBindings?.trailerOrAudioUrl)
                  );
                  return hasMotion ? (
                    <LivingMotionCover
                      videoUrl={featuredFoundational.mediaBindings?.trailerOrAudioUrl}
                      posterUrl={coverToUse}
                      alt={featuredFoundational.title}
                      enabled={true}
                      imgClassName="w-full h-full object-cover object-center"
                    />
                  ) : (
                    <img
                      src={resolveCdnMediaUrl(coverToUse, { width: 960, quality: 82 }) || coverToUse}
                      alt={featuredFoundational.title}
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (
                          directFallback &&
                          img.dataset.cdnFallbackApplied !== '1' &&
                          img.src !== directFallback
                        ) {
                          img.dataset.cdnFallbackApplied = '1';
                          img.src = directFallback;
                          return;
                        }
                        if (img.dataset.svgFallbackApplied !== '1' && img.src !== fallbackSvg) {
                          img.dataset.svgFallbackApplied = '1';
                          img.src = fallbackSvg;
                        }
                      }}
                      className="w-full h-full object-cover object-center"
                    />
                  );
                })()}
                <div className="pointer-events-none absolute top-4 left-4 rounded-lg bg-black/80 text-white px-3 py-1 font-mono text-[9px] uppercase tracking-[0.24em]">
                  FLAGSHIP FOUNDATIONAL EDITION
                </div>
              </div>

              <div className="lg:col-span-7 p-6 sm:p-10 lg:p-12 flex flex-col justify-between space-y-7">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-nous-border pb-3 font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle">
                    <span>
                      {featuredFoundational.content?.tombstone?.accession_note || 'EDITION I · FOUNDATIONAL'}
                    </span>
                    <span className="text-[#0D7A53] dark:text-emerald-300 font-semibold">
                      {buildCanonicalZinePath(featuredFoundational)}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="font-serif italic text-3xl sm:text-5xl text-nous-text leading-tight">
                      {featuredFoundational.title}
                    </h3>
                    {featuredFoundational.subtitle && (
                      <p className="font-serif italic text-lg sm:text-xl text-nous-subtle">
                        {featuredFoundational.subtitle}
                      </p>
                    )}
                  </div>

                  <p className="font-sans text-sm sm:text-base text-nous-text/90 leading-relaxed">
                    {featuredFoundational.abstract}
                  </p>

                  {featuredFoundational.conceptualThesis && (
                    <blockquote className="rounded-2xl bg-nous-base/60 border border-nous-border/70 px-4 py-3 font-serif italic text-base text-nous-text/85">
                      “{featuredFoundational.conceptualThesis}”
                    </blockquote>
                  )}

                  {featuredFoundational.disciplines && featuredFoundational.disciplines.length > 0 && (
                    <div className="pt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
                      DISCIPLINES: {featuredFoundational.disciplines.join(' · ')}
                    </div>
                  )}
                </div>

                <div className="pt-5 border-t border-nous-border/80 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => openCanonicalOrStudio(featuredFoundational)}
                      className="px-5 py-2.5 rounded-xl bg-nous-text text-nous-base font-mono text-[10px] font-semibold uppercase tracking-[0.2em] hover:opacity-90 transition-opacity flex items-center gap-2 cursor-pointer shadow-xs"
                    >
                      <BookOpen size={13} />
                      <span>Read Monograph</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelectZine(featuredFoundational)}
                      className="px-4 py-2.5 rounded-xl border border-nous-border/80 bg-nous-base text-nous-text hover:border-nous-text font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      Open in Studio
                    </button>

                    {(featuredFoundational.externalLinks || []).map((link) => (
                      <a
                        key={link.url}
                        href={link.url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-4 py-2.5 rounded-xl border border-[#109E6C]/50 text-[#0D7A53] dark:text-emerald-300 hover:bg-[#109E6C]/10 font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 transition-colors"
                      >
                        <span>{link.label}</span>
                        <ExternalLink size={11} />
                      </a>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <QuickActionToolbar
                      itemId={`proscenium-issue-${featuredFoundational.id}`}
                      title={featuredFoundational.title}
                      shareUrl={buildCanonicalZineUrl(featuredFoundational)}
                      shareText={featuredFoundational.subtitle || featuredFoundational.abstract || undefined}
                      userId={user?.uid}
                      imageUrl={resolveZineCoverUrl(featuredFoundational) || undefined}
                      tags={['proscenium', 'foundational']}
                      compact
                      showCopyLink={false}
                      data-testid="proscenium-foundational-quick-actions"
                    />

                    <button
                      type="button"
                      data-testid="proscenium-foundational-comments-btn"
                      onClick={() => setCommentTargetZine(featuredFoundational)}
                      className="px-3 py-2 rounded-xl border border-nous-border/80 bg-nous-base text-nous-text hover:border-nous-text font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                      title="Open Reader Comments"
                    >
                      <MessageSquare size={12} />
                      <span>Comments</span>
                    </button>

                    <button
                      type="button"
                      data-testid="proscenium-foundational-embed-btn"
                      onClick={() => setEmbedTargetZine(featuredFoundational)}
                      className="px-3 py-2 rounded-xl border border-[#109E6C]/40 bg-[#E6F7F0]/60 dark:bg-emerald-950/30 text-[#0D7A53] dark:text-emerald-300 hover:border-[#109E6C] font-mono text-[9.5px] font-semibold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                      title="Embed Foundational Edition"
                    >
                      <Code2 size={12} />
                      <span>Embed</span>
                    </button>

                    {canEditFoundational && (
                      <button
                        type="button"
                        data-testid="foundational-edit-btn"
                        onClick={() => openOverrideEditor(featuredFoundational)}
                        className="px-3 py-2 rounded-xl border border-nous-border/80 bg-nous-base text-nous-subtle hover:text-nous-text font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                        title="Edit foundational edition metadata override (Curator only)"
                      >
                        <Edit3 size={12} />
                        <span>
                          {activeOverridesMap[featuredFoundational.id] ? 'Revised' : 'Edit'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </article>
          )}

          {/* Tier 2: Companion Foundational Works */}
          {secondaryFoundational.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-7 lg:gap-9">
              {secondaryFoundational.map((edition) => (
                <article
                  key={edition.id}
                  className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card shadow-xs hover:border-nous-text/45 transition-colors flex flex-col justify-between overflow-hidden"
                >
                  <div>
                    <div className="relative aspect-[16/10] bg-[#121214] overflow-hidden border-b border-nous-border/80">
                      {(() => {
                        const rawCover = resolveZineCoverUrl(edition);
                        const fallbackSvg = createEditorialSvgDataUri(
                          edition.title,
                          edition.tone || 'Foundational'
                        );
                        const coverToUse = rawCover || fallbackSvg;
                        const directFallback = rawCover ? getDirectFallbackMediaUrl(rawCover) : '';
                        const hasMotion = Boolean(
                          edition.mediaBindings?.livingCoverEnabled !== false &&
                            isMotionVideoUrl(edition.mediaBindings?.trailerOrAudioUrl)
                        );
                        return hasMotion ? (
                          <LivingMotionCover
                            videoUrl={edition.mediaBindings?.trailerOrAudioUrl}
                            posterUrl={coverToUse}
                            alt={edition.title}
                            enabled={true}
                            compact={true}
                            controlPosition="bottom-right"
                            imgClassName="w-full h-full object-cover object-center hover:scale-[1.02] transition-transform duration-500"
                          />
                        ) : (
                          <img
                            src={resolveCdnMediaUrl(coverToUse, { width: 640, quality: 80 }) || coverToUse}
                            alt={edition.title}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              const img = e.currentTarget;
                              if (
                                directFallback &&
                                img.dataset.cdnFallbackApplied !== '1' &&
                                img.src !== directFallback
                              ) {
                                img.dataset.cdnFallbackApplied = '1';
                                img.src = directFallback;
                                return;
                              }
                              if (img.dataset.svgFallbackApplied !== '1' && img.src !== fallbackSvg) {
                                img.dataset.svgFallbackApplied = '1';
                                img.src = fallbackSvg;
                              }
                            }}
                            className="w-full h-full object-cover object-center hover:scale-[1.02] transition-transform duration-500"
                          />
                        );
                      })()}
                      <div className="pointer-events-none absolute top-3 left-3 rounded-lg bg-black/80 text-white px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.2em]">
                        {edition.content?.tombstone?.accession_note || 'FOUNDATIONAL EDITION'}
                      </div>
                    </div>

                    <div className="p-6 sm:p-8 lg:p-9 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle border-b border-nous-border/70 pb-3">
                        <span>{edition.authorCredit || `@${edition.userHandle}`}</span>
                        <span className="text-[#0D7A53] dark:text-emerald-300">
                          {buildCanonicalZinePath(edition)}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <h3 className="font-serif italic text-3xl text-nous-text leading-snug">
                          {edition.title}
                        </h3>
                        {edition.subtitle && (
                          <p className="font-serif italic text-base text-nous-subtle">
                            {edition.subtitle}
                          </p>
                        )}
                      </div>

                      <p className="font-sans text-sm text-nous-text/90 leading-relaxed">
                        {edition.abstract}
                      </p>

                      {edition.conceptualThesis && (
                        <blockquote className="rounded-xl bg-nous-base/60 border border-nous-border/70 px-3.5 py-2.5 font-serif italic text-sm text-nous-text/80">
                          “{edition.conceptualThesis}”
                        </blockquote>
                      )}

                      {edition.disciplines && edition.disciplines.length > 0 && (
                        <div className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle pt-1">
                          {edition.disciplines.join(' · ')}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-6 sm:px-8 py-5 border-t border-nous-border/80 bg-nous-base/40 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openCanonicalOrStudio(edition)}
                        className="px-4 py-2 rounded-xl bg-nous-text text-nous-base font-mono text-[10px] font-semibold uppercase tracking-widest hover:opacity-90 transition-opacity flex items-center gap-1.5 cursor-pointer shadow-2xs"
                      >
                        <BookOpen size={12} />
                        <span>Read Edition</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleInspectFieldGuideEdition(edition)}
                        className="px-3.5 py-2 rounded-xl border border-nous-border/80 bg-nous-surface text-nous-text hover:border-nous-text font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer"
                      >
                        Studio
                      </button>

                      {(edition.externalLinks || []).map((link) => (
                        <a
                          key={link.url}
                          href={link.url}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3.5 py-2 rounded-xl border border-[#109E6C]/50 text-[#0D7A53] dark:text-emerald-300 hover:bg-[#109E6C]/10 font-mono text-[10px] uppercase tracking-wider flex items-center gap-1 transition-colors"
                        >
                          <span>{link.label}</span>
                          <ExternalLink size={11} />
                        </a>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <QuickActionToolbar
                        itemId={`proscenium-issue-${edition.id}`}
                        title={edition.title}
                        shareUrl={buildCanonicalZineUrl(edition)}
                        shareText={edition.subtitle || edition.abstract || undefined}
                        userId={user?.uid}
                        imageUrl={resolveZineCoverUrl(edition) || undefined}
                        tags={['proscenium', 'edition']}
                        compact
                        showCopyLink={false}
                        data-testid={`proscenium-edition-quick-actions-${edition.id}`}
                      />

                      <button
                        type="button"
                        data-testid="proscenium-secondary-comments-btn"
                        onClick={() => setCommentTargetZine(edition)}
                        className="px-2.5 py-1.5 rounded-xl border border-nous-border/80 bg-nous-surface text-nous-text hover:border-nous-text font-mono text-[9px] uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                        title="Open Reader Comments"
                      >
                        <MessageSquare size={11} />
                        <span>Comments</span>
                      </button>

                      <button
                        type="button"
                        data-testid="proscenium-secondary-embed-btn"
                        onClick={() => setEmbedTargetZine(edition)}
                        className="px-2.5 py-1.5 rounded-xl border border-[#109E6C]/40 bg-[#E6F7F0]/60 dark:bg-emerald-950/30 text-[#0D7A53] dark:text-emerald-300 hover:border-[#109E6C] font-mono text-[9px] font-semibold uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                        title="Embed Foundational Edition"
                      >
                        <Code2 size={11} />
                        <span>Embed</span>
                      </button>

                      {canEditFoundational && !promotedFieldGuideIdSet.has(edition.id) && (
                        <button
                          type="button"
                          data-testid="foundational-edit-btn"
                          onClick={() => openOverrideEditor(edition)}
                          className="px-2.5 py-1.5 rounded-xl border border-nous-border/80 bg-nous-surface text-nous-subtle hover:text-nous-text font-mono text-[9px] uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                          title="Edit foundational metadata override (Curator only)"
                        >
                          <Edit3 size={11} />
                          <span>{activeOverridesMap[edition.id] ? 'Revised' : 'Edit'}</span>
                        </button>
                      )}

                      {canEditFoundational && promotedFieldGuideIdSet.has(edition.id) && (
                        <button
                          type="button"
                          data-testid="field-guide-manage-promotion-btn"
                          onClick={() => openPromoteModal(edition)}
                          className="px-2.5 py-1.5 rounded-xl border border-[#109E6C]/50 bg-[#E6F7F0]/70 dark:bg-emerald-950/30 text-[#0D7A53] dark:text-emerald-300 hover:border-[#109E6C] font-mono text-[9px] uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                          title="Edit Field Guide curatorial note or remove promotion (Admin)"
                        >
                          <Award size={11} />
                          <span>Manage</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Reference Staple Architecture: The Velvet Gag */}
          {fieldGuide.stapleReference && (
            <section className="border-t border-nous-border pt-8 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-nous-subtle">
                <span>ESTABLISHED STAPLE REFERENCE WORK</span>
                <span>FOUNDATIONAL MODEL · {buildCanonicalZinePath(fieldGuide.stapleReference)}</span>
              </div>

              <div className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card shadow-xs p-6 sm:p-8 grid md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-3 aspect-[4/3] rounded-2xl bg-[#121214] overflow-hidden border border-nous-border/80">
                  {(() => {
                    const staple = fieldGuide.stapleReference;
                    const rawCover = resolveZineCoverUrl(staple);
                    const fallbackSvg = createEditorialSvgDataUri(
                      staple.title,
                      staple.tone || 'Editorial'
                    );
                    const coverToUse = rawCover || fallbackSvg;
                    const directFallback = rawCover ? getDirectFallbackMediaUrl(rawCover) : '';
                    const hasMotion = Boolean(
                      staple.mediaBindings?.livingCoverEnabled !== false &&
                        isMotionVideoUrl(staple.mediaBindings?.trailerOrAudioUrl)
                    );
                    return hasMotion ? (
                      <LivingMotionCover
                        videoUrl={staple.mediaBindings?.trailerOrAudioUrl}
                        posterUrl={coverToUse}
                        alt={staple.title}
                        enabled={true}
                        compact={true}
                        imgClassName="w-full h-full object-cover"
                      />
                    ) : (
                      <img
                        src={resolveCdnMediaUrl(coverToUse, { width: 480, quality: 80 }) || coverToUse}
                        alt={staple.title}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (
                            directFallback &&
                            img.dataset.cdnFallbackApplied !== '1' &&
                            img.src !== directFallback
                          ) {
                            img.dataset.cdnFallbackApplied = '1';
                            img.src = directFallback;
                            return;
                          }
                          if (img.dataset.svgFallbackApplied !== '1' && img.src !== fallbackSvg) {
                            img.dataset.svgFallbackApplied = '1';
                            img.src = fallbackSvg;
                          }
                        }}
                        className="w-full h-full object-cover"
                      />
                    );
                  })()}
                </div>

                <div className="md:col-span-6 space-y-2">
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E1E24] dark:text-[#C48B92]">
                    STAPLE ISSUE · {fieldGuide.stapleReference.tone.toUpperCase()}
                  </span>
                  <h4 className="font-serif italic text-2xl sm:text-3xl text-nous-text">
                    {fieldGuide.stapleReference.title}
                  </h4>
                  <p className="font-serif italic text-sm text-nous-subtle leading-relaxed">
                    “{fieldGuide.stapleReference.content?.oracular_mirror}”
                  </p>
                </div>

                <div className="md:col-span-3 flex flex-col sm:flex-row md:flex-col gap-2.5 justify-end">
                  <button
                    type="button"
                    onClick={() => openCanonicalOrStudio(fieldGuide.stapleReference)}
                    className="px-4 py-2.5 rounded-xl bg-nous-text text-nous-base font-mono text-[10px] font-semibold uppercase tracking-widest hover:opacity-90 transition-opacity flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                  >
                    <BookOpen size={12} />
                    <span>Read Staple Issue</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectZine(fieldGuide.stapleReference)}
                    className="px-4 py-2.5 rounded-xl border border-nous-border/80 bg-nous-base text-nous-text hover:border-nous-text font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    Inspect in Studio
                  </button>
                  <button
                    type="button"
                    data-testid="proscenium-staple-comments-btn"
                    onClick={() => setCommentTargetZine(fieldGuide.stapleReference)}
                    className="px-4 py-2 rounded-xl border border-nous-border/80 bg-nous-base text-nous-text hover:border-nous-text font-mono text-[10px] uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <MessageSquare size={12} />
                    <span>Reader Comments</span>
                  </button>
                  <button
                    type="button"
                    data-testid="proscenium-staple-embed-btn"
                    onClick={() => setEmbedTargetZine(fieldGuide.stapleReference)}
                    className="px-4 py-2 rounded-xl border border-[#109E6C]/40 bg-[#E6F7F0]/60 dark:bg-emerald-950/30 text-[#0D7A53] dark:text-emerald-300 hover:border-[#109E6C] font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Code2 size={12} />
                    <span>Embed Edition</span>
                  </button>
                  <QuickActionToolbar
                    itemId={`proscenium-staple-${fieldGuide.stapleReference.id}`}
                    title={fieldGuide.stapleReference.title}
                    shareUrl={buildCanonicalZineUrl(fieldGuide.stapleReference)}
                    shareText={fieldGuide.stapleReference.subtitle || fieldGuide.stapleReference.abstract || undefined}
                    userId={user?.uid}
                    imageUrl={resolveZineCoverUrl(fieldGuide.stapleReference) || undefined}
                    tags={['proscenium', 'staple']}
                    compact
                    showCopyLink={false}
                    data-testid="proscenium-staple-quick-actions"
                  />
                </div>
              </div>
            </section>
          )}

          {/* Reusable Curated Series & Editorial Drafts Shelf (Config-Driven) */}
          {curatedCollections.length > 0 && (
            <section
              data-testid="proscenium-curated-series-shelf"
              className="space-y-6 pt-6 border-t border-nous-border"
            >
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#0D7A53] dark:text-emerald-300 block">
                    CURATED SUITES &amp; MONOGRAPH ENCLOSURES
                  </span>
                  <h3 className="font-serif italic text-2xl sm:text-3xl text-nous-text">
                    Authored Worlds &amp; Participatory Enclosures
                  </h3>
                </div>
                <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle">
                  Generalized suite architecture · Preview suites stay off public feed
                </span>
              </div>

              <div className="space-y-8">
                {curatedCollections.map((collection) => {
                  const editions = getCuratedCollectionEditions(collection.id, {
                    includeDrafts: true,
                  });
                  const primaryPackId = collection.treatmentPackIds?.[0];
                  const primaryPack = primaryPackId
                    ? getCuratedTreatmentPackById(primaryPackId)
                    : undefined;
                  const packRecipes = primaryPackId
                    ? getCuratedTreatmentRecipesForPack(primaryPackId)
                    : [];
                  const isSuiteAcquired = Boolean(
                    savedCuratedPackIds[collection.id] ||
                      (primaryPackId && savedCuratedPackIds[primaryPackId])
                  );

                  const stageEditionHandoff = (
                    ed: ZineMetadata,
                    mode: 'reinterpret' | 'fork_edition'
                  ) => {
                    try {
                      const handoff = buildEnclosureHandoffPayload({ mode, zine: ed });
                      localStorage.setItem('mimi_pending_studio_prompt', handoff.promptSeed);
                      sessionStorage.setItem(
                        'mimi_pending_enclosure_handoff',
                        JSON.stringify(handoff)
                      );
                      if (mode === 'fork_edition') {
                        stagePendingContinuumBridge(
                          buildPendingContinuumBridgeFromZine(ed, {
                            kind: 'bridged_fork',
                            customPrompt: handoff.promptSeed,
                          })
                        );
                      }
                    } catch {
                      // ignore storage quota errors
                    }
                    onSelectZine(ed);
                  };

                  return (
                    <CuratedSuiteShowcase
                      key={collection.id}
                      collection={collection}
                      editions={editions}
                      primaryPack={primaryPack}
                      packRecipes={packRecipes}
                      isSuiteAcquired={isSuiteAcquired}
                      isHighlighted={focusedSuiteSlug === collection.slug}
                      uid={uid}
                      creatorHandle={handle}
                      onOpenDollPassport={onOpenDollPassport}
                      onAcquireCompleteEnclosure={async () => {
                        for (const recipe of packRecipes) {
                          await saveCompleteTreatmentRecipe(uid, recipe);
                        }
                        try {
                          const raw = localStorage.getItem('mimi_acquired_enclosures_v1');
                          const stored = raw ? JSON.parse(raw) : {};
                          stored[collection.id] = {
                            urn:
                              collection.suiteEnclosure?.urn ||
                              `urn:mimi:enclosure:suite:${collection.slug}@v${collection.version}`,
                            acquiredAt: new Date().toISOString(),
                            recipesCount: packRecipes.length,
                          };
                          localStorage.setItem(
                            'mimi_acquired_enclosures_v1',
                            JSON.stringify(stored)
                          );
                        } catch {
                          // ignore storage quota
                        }
                        setSavedCuratedPackIds((prev) => ({
                          ...prev,
                          [collection.id]: true,
                          ...(primaryPackId ? { [primaryPackId]: true } : {}),
                        }));
                        showNotice(
                          `Acquired ${collection.title} complete enclosure (${packRecipes.length} Darkroom treatments + Foundry presets)`
                        );
                      }}
                      onOpenEdition={(ed) => openCanonicalOrStudio(ed)}
                      onReinterpretEdition={(ed) => stageEditionHandoff(ed, 'reinterpret')}
                      onForkEdition={(ed) => stageEditionHandoff(ed, 'fork_edition')}
                      onSendCanonSpinOffToStudio={({
                        edition: targetEd,
                        compiledPrompt,
                        referenceImageUrl,
                        slotTitle,
                        framingId,
                        foundryPresetId,
                      }) => {
                        try {
                          localStorage.setItem('mimi_pending_studio_prompt', compiledPrompt);
                          if (targetEd) {
                            const handoff = buildEnclosureHandoffPayload({
                              mode: 'reinterpret',
                              zine: targetEd,
                              overridePromptSeed: compiledPrompt,
                            });
                            sessionStorage.setItem(
                              'mimi_pending_enclosure_handoff',
                              JSON.stringify({
                                ...handoff,
                                foundryPresetIds: foundryPresetId
                                  ? [
                                      foundryPresetId,
                                      ...handoff.foundryPresetIds.filter(
                                        (id) => id !== foundryPresetId
                                      ),
                                    ]
                                  : handoff.foundryPresetIds,
                                prosceniumFramingId: framingId,
                                castingScenePrompt: compiledPrompt,
                                castingSceneImageUrl: referenceImageUrl,
                              })
                            );
                          }
                        } catch {
                          // ignore storage quota errors
                        }
                        if (onBridgeToStudio) {
                          onBridgeToStudio(
                            {
                              editionId: targetEd?.id || `canon_spinoff_${Date.now()}`,
                              editionLabel: `${slotTitle} · Canon Spin-Off (${framingId})`,
                              activeCurrentTitle: slotTitle,
                              mandateProposition: compiledPrompt,
                              applicationNote: `Spun off from Mimi visual canon reference (${slotTitle}, Proscenium framing: ${framingId}).`,
                              semioticTerms: [],
                              supportingArtifactIds: targetEd ? [targetEd.id] : [],
                              sourceScope: 'stage_public',
                            },
                            'studio'
                          );
                        } else if (targetEd) {
                          onSelectZine(targetEd);
                        }
                      }}
                      onCanonMintSuccess={(record) => {
                        showNotice(
                          `Minted ${record.accessionCode} (“${record.title}”) into the Mimi Canon Ledger and archived to Pocket.`
                        );
                      }}
                      onBridgeToDarkroom={onBridgeToDarkroom}
                      fallbackCoverSvg={createEditorialSvgDataUri}
                    />
                  );
                })}
              </div>
            </section>
          )}
        </section>
      )}

      {/* =====================================================================
          TAB 1: THE STAGE (Public Exhibition Floor)
          ===================================================================== */}
      {activeTab === 'stage' && (
        <section className="space-y-10">
          <ProsceniumRotationReading
            works={liveCommunityZines}
            onAnswerInStudio={
              onBridgeToStudio
                ? (openQuestion) =>
                    onBridgeToStudio({
                      editionId: `proscenium_rotation_${Date.now()}`,
                      editionLabel: 'Proscenium Rotation Reading',
                      activeCurrentTitle: 'Proscenium Stage Undercurrent',
                      mandateProposition: openQuestion,
                      applicationNote:
                        'Responding to the current Proscenium rotation reading.',
                      semioticTerms: [],
                      supportingArtifactIds: liveCommunityZines
                        .slice(0, 6)
                        .map((z) => z.id),
                      sourceScope: 'stage_public',
                    }, 'studio')
                : undefined
            }
          />

          <SeasonalIntelligencePanel
            uid={uid}
            userHandle={handle}
            canCurateStage={canEditFoundational}
            communityZines={liveCommunityZines}
            circulatedPublications={myPublications}
            friendDigests={friendDigests}
            onSelectZine={onSelectZine}
            onBridgeToStudio={onBridgeToStudio}
            onBridgeToDarkroom={onBridgeToDarkroom}
            onBridgeToScry={onBridgeToScry}
            onOpenCirculationComposer={() => {
              setActiveTab('circulation');
              setIsComposerOpen(true);
            }}
          />

          {/* Discover Curator Collections */}
          <section
            data-testid="proscenium-curator-discovery"
            className="rounded-md border border-[#141413]/14 dark:border-white/14 bg-white dark:bg-[#121110] p-5 sm:p-7 space-y-4"
          >
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-nous-border/60 pb-3">
              <div className="space-y-0.5">
                <span className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#0D7A53] dark:text-emerald-300">
                  DISCOVER CURATOR COLLECTIONS · SHARED DIRECTORY
                </span>
                <h3 className="font-serif italic text-xl sm:text-2xl text-nous-text">
                  Curators on the Proscenium
                </h3>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle tabular-nums">
                {discoverableCurators.length} COLLECTIONS · {follows.length} FOLLOWING
              </span>
            </div>

            {discoverableCurators.length === 0 ? (
              <p className="font-serif italic text-sm text-nous-subtle py-2">
                No peer curator collections are listed yet. Publish an edition to the Public Stage or toggle Collection Directory to Discoverable to appear here.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {discoverableCurators.slice(0, 6).map((curator) => {
                  const isFollowing = followedUidSet.has(curator.uid);
                  const isFriend = friendUidSet.has(curator.uid);
                  return (
                    <div
                      key={curator.uid}
                      data-testid={`curator-discovery-card-${curator.handle}`}
                      className="rounded-2xl border border-nous-border/75 bg-nous-base/60 p-4 flex flex-col justify-between gap-3.5"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={resolveCdnMediaUrl(
                              curator.avatarUrl ||
                                createEditorialSvgDataUri(curator.handle, 'Editorial'),
                              { width: 128, quality: 78 }
                            )}
                            alt={curator.displayName}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              const target = e.currentTarget;
                              target.onerror = null;
                              target.src = createEditorialSvgDataUri(curator.handle, 'Editorial');
                            }}
                            className="w-10 h-10 rounded-xl object-cover border border-nous-border shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="font-serif italic text-base text-nous-text truncate">
                              {curator.displayName}
                            </div>
                            <div className="font-mono text-[10px] text-nous-subtle truncate tabular-nums">
                              @{curator.handle} · {curator.publicZineCount}{' '}
                              {curator.publicZineCount === 1 ? 'edition' : 'editions'}
                            </div>
                          </div>
                        </div>

                        {curator.bio && (
                          <p className="font-serif text-xs text-nous-subtle leading-relaxed line-clamp-2">
                            {curator.bio}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-nous-border/50">
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleFollow({
                              uid: curator.uid,
                              handle: curator.handle,
                              displayName: curator.displayName,
                              avatarUrl: curator.avatarUrl,
                            })
                          }
                          className={`px-3 py-1.5 rounded-xl font-mono text-[9.5px] uppercase tracking-wider border flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                            isFollowing
                              ? 'border-[#0D7A53] bg-[#0D7A53] text-white font-semibold'
                              : 'border-nous-border bg-nous-surface text-nous-text hover:border-[#0D7A53]'
                          }`}
                        >
                          {isFollowing ? <UserCheck size={11} /> : <UserPlus size={11} />}
                          <span>{isFollowing ? 'Following' : 'Follow Collection'}</span>
                        </button>

                        {!isFriend ? (
                          <button
                            type="button"
                            onClick={() =>
                              dispatchFriendRequestToHandle(curator.handle, {
                                uid: curator.uid,
                                displayName: curator.displayName,
                              })
                            }
                            className="px-2.5 py-1.5 rounded-xl border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text hover:border-[#6E1E24] font-mono text-[9.5px] uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Connect
                          </button>
                        ) : (
                          <span className="px-2 py-1 font-mono text-[9.5px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300">
                            Friend
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('circulation');
                            setCirculationScope('all');
                            setCirculationQuery(`@${curator.handle}`);
                          }}
                          className="ml-auto px-2.5 py-1.5 rounded-xl text-nous-subtle hover:text-nous-text font-mono text-[9.5px] uppercase tracking-wider underline decoration-nous-border cursor-pointer whitespace-nowrap"
                        >
                          Inspect
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Stage & Index Search Bar (Searches Proscenium Public + Opted-In Searchable Unlisted Links) */}
          <div className="space-y-2.5">
            <div className="rounded-2xl border border-nous-border bg-nous-surface px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                <Search size={15} className="text-nous-subtle shrink-0" />
                <label htmlFor="proscenium-stage-search-input" className="sr-only">
                  Search Proscenium editions and indexed unlisted links
                </label>
                <input
                  id="proscenium-stage-search-input"
                  data-testid="proscenium-stage-search-input"
                  type="text"
                  role="searchbox"
                  value={stageSearchQuery}
                  onChange={(e) => setStageSearchQuery(e.target.value)}
                  placeholder="Search Proscenium & indexed /s/ links by title, keyword, plate, curator, or tone…"
                  className="w-full bg-transparent text-sm font-serif text-nous-text placeholder:text-nous-subtle/80 focus:outline-none"
                />
                {stageSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setStageSearchQuery('')}
                    aria-label="Clear search"
                    className="p-1 text-nous-subtle hover:text-nous-text cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.16em] text-nous-subtle shrink-0">
                <span className="tabular-nums">
                  {liveCommunityZines.length} STAGE
                </span>
                <span>·</span>
                <span className="tabular-nums">
                  {searchableUnlistedZines.length} INDEXED LINKS
                </span>
                <button
                  type="button"
                  onClick={() => setFieldGuideRevision((r) => r + 1)}
                  className="ml-1 px-2.5 py-1 border border-nous-border hover:border-nous-text text-nous-text transition-colors cursor-pointer"
                >
                  Refresh
                </button>
              </div>
            </div>

            {topDiscoveryTopics.length > 0 && (
              <div
                data-testid="proscenium-discovery-topics"
                className="flex flex-wrap items-center gap-1.5 px-1"
              >
                <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-nous-subtle mr-1">
                  INDEXED TOPICS:
                </span>
                {topDiscoveryTopics.map((topic) => {
                  const isActive = normalizedStageQuery === topic;
                  return (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => setStageSearchQuery(isActive ? '' : topic)}
                      className={`px-2 py-0.5 border font-mono text-[9.5px] uppercase tracking-wider transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-nous-text text-nous-base border-nous-text font-semibold'
                          : 'bg-nous-surface text-nous-subtle border-nous-border hover:border-nous-text hover:text-nous-text'
                      }`}
                    >
                      #{topic}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {publishedDispatches.length > 0 && (
            <div
              data-testid="proscenium-live-dispatches-strip"
              className="rounded-2xl border border-[#6E1E24]/25 bg-nous-surface p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.2em] text-[#6E1E24] dark:text-[#C48B92]">
                <span>Official Seasonal Dispatches</span>
                <span className="tabular-nums">{publishedDispatches.length} LIVE</span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {publishedDispatches.slice(0, 2).map((d) => (
                  <div
                    key={d.dispatchId}
                    className="rounded-xl border border-nous-border bg-nous-base px-3.5 py-2.5 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                      <span>{d.kind === 'curated_suite' ? 'Curated Suite' : 'Seasonal Reading'}</span>
                      <span>{d.editionLabel}</span>
                    </div>
                    <p className="font-serif italic text-sm text-nous-text line-clamp-1">{d.title}</p>
                    <p className="text-[11px] text-nous-subtle line-clamp-2">{d.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {stageSyncError && (
            <div
              role="alert"
              className="px-4 py-2.5 border border-amber-600/35 bg-amber-500/10 flex items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200"
            >
              <span>{stageSyncError}</span>
              <button
                type="button"
                onClick={() => {
                  setStageSyncError(null);
                  setFieldGuideRevision((r) => r + 1);
                }}
                className="font-mono text-[10px] uppercase tracking-wider underline cursor-pointer shrink-0"
              >
                Retry Sync
              </button>
            </div>
          )}

          {/* Exhibition Scope & Theme Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'all', label: 'All Exhibitions' },
                { id: 'monograph', label: 'Monographs' },
                { id: 'brutalist', label: 'Brutalist Travertine' },
                { id: 'darkroom', label: 'Darkroom Studies' },
                { id: 'wardrobe', label: 'Living Wardrobe' },
                { id: 'provocative', label: 'Provocative' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={stageFilter === f.id}
                  onClick={() => setStageFilter(f.id)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-xl font-mono text-[10px] uppercase tracking-wider transition-all border cursor-pointer ${
                    stageFilter === f.id
                      ? 'bg-[#6E1E24] text-white border-[#6E1E24] font-semibold'
                      : 'bg-nous-surface text-nous-subtle border-nous-border hover:text-nous-text'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div
              role="group"
              aria-label="Stage feed scope"
              className="flex items-center gap-1.5"
            >
              <button
                type="button"
                data-testid="stage-scope-all"
                aria-pressed={stageFeedScope === 'all'}
                onClick={() => setStageFeedScope('all')}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl font-mono text-[10px] uppercase tracking-wider border transition-colors cursor-pointer ${
                  stageFeedScope === 'all'
                    ? 'bg-nous-text text-nous-base border-nous-text font-semibold'
                    : 'bg-nous-surface text-nous-subtle border-nous-border hover:text-nous-text'
                }`}
              >
                All Curators
              </button>
              <button
                type="button"
                data-testid="stage-scope-following"
                aria-pressed={stageFeedScope === 'following'}
                onClick={() => setStageFeedScope('following')}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl font-mono text-[10px] uppercase tracking-wider border transition-colors cursor-pointer tabular-nums ${
                  stageFeedScope === 'following'
                    ? 'bg-[#0D7A53] text-white border-[#0D7A53] font-semibold'
                    : 'bg-nous-surface text-nous-subtle border-nous-border hover:text-nous-text'
                }`}
              >
                Following ({follows.length})
              </button>
            </div>
          </div>

          {isLoadingZines ? (
            <div className="py-24 text-center space-y-3">
              <Loader2 size={24} className="animate-spin text-[#6E1E24] dark:text-[#C48B92] mx-auto" />
              <p className="font-mono text-[10px] uppercase tracking-widest text-nous-subtle">
                CURATING PUBLIC STAGE EXHIBITIONS...
              </p>
            </div>
          ) : filteredStageZines.length === 0 && matchedSearchableUnlistedZines.length === 0 ? (
            <div className="py-20 text-center rounded-3xl border border-dashed border-nous-border/80 p-8 space-y-3">
              <p className="font-serif italic text-2xl text-nous-subtle">
                {normalizedStageQuery
                  ? `No Proscenium or indexed unlisted editions match "${stageSearchQuery.trim()}".`
                  : stageFeedScope === 'following'
                  ? 'No public editions from curators you follow match this filter yet.'
                  : 'No exhibitions currently match this filter.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setStageFilter('all');
                  setStageFeedScope('all');
                  setStageSearchQuery('');
                }}
                className="font-mono text-[10px] uppercase tracking-widest text-[#6E1E24] dark:text-rose-300 underline cursor-pointer"
              >
                Reset to All Exhibitions
              </button>
            </div>
          ) : (
            <div className="space-y-12">
              {featuredZine && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.24em] text-nous-subtle">
                    <span>LEAD EXHIBITION ISSUE</span>
                    <span className="text-[#6E1E24] dark:text-[#C48B92]">TIER 01 SALIENCE</span>
                  </div>
                  <PublicationCard
                    zine={featuredZine}
                    onOpen={() => onSelectZine(featuredZine)}
                    onOpenEmbed={(target) => setEmbedTargetZine(target)}
                    onOpenComments={(target) => setCommentTargetZine(target)}
                    onShareToFriends={openShareModalForZine}
                    onMakePrivate={handleMakeZinePrivate}
                    isMakingPrivate={makingPrivateZineId === featuredZine.id}
                    isFollowingAuthor={followedUidSet.has(featuredZine.userId)}
                    onToggleFollowAuthor={(z) =>
                      handleToggleFollow({
                        uid: z.userId,
                        handle: z.userHandle || 'curator',
                        displayName: z.authorCredit || `@${z.userHandle || 'curator'}`,
                      })
                    }
                    isOwnZine={featuredZine.userId === uid}
                    isFeatured={true}
                    audience="proscenium"
                    canPromoteToFieldGuide={canEditFoundational}
                    isPromotedToFieldGuide={promotedFieldGuideIdSet.has(featuredZine.id)}
                    onPromoteToFieldGuide={openPromoteModal}
                    canCurateStage={canEditFoundational}
                    stageCurationAction={stageCurations[featuredZine.id]?.action || null}
                    onToggleStageSpotlight={handleToggleStageSpotlight}
                    onToggleStageHidden={handleToggleStageHidden}
                  />
                </section>
              )}

              {gridZines.length > 0 && (
                <section className="space-y-4 pt-4 border-t border-nous-border">
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.24em] text-nous-subtle">
                    <span>
                      {normalizedStageQuery ? 'MATCHING PROSCENIUM EDITIONS' : 'EXHIBITION ARCHIVE & READING QUEUE'}
                    </span>
                    <span>{gridZines.length} MONOGRAPHS</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                    {gridZines.map((zine) => (
                      <PublicationCard
                        key={zine.id}
                        zine={zine}
                        onOpen={() => onSelectZine(zine)}
                        onOpenEmbed={(target) => setEmbedTargetZine(target)}
                        onOpenComments={(target) => setCommentTargetZine(target)}
                        onShareToFriends={openShareModalForZine}
                        onMakePrivate={handleMakeZinePrivate}
                        isMakingPrivate={makingPrivateZineId === zine.id}
                        isFollowingAuthor={followedUidSet.has(zine.userId)}
                        onToggleFollowAuthor={(z) =>
                          handleToggleFollow({
                            uid: z.userId,
                            handle: z.userHandle || 'curator',
                            displayName: z.authorCredit || `@${z.userHandle || 'curator'}`,
                          })
                        }
                        isOwnZine={zine.userId === uid}
                        audience="proscenium"
                        canPromoteToFieldGuide={canEditFoundational}
                        isPromotedToFieldGuide={promotedFieldGuideIdSet.has(zine.id)}
                        onPromoteToFieldGuide={openPromoteModal}
                        canCurateStage={canEditFoundational}
                        stageCurationAction={stageCurations[zine.id]?.action || null}
                        onToggleStageSpotlight={handleToggleStageSpotlight}
                        onToggleStageHidden={handleToggleStageHidden}
                      />
                    ))}
                  </div>
                </section>
              )}

              {matchedSearchableUnlistedEntries.length > 0 && (
                <section
                  data-testid="proscenium-searchable-unlisted-results"
                  className="space-y-4 pt-6 border-t border-nous-border"
                >
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.24em] text-nous-subtle">
                    <span>INDEXED UNLISTED EDITIONS (/S/ LINKS)</span>
                    <span>{matchedSearchableUnlistedEntries.length} DISCOVERED</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                    {matchedSearchableUnlistedEntries.map(({ zine, match }) => (
                      <div key={zine.id} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-300 px-1">
                          <span className="truncate">
                            {match.matchedFields.length > 0
                              ? `Matched: ${match.matchedFields.slice(0, 2).join(' · ')}`
                              : 'Searchable Link · Off-Stage'}
                          </span>
                          <span className="shrink-0">/s/ Indexed</span>
                        </div>
                        <PublicationCard
                          zine={zine}
                          onOpen={() => onSelectZine(zine)}
                          onOpenEmbed={(target) => setEmbedTargetZine(target)}
                          onOpenComments={(target) => setCommentTargetZine(target)}
                          onShareToFriends={openShareModalForZine}
                          isFollowingAuthor={followedUidSet.has(zine.userId)}
                          onToggleFollowAuthor={(z) =>
                            handleToggleFollow({
                              uid: z.userId,
                              handle: z.userHandle || 'curator',
                              displayName: z.authorCredit || `@${z.userHandle || 'curator'}`,
                            })
                          }
                          isOwnZine={zine.userId === uid}
                          audience="proscenium"
                        />
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </section>
      )}

      {/* =====================================================================
          TAB 2: MY CIRCULATION (Unified Personal & Friend-Gated Circulation)
          ===================================================================== */}
      {activeTab === 'circulation' && (
        <section className="space-y-8" data-testid="proscenium-circulation">
          {/* Masthead */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <h2 className="font-serif italic text-3xl sm:text-4xl text-nous-text">
                My Circulation
              </h2>
              <p className="font-serif text-sm sm:text-base text-nous-subtle leading-relaxed">
                Search your published editions, editorial digests, and peer circulations in one place. Connected friends reveal both friends-only and public editions; non-friends display public editions only.
              </p>
            </div>

            {requestSentNotice && (
              <p
                role="status"
                className={`font-mono text-[10px] uppercase tracking-wider ${
                  requestSentNotice.tone === 'err'
                    ? 'text-rose-600 dark:text-rose-300'
                    : 'text-[#0D7A53] dark:text-emerald-300'
                }`}
              >
                {requestSentNotice.text}
              </p>
            )}
          </div>

          {/* Search Bar & Scope Filters */}
          <div className="rounded-2xl border border-nous-border/80 bg-nous-surface paper-card p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-3 border-b border-nous-border/60 pb-3.5">
              <Search size={16} className="text-nous-subtle shrink-0" />
              <label htmlFor="circulation-search-input" className="sr-only">
                Search circulations by handle, title, tag, or thesis
              </label>
              <input
                id="circulation-search-input"
                type="text"
                role="searchbox"
                value={circulationQuery}
                onChange={(e) => {
                  setCirculationQuery(e.target.value);
                  if (!e.target.value.trim()) setLookedUpCurator(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && circulationQuery.trim().startsWith('@')) {
                    e.preventDefault();
                    void handleLookupHandleInSearch(circulationQuery);
                  }
                }}
                placeholder="Search by @handle, edition title, #tag, or thesis..."
                className="w-full bg-transparent font-serif text-base text-nous-text placeholder:text-nous-subtle/65 focus:outline-none"
              />
              {circulationQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setCirculationQuery('');
                    setLookedUpCurator(null);
                  }}
                  aria-label="Clear circulation search"
                  className="p-1.5 rounded-lg text-nous-subtle hover:text-nous-text transition-colors cursor-pointer shrink-0"
                >
                  <X size={14} />
                </button>
              )}
              <button
                type="button"
                data-testid="circulation-handle-lookup-btn"
                disabled={!circulationQuery.trim() || isLookingUpHandle}
                onClick={() => void handleLookupHandleInSearch(circulationQuery)}
                className="px-3 py-1.5 rounded-xl border border-nous-border bg-nous-base text-nous-text hover:border-[#0D7A53] font-mono text-[9.5px] uppercase tracking-wider disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5"
              >
                {isLookingUpHandle ? (
                  <Loader2 size={11} className="animate-spin" />
                ) : (
                  <UserPlus size={11} />
                )}
                <span>Lookup @handle</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'All Visible' },
                    { id: 'following', label: 'Following' },
                    { id: 'friends', label: 'Connected Friends' },
                    { id: 'shared', label: 'Shared With Me' },
                    { id: 'mine', label: 'My Editions' },
                    { id: 'public', label: 'Public Only' },
                    { id: 'private', label: 'Private Vault' },
                  ] as { id: CirculationScopeFilter; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`circulation-scope-${tab.id}`}
                    aria-pressed={circulationScope === tab.id}
                    onClick={() => setCirculationScope(tab.id)}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-xl font-mono text-[10px] uppercase tracking-wider border transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums flex items-center gap-1.5 ${
                      circulationScope === tab.id
                        ? 'bg-[#6E1E24] text-white border-[#6E1E24] font-semibold'
                        : 'bg-nous-base text-nous-subtle border-nous-border/80 hover:text-nous-text'
                    }`}
                  >
                    <span>
                      {tab.label} ({circulationFeed.counts[tab.id]})
                    </span>
                    {tab.id === 'shared' && unreadDirectSharesCount > 0 && (
                      <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    )}
                  </button>
                ))}
              </div>

              {(discoverableCurators.length > 0 || !cloudSocialActive) && (
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-nous-subtle">
                  <span>{cloudSocialActive ? 'CURATORS:' : 'QUICK HANDLES:'}</span>
                  {(discoverableCurators.length > 0
                    ? discoverableCurators.slice(0, 4).map((c) => c.handle)
                    : ['julian_monolith', 'sylvia_dossier', 'elena_noir']
                  ).map((sampleH) => (
                    <button
                      key={sampleH}
                      type="button"
                      onClick={() => {
                        setCirculationScope('all');
                        setCirculationQuery(`@${sampleH}`);
                      }}
                      className="underline decoration-nous-border hover:text-nous-text transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      @{sampleH}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Direct @handle Account Lookup Result */}
          {lookedUpCurator?.found && lookedUpCurator.uid && (
            <div
              data-testid="looked-up-curator-card"
              className="rounded-2xl border border-[#0D7A53]/45 bg-[#E6F7F0]/45 dark:bg-emerald-950/25 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={resolveCdnMediaUrl(
                    lookedUpCurator.avatarUrl ||
                      createEditorialSvgDataUri(lookedUpCurator.handle, 'Editorial'),
                    { width: 128, quality: 78 }
                  )}
                  alt={lookedUpCurator.displayName || `@${lookedUpCurator.handle}`}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-xl object-cover border border-nous-border shrink-0"
                />
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-wider">
                    <span className="text-[#0D7A53] dark:text-emerald-300 font-semibold">
                      VERIFIED ACCOUNT FOUND
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-nous-text font-semibold">
                      {lookedUpCurator.displayName || `@${lookedUpCurator.handle}`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-nous-subtle">@{lookedUpCurator.handle}</span>
                  </div>
                  {lookedUpCurator.bio && (
                    <p className="font-serif italic text-xs text-nous-subtle truncate">
                      {lookedUpCurator.bio}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {lookedUpCurator.uid !== uid && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        handleToggleFollow({
                          uid: lookedUpCurator.uid!,
                          handle: lookedUpCurator.handle,
                          displayName: lookedUpCurator.displayName || `@${lookedUpCurator.handle}`,
                          avatarUrl: lookedUpCurator.avatarUrl,
                        })
                      }
                      className={`px-3.5 py-2 rounded-xl font-mono text-[10px] uppercase tracking-wider border flex items-center gap-1.5 cursor-pointer ${
                        followedUidSet.has(lookedUpCurator.uid)
                          ? 'bg-[#0D7A53] text-white border-[#0D7A53] font-semibold'
                          : 'bg-nous-surface text-nous-text border-nous-border hover:border-[#0D7A53]'
                      }`}
                    >
                      {followedUidSet.has(lookedUpCurator.uid) ? (
                        <UserCheck size={12} />
                      ) : (
                        <UserPlus size={12} />
                      )}
                      <span>
                        {followedUidSet.has(lookedUpCurator.uid)
                          ? 'Following'
                          : 'Follow Collection'}
                      </span>
                    </button>

                    {!friendUidSet.has(lookedUpCurator.uid) && (
                      <button
                        type="button"
                        onClick={() =>
                          dispatchFriendRequestToHandle(lookedUpCurator.handle, {
                            uid: lookedUpCurator.uid,
                            displayName: lookedUpCurator.displayName,
                          })
                        }
                        className="px-3.5 py-2 rounded-xl bg-[#6E1E24] text-white font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 hover:bg-[#85252c] cursor-pointer"
                      >
                        <Send size={11} />
                        <span>Add Friend</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        handleToggleBlock(lookedUpCurator.uid!, lookedUpCurator.handle)
                      }
                      className="px-2.5 py-2 rounded-xl border border-nous-border text-nous-subtle hover:text-rose-500 hover:border-rose-400 font-mono text-[10px] uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                    >
                      <ShieldBan size={11} />
                      <span>
                        {blockedUidSet.has(lookedUpCurator.uid) ? 'Unblock' : 'Block'}
                      </span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setLookedUpCurator(null)}
                  aria-label="Dismiss handle lookup"
                  className="p-2 rounded-xl border border-nous-border text-nous-subtle hover:text-nous-text cursor-pointer"
                >
                  <X size={13} />
                </button>
              </div>
            </div>
          )}

          {/* Searched Handle Relationship & Visibility Notice */}
          {circulationFeed.searchedAuthor && (
            <div
              data-testid="searched-author-banner"
              className="rounded-2xl border border-nous-border/80 bg-nous-surface paper-card p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                  <span className="text-nous-text font-semibold">
                    {circulationFeed.searchedAuthor.displayName}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>@{circulationFeed.searchedAuthor.handle}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#0D7A53] dark:text-emerald-300">
                    {circulationFeed.searchedAuthor.relationship === 'self'
                      ? 'Your Account'
                      : circulationFeed.searchedAuthor.relationship === 'friend'
                      ? 'Connected Friend'
                      : circulationFeed.searchedAuthor.relationship === 'pending_incoming'
                      ? 'Pending Connection Invite'
                      : circulationFeed.searchedAuthor.relationship === 'pending_outgoing'
                      ? 'Connection Requested'
                      : 'Not Connected'}
                  </span>
                </div>

                <p className="font-serif italic text-sm text-nous-text/90">
                  {circulationFeed.searchedAuthor.relationship === 'self' &&
                    'All of your public, friends-only, and private vault circulations are visible.'}
                  {circulationFeed.searchedAuthor.relationship === 'friend' &&
                    `You are friends with @${circulationFeed.searchedAuthor.handle} — showing both friends-only and public circulations (${circulationFeed.searchedAuthor.visibleCount} visible).`}
                  {circulationFeed.searchedAuthor.relationship === 'pending_incoming' &&
                    `@${circulationFeed.searchedAuthor.handle} sent you a connection invite. Currently showing public circulations only (${circulationFeed.searchedAuthor.visibleCount} public${
                      circulationFeed.searchedAuthor.friendsOnlyHiddenCount > 0
                        ? ` · ${circulationFeed.searchedAuthor.friendsOnlyHiddenCount} friends-only gated until accepted`
                        : ''
                    }).`}
                  {circulationFeed.searchedAuthor.relationship === 'pending_outgoing' &&
                    `Connection request pending with @${circulationFeed.searchedAuthor.handle}. Showing public circulations only (${circulationFeed.searchedAuthor.visibleCount} public${
                      circulationFeed.searchedAuthor.friendsOnlyHiddenCount > 0
                        ? ` · ${circulationFeed.searchedAuthor.friendsOnlyHiddenCount} friends-only gated until accepted`
                        : ''
                    }).`}
                  {circulationFeed.searchedAuthor.relationship === 'not_connected' &&
                    `Not connected as friends with @${circulationFeed.searchedAuthor.handle}. Showing public circulations only (${circulationFeed.searchedAuthor.visibleCount} public${
                      circulationFeed.searchedAuthor.friendsOnlyHiddenCount > 0
                        ? ` · ${circulationFeed.searchedAuthor.friendsOnlyHiddenCount} friends-only gated`
                        : ''
                    }).`}
                  {circulationFeed.searchedAuthor.relationship === 'blocked' &&
                    `@${circulationFeed.searchedAuthor.handle} is blocked; circulations are hidden.`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {circulationFeed.searchedAuthor.relationship === 'pending_incoming' &&
                  circulationFeed.searchedAuthor.pendingRequestId && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          handleRespondRequest(
                            circulationFeed.searchedAuthor!.pendingRequestId!,
                            'accepted'
                          )
                        }
                        className="px-4 py-2 rounded-xl bg-[#0D7A53] text-white font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Check size={12} />
                        <span>Accept Friend Invite</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleRespondRequest(
                            circulationFeed.searchedAuthor!.pendingRequestId!,
                            'declined'
                          )
                        }
                        className="px-3 py-2 rounded-xl border border-nous-border text-nous-subtle hover:text-nous-text font-mono text-[10px] uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Decline
                      </button>
                    </>
                  )}

                {circulationFeed.searchedAuthor.relationship === 'not_connected' && (
                  <button
                    type="button"
                    onClick={() =>
                      dispatchFriendRequestToHandle(circulationFeed.searchedAuthor!.handle, {
                        uid: circulationFeed.searchedAuthor!.uid,
                        displayName: circulationFeed.searchedAuthor!.displayName,
                      })
                    }
                    className="px-4 py-2 rounded-xl bg-[#6E1E24] text-white font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 hover:bg-[#85252c] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <UserPlus size={12} />
                    <span>Connect @{circulationFeed.searchedAuthor.handle}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Collapsible Friends, Invites, Following & Blocked Drawer */}
          {isPeersDrawerOpen && (
            <div
              data-testid="proscenium-social-drawer"
              className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card p-6 sm:p-8 shadow-xs grid lg:grid-cols-12 gap-8"
            >
              <div className="lg:col-span-5 space-y-5 lg:border-r lg:border-nous-border/60 lg:pr-8">
                <div className="space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle">
                    CONNECT BY VERIFIED HANDLE
                  </span>
                  <h3 className="font-serif italic text-2xl text-nous-text">
                    Add Friend Connection
                  </h3>
                  <p className="font-serif text-xs text-nous-subtle leading-relaxed">
                    Look up any real Mimi @handle to send a cross-account friend invite. Mutual friends unlock friends-only digests and direct sharing.
                  </p>
                </div>

                <form onSubmit={handleSendRequest} className="flex items-center gap-2">
                  <label htmlFor="connect-friend-handle-input" className="sr-only">
                    Curator handle to connect
                  </label>
                  <input
                    id="connect-friend-handle-input"
                    type="text"
                    placeholder="@handle"
                    value={newFriendHandle}
                    onChange={(e) => setNewFriendHandle(e.target.value)}
                    className="flex-1 rounded-xl bg-nous-base border border-nous-border px-3.5 py-2.5 font-mono text-xs text-nous-text focus:outline-none focus:border-[#6E1E24]"
                  />
                  <button
                    type="submit"
                    disabled={!newFriendHandle.trim() || isLookingUpHandle}
                    className="px-4 py-2.5 rounded-xl bg-[#6E1E24] text-white font-mono text-[10px] font-semibold uppercase tracking-wider hover:bg-[#85252c] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {isLookingUpHandle ? 'Checking...' : 'Send Invite'}
                  </button>
                </form>

                {pendingIncomingRequests.length > 0 && (
                  <div className="pt-4 border-t border-nous-border/60 space-y-3">
                    <span className="block font-mono text-[10px] uppercase tracking-[0.2em] text-[#6E1E24] dark:text-rose-200 font-semibold tabular-nums">
                      INCOMING INVITES ({pendingIncomingRequests.length})
                    </span>
                    <div className="divide-y divide-nous-border/60">
                      {pendingIncomingRequests.map((req) => (
                        <div
                          key={req.id}
                          className="py-3 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div>
                            <div className="font-serif italic text-base text-nous-text">
                              {req.fromDisplayName}
                            </div>
                            <div className="font-mono text-[10px] text-nous-subtle">
                              @{req.fromHandle}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleRespondRequest(req.id, 'accepted')}
                              className="px-3 py-1.5 rounded-xl bg-[#0D7A53] text-white font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1 hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <Check size={12} />
                              <span>Accept</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRespondRequest(req.id, 'declined')}
                              className="px-2.5 py-1.5 rounded-xl border border-nous-border text-nous-subtle hover:text-rose-500 font-mono text-[9.5px] uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0"
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {pendingOutgoingRequests.length > 0 && (
                  <div className="pt-4 border-t border-nous-border/60 space-y-3">
                    <span className="block font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle font-semibold tabular-nums">
                      SENT INVITES ({pendingOutgoingRequests.length})
                    </span>
                    <div className="divide-y divide-nous-border/60">
                      {pendingOutgoingRequests.map((req) => (
                        <div
                          key={req.id}
                          className="py-2.5 flex items-center justify-between gap-3"
                        >
                          <div className="font-mono text-[11px] text-nous-text">
                            @{req.toHandle}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCancelOutgoingRequest(req.id, req.toHandle)}
                            className="px-2.5 py-1 rounded-xl border border-nous-border text-nous-subtle hover:text-rose-500 font-mono text-[9.5px] uppercase tracking-wider cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {(blockedRecords.length > 0 || blockedUids.length > 0) && (
                  <div className="pt-4 border-t border-nous-border/60 space-y-2.5">
                    <span className="block font-mono text-[10px] uppercase tracking-[0.2em] text-rose-600 dark:text-rose-300 font-semibold tabular-nums">
                      BLOCKED CURATORS ({blockedRecords.length || blockedUids.length})
                    </span>
                    <div className="divide-y divide-nous-border/60">
                      {(blockedRecords.length > 0
                        ? blockedRecords
                        : blockedUids.map((bUid) => ({
                            blockedUid: bUid,
                            blockedHandle: bUid,
                            blockedAt: 0,
                          }))
                      ).map((rec) => (
                        <div
                          key={rec.blockedUid}
                          className="py-2 flex items-center justify-between gap-3"
                        >
                          <span className="font-mono text-[10.5px] text-nous-subtle truncate">
                            @{rec.blockedHandle || rec.blockedUid}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleBlock(rec.blockedUid, rec.blockedHandle || '')
                            }
                            className="px-2.5 py-1 rounded-xl border border-nous-border text-nous-subtle hover:text-nous-text font-mono text-[9.5px] uppercase tracking-wider cursor-pointer"
                          >
                            Unblock
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="lg:col-span-7 space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-nous-border/60 pb-3">
                    <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-nous-text font-semibold tabular-nums">
                      CONNECTED FRIENDS ({friends.length})
                    </span>
                    <span className="font-mono text-[9.5px] text-nous-subtle">
                      FRIENDS & PUBLIC EDITIONS VISIBLE
                    </span>
                  </div>

                  {friends.length === 0 ? (
                    <p className="font-serif italic text-sm text-nous-subtle py-2">
                      No friends connected yet. Enter a verified @handle on the left or discover curators on The Stage.
                    </p>
                  ) : (
                    <div className="divide-y divide-nous-border/60">
                      {friends.map((friend) => (
                        <div
                          key={friend.uid}
                          className="py-3 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={resolveCdnMediaUrl(
                                friend.avatarUrl ||
                                  createEditorialSvgDataUri(friend.handle, 'Editorial'),
                                { width: 128, quality: 78 }
                              )}
                              alt={friend.displayName}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                const target = e.currentTarget;
                                target.onerror = null;
                                target.src = createEditorialSvgDataUri(friend.handle, 'Editorial');
                              }}
                              className="w-9 h-9 rounded-xl object-cover border border-nous-border shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="font-serif italic text-base text-nous-text truncate">
                                {friend.displayName}
                              </div>
                              <div className="font-mono text-[10px] text-nous-subtle truncate tabular-nums">
                                @{friend.handle}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setCirculationScope('all');
                                setCirculationQuery(`@${friend.handle}`);
                              }}
                              className="px-3 py-1.5 rounded-xl border border-nous-border bg-nous-base text-nous-text hover:border-nous-text font-mono text-[9.5px] uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0"
                            >
                              View Circulations
                            </button>
                            <button
                              type="button"
                              onClick={() => handleUnfriend(friend.uid, friend.handle)}
                              className="px-2.5 py-1.5 rounded-xl border border-nous-border text-nous-subtle hover:text-nous-text font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                              title="Unfriend"
                            >
                              <UserMinus size={11} />
                              <span>Remove</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleBlock(friend.uid, friend.handle)}
                              className="px-2.5 py-1.5 rounded-xl border border-nous-border text-nous-subtle hover:text-rose-500 hover:border-rose-400 font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                              title="Block curator"
                            >
                              <ShieldBan size={11} />
                              <span>Block</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Followed Collections */}
                <div className="space-y-3 pt-4 border-t border-nous-border/60">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-300 font-semibold tabular-nums">
                      FOLLOWED ZINE COLLECTIONS ({follows.length})
                    </span>
                    <span className="font-mono text-[9.5px] text-nous-subtle">
                      PUBLIC STAGE STREAM
                    </span>
                  </div>

                  {follows.length === 0 ? (
                    <p className="font-serif italic text-xs text-nous-subtle">
                      You aren’t following any curator collections yet. Follow any curator on The Stage to curate your personal feed.
                    </p>
                  ) : (
                    <div className="divide-y divide-nous-border/60">
                      {follows.map((follow) => (
                        <div
                          key={follow.targetUid}
                          className="py-2.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="font-serif italic text-sm text-nous-text truncate">
                              {follow.targetDisplayName}
                            </div>
                            <div className="font-mono text-[10px] text-nous-subtle truncate">
                              @{follow.targetHandle}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setCirculationScope('all');
                                setCirculationQuery(`@${follow.targetHandle}`);
                              }}
                              className="px-2.5 py-1 rounded-xl border border-nous-border text-nous-text font-mono text-[9.5px] uppercase tracking-wider cursor-pointer"
                            >
                              Inspect
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleToggleFollow({
                                  uid: follow.targetUid,
                                  handle: follow.targetHandle,
                                  displayName: follow.targetDisplayName,
                                  avatarUrl: follow.targetAvatarUrl,
                                })
                              }
                              className="px-2.5 py-1 rounded-xl border border-nous-border text-nous-subtle hover:text-rose-500 font-mono text-[9.5px] uppercase tracking-wider cursor-pointer"
                            >
                              Unfollow
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Unified Circulation Stream */}
          {circulationFeed.entries.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-nous-border/80 p-12 sm:p-16 text-center space-y-3">
              <p className="font-serif italic text-2xl text-nous-subtle">
                No visible circulations match this search or scope.
              </p>
              <p className="font-mono text-[10px] uppercase tracking-widest text-nous-subtle">
                {circulationFeed.searchedAuthor &&
                circulationFeed.searchedAuthor.friendsOnlyHiddenCount > 0
                  ? `@${circulationFeed.searchedAuthor.handle.toUpperCase()} HAS ${circulationFeed.searchedAuthor.friendsOnlyHiddenCount} FRIENDS-ONLY CIRCULATION GATED UNTIL CONNECTED`
                  : circulationScope === 'following'
                  ? 'FOLLOW CURATOR COLLECTIONS ON THE STAGE TO POPULATE YOUR FOLLOWING FEED'
                  : circulationScope === 'shared'
                  ? 'DIRECT SHARES SENT BY CONNECTED FRIENDS WILL APPEAR HERE'
                  : 'CLEAR FILTERS, SEARCH ANOTHER @HANDLE, OR CIRCULATE AN EDITION FROM STUDIO'}
              </p>
              {(circulationQuery || circulationScope !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setCirculationQuery('');
                    setCirculationScope('all');
                  }}
                  className="font-mono text-[10px] uppercase tracking-widest text-[#6E1E24] dark:text-rose-300 underline cursor-pointer"
                >
                  Reset Search & Filters
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
              {circulationFeed.entries.map((entry) => {
                const isDigestExpanded = Boolean(expandedDigestIds[entry.id]);
                const isFollowingEntryAuthor =
                  Boolean(entry.authorUid) && followedUidSet.has(entry.authorUid);
                const isUnreadDirectShare = Boolean(
                  entry.sourceDirectShare &&
                    !entry.sourceDirectShare.read &&
                    entry.sourceDirectShare.recipientUid === uid
                );
                return (
                  <article
                    key={entry.id}
                    className={`rounded-3xl border bg-nous-surface paper-card p-6 flex flex-col justify-between gap-5 shadow-xs hover:border-nous-text/35 transition-colors ${
                      isUnreadDirectShare
                        ? 'border-[#0D7A53]/70'
                        : 'border-nous-border/80'
                    }`}
                  >
                    <div className="space-y-3.5">
                      {/* Unboxed Metadata Kicker (Zero-Pill Discipline) */}
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                        <span
                          className={
                            entry.isDirectShare
                              ? 'text-[#0D7A53] dark:text-emerald-300 font-semibold'
                              : entry.audience === 'clique' || entry.audience === 'maison'
                              ? 'text-[#6E1E24] dark:text-rose-300 font-semibold'
                              : entry.audience === 'private'
                              ? 'text-nous-text font-semibold'
                              : 'text-[#0D7A53] dark:text-emerald-300 font-semibold'
                          }
                        >
                          {entry.isDirectShare
                            ? isUnreadDirectShare
                              ? 'Direct Share · New'
                              : 'Direct Share'
                            : formatAudienceLabel(entry.audience)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {entry.isOwn
                            ? 'Your Portfolio'
                            : entry.isFriendAuthor
                            ? 'Friend'
                            : entry.isFollowedAuthor
                            ? 'Following'
                            : 'Public'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {new Date(entry.publishedAt).toLocaleDateString()}
                        </span>
                      </div>

                      {(() => {
                        const rawCover =
                          entry.coverUrl?.trim() ||
                          resolveZineCoverUrl(entry.sourceZine) ||
                          resolveZineCoverUrl({ content: entry.sourcePublication?.contentSnapshot });
                        const fallbackSvg = createEditorialSvgDataUri(
                          entry.title || 'Editorial',
                          entry.sourceZine?.tone || 'Editorial'
                        );
                        const coverToUse = rawCover || fallbackSvg;
                        const directFallback = rawCover ? getDirectFallbackMediaUrl(rawCover) : '';
                        const livingVideoUrl = entry.sourceZine?.mediaBindings?.trailerOrAudioUrl;
                        const hasMotion = Boolean(
                          entry.sourceZine?.mediaBindings?.livingCoverEnabled !== false &&
                            isMotionVideoUrl(livingVideoUrl)
                        );
                        return (
                          <div className="aspect-[16/10] rounded-2xl overflow-hidden bg-[#121214] border border-nous-border/60">
                            {hasMotion ? (
                              <LivingMotionCover
                                videoUrl={livingVideoUrl}
                                posterUrl={coverToUse}
                                alt={entry.title}
                                enabled={true}
                                compact={true}
                                controlPosition="bottom-right"
                                imgClassName="w-full h-full object-cover"
                              />
                            ) : (
                              <img
                                src={resolveCdnMediaUrl(coverToUse, { width: 720, quality: 80 }) || coverToUse}
                                alt={entry.title}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                onError={(e) => {
                                  const img = e.currentTarget;
                                  if (
                                    directFallback &&
                                    img.dataset.cdnFallbackApplied !== '1' &&
                                    img.src !== directFallback
                                  ) {
                                    img.dataset.cdnFallbackApplied = '1';
                                    img.src = directFallback;
                                    return;
                                  }
                                  if (img.dataset.svgFallbackApplied !== '1' && img.src !== fallbackSvg) {
                                    img.dataset.svgFallbackApplied = '1';
                                    img.src = fallbackSvg;
                                  }
                                }}
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>
                        );
                      })()}

                      <div className="space-y-1">
                        <h3 className="font-serif italic text-2xl text-nous-text leading-snug">
                          {entry.title}
                        </h3>
                        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-nous-subtle">
                          <button
                            type="button"
                            onClick={() => setCirculationQuery(`@${entry.authorHandle}`)}
                            className="hover:text-nous-text underline decoration-nous-border transition-colors cursor-pointer"
                          >
                            @{entry.authorHandle}
                          </button>
                          <span aria-hidden="true">·</span>
                          <span>{entry.authorDisplayName}</span>
                          {!entry.isOwn && entry.authorUid && (
                            <>
                              <span aria-hidden="true">·</span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleToggleFollow({
                                    uid: entry.authorUid,
                                    handle: entry.authorHandle,
                                    displayName: entry.authorDisplayName,
                                  })
                                }
                                className={`uppercase tracking-wider transition-colors cursor-pointer ${
                                  isFollowingEntryAuthor
                                    ? 'text-[#0D7A53] dark:text-emerald-300 font-semibold'
                                    : 'hover:text-nous-text underline decoration-nous-border'
                                }`}
                              >
                                {isFollowingEntryAuthor ? 'Following' : 'Follow'}
                              </button>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {entry.plateOrItemCount}{' '}
                            {entry.kind === 'digest' ? 'specimens' : 'plates'}
                          </span>
                        </div>
                      </div>

                      <p className="font-serif text-sm text-nous-text/85 leading-relaxed line-clamp-3">
                        {entry.summary}
                      </p>

                      {entry.curatorialNote && (
                        <p className="font-serif italic text-xs text-nous-subtle border-t border-nous-border/50 pt-2">
                          “{entry.curatorialNote}”
                        </p>
                      )}

                      {entry.tags.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[9.5px] text-nous-subtle pt-0.5">
                          {entry.tags.slice(0, 4).map((tag, idx) => (
                            <React.Fragment key={tag}>
                              {idx > 0 && <span aria-hidden="true">·</span>}
                              <button
                                type="button"
                                onClick={() => setCirculationQuery(`#${tag.replace(/^#+/, '')}`)}
                                className="hover:text-nous-text transition-colors cursor-pointer"
                              >
                                #{tag.replace(/^#+/, '')}
                              </button>
                            </React.Fragment>
                          ))}
                        </div>
                      )}

                      {entry.kind === 'digest' &&
                        isDigestExpanded &&
                        entry.sourceDigest &&
                        entry.sourceDigest.items.length > 0 && (
                          <div className="pt-3 border-t border-nous-border/60 divide-y divide-nous-border/50">
                            {entry.sourceDigest.items.map((item) => (
                              <div key={item.id} className="py-2.5 space-y-0.5">
                                <div className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                                  {item.type}
                                  {item.subtitle ? ` · ${item.subtitle}` : ''}
                                </div>
                                <div className="font-serif italic text-base text-nous-text">
                                  {item.title}
                                </div>
                                {item.note && (
                                  <p className="font-serif italic text-xs text-nous-subtle">
                                    “{item.note}”
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                    </div>

                    {/* Action Footer */}
                    <div className="pt-4 border-t border-nous-border/60 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleOpenCirculationEntry(entry)}
                          className="px-4 py-2 rounded-xl bg-nous-text text-nous-base font-mono text-[10px] font-semibold uppercase tracking-widest hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {entry.kind === 'digest'
                            ? isDigestExpanded
                              ? 'Hide Specimens'
                              : 'Inspect Digest'
                            : 'View Issue'}
                        </button>

                        {entry.kind === 'digest' && entry.sourceDigest && (
                          <button
                            type="button"
                            onClick={() => void handleLikeDigest(entry.sourceDigest!.id)}
                            className="px-3 py-2 rounded-xl border border-nous-border bg-nous-base hover:border-[#6E1E24] text-nous-text font-mono text-[10px] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
                            aria-label={`Record resonance for ${entry.title}`}
                          >
                            <Heart size={12} className="text-[#6E1E24] dark:text-rose-400" />
                            <span>{entry.likes}</span>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {entry.isOwn &&
                          entry.sourceZine &&
                          entry.audience !== 'private' &&
                          entry.sourceZine.edition !== 'foundational' && (
                            confirmingCirculationPrivateId === entry.id ? (
                              <>
                                <button
                                  type="button"
                                  disabled={makingPrivateZineId === entry.sourceZine.id}
                                  onClick={() => void handleMakeZinePrivate(entry.sourceZine!)}
                                  className="px-2.5 py-2 rounded-xl bg-[#6E1E24] hover:bg-[#85252c] text-white font-mono text-[9.5px] font-semibold uppercase tracking-wider flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
                                >
                                  {makingPrivateZineId === entry.sourceZine.id ? (
                                    <Loader2 size={11} className="animate-spin" />
                                  ) : (
                                    <Lock size={11} />
                                  )}
                                  <span>
                                    {makingPrivateZineId === entry.sourceZine.id
                                      ? 'Removing…'
                                      : 'Confirm Private'}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  disabled={makingPrivateZineId === entry.sourceZine.id}
                                  onClick={() => setConfirmingCirculationPrivateId(null)}
                                  className="px-2 py-2 rounded-xl border border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text font-mono text-[9.5px] uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0"
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                disabled={Boolean(makingPrivateZineId)}
                                onClick={() => setConfirmingCirculationPrivateId(entry.id)}
                                className="px-2.5 py-2 rounded-xl border border-nous-border bg-nous-base text-nous-subtle hover:border-[#6E1E24]/60 hover:text-[#6E1E24] dark:hover:text-rose-300 font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                                title="Remove from Proscenium and make Private"
                              >
                                <Lock size={11} />
                                <span>Make Private</span>
                              </button>
                            )
                          )}

                        <button
                          type="button"
                          onClick={() => openShareModalForCirculation(entry)}
                          className="px-2.5 py-2 rounded-xl border border-[#0D7A53]/40 bg-[#E6F7F0]/50 dark:bg-emerald-950/30 text-[#0D7A53] dark:text-emerald-300 hover:border-[#0D7A53] font-mono text-[9.5px] font-semibold uppercase tracking-wider flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          title="Share directly to friends or copy link"
                        >
                          <Send size={11} />
                          <span>Share</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyCirculationLink(entry)}
                          className="px-2.5 py-2 rounded-xl border border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          title="Copy Circulation Link"
                        >
                          {copiedCirculationId === entry.id ? (
                            <>
                              <Check size={12} className="text-[#109E6C]" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Share2 size={12} />
                              <span>Link</span>
                            </>
                          )}
                        </button>

                        {entry.sourceDirectShare && (
                          <button
                            type="button"
                            onClick={() =>
                              void deleteDirectShare(entry.sourceDirectShare!.id).catch(() => {})
                            }
                            aria-label="Dismiss direct share"
                            title="Dismiss direct share"
                            className="p-2 rounded-xl border border-nous-border text-nous-subtle hover:text-rose-500 cursor-pointer"
                          >
                            <X size={11} />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Digest Composer Modal */}
      <DigestComposer
        isOpen={isComposerOpen}
        onClose={() => setIsComposerOpen(false)}
        friends={friends}
        onCreated={(d) => {
          if (!cloudSocialActive) {
            setFriendDigests(getFriendDigests(uid));
          } else {
            showNotice(
              d.audience === 'clique'
                ? `Circulated “${d.title}” to ${friends.length} connected ${friends.length === 1 ? 'friend' : 'friends'}.`
                : `Published “${d.title}” to Circulation.`
            );
          }
        }}
      />

      {/* Foundational Edition Override Modal */}
      {canEditFoundational && editingEdition && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="override-editor-title"
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditingEdition(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-nous-surface paper-card border border-nous-border/80 text-nous-text p-6 sm:p-8 space-y-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-nous-border/80 pb-4">
              <div>
                <span className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#0D7A53] dark:text-emerald-300 block">
                  CURATOR OVERRIDE LAYER · {editingEdition.id}
                </span>
                <h3 id="override-editor-title" className="font-serif italic text-2xl sm:text-3xl">
                  Revise Foundational Edition Metadata
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingEdition(null)}
                className="p-2 rounded-xl border border-nous-border/80 text-nous-subtle hover:text-nous-text cursor-pointer"
                aria-label="Close Editor"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveOverride} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">
                    Publication Title
                  </label>
                  <input
                    type="text"
                    value={overrideForm.title}
                    onChange={(e) => setOverrideForm((p) => ({ ...p, title: e.target.value }))}
                    className="w-full rounded-xl bg-nous-base border border-nous-border px-3 py-2 font-serif text-base text-nous-text focus:outline-none focus:border-[#109E6C]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">
                    Subtitle
                  </label>
                  <input
                    type="text"
                    value={overrideForm.subtitle}
                    onChange={(e) => setOverrideForm((p) => ({ ...p, subtitle: e.target.value }))}
                    className="w-full rounded-xl bg-nous-base border border-nous-border px-3 py-2 font-serif italic text-base text-nous-text focus:outline-none focus:border-[#109E6C]"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">
                    Author / Collaboration Credit
                  </label>
                  <input
                    type="text"
                    value={overrideForm.authorCredit}
                    onChange={(e) =>
                      setOverrideForm((p) => ({ ...p, authorCredit: e.target.value }))
                    }
                    className="w-full rounded-xl bg-nous-base border border-nous-border px-3 py-2 font-mono text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">
                    Cover Media Path or Upload
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={overrideForm.coverImageUrl}
                      onChange={(e) =>
                        setOverrideForm((p) => ({ ...p, coverImageUrl: e.target.value }))
                      }
                      placeholder="/assets/editions/..."
                      className="flex-1 rounded-xl bg-nous-base border border-nous-border px-3 py-2 font-mono text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                    />
                    <input
                      ref={overrideCoverInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleOverrideCoverUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => overrideCoverInputRef.current?.click()}
                      className="px-3 py-2 rounded-xl border border-nous-border bg-nous-base hover:border-nous-text font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                    >
                      <Upload size={12} />
                      <span>Upload</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">
                  Editorial Abstract
                </label>
                <textarea
                  rows={3}
                  value={overrideForm.abstract}
                  onChange={(e) => setOverrideForm((p) => ({ ...p, abstract: e.target.value }))}
                  className="w-full rounded-xl bg-nous-base border border-nous-border px-3 py-2 font-sans text-sm text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">
                  Conceptual Thesis
                </label>
                <textarea
                  rows={2}
                  value={overrideForm.conceptualThesis}
                  onChange={(e) =>
                    setOverrideForm((p) => ({ ...p, conceptualThesis: e.target.value }))
                  }
                  className="w-full rounded-xl bg-nous-base border border-nous-border px-3 py-2 font-serif italic text-base text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">
                  Oracular Mirror Epigram
                </label>
                <textarea
                  rows={2}
                  value={overrideForm.oracular_mirror}
                  onChange={(e) =>
                    setOverrideForm((p) => ({ ...p, oracular_mirror: e.target.value }))
                  }
                  className="w-full rounded-xl bg-nous-base border border-nous-border px-3 py-2 font-serif italic text-base text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>

              <div className="pt-4 border-t border-nous-border/80 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => handleResetOverride(editingEdition.id)}
                  className="px-3.5 py-2 rounded-xl border border-nous-border text-nous-subtle hover:text-rose-500 hover:border-rose-400 font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw size={12} />
                  <span>Restore Bundled Defaults</span>
                </button>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setEditingEdition(null)}
                    className="px-4 py-2 rounded-xl border border-nous-border font-mono text-[10px] uppercase tracking-wider cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingOverride}
                    className="px-5 py-2 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10px] font-semibold uppercase tracking-widest cursor-pointer disabled:opacity-50 shadow-xs"
                  >
                    {isSavingOverride ? 'Saving...' : 'Save Revision'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
      <EmbedDistributionModal
        isOpen={Boolean(embedTargetZine)}
        onClose={() => setEmbedTargetZine(null)}
        heading={embedTargetZine ? `Embed — ${embedTargetZine.title}` : 'Embed Published Edition'}
        zine={embedTargetZine}
        isConfirmed={Boolean(
          embedTargetZine &&
            (isFoundationalPublicEdition(embedTargetZine) ||
              embedTargetZine.isPublic === true ||
              embedTargetZine.visibility === 'public')
        )}
      />
      <DirectShareModal
        isOpen={Boolean(directShareTarget)}
        onClose={() => {
          setDirectShareTarget(null);
          setDirectShareEmbedZine(null);
        }}
        target={directShareTarget}
        sender={{
          uid,
          handle,
          displayName: profile?.displayName || `@${handle}`,
          avatarUrl: profile?.avatarUrl || '',
        }}
        friends={friends}
        onOpenEmbed={
          directShareEmbedZine
            ? () => {
                const z = directShareEmbedZine;
                setDirectShareTarget(null);
                setDirectShareEmbedZine(null);
                setEmbedTargetZine(z);
              }
            : undefined
        }
        onOpenFriendsDrawer={() => {
          setActiveTab('circulation');
          setIsPeersDrawerOpen(true);
        }}
      />
      {commentTargetZine && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Comments on ${commentTargetZine.title}`}
          data-testid="proscenium-comments-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4 sm:p-6"
          onClick={() => setCommentTargetZine(null)}
        >
          <div
            className="w-full max-w-2xl border border-charcoal/20 bg-[#FBF9F5] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <ZineCommentSection
              zineMetadata={commentTargetZine}
              variant="modal"
              onClose={() => setCommentTargetZine(null)}
            />
          </div>
        </div>
      )}
      {canEditFoundational && promotingTargetZine && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="field-guide-promote-title"
          data-testid="field-guide-promote-modal"
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !isSavingPromotion && setPromotingTargetZine(null)}
        >
          <div
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl bg-nous-surface paper-card border border-nous-border/80 text-nous-text p-6 sm:p-8 space-y-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-nous-border/80 pb-4">
              <div>
                <span className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#0D7A53] dark:text-emerald-300 flex items-center gap-1.5">
                  <Award size={12} />
                  <span>
                    {promotedFieldGuideIdSet.has(promotingTargetZine.id)
                      ? 'MANAGE FIELD GUIDE EDITION'
                      : 'PROMOTE TO FIELD GUIDE'}
                  </span>
                </span>
                <h3
                  id="field-guide-promote-title"
                  className="font-serif italic text-2xl sm:text-3xl mt-1"
                >
                  {promotingTargetZine.title}
                </h3>
                <p className="font-mono text-[10px] text-nous-subtle mt-1">
                  @{promotingTargetZine.userHandle || 'curator'} · {promotingTargetZine.tone}
                </p>
              </div>
              <button
                type="button"
                disabled={isSavingPromotion}
                onClick={() => setPromotingTargetZine(null)}
                className="p-2 rounded-xl border border-nous-border/80 text-nous-subtle hover:text-nous-text cursor-pointer"
                aria-label="Close Promotion Modal"
              >
                <X size={16} />
              </button>
            </div>

            {promotionError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-200"
              >
                {promotionError}
              </div>
            )}

            <form onSubmit={handleConfirmPromoteToFieldGuide} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="fg-curatorial-note"
                  className="block font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle"
                >
                  Curatorial Note (Optional)
                </label>
                <textarea
                  id="fg-curatorial-note"
                  rows={3}
                  maxLength={600}
                  value={promotionForm.curatorialNote}
                  onChange={(e) =>
                    setPromotionForm((p) => ({ ...p, curatorialNote: e.target.value }))
                  }
                  placeholder="Why this monograph belongs in the permanent Field Guide..."
                  className="w-full rounded-xl bg-nous-base border border-nous-border px-3 py-2 font-serif italic text-sm text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="fg-disciplines"
                  className="block font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle"
                >
                  Field Guide Disciplines (Comma-Separated, Max 6)
                </label>
                <input
                  id="fg-disciplines"
                  type="text"
                  value={promotionForm.disciplinesText}
                  onChange={(e) =>
                    setPromotionForm((p) => ({ ...p, disciplinesText: e.target.value }))
                  }
                  placeholder="Editorial Monograph, Digital Semiotics, Visual Essay"
                  className="w-full rounded-xl bg-nous-base border border-nous-border px-3 py-2 font-mono text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>

              <label className="flex items-center gap-2.5 text-xs font-mono text-nous-text cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={promotionForm.featured}
                  onChange={(e) =>
                    setPromotionForm((p) => ({ ...p, featured: e.target.checked }))
                  }
                  className="rounded border-nous-border accent-[#0D7A53]"
                />
                <span>Prioritize near top of Field Guide companion shelf</span>
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-nous-border/70">
                {promotedFieldGuideIdSet.has(promotingTargetZine.id) ? (
                  <button
                    type="button"
                    data-testid="field-guide-remove-promotion-btn"
                    disabled={isSavingPromotion}
                    onClick={() =>
                      void handleRemoveFromFieldGuide(
                        promotingTargetZine.id,
                        promotingTargetZine.title
                      )
                    }
                    className="px-3.5 py-2 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-200 hover:bg-rose-500/20 font-mono text-[10px] uppercase tracking-wider cursor-pointer disabled:opacity-50"
                  >
                    Remove from Field Guide
                  </button>
                ) : (
                  <span className="font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">
                    Syncs live to all visitors
                  </span>
                )}

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    disabled={isSavingPromotion}
                    onClick={() => setPromotingTargetZine(null)}
                    className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text font-mono text-[10px] uppercase tracking-wider cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    data-testid="field-guide-confirm-promote-btn"
                    disabled={isSavingPromotion}
                    className="px-4 py-2 rounded-xl bg-[#0D7A53] text-white font-mono text-[10px] font-semibold uppercase tracking-widest hover:opacity-90 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isSavingPromotion ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <Award size={12} />
                    )}
                    <span>
                      {promotedFieldGuideIdSet.has(promotingTargetZine.id)
                        ? 'Save Changes'
                        : 'Promote to Field Guide'}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </ChamberInterior>
  );
};
