import { ChamberInterior } from './ChamberInterior';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ZineMetadata,
  CliqueRole,
  FoundationalOverrideRecord,
  SeasonalStudioBridgePayload,
  TreatmentRecipe,
} from '../types';
import {
  fetchCommunityZines,
  saveFoundationalOverrideToCloud,
  fetchFoundationalOverridesFromCloud,
} from '../services/firebase';
import {
  getFieldGuideCollection,
  getFoundationalOverrides,
  resetFoundationalOverride,
  buildZineSlug,
  buildCanonicalZinePath,
  buildCanonicalZineUrl,
} from '../services/localArchive';
import { useUser } from '../contexts/UserContext';
import { isFounderCuratorEmail } from '../utils/founderAndTierDiscernment';
import { computeCliqueRole, createEditorialSvgDataUri } from '../utils/zineLogic';
import { PublicationCard } from './PublicationCard';
import { DigestComposer } from './DigestComposer';
import { SeasonalIntelligencePanel } from './SeasonalIntelligencePanel';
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
  Globe,
  Users,
  BookOpen,
  Sparkles,
  Search,
  UserPlus,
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
} from 'lucide-react';
import { EmbedDistributionModal } from './EmbedDistributionModal';
import { isFoundationalPublicEdition } from '../utils/embedDistribution';

export type ProsceniumTab = 'field-guide' | 'stage' | 'clique' | 'circulation';

interface ProsceniumViewProps {
  onSelectZine: (zine: ZineMetadata) => void;
  initialTab?: ProsceniumTab;
  onOpenCanonicalReader?: (slugOrId: string) => void;
  onBridgeToStudio?: (payload: SeasonalStudioBridgePayload, mode: 'studio' | 'zine') => void;
  onBridgeToDarkroom?: (recipe: TreatmentRecipe) => void;
  onBridgeToScry?: (seedQuery: string) => void;
}

export const ProsceniumView: React.FC<ProsceniumViewProps> = ({
  onSelectZine,
  initialTab = 'field-guide',
  onOpenCanonicalReader,
  onBridgeToStudio,
  onBridgeToDarkroom,
  onBridgeToScry,
}) => {
  const { user, profile } = useUser();
  const uid = user?.uid || profile?.uid || 'ghost_user';
  const handle = profile?.handle || 'subject_01';
  const canEditFoundational = Boolean(
    user && !user.isAnonymous && isFounderCuratorEmail(user.email, user.emailVerified)
  );

  // Navigation tab inside Chamber 09 (legacy 'clique' seamlessly resolves to 'circulation')
  const [activeTab, setActiveTab] = useState<CanonicalProsceniumTab>(() =>
    normalizeProsceniumTab(initialTab)
  );

  useEffect(() => {
    if (initialTab) {
      setActiveTab(normalizeProsceniumTab(initialTab));
    }
  }, [initialTab]);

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
  const [embedTargetZine, setEmbedTargetZine] = useState<ZineMetadata | null>(null);
  const overrideCoverInputRef = useRef<HTMLInputElement | null>(null);

  // Data states
  const [communityZines, setCommunityZines] = useState<ZineMetadata[]>([]);
  const [isLoadingZines, setIsLoadingZines] = useState(true);

  // Filter state for The Stage
  const [stageFilter, setStageFilter] = useState<string>('all');

  // Unified Circulation & Peer Connection states
  const [friends, setFriends] = useState<FriendUser[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [blockedUids, setBlockedUids] = useState<string[]>([]);
  const [friendDigests, setFriendDigests] = useState<FriendDigest[]>([]);
  const [myPublications, setMyPublications] = useState<CirculatedPublicationSnapshot[]>([]);
  const [circulationQuery, setCirculationQuery] = useState('');
  const [circulationScope, setCirculationScope] = useState<CirculationScopeFilter>('all');
  const [isPeersDrawerOpen, setIsPeersDrawerOpen] = useState(false);
  const [expandedDigestIds, setExpandedDigestIds] = useState<Record<string, boolean>>({});
  const [copiedCirculationId, setCopiedCirculationId] = useState<string | null>(null);
  const [newFriendHandle, setNewFriendHandle] = useState('');
  const [requestSentNotice, setRequestSentNotice] = useState<string | null>(null);
  const [isComposerOpen, setIsComposerOpen] = useState(false);

  const myRole: CliqueRole = useMemo(
    () => computeCliqueRole(handle, new Date().getDate()),
    [handle]
  );

  // Hydrate Field Guide & listen for override updates
  const fieldGuide = useMemo(() => {
    void fieldGuideRevision;
    return getFieldGuideCollection();
  }, [fieldGuideRevision]);

  const activeOverridesMap = useMemo(() => {
    void fieldGuideRevision;
    return getFoundationalOverrides();
  }, [fieldGuideRevision]);

  useEffect(() => {
    const onOverridesChanged = () => setFieldGuideRevision((r) => r + 1);
    window.addEventListener('mimi:foundational-overrides-changed', onOverridesChanged);
    fetchFoundationalOverridesFromCloud()
      .then(() => setFieldGuideRevision((r) => r + 1))
      .catch(() => {});
    return () => {
      window.removeEventListener('mimi:foundational-overrides-changed', onOverridesChanged);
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

  // Load community zines (Seasonal Intelligence reads cached editions without auto-triggering LLM calls on mount)
  useEffect(() => {
    let isMounted = true;
    const loadCommunity = async () => {
      setIsLoadingZines(true);
      try {
        const list = await fetchCommunityZines(24);
        if (!isMounted) return;
        setCommunityZines(list);
      } catch (err) {
        console.warn('Proscenium community fetch fallback:', err);
      } finally {
        if (isMounted) setIsLoadingZines(false);
      }
    };
    loadCommunity();
    return () => {
      isMounted = false;
    };
  }, [fieldGuideRevision]);

  // Load friends, requests, blocked UIDs, digests, and publications
  useEffect(() => {
    const refreshPublications = () => {
      setFriends(getFriendsList(uid));
      setFriendRequests(getFriendRequests(uid));
      setBlockedUids(getBlockedUsers(uid));
      setFriendDigests(getFriendDigests(uid));
      setMyPublications(getCirculatedPublications());
    };
    refreshPublications();
    window.addEventListener('mimi:proscenium-updated', refreshPublications);
    return () => {
      window.removeEventListener('mimi:proscenium-updated', refreshPublications);
    };
  }, [uid]);

  const dispatchFriendRequestToHandle = (rawTargetHandle: string) => {
    const cleanHandle = rawTargetHandle.trim().replace(/^@+/, '');
    if (!cleanHandle) return;
    sendFriendRequest(uid, handle, profile?.displayName || `@${handle}`, cleanHandle);
    setRequestSentNotice(`Connection request sent to @${cleanHandle}`);
    setNewFriendHandle('');
    setTimeout(() => setRequestSentNotice(null), 3500);
    setFriendRequests(getFriendRequests(uid));
  };

  // Friend actions
  const handleSendRequest = (e: React.FormEvent) => {
    e.preventDefault();
    dispatchFriendRequestToHandle(newFriendHandle);
  };

  const handleRespondRequest = (reqId: string, action: 'accepted' | 'declined') => {
    respondToFriendRequest(uid, reqId, action);
    setFriendRequests(getFriendRequests(uid));
    setFriends(getFriendsList(uid));
  };

  const handleToggleBlock = (targetUid: string) => {
    toggleBlockUser(uid, targetUid);
    setFriends(getFriendsList(uid));
    setBlockedUids(getBlockedUsers(uid));
    setFriendDigests(getFriendDigests(uid));
  };

  const handleLikeDigest = (digestId: string) => {
    likeFriendDigest(digestId);
    setFriendDigests(getFriendDigests(uid));
  };

  // Convert a circulated snapshot to ZineMetadata for viewing
  const handleOpenCirculated = (pub: CirculatedPublicationSnapshot) => {
    const meta: ZineMetadata = {
      id: pub.sourceZineId,
      userId: pub.authorUid || 'anon',
      title: pub.title,
      tone: 'Editorial',
      userHandle: pub.authorHandle,
      content: pub.contentSnapshot,
      timestamp: pub.publishedAt,
      likes: 0,
      isPublic: pub.audience === 'proscenium',
      publicationStatus: pub.publicationStatus,
      audiencePermission: pub.audience,
    };
    onSelectZine(meta);
  };

  const handleOpenCirculationEntry = (entry: UnifiedCirculationEntry) => {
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

  // Filtered public stage zines
  const filteredStageZines = useMemo(() => {
    if (stageFilter === 'all') return communityZines;
    return communityZines.filter((z) => {
      const matchTone = z.tone?.toLowerCase().includes(stageFilter.toLowerCase());
      const matchTitle = z.title?.toLowerCase().includes(stageFilter.toLowerCase());
      const matchTag = z.tags?.some((t) => t.toLowerCase().includes(stageFilter.toLowerCase()));
      return matchTone || matchTitle || matchTag;
    });
  }, [communityZines, stageFilter]);

  const featuredZine = filteredStageZines[0] || communityZines[0];
  const gridZines = filteredStageZines.slice(1);

  const pendingIncomingRequests = useMemo(
    () => friendRequests.filter((r) => r.status === 'pending' && r.fromUid !== uid),
    [friendRequests, uid]
  );

  // Unified friend-gated circulation directory & portfolio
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
    <ChamberInterior chamber="clique" className="min-h-screen bg-nous-base text-nous-text px-4 sm:px-8 md:px-12 py-6 sm:py-8 space-y-6 sm:space-y-8 transition-colors duration-300">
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
          <div className="pt-1 flex items-center justify-between text-[9px] font-mono text-nous-subtle tabular-nums">
            <span>@{handle}</span>
            <span>{friends.length} FRIENDS CONNECTED</span>
          </div>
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

      {/* =====================================================================
          TAB 0: FIELD GUIDE (Curated Foundational Editions & Authored Worlds)
          ===================================================================== */}
      {activeTab === 'field-guide' && (
        <section className="space-y-12" data-testid="proscenium-field-guide">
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
                {featuredFoundational.coverImageUrl ? (
                  <img
                    src={featuredFoundational.coverImageUrl}
                    alt={featuredFoundational.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-center"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-8 text-white/70 font-serif italic text-2xl">
                    {featuredFoundational.title}
                  </div>
                )}
                <div className="absolute top-4 left-4 rounded-lg bg-black/80 text-white px-3 py-1 font-mono text-[9px] uppercase tracking-[0.24em]">
                  FLAGSHIP FOUNDATIONAL EDITION
                </div>
              </div>

              <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between space-y-6">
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

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyEditionUrl(featuredFoundational)}
                      className="px-3 py-2 rounded-xl border border-nous-border/80 bg-nous-base text-nous-subtle hover:text-nous-text font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                      title="Copy Canonical Public URL"
                    >
                      {copiedSlugNotice === featuredFoundational.id ? (
                        <>
                          <Check size={12} className="text-[#109E6C]" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Share2 size={12} />
                          <span>Share URL</span>
                        </>
                      )}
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
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {secondaryFoundational.map((edition) => (
                <article
                  key={edition.id}
                  className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card shadow-xs flex flex-col justify-between overflow-hidden"
                >
                  <div>
                    <div className="relative aspect-[16/10] bg-[#121214] overflow-hidden border-b border-nous-border/80">
                      {edition.coverImageUrl ? (
                        <img
                          src={edition.coverImageUrl}
                          alt={edition.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-center hover:scale-[1.02] transition-transform duration-500"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center p-6 text-white/70 font-serif italic text-xl">
                          {edition.title}
                        </div>
                      )}
                      <div className="absolute top-3 left-3 rounded-lg bg-black/80 text-white px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.2em]">
                        {edition.content?.tombstone?.accession_note || 'FOUNDATIONAL EDITION'}
                      </div>
                    </div>

                    <div className="p-6 sm:p-8 space-y-4">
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
                        onClick={() => onSelectZine(edition)}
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

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyEditionUrl(edition)}
                        className="px-2.5 py-1.5 rounded-xl border border-nous-border/80 bg-nous-surface text-nous-subtle hover:text-nous-text font-mono text-[9px] uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                        title="Copy Canonical Public URL"
                      >
                        {copiedSlugNotice === edition.id ? (
                          <>
                            <Check size={11} className="text-[#109E6C]" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Share2 size={11} />
                            <span>Share</span>
                          </>
                        )}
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

                      {canEditFoundational && (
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
                  {fieldGuide.stapleReference.coverImageUrl ? (
                    <img
                      src={fieldGuide.stapleReference.coverImageUrl}
                      alt={fieldGuide.stapleReference.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-4 font-serif italic text-white/80">
                      {fieldGuide.stapleReference.title}
                    </div>
                  )}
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
                    data-testid="proscenium-staple-embed-btn"
                    onClick={() => setEmbedTargetZine(fieldGuide.stapleReference)}
                    className="px-4 py-2 rounded-xl border border-[#109E6C]/40 bg-[#E6F7F0]/60 dark:bg-emerald-950/30 text-[#0D7A53] dark:text-emerald-300 hover:border-[#109E6C] font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Code2 size={12} />
                    <span>Embed Edition</span>
                  </button>
                </div>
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
          <SeasonalIntelligencePanel
            uid={uid}
            userHandle={handle}
            canCurateStage={canEditFoundational}
            communityZines={communityZines}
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

          {/* Exhibition Filter Pills */}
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

          {isLoadingZines ? (
            <div className="py-24 text-center space-y-3">
              <Loader2 size={24} className="animate-spin text-[#6E1E24] dark:text-[#C48B92] mx-auto" />
              <p className="font-mono text-[10px] uppercase tracking-widest text-nous-subtle">
                CURATING PUBLIC STAGE EXHIBITIONS...
              </p>
            </div>
          ) : filteredStageZines.length === 0 ? (
            <div className="py-20 text-center rounded-3xl border border-dashed border-nous-border/80 p-8 space-y-3">
              <p className="font-serif italic text-2xl text-nous-subtle">
                No exhibitions currently match this filter.
              </p>
              <button
                type="button"
                onClick={() => setStageFilter('all')}
                className="font-mono text-[10px] uppercase tracking-widest text-[#6E1E24] dark:text-rose-300 underline"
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
                    isFeatured={true}
                    audience="proscenium"
                  />
                </section>
              )}

              {gridZines.length > 0 && (
                <section className="space-y-4 pt-4 border-t border-nous-border">
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.24em] text-nous-subtle">
                    <span>EXHIBITION ARCHIVE & READING QUEUE</span>
                    <span>{gridZines.length} MONOGRAPHS</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                    {gridZines.map((zine) => (
                      <PublicationCard
                        key={zine.id}
                        zine={zine}
                        onOpen={() => onSelectZine(zine)}
                        onOpenEmbed={(target) => setEmbedTargetZine(target)}
                        audience="proscenium"
                      />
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
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300">
                {requestSentNotice}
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
                onChange={(e) => setCirculationQuery(e.target.value)}
                placeholder="Search by @handle (e.g. @julian_monolith, @elena_noir), edition title, #tag, or thesis..."
                className="w-full bg-transparent font-serif text-base text-nous-text placeholder:text-nous-subtle/65 focus:outline-none"
              />
              {circulationQuery && (
                <button
                  type="button"
                  onClick={() => setCirculationQuery('')}
                  aria-label="Clear circulation search"
                  className="p-1.5 rounded-lg text-nous-subtle hover:text-nous-text transition-colors cursor-pointer shrink-0"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'All Visible' },
                    { id: 'mine', label: 'My Editions' },
                    { id: 'friends', label: 'Connected Friends' },
                    { id: 'public', label: 'Public Only' },
                    { id: 'private', label: 'Private Vault' },
                  ] as { id: CirculationScopeFilter; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={circulationScope === tab.id}
                    onClick={() => setCirculationScope(tab.id)}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-xl font-mono text-[10px] uppercase tracking-wider border transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                      circulationScope === tab.id
                        ? 'bg-[#6E1E24] text-white border-[#6E1E24] font-semibold'
                        : 'bg-nous-base text-nous-subtle border-nous-border/80 hover:text-nous-text'
                    }`}
                  >
                    {tab.label} ({circulationFeed.counts[tab.id]})
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-nous-subtle">
                <span>QUICK HANDLES:</span>
                {['julian_monolith', 'sylvia_dossier', 'elena_noir'].map((sampleH) => (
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
            </div>
          </div>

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
                      dispatchFriendRequestToHandle(circulationFeed.searchedAuthor!.handle)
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

          {/* Collapsible Friends & Connection Requests Tray */}
          {isPeersDrawerOpen && (
            <div className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card p-6 sm:p-8 shadow-xs grid lg:grid-cols-12 gap-8">
              <div className="lg:col-span-5 space-y-5 lg:border-r lg:border-nous-border/60 lg:pr-8">
                <div className="space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle">
                    CONNECT BY HANDLE
                  </span>
                  <h3 className="font-serif italic text-2xl text-nous-text">
                    Add Friend Connection
                  </h3>
                  <p className="font-serif text-xs text-nous-subtle leading-relaxed">
                    Connected friends see each other’s friends-only editions and digests inside Circulation. Private vault drafts remain strictly yours.
                  </p>
                </div>

                <form onSubmit={handleSendRequest} className="flex items-center gap-2">
                  <label htmlFor="connect-friend-handle-input" className="sr-only">
                    Curator handle to connect
                  </label>
                  <input
                    id="connect-friend-handle-input"
                    type="text"
                    placeholder="@handle (e.g. @claire_vellum)"
                    value={newFriendHandle}
                    onChange={(e) => setNewFriendHandle(e.target.value)}
                    className="flex-1 rounded-xl bg-nous-base border border-nous-border px-3.5 py-2.5 font-mono text-xs text-nous-text focus:outline-none focus:border-[#6E1E24]"
                  />
                  <button
                    type="submit"
                    disabled={!newFriendHandle.trim()}
                    className="px-4 py-2.5 rounded-xl bg-[#6E1E24] text-white font-mono text-[10px] font-semibold uppercase tracking-wider hover:bg-[#85252c] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Send Invite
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
              </div>

              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between border-b border-nous-border/60 pb-3">
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-nous-text font-semibold tabular-nums">
                    CONNECTED FRIENDS ({friends.length})
                  </span>
                  <span className="font-mono text-[9.5px] text-nous-subtle">
                    FRIENDS & PUBLIC EDITIONS VISIBLE
                  </span>
                </div>

                {friends.length === 0 ? (
                  <p className="font-serif italic text-sm text-nous-subtle py-4">
                    No friends connected yet. Search any @handle above to view public circulations or send an invite.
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
                            src={
                              friend.avatarUrl ||
                              createEditorialSvgDataUri(friend.handle, 'Editorial')
                            }
                            alt={friend.displayName}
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
                              @{friend.handle} · {friend.mutualCount || 0} mutual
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
                            onClick={() => handleToggleBlock(friend.uid)}
                            className="px-2.5 py-1.5 rounded-xl border border-nous-border text-nous-subtle hover:text-rose-500 hover:border-rose-400 font-mono text-[9.5px] uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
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
                return (
                  <article
                    key={entry.id}
                    className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card p-6 flex flex-col justify-between gap-5 shadow-xs hover:border-nous-text/35 transition-colors"
                  >
                    <div className="space-y-3.5">
                      {/* Unboxed Metadata Kicker (Zero-Pill Discipline) */}
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                        <span
                          className={
                            entry.audience === 'clique' || entry.audience === 'maison'
                              ? 'text-[#6E1E24] dark:text-rose-300 font-semibold'
                              : entry.audience === 'private'
                              ? 'text-nous-text font-semibold'
                              : 'text-[#0D7A53] dark:text-emerald-300 font-semibold'
                          }
                        >
                          {formatAudienceLabel(entry.audience)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {entry.isOwn
                            ? 'Your Portfolio'
                            : entry.isFriendAuthor
                            ? 'Friend'
                            : 'Public'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {new Date(entry.publishedAt).toLocaleDateString()}
                        </span>
                      </div>

                      {entry.coverUrl && (
                        <div className="aspect-[16/10] rounded-2xl overflow-hidden bg-[#121214] border border-nous-border/60">
                          <img
                            src={entry.coverUrl}
                            alt={entry.title}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              const target = e.currentTarget;
                              target.onerror = null;
                              target.src = createEditorialSvgDataUri(entry.title, 'Editorial');
                            }}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}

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
                          onClick={() => handleOpenCirculationEntry(entry)}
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
                            onClick={() => handleLikeDigest(entry.sourceDigest!.id)}
                            className="px-3 py-2 rounded-xl border border-nous-border bg-nous-base hover:border-[#6E1E24] text-nous-text font-mono text-[10px] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
                            aria-label={`Record resonance for ${entry.title}`}
                          >
                            <Heart size={12} className="text-[#6E1E24] dark:text-rose-400" />
                            <span>{entry.likes}</span>
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleCopyCirculationLink(entry)}
                        className="px-3 py-2 rounded-xl border border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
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
                            <span>Copy Link</span>
                          </>
                        )}
                      </button>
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
        onCreated={(d) => {
          setFriendDigests(getFriendDigests(uid));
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
    </ChamberInterior>
  );
};
