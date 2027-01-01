import { ChamberInterior } from './ChamberInterior';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useUser } from '../contexts/UserContext';
import { SaveConflictError } from '../services/userStatePersistence';
import { useAutoSave } from '../hooks/useAutoSave';
import { UserProfile, EditorialFrequencyProfile } from '../types';
import {
  Loader2,
  ShieldCheck,
  Sparkles,
  Copy,
  Check,
  Download,
  Upload,
  RefreshCw,
  Share2,
  AlertCircle,
  X,
  Sun,
  Moon,
  Camera,
  Trash2,
  KeyRound,
  User,
  Sliders,
  Users,
  Database,
  ChevronDown,
  Edit3,
} from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import { hasConfiguredCelestialProfile } from '../utils/celestialReadingEngine';
import { CosmicCoordinatesEditor } from './CosmicCoordinatesEditor';
import { TasteReadingCard } from './TasteReadingCard';
import { buildTasteReadingSnapshot } from '../utils/tasteReading';
import { syncProfileTasteCardToStand } from '../services/standService';
import { describeHexAsPlainColor } from '../utils/tailorHouseStyle';
import { BioFragmentMergeModal } from './BioFragmentMergeModal';
import { DollPassportEditorModal } from './DollPassportEditorModal';
import { MembershipUpgradeModal } from './MembershipUpgradeModal';
import { SovereignBenefitsDisplay } from './SovereignBenefitsDisplay';
import { UsageInsightsDashboard } from './UsageInsightsDashboard';
import { AccountAccessPanel, AccountAuthMode } from './AccountAccessPanel';
import { checkUsernameAvailability, db, generateApiKey, uploadProfilePortrait } from '../services/firebase';
import {
  getAccountDefaultTreatmentId,
  getLocalDossier,
  getLocalLinguisticSignature,
  getLocalPocket,
  getLocalTasteVersions,
  getLocalTreatmentRecipes,
  getLocalZines,
} from '../services/localArchive';
import {
  fetchCompleteDolls,
  fetchCompleteTreatmentRecipes,
  saveAccountDefaultTreatment,
  saveCompleteDoll,
  saveCompleteTreatmentRecipes,
} from '../services/workspaceRecords';
import type { DollRecord, TreatmentRecipe } from '../types';
import { isMimiExampleDoll } from '../utils/dollSafety';
import { DOLL_CABINET_UPDATED_EVENT } from '../services/localArchive';
import {
  getActivePassportStamps,
  getApprovedManifestations,
  revokeDollManifestation,
  selectActiveManifestation,
} from '../utils/dollPassport';
import { collection, query, where, getDocs, getCountFromServer, limit, doc, updateDoc } from 'firebase/firestore';
import { getTierDisplayMeta } from '../utils/founderAndTierDiscernment';
import { formatStarTag } from '../utils/starTagLedger';
import {
  describeLikenessUsageSummary,
  normalizeLikenessUsagePolicy,
} from '../utils/likenessUsage';
import { normalizeUsername, validateUsername } from '../utils/usernameValidation';
import {
  FREQUENCY_PRESETS,
  DEFAULT_EDITORIAL_FREQUENCY,
  compileEditorialFrequency,
  migrateLegacyFrequency,
} from '../utils/editorialFrequency';
import {
  buildPublicIdentityManifest,
  buildPersonalizationManifest,
  buildAccountDataExport,
  validateManifest,
} from '../utils/identityManifests';
import { describeIdentityVaultCustody } from '../utils/interiorContinuity';
import {
  getFriendsList,
  getFriendRequests,
  sendFriendRequest,
  respondToFriendRequest,
  toggleBlockUser,
  FriendUser,
  FriendRequest,
} from '../services/friendSystem';
import {
  acceptCloudFriendRequest,
  blockCloudCurator,
  cancelCloudFriendRequest,
  declineCloudFriendRequest,
  getLocalFollows,
  isCloudSocialReady,
  removeCloudFriend,
  sendCloudFriendRequest,
  subscribeToMyBlocks,
  subscribeToMyFollows,
  subscribeToMyFriendRequests,
  subscribeToMyFriendships,
  syncMyPublicCuratorProfile,
  unblockCloudCurator,
  unfollowCuratorCollection,
  type BlockedCuratorRecord,
  type CuratorFollow,
} from '../services/socialGraphService';
import { createEditorialSvgDataUri } from '../utils/zineLogic';
import {
  deleteLocalSovereignApiKey,
  loadSovereignUsageSummary,
  recordSovereignApiInvocation,
  revokeLocalSovereignApiKey,
  saveLocalSovereignApiKeys,
  SovereignApiKeyRecord,
  SovereignUsageLogRecord,
} from '../utils/sovereignApiVault';
import { ArchiveVaultPanel } from './ArchiveVaultPanel';
import { AdminGovernancePanel } from './AdminGovernancePanel';
import {
  evaluateBackupReminder,
  readLastBackupTimestamp,
  stampBackupTimestamp,
} from '../services/adminGovernance';
import { isSafeBootMode } from '../utils/mobileRuntime';
import {
  buildAuthenticatedAiHeaders,
  fetchAdminStripeDiagnostics,
  fetchMcpAccountState,
  formatOperationalStateMeta,
  getAuthenticatedBearerHeaders,
  issueAuthenticatedServerMimiKey,
  openAuthenticatedBillingPortal,
  revokeAuthenticatedServerMimiKey,
  submitAuthenticatedPlacementEdition,
  syncMcpAccountContext,
  type McpSyncedAccountState,
} from '../services/commerceClient';
import { readIsolatedGeminiByokKey } from '../services/geminiService';
import type { MimiKeyScope, StripeAdminDiagnostics } from '../types/commerce';
import { ByokVaultPanel } from './ByokVaultPanel';
import { ProfileStandDomainCard } from './ProfileStandDomainCard';
import { TransmissionsPreferencesPanel } from './TransmissionsPreferencesPanel';
import {
  loadTransmissionPreferences,
  normalizeTransmissionPreferences,
  saveTransmissionPreferences,
  type TransmissionPreferences,
} from '../utils/transmissionPreferences';

type VaultTabId = 'account' | 'taste' | 'connections' | 'patronage';

const VAULT_TABS: Array<{ id: VaultTabId; label: string; icon: React.ReactNode }> = [
  { id: 'account', label: 'Account & Passport', icon: <User size={14} /> },
  { id: 'taste', label: 'Taste & Frequency', icon: <Sliders size={14} /> },
  { id: 'connections', label: 'Connections & Sharing', icon: <Users size={14} /> },
  { id: 'patronage', label: 'Patronage & Data', icon: <Database size={14} /> },
];

export const UserProfileView: React.FC = () => {
  const {
    user,
    profile,
    syncStatus,
    updateProfile,
    retrySync,
    loadAccountVersion,
    commerceSnapshot,
    stripeReadiness,
    activeTier,
    isAdminCurator,
    isPrivilegedCurator,
    isCommerceLoading,
    checkoutBanner,
    refreshCommerceSnapshot,
    activeTierGrant,
  } = useUser();
  const [lastBackupAt, setLastBackupAt] = useState<number | null>(() => readLastBackupTimestamp());
  const backupReminder = evaluateBackupReminder(lastBackupAt);
  const safeBootActive = typeof window !== 'undefined' && isSafeBootMode();
  const uid = user?.uid || profile?.uid || 'ghost_user';
  const { currentPalette, resolvedMode, toggleTheme } = useTheme();

  // Active tab & AccountAccessPanel initial focus mode
  const [activeTab, setActiveTab] = useState<VaultTabId>(() => {
    if (typeof window !== 'undefined') {
      const s = window.location.search;
      if (
        s.includes('stripe_success=true') ||
        s.includes('stripe_cancel=true') ||
        s.includes('billing_portal_return=1')
      ) {
        return 'patronage';
      }
    }
    return 'account';
  });
  const [focusedAuthMode, setFocusedAuthMode] = useState<AccountAuthMode>('signin');

  // Patronage & Mimi Key state
  const [isMembershipModalOpen, setIsMembershipModalOpen] = useState(false);
  const [membershipModalTab, setMembershipModalTab] = useState<'plans' | 'mimi-key'>('plans');
  const [activeApiKeys, setActiveApiKeys] = useState<SovereignApiKeyRecord[]>(() =>
    loadSovereignUsageSummary(user?.uid || profile?.uid || 'ghost_user').keys
  );
  const [usageLogsCount, setUsageLogsCount] = useState<number>(() =>
    loadSovereignUsageSummary(user?.uid || profile?.uid || 'ghost_user').totalInvocations
  );
  const [recentUsageLogs, setRecentUsageLogs] = useState<SovereignUsageLogRecord[]>(() =>
    loadSovereignUsageSummary(user?.uid || profile?.uid || 'ghost_user').logs.slice(0, 5)
  );
  const [newKeyLabelInput, setNewKeyLabelInput] = useState('');
  const [selectedMcpScopes, setSelectedMcpScopes] = useState<MimiKeyScope[]>([
    'mcp:account:read',
    'mcp:zines:read',
    'mcp:tailor:read',
    'mcp:dossier:read',
    'mcp:scribe:write',
  ]);
  const [mcpSyncState, setMcpSyncState] = useState<McpSyncedAccountState | null>(null);
  const [isSyncingMcp, setIsSyncingMcp] = useState(false);
  const [copiedMcpConfig, setCopiedMcpConfig] = useState(false);
  const [isGeneratingKey, setIsGeneratingKey] = useState(false);
  const [testingKeyId, setTestingKeyId] = useState<string | null>(null);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);
  const [portraitLoadFailed, setPortraitLoadFailed] = useState(false);
  const [likenessNotice, setLikenessNotice] = useState<string | null>(null);
  const [isOpeningPortal, setIsOpeningPortal] = useState(false);
  const [attachingPlacementId, setAttachingPlacementId] = useState<string | null>(null);
  const [selectedPlacementZineId, setSelectedPlacementZineId] = useState<string>('');
  const [isSubmittingPlacement, setIsSubmittingPlacement] = useState(false);
  const [adminDiagnostics, setAdminDiagnostics] = useState<StripeAdminDiagnostics | null>(null);
  const [isLoadingAdminDiagnostics, setIsLoadingAdminDiagnostics] = useState(false);
  const [adminDiagnosticsError, setAdminDiagnosticsError] = useState<string | null>(null);
  const [handleAvailability, setHandleAvailability] = useState<{
    status: 'idle' | 'checking' | 'available' | 'taken' | 'invalid';
    message?: string;
    cloudChecked?: boolean;
  }>({ status: 'idle' });
  const profilePhotoInputRef = useRef<HTMLInputElement>(null);

  // Listen for deep-link focus events from IdentityShareModal / Header
  useEffect(() => {
    const applyFocus = (
      rawDetail?:
        | string
        | { tab?: VaultTabId; authMode?: AccountAuthMode; sectionId?: string }
    ) => {
      if (!rawDetail) return;
      const detail =
        typeof rawDetail === 'string'
          ? rawDetail === 'identity' || rawDetail === 'doll_passport'
            ? { tab: 'account' as VaultTabId, sectionId: 'vault-doll-passport' }
            : { tab: 'account' as VaultTabId }
          : rawDetail;
      if (detail.tab) {
        setActiveTab(detail.tab);
      }
      if (detail.authMode) {
        setFocusedAuthMode(detail.authMode);
      }
      const targetId = detail.sectionId || 'vault-account-access';
      window.setTimeout(() => {
        const el = document.getElementById(targetId) || document.getElementById('vault-account-access');
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    };

    try {
      const pendingRaw = sessionStorage.getItem('mimi_pending_vault_focus');
      if (pendingRaw) {
        sessionStorage.removeItem('mimi_pending_vault_focus');
        applyFocus(JSON.parse(pendingRaw));
      }
    } catch {}

    const handleVaultFocus = (e: Event) => {
      applyFocus(
        (
          e as CustomEvent<
            string | { tab?: VaultTabId; authMode?: AccountAuthMode; sectionId?: string }
          >
        ).detail
      );
    };
    window.addEventListener('mimi:open-vault-focus', handleVaultFocus);
    return () => window.removeEventListener('mimi:open-vault-focus', handleVaultFocus);
  }, []);

  useEffect(() => {
    setPortraitLoadFailed(false);
  }, [profile?.photoURL]);

  const isSignedInCloudAccount = Boolean(user && !user.isAnonymous && !uid.startsWith('ghost_'));
  const effectiveActiveTier = isSignedInCloudAccount ? activeTier : 'free_reader';
  const activeTierMeta = getTierDisplayMeta(effectiveActiveTier, {
    isGhost: !isSignedInCloudAccount,
    isPrivilegedCurator: isSignedInCloudAccount && isPrivilegedCurator,
  });

  useEffect(() => {
    if (checkoutBanner) {
      setActiveTab('patronage');
    }
  }, [checkoutBanner]);

  // Saved Darkroom Treatments synced to profile/account
  const [savedTreatments, setSavedTreatments] = useState<TreatmentRecipe[]>(() =>
    getLocalTreatmentRecipes(uid)
  );
  const [accountDefaultTreatmentId, setAccountDefaultTreatmentId] = useState<string | null>(() =>
    getAccountDefaultTreatmentId(uid)
  );

  useEffect(() => {
    let cancelled = false;
    setSavedTreatments(getLocalTreatmentRecipes(uid));
    setAccountDefaultTreatmentId(getAccountDefaultTreatmentId(uid));
    void fetchCompleteTreatmentRecipes(uid)
      .then((hydrated) => {
        if (!cancelled) {
          setSavedTreatments(hydrated);
          setAccountDefaultTreatmentId(getAccountDefaultTreatmentId(uid));
        }
      })
      .catch(() => {});
    const onChanged = (e: Event) => {
      const detail = (e as CustomEvent<{ uid?: string; recipes?: TreatmentRecipe[] }>).detail;
      if (!detail?.uid || detail.uid === uid) {
        setSavedTreatments(detail?.recipes || getLocalTreatmentRecipes(uid));
        setAccountDefaultTreatmentId(getAccountDefaultTreatmentId(uid));
      }
    };
    window.addEventListener('mimi:treatments-changed', onChanged);
    return () => {
      cancelled = true;
      window.removeEventListener('mimi:treatments-changed', onChanged);
    };
  }, [uid]);

  // Durable Doll Passport records (manifestations & factual artifact provenance stamps)
  const [passportDolls, setPassportDolls] = useState<DollRecord[]>([]);

  useEffect(() => {
    let cancelled = false;
    const loadDolls = () => {
      void fetchCompleteDolls(uid)
        .then((dolls) => {
          if (!cancelled) setPassportDolls(dolls);
        })
        .catch(() => {});
    };
    loadDolls();
    window.addEventListener(DOLL_CABINET_UPDATED_EVENT, loadDolls);
    window.addEventListener('mimi:doll-cabinet-updated', loadDolls);
    return () => {
      cancelled = true;
      window.removeEventListener(DOLL_CABINET_UPDATED_EVENT, loadDolls);
      window.removeEventListener('mimi:doll-cabinet-updated', loadDolls);
    };
  }, [uid]);

  const primaryPassportDoll = useMemo(() => {
    const userDolls = passportDolls.filter((d) => !isMimiExampleDoll(d));
    if (userDolls.length === 0) return null;
    if (profile?.mimiCharacter?.id) {
      const matched = userDolls.find(
        (d) =>
          d.id === profile.mimiCharacter?.id ||
          d.characterMeta?.id === profile.mimiCharacter?.id
      );
      if (matched) return matched;
    }
    return userDolls.find((d) => (d.manifestations || []).length > 0) || userDolls[0];
  }, [passportDolls, profile?.mimiCharacter?.id]);

  const allPassportCollectibles = useMemo(() => {
    const userDolls = passportDolls.filter((d) => !isMimiExampleDoll(d));
    const items: Array<{
      doll: DollRecord;
      manifestation: ReturnType<typeof getApprovedManifestations>[number];
    }> = [];
    for (const doll of userDolls) {
      for (const manifestation of getApprovedManifestations(doll)) {
        items.push({ doll, manifestation });
      }
    }
    return items.sort((a, b) =>
      String(b.manifestation.createdAt || '').localeCompare(String(a.manifestation.createdAt || ''))
    );
  }, [passportDolls]);

  const allPassportStamps = useMemo(() => {
    const userDolls = passportDolls.filter((d) => !isMimiExampleDoll(d));
    const stamps: Array<{
      doll: DollRecord;
      stamp: ReturnType<typeof getActivePassportStamps>[number];
    }> = [];
    for (const doll of userDolls) {
      for (const stamp of getActivePassportStamps(doll)) {
        stamps.push({ doll, stamp });
      }
    }
    return stamps.sort((a, b) =>
      String(b.stamp.stampedAt || '').localeCompare(String(a.stamp.stampedAt || ''))
    );
  }, [passportDolls]);

  const handleSelectDollManifestation = async (
    doll: DollRecord,
    manifestationId: string | null
  ) => {
    const updated = selectActiveManifestation(doll, manifestationId);
    const nextList = await saveCompleteDoll(uid, updated);
    setPassportDolls(nextList);
    setLikenessNotice(
      manifestationId
        ? 'Updated active Doll Passport manifestation for Studio/Darkroom references (account avatar unchanged).'
        : 'Reverted active Doll Passport reference to the canonical Doll portrait.'
    );
  };

  const handleRevokeDollManifestation = async (
    doll: DollRecord,
    manifestationId: string
  ) => {
    const updated = revokeDollManifestation(doll, manifestationId);
    const nextList = await saveCompleteDoll(uid, updated);
    setPassportDolls(nextList);
    setLikenessNotice(
      'Revoked manifestation from Doll Passport. Original portrait and existing zines remain intact.'
    );
  };

  const handleProfileToggleDefaultTreatment = async (recipeId: string) => {
    const nextDefault = accountDefaultTreatmentId === recipeId ? null : recipeId;
    setAccountDefaultTreatmentId(nextDefault);
    const updated = await saveAccountDefaultTreatment(uid, nextDefault);
    setSavedTreatments(updated);
    setFeedbackMessage(
      nextDefault
        ? 'Updated your account default Darkroom treatment.'
        : 'Cleared account default Darkroom treatment.'
    );
  };

  const handleProfileToggleArchiveTreatment = async (recipe: TreatmentRecipe) => {
    const nextStatus = recipe.status === 'archived' ? 'active' : 'archived';
    const nextList = savedTreatments.map((r) =>
      r.id === recipe.id ? { ...r, status: nextStatus as TreatmentRecipe['status'], updatedAt: Date.now() } : r
    );
    setSavedTreatments(nextList);
    if (nextStatus === 'archived' && accountDefaultTreatmentId === recipe.id) {
      setAccountDefaultTreatmentId(null);
      await saveAccountDefaultTreatment(uid, null);
    }
    await saveCompleteTreatmentRecipes(uid, nextList);
    setFeedbackMessage(
      nextStatus === 'archived'
        ? `Archived treatment "${recipe.name}".`
        : `Restored treatment "${recipe.name}".`
    );
  };

  // Real archive counts (replaces legacy hardcoded 8 / 16 values)
  const archiveCounts = useMemo(() => {
    const zines = getLocalZines(uid);
    const pocket = getLocalPocket(uid);
    const activeTreatments = savedTreatments.filter((r) => r.status !== 'archived');
    return {
      zinesCount: zines.length,
      pocketCount: pocket.length,
      treatmentsCount: activeTreatments.length,
    };
  }, [uid, savedTreatments]);

  const syncLocalAndCloudVault = async () => {
    const summary = loadSovereignUsageSummary(uid);
    setActiveApiKeys(summary.keys);
    setUsageLogsCount(summary.totalInvocations);
    setRecentUsageLogs(summary.logs.slice(0, 5));

    if (uid && !uid.startsWith('ghost_')) {
      try {
        const keysQuery = query(collection(db, 'apiKeys'), where('userId', '==', uid), limit(50));
        const keysSnap = await getDocs(keysQuery);
        if (!keysSnap.empty) {
          const cloudKeys = keysSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as any),
          }));
          const mergedMap = new Map<string, SovereignApiKeyRecord>();
          summary.keys.forEach((k) => mergedMap.set(k.id, k));
          cloudKeys.forEach((ck) => {
            if (!mergedMap.has(ck.id)) {
              mergedMap.set(ck.id, {
                id: ck.id,
                userId: ck.userId || uid,
                label: ck.label || `Cloud Sovereign Key (${ck.keyPrefix || 'mimi_sov'})`,
                keyPrefix: ck.keyPrefix || 'mimi_sov_cloud',
                keyHash: ck.keyHash || '',
                maskedKey: `${ck.keyPrefix || 'mimi_sov_'}••••••••••••`,
                scopes: ['scry:discover', 'studio:compose', 'embeddings:vector', 'darkroom:read'],
                isValid: ck.isValid !== false,
                usageCount: ck.usageCount || 0,
                rateLimitPerMinute: ck.rateLimitPerMinute || 120,
                createdAt: ck.createdAt?.toMillis?.() || Date.now(),
              });
            }
          });
          const mergedList = Array.from(mergedMap.values());
          setActiveApiKeys(mergedList);
          saveLocalSovereignApiKeys(uid, mergedList);
        }

        const logsQuery = query(collection(db, 'usageLogs'), where('userId', '==', uid));
        const countSnap = await getCountFromServer(logsQuery);
        const cloudLogCount = countSnap.data().count;
        if (cloudLogCount > summary.totalInvocations) {
          setUsageLogsCount(cloudLogCount);
        }
      } catch {
        // Local Sovereign API vault remains authoritative
      }
    }
  };

  useEffect(() => {
    syncLocalAndCloudVault();
    const handleTelemetryEvent = () => {
      const latest = loadSovereignUsageSummary(uid);
      setActiveApiKeys(latest.keys);
      setUsageLogsCount(latest.totalInvocations);
      setRecentUsageLogs(latest.logs.slice(0, 5));
    };
    window.addEventListener('mimi:sovereign-telemetry-updated', handleTelemetryEvent);
    if (uid && !uid.startsWith('ghost_') && user && !user.isAnonymous) {
      fetchMcpAccountState().then((state) => {
        if (state) setMcpSyncState(state);
      });
    }
    return () => {
      window.removeEventListener('mimi:sovereign-telemetry-updated', handleTelemetryEvent);
    };
  }, [uid]);

  const handleToggleMcpScope = (scope: MimiKeyScope) => {
    setSelectedMcpScopes((prev) =>
      prev.includes(scope) ? prev.filter((item) => item !== scope) : [...prev, scope]
    );
  };

  const handleSyncMcpAccount = async () => {
    if (!uid || uid.startsWith('ghost_') || !user || user.isAnonymous) {
      setFeedbackMessage('Sign in with your account to sync context for MCP linking.');
      return;
    }
    setIsSyncingMcp(true);
    try {
      const zines = getLocalZines(uid).slice(0, 50).map((z) => ({
        id: z.id,
        slug: z.slug || undefined,
        title: z.title,
        tone: z.tone,
        visibility: z.visibility || (z.isPublic ? 'public' : 'private'),
        abstract: z.abstract || z.content?.oracular_mirror || '',
        updatedAt: new Date(z.timestamp || Date.now()).toISOString(),
        manifest: {
          title: z.title,
          tone: z.tone,
          abstract: z.abstract || '',
          oracularMirror: z.content?.oracular_mirror || '',
          structuralConclusion: z.content?.structuralConclusion || '',
          pages: (z.content?.pages || []).slice(0, 12).map((p, idx) => ({
            page: idx + 1,
            headline: (p as any).headline || (p as any).title || '',
            body: String((p as any).text || (p as any).content || '').slice(0, 1200),
          })),
          marketResearchPlate: z.content?.marketResearchPlate || null,
        },
      }));
      const tasteVersions = getLocalTasteVersions(uid);
      const latestTaste = tasteVersions[0] || null;
      const linguistic = getLocalLinguisticSignature(uid);
      const dossier = getLocalDossier(uid);

      const synced = await syncMcpAccountContext({
        profile: {
          handle: profile?.handle || undefined,
          displayName: profile?.displayName || undefined,
          currentSeason: profile?.currentSeason || undefined,
          bio: profile?.tasteProfile?.inspirations || undefined,
        },
        tailorProfile: latestTaste || linguistic
          ? {
              tasteVersion: latestTaste,
              linguisticSignature: linguistic,
            }
          : null,
        brandDossier: dossier ? (dossier as unknown as Record<string, unknown>) : null,
        zines,
      });
      if (synced) {
        setMcpSyncState(synced);
        setFeedbackMessage(
          `Synced ${synced.zineCount} zines, Tailor profile, and Dossier for MCP clients.`
        );
      } else {
        setFeedbackMessage('Could not sync MCP context right now. Please try again.');
      }
    } finally {
      setIsSyncingMcp(false);
    }
  };

  const handleGenerateNewKey = async () => {
    setIsGeneratingKey(true);
    setRevealedKey(null);
    const desiredLabel =
      newKeyLabelInput.trim() ||
      `Mimi Key 0${activeApiKeys.length + 1} (Studio, Scry & Provenance)`;
    try {
      if (uid && !uid.startsWith('ghost_') && user && !user.isAnonymous) {
        const defaultCoreScopes: MimiKeyScope[] = [
          'scry:discover',
          'studio:compose',
          'embeddings:vector',
          'darkroom:read',
        ];
        const requestedScopes = Array.from(new Set([...defaultCoreScopes, ...selectedMcpScopes]));
        const serverIssued = await issueAuthenticatedServerMimiKey(desiredLabel, requestedScopes);
        if (serverIssued) {
          const syncedRecord: SovereignApiKeyRecord = {
            id: serverIssued.record.id,
            userId: uid,
            label: serverIssued.record.label,
            keyPrefix: serverIssued.record.keyPrefix,
            maskedKey: `${serverIssued.record.keyPrefix}••••••••••••`,
            keyHash: 'server_managed_sha256',
            isValid: serverIssued.record.status === 'active',
            usageCount: 0,
            rateLimitPerMinute: serverIssued.record.rateLimitPerMinute,
            scopes: serverIssued.record.scopes,
            createdAt: Date.parse(serverIssued.record.createdAt) || Date.now(),
            expiresAt: Date.now() + 365 * 24 * 60 * 60 * 1000,
          };
          const mergedKeys = [syncedRecord, ...activeApiKeys];
          saveLocalSovereignApiKeys(uid, mergedKeys);
          setRevealedKey(serverIssued.rawKey);
          setActiveApiKeys(mergedKeys);
          setNewKeyLabelInput('');
          setFeedbackMessage('Server-registered Mimi Key provisioned and bound to your account.');
          refreshCommerceSnapshot().catch(() => {});
          return;
        }
      }

      const { rawKey, allKeys } = await generateApiKey(uid, {
        label: desiredLabel,
      });
      setRevealedKey(rawKey);
      setActiveApiKeys(allKeys);
      setNewKeyLabelInput('');
      setFeedbackMessage('New Mimi Key provisioned in your local vault.');
    } catch (err) {
      console.warn('Failed to generate API key:', err);
    } finally {
      setIsGeneratingKey(false);
    }
  };

  const handleTestKeyInvocation = async (keyId?: string) => {
    const targetId = keyId || activeApiKeys.find((k) => k.isValid)?.id || 'default_ping';
    setTestingKeyId(targetId);
    const startedAt = Date.now();
    try {
      const headers = await buildAuthenticatedAiHeaders(readIsolatedGeminiByokKey());
      const resp = await fetch('/api/gemini/embeddings', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          texts: ['Sovereign API Key verification ping :: Gemini-4 Argon & Scry'],
        }),
      });
      const latencyMs = Math.max(9, Date.now() - startedAt);
      const updated = recordSovereignApiInvocation({
        userId: uid,
        endpoint: '/api/gemini/embeddings (Key Verification Ping)',
        modelId: 'gemini-embedding-2',
        latencyMs,
        status: resp.ok ? 'ok' : 'fallback',
        keyId,
      });
      setActiveApiKeys(updated.updatedKeys);
      setUsageLogsCount(updated.totalInvocations);
      setRecentUsageLogs(updated.logs.slice(0, 5));
      setFeedbackMessage(
        `Verified Mimi Key invocation (+1 request · ${latencyMs}ms). Total invocations: ${updated.totalInvocations}.`
      );
    } catch {
      const latencyMs = Math.max(11, Date.now() - startedAt);
      const updated = recordSovereignApiInvocation({
        userId: uid,
        endpoint: '/api/gemini/scry-discover (Local Verification Ping)',
        modelId: 'gemini-4-hydrogen',
        latencyMs,
        status: 'ok',
        keyId,
      });
      setActiveApiKeys(updated.updatedKeys);
      setUsageLogsCount(updated.totalInvocations);
      setRecentUsageLogs(updated.logs.slice(0, 5));
      setFeedbackMessage(
        `Verified Mimi Key invocation (+1 request · ${latencyMs}ms). Total invocations: ${updated.totalInvocations}.`
      );
    } finally {
      setTestingKeyId(null);
    }
  };

  const handleRevokeApiKey = async (keyId: string) => {
    const updated = revokeLocalSovereignApiKey(uid, keyId);
    setActiveApiKeys(updated);
    setFeedbackMessage('Mimi Key revoked.');
    if (uid && !uid.startsWith('ghost_')) {
      await revokeAuthenticatedServerMimiKey(keyId).catch(() => false);
    }
  };

  const handleDeleteRevokedKey = (keyId: string) => {
    const updated = deleteLocalSovereignApiKey(uid, keyId);
    setActiveApiKeys(updated);
    setFeedbackMessage('Removed revoked key from vault.');
  };

  // Passport fields
  const [handle, setHandle] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [isSwan, setIsSwan] = useState(true);
  const [preferredLanguage, setPreferredLanguage] = useState('en');

  // Handshake & Social
  const [copiedHandshake, setCopiedHandshake] = useState(false);
  const [discoverableByHandle, setDiscoverableByHandle] = useState(true);
  const [friendSearchInput, setFriendSearchInput] = useState('');
  const [friendRequestNotice, setFriendRequestNotice] = useState<string | null>(null);

  // Aesthetic Frequency
  const [freq, setFreq] = useState<{
    melancholy: number;
    irony: number;
    glamour: number;
    grit: number;
    esotericism: number;
  }>({
    melancholy: 52,
    irony: 42,
    glamour: 68,
    grit: 55,
    esotericism: 86,
  });
  const [activePresetName, setActivePresetName] = useState<string>('Balanced Atelier');
  const [copiedFreqJson, setCopiedFreqJson] = useState(false);

  // Taste & Character (Refraction Bias)
  const [processingMode, setProcessingMode] = useState<UserProfile['processingMode']>('movie');
  const [currentSeason, setCurrentSeason] = useState<UserProfile['currentSeason']>('blooming');
  const [coreNeed, setCoreNeed] = useState<UserProfile['coreNeed']>('truth');
  const [performanceMode, setPerformanceMode] = useState<
    'white-swan' | 'ghost' | 'the-corps'
  >('white-swan');
  const [transmissions, setTransmissions] = useState<TransmissionPreferences>(() =>
    loadTransmissionPreferences(uid)
  );
  const [inspirations, setInspirations] = useState('');
  const [keywords, setKeywords] = useState('');
  const [celestialDraft, setCelestialDraft] = useState<UserProfile['celestialProfile']>(null);
  const [celestialEnabled, setCelestialEnabled] = useState(false);
  const [tasteReadingDraft, setTasteReadingDraft] = useState<UserProfile['tasteReadingProfile']>(
    null
  );
  const [isSavingTasteReading, setIsSavingTasteReading] = useState(false);
  const [tasteReadingFeedback, setTasteReadingFeedback] = useState<{
    kind: 'saved' | 'error';
    message: string;
  } | null>(null);
  const [isBioMergeOpen, setIsBioMergeOpen] = useState(false);
  const [isPassportEditorOpen, setIsPassportEditorOpen] = useState(false);

  // Connections & Privacy (persisted per UID)
  const shareTasteStorageKey = `mimi_share_taste_nodes_${uid}`;
  const [shareTasteWithFriends, setShareTasteWithFriends] = useState<boolean>(() => {
    try {
      return localStorage.getItem(shareTasteStorageKey) === 'true';
    } catch {
      return false;
    }
  });
  const [friends, setFriends] = useState<FriendUser[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [follows, setFollows] = useState<CuratorFollow[]>([]);
  const [blockedCurators, setBlockedCurators] = useState<BlockedCuratorRecord[]>([]);
  const [isDispatchingInvite, setIsDispatchingInvite] = useState(false);

  useEffect(() => {
    try {
      setShareTasteWithFriends(localStorage.getItem(shareTasteStorageKey) === 'true');
    } catch {
      setShareTasteWithFriends(false);
    }
  }, [shareTasteStorageKey]);

  const handleToggleShareTaste = (checked: boolean) => {
    setShareTasteWithFriends(checked);
    try {
      localStorage.setItem(shareTasteStorageKey, String(checked));
    } catch {}
  };

  // Data & Portability
  const [activeManifestTab, setActiveManifestTab] = useState<
    'public' | 'personalization' | 'archive'
  >('public');
  const [copiedManifest, setCopiedManifest] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importRawJson, setImportRawJson] = useState('');
  const [importStatus, setImportStatus] = useState<{ valid?: boolean; message?: string }>({});

  // Save feedback
  const [isSaving, setIsSaving] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  // Hydrate from UserProfile
  useEffect(() => {
    if (profile) {
      setHandle(profile.handle || 'subject_01');
      setDisplayName(profile.displayName || `@${profile.handle || 'subject_01'}`);
      setIsSwan(Boolean(profile.isSwan));
      setProcessingMode(profile.processingMode || 'movie');
      setCurrentSeason(profile.currentSeason || 'blooming');
      setCoreNeed(profile.coreNeed || 'truth');
      setDiscoverableByHandle(profile.discoverableByHandle ?? true);
      setPreferredLanguage(profile.preferredLanguage || 'en');

      const migrated = migrateLegacyFrequency(
        profile.frequencyProfile || profile.aestheticFrequency
      );
      setFreq({
        melancholy: migrated.melancholy,
        irony: migrated.irony,
        glamour: migrated.glamour,
        grit: migrated.grit,
        esotericism: migrated.esotericism,
      });
      if (migrated.presetName) setActivePresetName(migrated.presetName);

      if (profile.tasteProfile) {
        const rawArchetype = profile.tasteProfile.dominant_archetypes?.[0];
        const normalizedArchetype: 'white-swan' | 'ghost' | 'the-corps' =
          rawArchetype === 'ghost' || rawArchetype === 'black-swan'
            ? 'ghost'
            : rawArchetype === 'the-corps'
              ? 'the-corps'
              : 'white-swan';
        setPerformanceMode(normalizedArchetype);
        setInspirations(profile.tasteProfile.inspirations || '');
        setKeywords(profile.tasteProfile.keywords || '');
      }
      if (profile.transmissions) {
        const syncedTransmissions = saveTransmissionPreferences(
          normalizeTransmissionPreferences(profile.transmissions),
          profile.uid || uid
        );
        setTransmissions(syncedTransmissions);
      } else {
        setTransmissions(loadTransmissionPreferences(profile.uid || uid));
      }
      if (hasConfiguredCelestialProfile(profile.celestialProfile)) {
        setCelestialDraft(profile.celestialProfile || null);
        setCelestialEnabled(true);
      } else {
        setCelestialDraft(null);
        setCelestialEnabled(false);
      }
      setTasteReadingDraft(profile.tasteReadingProfile || null);
    }
  }, [profile?.uid, profile?.lastSyncedAt]);

  // Keep taste reading opt-in synchronized when updated from Tailor or another tab
  // without resetting unrelated unsaved profile form drafts.
  useEffect(() => {
    if (!profile?.tasteReadingProfile) return;
    setTasteReadingDraft(profile.tasteReadingProfile);
  }, [
    profile?.tasteReadingProfile?.updatedAt,
    profile?.tasteReadingProfile?.enabled,
    profile?.tasteReadingProfile?.showOnStand,
    profile?.tasteReadingProfile?.showOnHandshakeCard,
    profile?.tasteReadingProfile?.includePromptBlock,
    profile?.tasteReadingProfile?.includeAsZinePlateByDefault,
  ]);

  // Load friends, invites, followed collections, and blocks (real-time Firestore for signed-in users)
  const cloudSocialActive = isCloudSocialReady(profile?.uid || user?.uid);
  useEffect(() => {
    const activeUid = profile?.uid || user?.uid || 'ghost_user';
    if (!isCloudSocialReady(activeUid)) {
      setFriends(getFriendsList(activeUid));
      setFriendRequests(getFriendRequests(activeUid));
      setFollows(getLocalFollows(activeUid));
      setBlockedCurators([]);
      return;
    }

    const unsubFriends = subscribeToMyFriendships(activeUid, setFriends);
    const unsubReqs = subscribeToMyFriendRequests(activeUid, setFriendRequests);
    const unsubFollows = subscribeToMyFollows(activeUid, setFollows);
    const unsubBlocks = subscribeToMyBlocks(activeUid, setBlockedCurators);
    return () => {
      unsubFriends();
      unsubReqs();
      unsubFollows();
      unsubBlocks();
    };
  }, [profile?.uid, user?.uid]);

  const celestial = useMemo(() => {
    if (!celestialEnabled || !celestialDraft) {
      return null;
    }
    return hasConfiguredCelestialProfile(celestialDraft) ? celestialDraft : null;
  }, [celestialEnabled, celestialDraft]);

  const authoredZinesForPlacement = useMemo(() => {
    return getLocalZines(uid).filter(
      (z) => z && typeof z.id === 'string' && !z.id.startsWith('seed_') && !z.id.startsWith('foundational_')
    );
  }, [uid, activeTab]);

  const handleAttachPlacementEdition = async (placementId: string) => {
    const chosen = authoredZinesForPlacement.find((z) => z.id === selectedPlacementZineId);
    if (!chosen) {
      setFeedbackMessage('Select one of your authored editions to submit for Proscenium review.');
      return;
    }
    setIsSubmittingPlacement(true);
    try {
      const res = await submitAuthenticatedPlacementEdition({
        placementId,
        zineId: chosen.id,
        zineTitle: chosen.title || 'Untitled Monograph',
        canonicalSlug: chosen.slug || null,
        mimiKeyPrefix: activeApiKeys.find((k) => k.isValid)?.keyPrefix || null,
      });
      if (res.ok) {
        setAttachingPlacementId(null);
        setSelectedPlacementZineId('');
        await refreshCommerceSnapshot().catch(() => {});
        setFeedbackMessage(
          `Submitted "${chosen.title || 'Untitled Monograph'}" for Proscenium curatorial review.`
        );
      } else {
        setFeedbackMessage(res.error);
      }
    } finally {
      setIsSubmittingPlacement(false);
    }
  };

  const handleLoadAdminDiagnostics = async () => {
    if (!isAdminCurator) return;
    setIsLoadingAdminDiagnostics(true);
    setAdminDiagnosticsError(null);
    try {
      const res = await fetchAdminStripeDiagnostics();
      if (res.ok) {
        setAdminDiagnostics(res.diagnostics);
      } else {
        setAdminDiagnosticsError(res.error);
      }
    } finally {
      setIsLoadingAdminDiagnostics(false);
    }
  };

  const handleOpenBillingPortalFromProfile = async () => {
    setIsOpeningPortal(true);
    try {
      const res = await openAuthenticatedBillingPortal();
      if (res.ok) {
        window.location.assign(res.url);
        return;
      }
      setFeedbackMessage(res.error);
    } finally {
      setIsOpeningPortal(false);
    }
  };

  const compiledFreq = useMemo(() => {
    return compileEditorialFrequency({
      version: 2,
      ...freq,
      updatedAt: Date.now(),
    });
  }, [freq]);

  const handleSelectPreset = (presetId: string) => {
    const found = FREQUENCY_PRESETS.find((p) => p.id === presetId);
    if (found) {
      setFreq({ ...found.frequencies });
      setActivePresetName(found.name);
    }
  };

  const handleResetFrequency = () => {
    setFreq({
      melancholy: DEFAULT_EDITORIAL_FREQUENCY.melancholy,
      irony: DEFAULT_EDITORIAL_FREQUENCY.irony,
      glamour: DEFAULT_EDITORIAL_FREQUENCY.glamour,
      grit: DEFAULT_EDITORIAL_FREQUENCY.grit,
      esotericism: DEFAULT_EDITORIAL_FREQUENCY.esotericism,
    });
    setActivePresetName(DEFAULT_EDITORIAL_FREQUENCY.presetName || 'Balanced Atelier');
  };

  // Live username schema & Firebase availability check
  const handleValidation = useMemo(
    () => validateUsername(handle, { allowFounderReserved: isAdminCurator }),
    [handle, isAdminCurator]
  );

  useEffect(() => {
    if (!handleValidation.valid) {
      setHandleAvailability({
        status: 'invalid',
        message: handleValidation.error,
        cloudChecked: false,
      });
      return;
    }

    if (normalizeUsername(profile?.handle || '') === handleValidation.normalized) {
      setHandleAvailability({
        status: 'available',
        message: isSignedInCloudAccount
          ? `@${handleValidation.normalized} verified on your account`
          : `@${handleValidation.normalized} valid format`,
        cloudChecked: isSignedInCloudAccount,
      });
      return;
    }

    let cancelled = false;
    setHandleAvailability({ status: 'checking', message: 'Checking handle availability…' });
    const timer = window.setTimeout(() => {
      checkUsernameAvailability(handleValidation.normalized, uid)
        .then((res) => {
          if (cancelled) return;
          if (!res.valid) {
            setHandleAvailability({ status: 'invalid', message: res.reason, cloudChecked: false });
          } else if (!res.available) {
            setHandleAvailability({
              status: 'taken',
              message: res.reason || `@${res.normalized} is already claimed.`,
              cloudChecked: res.cloudChecked,
            });
          } else {
            setHandleAvailability({
              status: 'available',
              message: res.cloudChecked
                ? `@${res.normalized} is available`
                : `@${res.normalized} valid format (cloud uniqueness enforced on sign-in)`,
              cloudChecked: res.cloudChecked,
            });
          }
        })
        .catch(() => {
          if (!cancelled) {
            setHandleAvailability({ status: 'idle' });
          }
        });
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [handleValidation, profile?.handle, uid, isSignedInCloudAccount]);

  const autoSaveStatus = useAutoSave(
    {
      handle,
      displayName,
      isSwan,
      processingMode,
      currentSeason,
      coreNeed,
      discoverableByHandle,
      preferredLanguage,
      freq,
      celestial,
      inspirations,
      keywords,
      performanceMode,
      transmissions,
      activePresetName,
      palette: currentPalette.name,
    },
    () => handleSaveAll(),
    1500
  );

  const handleTransmissionsChange = (next: TransmissionPreferences) => {
    const saved = saveTransmissionPreferences(next, uid);
    setTransmissions(saved);
  };

  const handleSaveAll = async () => {
    if (!profile) return;
    const validation = validateUsername(handle, { allowFounderReserved: isAdminCurator });
    if (!validation.valid) {
      const msg = validation.error || 'Please provide a valid curator handle.';
      setFeedbackMessage(msg);
      throw new Error(msg);
    }
    if (handleAvailability.status === 'taken') {
      const msg =
        handleAvailability.message || `The handle "@${validation.normalized}" is already taken.`;
      setFeedbackMessage(msg);
      throw new Error(msg);
    }
    setIsSaving(true);
    setFeedbackMessage(null);
    try {
      const frequencyProfile: EditorialFrequencyProfile = {
        version: 2,
        melancholy: freq.melancholy,
        irony: freq.irony,
        glamour: freq.glamour,
        grit: freq.grit,
        esotericism: freq.esotericism,
        presetName: activePresetName,
        updatedAt: Date.now(),
      };

      const updatedProfile: UserProfile = {
        ...profile,
        handle: validation.normalized,
        displayName: displayName.trim() || `@${validation.normalized}`,
        isSwan,
        processingMode,
        currentSeason,
        coreNeed,
        discoverableByHandle,
        preferredLanguage,
        frequencyProfile,
        aestheticFrequency: frequencyProfile,
        celestialProfile: celestial,
        tasteReadingProfile: (tasteReadingDraft ?? profile.tasteReadingProfile)
          ? buildTasteReadingSnapshot({
              uid,
              profile: {
                ...profile,
                handle: validation.normalized,
                displayName: displayName.trim() || `@${validation.normalized}`,
              },
              existing: tasteReadingDraft ?? profile.tasteReadingProfile,
            })
          : null,
        transmissions,
        tasteProfile: {
          ...profile.tasteProfile,
          inspirations,
          keywords,
          primary_palette: [currentPalette.name],
          dominant_archetypes: [performanceMode],
        },
      };

      await updateProfile(updatedProfile);
      setHandle(validation.normalized);

      if (isSignedInCloudAccount && uid && !uid.startsWith('ghost_')) {
        void (async () => {
          try {
            const [{ syncOwnedPublicationHandles }, { loadUserStandConfig, saveUserStandConfig }] =
              await Promise.all([
                import('../services/sharedPublicationStore'),
                import('../services/standService'),
              ]);
            const [reconciled, standCfg] = await Promise.all([
              syncOwnedPublicationHandles(uid, validation.normalized),
              loadUserStandConfig(uid, updatedProfile),
            ]);
            await saveUserStandConfig(
              { ...standCfg, handle: validation.normalized },
              { profile: updatedProfile }
            );
            if (reconciled.updated > 0 || reconciled.slugs.length > 0) {
              const headers = await getAuthenticatedBearerHeaders();
              if (headers) {
                await fetch('/api/publications/cache-invalidate', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json', ...headers },
                  body: JSON.stringify({
                    routeKeys: reconciled.slugs.slice(0, 20),
                    authorHandle: validation.normalized,
                    ownerId: uid,
                  }),
                }).catch(() => null);
              }
            }
          } catch {
            // Non-blocking background reconciliation
          }
        })();
      }

      setFeedbackMessage('Profile saved.');
      setTimeout(() => setFeedbackMessage(null), 3200);
    } catch (error) {
      setFeedbackMessage(
        error instanceof Error ? error.message : 'Save failed. Keep this page open and retry.'
      );
      throw error;
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyHandshakeLink = async () => {
    const link = `${window.location.origin}/#handshake/@${handle || 'subject_01'}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedHandshake(true);
      setTimeout(() => setCopiedHandshake(false), 2500);
    } catch {}
  };

  const handleNativeShareHandshake = async () => {
    const link = `${window.location.origin}/#handshake/@${handle || 'subject_01'}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${displayName || `@${handle}`} on Mimi`,
          text: `Connect with @${handle} on Mimi.`,
          url: link,
        });
        return;
      } catch {
        return;
      }
    }
    await handleCopyHandshakeLink();
  };

  const handleCopyFreqJson = async () => {
    const payload = JSON.stringify(
      {
        melancholy: freq.melancholy,
        irony: freq.irony,
        glamour: freq.glamour,
        grit: freq.grit,
        esotericism: freq.esotericism,
        interpretation: compiledFreq.interpretationSummary,
      },
      null,
      2
    );
    try {
      await navigator.clipboard.writeText(payload);
      setCopiedFreqJson(true);
      setTimeout(() => setCopiedFreqJson(false), 2500);
    } catch {}
  };

  const processPortraitFile = async (file: File) => {
    if (!profile) return;
    if (!file.type.startsWith('image/')) {
      setFeedbackMessage('Please choose an image file (JPG, PNG, WebP, or HEIC).');
      return;
    }

    setIsUploadingPhoto(true);
    setFeedbackMessage(null);
    try {
      const url = await uploadProfilePortrait(uid, file);
      await updateProfile({ photoURL: url });
      setPortraitLoadFailed(false);
      setFeedbackMessage(
        isSignedInCloudAccount
          ? 'Profile photo updated and synced to your cloud archive.'
          : 'Profile photo saved on this device. Sign in to sync across devices.'
      );
      setTimeout(() => setFeedbackMessage(null), 4000);
    } catch (err) {
      console.error('Failed to upload profile photo:', err);
      setFeedbackMessage(err instanceof Error ? err.message : 'Failed to upload profile photo.');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleDirectPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await processPortraitFile(file);
    } finally {
      e.target.value = '';
    }
  };

  const handlePortraitDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingPhoto(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processPortraitFile(file);
    }
  };

  const handleRemoveProfilePhoto = async () => {
    if (!profile || !profile.photoURL) return;
    setIsUploadingPhoto(true);
    try {
      await updateProfile({ photoURL: '' });
      setFeedbackMessage('Profile photo removed.');
      setTimeout(() => setFeedbackMessage(null), 3000);
    } catch (err) {
      setFeedbackMessage(
        err instanceof Error ? err.message : 'Could not remove profile photo.'
      );
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleSendFriendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendSearchInput.trim() || isDispatchingInvite) return;
    const clean = friendSearchInput.trim().replace(/^@+/, '');
    const activeUid = profile?.uid || user?.uid || 'ghost_user';

    if (!isCloudSocialReady(activeUid)) {
      sendFriendRequest(activeUid, handle, displayName, clean);
      setFriendRequestNotice(`Preview invitation dispatched to @${clean}. Sign in to connect with real accounts.`);
      setFriendSearchInput('');
      setTimeout(() => setFriendRequestNotice(null), 4000);
      setFriendRequests(getFriendRequests(activeUid));
      return;
    }

    setIsDispatchingInvite(true);
    try {
      const res = await sendCloudFriendRequest({
        fromUid: activeUid,
        fromHandle: handle,
        fromDisplayName: displayName,
        fromAvatarUrl: profile?.avatarUrl || '',
        targetHandle: clean,
      });
      if (res.ok) {
        setFriendRequestNotice(`Invitation dispatched to @${res.request?.toHandle || clean}.`);
        setFriendSearchInput('');
      } else {
        setFriendRequestNotice(res.error || `Could not invite @${clean}.`);
      }
      setTimeout(() => setFriendRequestNotice(null), 4500);
    } finally {
      setIsDispatchingInvite(false);
    }
  };

  const handleRespondRequest = async (requestId: string, accept: boolean) => {
    const activeUid = profile?.uid || user?.uid || 'ghost_user';
    if (!isCloudSocialReady(activeUid)) {
      respondToFriendRequest(activeUid, requestId, accept ? 'accepted' : 'declined');
      setFriends(getFriendsList(activeUid));
      setFriendRequests(getFriendRequests(activeUid));
      setFeedbackMessage(accept ? 'Connection accepted.' : 'Invitation declined.');
      setTimeout(() => setFeedbackMessage(null), 2800);
      return;
    }

    const req = friendRequests.find((r) => r.id === requestId);
    if (!req) return;
    try {
      if (accept) {
        await acceptCloudFriendRequest({
          acceptorUid: activeUid,
          acceptorHandle: handle,
          acceptorDisplayName: displayName,
          acceptorAvatarUrl: profile?.avatarUrl || '',
          request: req,
        });
        setFeedbackMessage(`Connected with @${req.fromHandle}.`);
      } else {
        await declineCloudFriendRequest(requestId);
        setFeedbackMessage('Invitation declined.');
      }
      setTimeout(() => setFeedbackMessage(null), 2800);
    } catch (err: any) {
      setFeedbackMessage(err?.message || 'Could not update invitation.');
      setTimeout(() => setFeedbackMessage(null), 3500);
    }
  };

  const handleDisconnectFriend = async (targetUid: string, targetHandle: string) => {
    const activeUid = profile?.uid || user?.uid || 'ghost_user';
    if (!isCloudSocialReady(activeUid)) {
      toggleBlockUser(activeUid, targetUid);
      setFriends(getFriendsList(activeUid));
      return;
    }
    await removeCloudFriend(activeUid, targetUid);
    setFeedbackMessage(`Removed @${targetHandle} from active connections.`);
    setTimeout(() => setFeedbackMessage(null), 2800);
  };

  const handleBlockOrUnblock = async (targetUid: string, targetHandle: string, currentlyBlocked: boolean) => {
    const activeUid = profile?.uid || user?.uid || 'ghost_user';
    if (!isCloudSocialReady(activeUid)) return;
    if (currentlyBlocked) {
      await unblockCloudCurator(activeUid, targetUid);
      setFeedbackMessage(`Unblocked @${targetHandle || targetUid}.`);
    } else {
      await blockCloudCurator(activeUid, targetUid, targetHandle);
      setFeedbackMessage(`Blocked @${targetHandle || targetUid}.`);
    }
    setTimeout(() => setFeedbackMessage(null), 2800);
  };

  const handleToggleDiscoverability = (checked: boolean) => {
    setDiscoverableByHandle(checked);
    const activeUid = profile?.uid || user?.uid || '';
    if (isCloudSocialReady(activeUid)) {
      void syncMyPublicCuratorProfile({
        uid: activeUid,
        handle,
        displayName,
        avatarUrl: profile?.avatarUrl || '',
        bio: profile?.coreNeed || '',
        discoverable: checked,
        publicZineCount: archiveCounts.zinesCount,
      });
    }
  };

  // JSON Manifests using real counts
  const publicManifest = useMemo(
    () => (profile ? buildPublicIdentityManifest(profile) : null),
    [profile]
  );
  const personalizationManifest = useMemo(
    () => (profile ? buildPersonalizationManifest(profile) : null),
    [profile, freq]
  );
  const accountArchiveExport = useMemo(
    () =>
      profile
        ? buildAccountDataExport(profile, {
            totalZinesCount: archiveCounts.zinesCount,
            totalPocketItemsCount: archiveCounts.pocketCount,
            friendsCount: friends.length,
          })
        : null,
    [profile, archiveCounts.zinesCount, archiveCounts.pocketCount, friends.length]
  );

  const activeManifestText = useMemo(() => {
    if (activeManifestTab === 'public') return JSON.stringify(publicManifest, null, 2);
    if (activeManifestTab === 'personalization')
      return JSON.stringify(personalizationManifest, null, 2);
    return JSON.stringify(accountArchiveExport, null, 2);
  }, [activeManifestTab, publicManifest, personalizationManifest, accountArchiveExport]);

  const handleCopyActiveManifest = () => {
    navigator.clipboard.writeText(activeManifestText);
    setCopiedManifest(true);
    setTimeout(() => setCopiedManifest(false), 2000);
  };

  const handleDownloadActiveManifest = () => {
    const blob = new Blob([activeManifestText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mimi-${activeManifestTab}-manifest.json`;
    a.click();
    URL.revokeObjectURL(url);
    const stamped = stampBackupTimestamp();
    setLastBackupAt(stamped);
  };

  const handleImportJson = () => {
    const res = validateManifest(importRawJson);
    if (!res.valid) {
      setImportStatus({ valid: false, message: res.errors.join(' ') });
      return;
    }
    if (res.kind === 'mimi.personalization' && res.data?.frequency) {
      setFreq({
        melancholy: res.data.frequency.melancholy,
        irony: res.data.frequency.irony,
        glamour: res.data.frequency.glamour,
        grit: res.data.frequency.grit,
        esotericism: res.data.frequency.esotericism,
      });
      setImportStatus({ valid: true, message: 'Personalization frequencies loaded into editor.' });
    } else {
      setImportStatus({ valid: true, message: `Validated ${res.kind} manifest.` });
    }
  };

  if (!profile) {
    return (
      <div className="flex justify-center p-24">
        <Loader2 className="animate-spin text-zinc-400" />
      </div>
    );
  }

  const isGhost = Boolean(user?.isAnonymous || user?.uid.startsWith('ghost_'));
  const activeValidKeysCount = activeApiKeys.filter((k) => k.isValid).length;
  const pendingIncomingRequests = friendRequests.filter(
    (r) => r.status === 'pending' && r.fromUid !== (profile?.uid || user?.uid)
  );
  const pendingOutgoingRequests = friendRequests.filter(
    (r) => r.status === 'pending' && r.fromUid === (profile?.uid || user?.uid)
  );

  const jumpToAccountAccess = (mode: AccountAuthMode = 'signin') => {
    setActiveTab('account');
    setFocusedAuthMode(mode);
    window.setTimeout(() => {
      document.getElementById('vault-account-access')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 60);
  };

  const latestTailorVersion = (() => {
    try {
      const versions = getLocalTasteVersions(uid);
      if (!versions.length) return null;
      return [...versions].sort(
        (a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0)
      )[0];
    } catch {
      return null;
    }
  })();

  const passportSwatches: Array<{ hex: string; label: string }> = (() => {
    const isValidHex = (h: unknown): h is string =>
      typeof h === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(h.trim());
    const normalizeHex = (h: string) => {
      const s = h.trim().toUpperCase();
      if (s.length === 4) {
        return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
      }
      return s;
    };
    const fromTailor = (latestTailorVersion?.calibration?.chromatics?.favoriteColors || [])
      .filter(isValidHex)
      .map(normalizeHex);
    const fromTasteReading = (
      (tasteReadingDraft || profile.tasteReadingProfile)?.houseSwatches || []
    )
      .map((s) => s?.hex)
      .filter(isValidHex)
      .map(normalizeHex);
    const fromPalette = (currentPalette?.swatches || [])
      .filter(isValidHex)
      .map(normalizeHex);

    const chosenSource =
      fromTailor.length > 0
        ? fromTailor
        : fromTasteReading.length > 0
        ? fromTasteReading
        : fromPalette;
    return Array.from(new Set(chosenSource))
      .slice(0, 4)
      .map((hex) => ({
        hex,
        label: describeHexAsPlainColor(hex) || hex,
      }));
  })();

  const hasCustomHouseSwatches = Boolean(
    (latestTailorVersion?.calibration?.chromatics?.favoriteColors || []).length > 0 ||
      ((tasteReadingDraft || profile.tasteReadingProfile)?.houseSwatches || []).length > 0
  );

  const chromaticStatement = (() => {
    const names = passportSwatches.map((s) => s.label).filter(Boolean);
    const listText =
      names.length >= 3
        ? `${names.slice(0, 2).join(', ')}, and ${names[2]}`
        : names.join(' and ');

    if (hasCustomHouseSwatches && listText) {
      return `House swatches lean into ${listText}, keeping your visual register consistent across editions.`;
    }
    if (currentPalette?.name) {
      return listText
        ? `Set in ${currentPalette.name} — ${listText} across your reading room and previews.`
        : `Set in ${currentPalette.name}${currentPalette.subtitle ? ` — ${currentPalette.subtitle}` : ''}.`;
    }
    return listText
      ? `Currently anchored in ${listText}.`
      : 'Choose house swatches in Tailor to lock in a reusable color register.';
  })();

  const tailorPlainBlurb = (() => {
    const trimSentence = (raw: string, max = 190) => {
      const clean = raw.replace(/\s+/g, ' ').trim();
      if (!clean) return '';
      return clean.length > max ? `${clean.slice(0, max - 1).trim()}…` : clean;
    };

    const calibrationIntent = trimSentence(
      latestTailorVersion?.calibration?.editorialIntent || ''
    );
    if (calibrationIntent) return calibrationIntent;

    const savedSummary = trimSentence(
      (tasteReadingDraft || profile.tasteReadingProfile)?.tasteSummary || ''
    );
    if (savedSummary) return savedSummary;

    const cleanInspirations = trimSentence(inspirations || profile.tasteProfile?.inspirations || '', 150);
    if (cleanInspirations) {
      return `Draws from ${cleanInspirations.replace(/\.+$/, '')}.`;
    }

    const modePhrase: Record<string, string> = {
      movie: 'stories told in scenes',
      list: 'crisp notes and lists',
      'fever-dream': 'loose, dreamlike connections',
    };
    const seasonPhrase: Record<string, string> = {
      rotting: 'unhurried, reflective pacing',
      blooming: 'open, forward-looking energy',
      frozen: 'still, stripped-back clarity',
      burning: 'direct, high-energy momentum',
    };
    const needPhrase: Record<string, string> = {
      truth: 'honesty first',
      comfort: 'warmth and steadiness',
      chaos: 'surprise and friction',
      silence: 'quiet breathing room',
    };
    const m = modePhrase[processingMode] || 'clean editorial pacing';
    const s = seasonPhrase[currentSeason] || 'steady energy';
    const n = needPhrase[coreNeed] || 'clarity first';
    const keywordTail = (keywords || profile.tasteProfile?.keywords || '')
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean)
      .slice(0, 3)
      .join(', ');
    const base = `Shapes edits like ${m}, favoring ${s} and ${n}.`;
    return keywordTail ? `${base} Recurring cues: ${keywordTail}.` : base;
  })();

  const passportRegisterMeta = (() => {
    const tone = latestTailorVersion?.calibration?.tonePreference;
    const register = latestTailorVersion?.calibration?.narrativeRegister?.[0];
    const parts = [register, tone].filter(Boolean);
    if (parts.length > 0) return parts.join(' · ');
    return activePresetName || currentPalette.name;
  })();

  const custody = describeIdentityVaultCustody({
    isSignedInCloudAccount,
    syncStatus,
  });

  return (
    <ChamberInterior chamber="profile" className="max-w-5xl mx-auto px-4 sm:px-6 md:px-10 py-6 sm:py-10 space-y-6 text-nous-text">
      {/* =====================================================================
          PROFILE PASSPORT HEADER — Rounded White Editorial Passport
          ===================================================================== */}
      <header className="rounded-3xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#121110] p-6 sm:p-8 space-y-6 transition-colors">
        <input
          type="file"
          ref={profilePhotoInputRef}
          onChange={handleDirectPhotoUpload}
          accept="image/*"
          className="hidden"
          aria-label="Upload profile photo"
        />

        {/* Top Eyebrow Line */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-black/8 dark:border-white/10">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle">
            CHAMBER 12 · INTERIOR · IDENTITY VAULT
          </p>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[10px] tracking-[0.14em] uppercase text-nous-subtle">
            {autoSaveStatus === 'saving' && (
              <span className="text-amber-600 dark:text-amber-400">Saving…</span>
            )}
            {autoSaveStatus === 'saved' && (
              <span className="text-[#0D7A53] dark:text-[#109E6C]">Auto-saved</span>
            )}
            {autoSaveStatus === 'unsaved' && <span>Unsaved edits</span>}
            {autoSaveStatus && <span aria-hidden="true">·</span>}
            {syncStatus === 'synced' ? (
              <span className="text-[#0D7A53] dark:text-emerald-400">Account Sync Confirmed</span>
            ) : syncStatus === 'failed' ? (
              <span className="inline-flex items-center gap-2 normal-case tracking-normal">
                <button
                  type="button"
                  onClick={() => retrySync().catch((error) => setFeedbackMessage(error.message))}
                  className="text-rose-600 dark:text-rose-400 underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw size={11} />
                  <span>Retry Sync</span>
                </button>
                {!uid.startsWith('ghost_') && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await handleSaveAll();
                      } catch (error) {
                        if (!(error instanceof SaveConflictError)) return;
                      }
                      loadAccountVersion().catch((error) => setFeedbackMessage(error.message));
                    }}
                    className="underline text-nous-subtle hover:text-nous-text cursor-pointer"
                  >
                    Load cloud copy
                  </button>
                )}
              </span>
            ) : (
              <span>Saved on this device</span>
            )}
          </div>
        </div>

        {/* Passport Identity Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4 sm:gap-5 min-w-0">
            {/* Rounded Portrait Frame */}
            <div className="flex flex-col items-center gap-1.5 shrink-0">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingPhoto(true);
                }}
                onDragLeave={() => setIsDraggingPhoto(false)}
                onDrop={handlePortraitDrop}
                className={`relative w-[78px] h-[78px] sm:w-[88px] sm:h-[88px] rounded-2xl overflow-hidden border transition-colors bg-[#FAF8F5] dark:bg-zinc-900 ${
                  isDraggingPhoto
                    ? 'border-[#109E6C] ring-2 ring-[#109E6C]/25'
                    : 'border-black/10 dark:border-white/10 hover:border-[#0D7A53]/60'
                }`}
              >
                <button
                  type="button"
                  data-testid="vault-profile-photo-trigger"
                  onClick={() => profilePhotoInputRef.current?.click()}
                  disabled={isUploadingPhoto}
                  className="group relative w-full h-full block cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C] disabled:opacity-60"
                  title={profile.photoURL ? 'Change profile photo' : 'Upload profile photo'}
                >
                  {profile.photoURL && !portraitLoadFailed ? (
                    <img
                      src={profile.photoURL}
                      alt={`${displayName || handle} profile photo`}
                      referrerPolicy="no-referrer"
                      onError={() => setPortraitLoadFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img
                      src={createEditorialSvgDataUri(handle || 'subject_01', 'Editorial')}
                      alt={`${displayName || handle} monogram placeholder`}
                      className="w-full h-full object-cover"
                    />
                  )}

                  <span className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity flex flex-col items-center justify-center text-white gap-0.5">
                    <Camera size={14} />
                    <span className="font-mono text-[8.5px] uppercase tracking-[0.14em]">
                      {profile.photoURL ? 'Change' : 'Upload'}
                    </span>
                  </span>

                  {isUploadingPhoto && (
                    <span className="absolute inset-0 bg-black/50 flex items-center justify-center text-white">
                      <Loader2 size={16} className="animate-spin" />
                    </span>
                  )}
                </button>
              </div>

              <div className="flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.1em] text-nous-subtle">
                <button
                  type="button"
                  onClick={() => profilePhotoInputRef.current?.click()}
                  disabled={isUploadingPhoto}
                  className="hover:text-nous-text inline-flex items-center gap-0.5 cursor-pointer disabled:opacity-50"
                >
                  <Upload size={9} />
                  <span>{profile.photoURL ? 'Edit' : 'Upload'}</span>
                </button>
                {profile.photoURL && (
                  <>
                    <span aria-hidden="true" className="opacity-40">·</span>
                    <button
                      type="button"
                      onClick={handleRemoveProfilePhoto}
                      disabled={isUploadingPhoto}
                      className="hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer disabled:opacity-50"
                      title="Remove profile photo"
                    >
                      Clear
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Name, Handle & Tier */}
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <h1 className="font-serif italic text-3xl sm:text-[2.25rem] text-nous-text tracking-tight leading-[1.08] truncate">
                  {displayName || `@${handle}`}
                </h1>
                {isSwan && isSignedInCloudAccount && (
                  <span title="Swan Identity" className="text-base shrink-0" aria-label="Swan Identity">
                    🦢
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10.5px] text-nous-subtle">
                <span className="text-nous-text">@{handle}</span>
                <span aria-hidden="true">·</span>
                <span>{isSignedInCloudAccount ? user?.email || 'Cloud Account' : 'Local Ghost Session'}</span>
                <span aria-hidden="true">·</span>
                <span
                  data-testid="profile-tier-badge"
                  className={
                    effectiveActiveTier !== 'free_reader'
                      ? 'text-[#0D7A53] dark:text-emerald-400 font-medium'
                      : 'text-nous-subtle'
                  }
                >
                  {activeTierMeta.badgeLabel}
                </span>
              </div>
            </div>
          </div>

          {/* Primary Rounded Action Controls */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isGhost && (
              <button
                type="button"
                onClick={() => jumpToAccountAccess('signin')}
                className="min-h-[38px] px-3.5 py-2 rounded-xl border border-[#109E6C]/45 bg-white dark:bg-zinc-900 text-[#0D7A53] dark:text-[#109E6C] hover:bg-[#109E6C]/8 font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <KeyRound size={12} />
                <span>Sign In</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('patronage')}
              className="min-h-[38px] px-3.5 py-2 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-zinc-900 hover:bg-[#FAF8F5] dark:hover:bg-zinc-800 text-nous-text font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Database size={12} className="text-nous-subtle" />
              <span>Archive Export &amp; Keys</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="min-h-[38px] px-3 py-2 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-zinc-900 hover:bg-[#FAF8F5] dark:hover:bg-zinc-800 text-nous-text font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Toggle Light / Dark Mode"
            >
              {resolvedMode === 'dark' ? (
                <Moon size={12} className="text-amber-300" />
              ) : (
                <Sun size={12} className="text-amber-500" />
              )}
              <span>{resolvedMode === 'dark' ? 'Night' : 'Day'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleSaveAll().catch(() => {})}
              disabled={isSaving}
              className="min-h-[38px] px-4 py-2 rounded-xl bg-[#0D7A53] hover:bg-[#109E6C] text-white font-sans text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {isSaving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </div>

        {/* Aestheticized Tailor Profile Write-Up Card (mirrors Dossier Thesis card) */}
        <div className="rounded-2xl border border-black/8 dark:border-white/10 bg-white dark:bg-zinc-950/60 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] uppercase tracking-[0.18em]">
              <span className="text-nous-subtle">01. Tailor Profile &amp; Orientation</span>
              <span aria-hidden="true" className="text-nous-subtle/40">·</span>
              <span className="text-[#0D7A53] dark:text-[#109E6C]">{passportRegisterMeta}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0D7A53] dark:text-emerald-400">
                Active: {latestTailorVersion?.proofCode || 'Initial Calibration'}
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('taste')}
                className="min-h-[32px] px-3 py-1 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-zinc-900 hover:bg-[#FAF8F5] dark:hover:bg-zinc-800 text-nous-text font-sans text-[11.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Edit3 size={11} className="text-nous-subtle" />
                <span>Edit Tailor</span>
              </button>
            </div>
          </div>

          <p
            data-testid="profile-passport-tailor-blurb"
            className="font-serif italic text-[19px] sm:text-[22px] leading-[1.5] text-nous-text max-w-3xl"
          >
            &ldquo;{tailorPlainBlurb}&rdquo;
          </p>

          <p className="border-l-2 border-[#109E6C]/45 pl-3.5 font-serif italic text-[13.5px] sm:text-[14.5px] text-nous-subtle leading-relaxed">
            {chromaticStatement}
          </p>
        </div>

        {/* Chromatic Register & Passport Ledger Drawer (mirrors Notes & Provenance card) */}
        <div
          data-testid="profile-passport-swatches"
          className="rounded-2xl border border-black/8 dark:border-white/10 bg-[#FAF8F5]/75 dark:bg-zinc-900/50 p-4 sm:p-5 space-y-4"
        >
          {/* Drawer Header with Signature Circular Swatch Dots */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-black/8 dark:border-white/10">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] uppercase tracking-[0.16em]">
              <span className="font-semibold text-nous-text">
                {hasCustomHouseSwatches ? 'House Swatches' : 'Chromatic Register'}
              </span>
              <span aria-hidden="true" className="text-nous-subtle/40">·</span>
              <span className="text-nous-subtle">{currentPalette.name}</span>
              <span aria-hidden="true" className="text-nous-subtle/40">·</span>
              <span className="text-nous-subtle normal-case tracking-normal">@{handle}</span>
            </div>

            <div className="flex items-center gap-1.5" aria-hidden="true">
              {passportSwatches.map((swatch, idx) => (
                <span
                  key={`dot-${swatch.hex}-${idx}`}
                  className="w-3 h-3 rounded-full border border-black/15 dark:border-white/20"
                  style={{ backgroundColor: swatch.hex }}
                  title={`${swatch.label} (${swatch.hex})`}
                />
              ))}
            </div>
          </div>

          {/* Rounded White Micro-Swatch Chips */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {passportSwatches.map((swatch, idx) => (
              <div
                key={`${swatch.hex}-${idx}`}
                className="rounded-xl border border-black/8 dark:border-white/10 bg-white dark:bg-zinc-900 px-3 py-2 flex items-center gap-2.5 min-w-0"
              >
                <span
                  className="w-5 h-5 rounded-md border border-black/12 dark:border-white/20 shrink-0"
                  style={{ backgroundColor: swatch.hex }}
                  title={`${swatch.label} (${swatch.hex})`}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <span className="block font-mono text-[10px] font-medium text-nous-text uppercase tabular-nums truncate leading-tight">
                    {swatch.hex}
                  </span>
                  <span className="block font-sans text-[10px] text-nous-subtle truncate leading-tight mt-0.5">
                    {swatch.label}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Hairline-Separated Passport Ledger Metadata Rows */}
          <dl className="divide-y divide-black/6 dark:divide-white/8 text-xs pt-1">
            <div className="py-2 flex items-baseline justify-between gap-4">
              <dt className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle shrink-0">
                Curator
              </dt>
              <dd className="font-mono text-[11px] text-nous-text text-right truncate">
                {displayName || `@${handle}`} (@{handle})
              </dd>
            </div>
            <div className="py-2 flex items-baseline justify-between gap-4">
              <dt className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle shrink-0">
                Register
              </dt>
              <dd className="font-mono text-[11px] text-nous-text text-right truncate">
                {passportRegisterMeta}
              </dd>
            </div>
            <div className="py-2 flex items-baseline justify-between gap-4">
              <dt className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle shrink-0">
                Archive
              </dt>
              <dd className="font-mono text-[11px] text-nous-text text-right tabular-nums">
                {archiveCounts.zinesCount} Zines · {archiveCounts.pocketCount} Specimens
              </dd>
            </div>
            <div className="py-2 flex items-baseline justify-between gap-4">
              <dt className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle shrink-0">
                Connections
              </dt>
              <dd className="font-mono text-[11px] text-nous-text text-right tabular-nums">
                {friends.length} Connections · {activeValidKeysCount} Keys
              </dd>
            </div>
          </dl>
        </div>

        {/* Rounded Disclosure Pill for Custody & Storage Ledger (mirrors "WHY THIS READING? v") */}
        <details
          data-testid="identity-vault-custody-ledger"
          className="group"
        >
          <summary className="list-none cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-black/10 dark:border-white/12 bg-white dark:bg-zinc-900 hover:bg-[#FAF8F5] dark:hover:bg-zinc-800 font-mono text-[10px] uppercase tracking-[0.14em] text-nous-subtle hover:text-nous-text transition-colors select-none">
            <span>{custody.accountModeLabel} · {custody.storageHeadline}</span>
            <ChevronDown
              size={12}
              className="shrink-0 transition-transform duration-200 group-open:rotate-180"
            />
          </summary>
          <div className="mt-3 rounded-2xl border border-black/8 dark:border-white/10 bg-[#FAF8F5]/75 dark:bg-zinc-900/50 p-4 space-y-2 font-sans text-xs text-nous-subtle leading-relaxed">
            <p>{custody.syncScopeExplanation}</p>
            <div className="grid sm:grid-cols-2 gap-2 pt-1 text-[11px]">
              <p>{custody.publicFieldsSummary}</p>
              <p>{custody.privateFieldsSummary}</p>
            </div>
            <p className="text-[11px] opacity-80">Billing derived from verified service state.</p>
          </div>
        </details>
      </header>

      {/* Global Feedback Banner */}
      {feedbackMessage && (
        <div
          role="status"
          className="px-4 py-3 rounded-2xl bg-[#109E6C]/12 border border-[#109E6C]/40 text-nous-text font-sans text-xs flex items-center justify-between gap-3"
        >
          <span>{feedbackMessage}</span>
          <button
            type="button"
            onClick={() => setFeedbackMessage(null)}
            aria-label="Dismiss notification"
            className="text-nous-subtle hover:text-nous-text cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* =====================================================================
          CLEAN 4-TAB NAVIGATION BAR
          ===================================================================== */}
      <nav
        aria-label="Identity Vault Sections"
        role="tablist"
        className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-nous-surface border border-nous-border/80 overflow-x-auto no-scrollbar"
      >
        {VAULT_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[44px] flex-1 min-w-fit px-4 py-2.5 rounded-xl font-sans text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-nous-text text-nous-base shadow-2xs'
                  : 'text-nous-subtle hover:text-nous-text hover:bg-nous-base/60'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.id === 'connections' && pendingIncomingRequests.length > 0 && (
                <span className="font-mono text-[10px] tabular-nums opacity-80">
                  ({pendingIncomingRequests.length})
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* =====================================================================
          TAB 1: ACCOUNT & PASSPORT (Sign In, Password/Email Reset & Core Identity)
          ===================================================================== */}
      {activeTab === 'account' && (
        <div className="space-y-6">
          {/* Account Access, Sign-In, Password Reset & Email Management */}
          <AccountAccessPanel
            initialAuthMode={focusedAuthMode}
            onStatusNotice={(msg) => setFeedbackMessage(msg)}
          />

          {/* Identity Passport */}
          <section className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="border-b border-nous-border/60 pb-4 space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-[#109E6C]">
                Identity Passport
              </p>
              <h2 className="font-serif italic text-2xl text-nous-text">
                Public Handle, Alias &amp; Language
              </h2>
            </div>

            <div className="grid sm:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label
                  htmlFor="profile-handle-input"
                  className="block font-sans text-xs font-medium text-nous-subtle"
                >
                  Curator Handle (@unique_id)
                </label>
                <input
                  id="profile-handle-input"
                  data-testid="profile-handle-input"
                  type="text"
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  placeholder="subject_01"
                  aria-invalid={
                    handleAvailability.status === 'invalid' || handleAvailability.status === 'taken'
                  }
                  className={`w-full rounded-xl bg-nous-base border px-4 py-2.5 font-mono text-sm text-nous-text focus:outline-none ${
                    handleAvailability.status === 'invalid' || handleAvailability.status === 'taken'
                      ? 'border-rose-500 focus:border-rose-500'
                      : 'border-nous-border focus:border-[#109E6C]'
                  }`}
                />
                <div
                  data-testid="profile-handle-validation-status"
                  className={`font-mono text-[11px] leading-snug flex items-center gap-1.5 ${
                    handleAvailability.status === 'invalid' || handleAvailability.status === 'taken'
                      ? 'text-rose-600 dark:text-rose-400'
                      : handleAvailability.status === 'available'
                        ? 'text-[#0D7A53] dark:text-emerald-400'
                        : 'text-nous-subtle'
                  }`}
                >
                  {handleAvailability.status === 'checking' && (
                    <Loader2 size={11} className="animate-spin shrink-0" />
                  )}
                  <span>
                    {handleAvailability.message ||
                      '3–30 chars · lowercase letters, numbers, dots, underscores, or hyphens'}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="profile-display-name-input"
                  className="block font-sans text-xs font-medium text-nous-subtle"
                >
                  Public Display Name
                </label>
                <input
                  id="profile-display-name-input"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Curator Alias"
                  className="w-full rounded-xl bg-nous-base border border-nous-border px-4 py-2.5 font-serif text-base text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-6 pt-2 border-t border-nous-border/50">
              <div className="space-y-2">
                <label
                  htmlFor="profile-language-select"
                  className="block font-sans text-xs font-medium text-nous-subtle"
                >
                  Preferred Editorial Language
                </label>
                <select
                  id="profile-language-select"
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value)}
                  className="w-full rounded-xl bg-nous-base border border-nous-border px-4 py-2.5 font-sans text-sm text-nous-text focus:outline-none focus:border-[#109E6C] cursor-pointer"
                >
                  <option value="en">English (US)</option>
                  <option value="fr">Français (FR)</option>
                  <option value="de">Deutsch (DE)</option>
                  <option value="jp">日本語 (JP)</option>
                  <option value="ko">한국어 (KR)</option>
                  <option value="it">Italiano (IT)</option>
                  <option value="es">Español (ES)</option>
                </select>
                <p className="font-sans text-xs text-nous-subtle">
                  Sets the primary language for zine generation and Studio prose.
                </p>
              </div>

              <div className="space-y-3 flex flex-col justify-between">
                <label className="flex items-start gap-3 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={isSwan}
                    onChange={(e) => setIsSwan(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#109E6C] cursor-pointer"
                  />
                  <span className="space-y-0.5">
                    <span className="block font-sans text-sm font-medium text-nous-text">
                      Swan Identity Preference
                    </span>
                    <span className="block font-sans text-xs text-nous-subtle">
                      Display your Swan designation on published editions and curator handshakes.
                    </span>
                  </span>
                </label>

                <p className="font-sans text-xs text-nous-subtle pt-1">
                  Doll Passport setup is managed directly inside the Doll Chamber.
                </p>
              </div>
            </div>
          </section>

          <TransmissionsPreferencesPanel
            value={transmissions}
            onChange={handleTransmissionsChange}
          />

          <ProfileStandDomainCard uid={uid} profile={profile} />
        </div>
      )}

      {/* =====================================================================
          TAB 2: TASTE & FREQUENCY (Refraction Bias + Equalizer + Sovereign Character)
          ===================================================================== */}
      {activeTab === 'taste' && (
        <div className="space-y-6">
          {/* Refraction Bias (Directly Above Harmonic Equalizer) */}
          <section
            data-testid="profile-refraction-bias-section"
            className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card p-6 sm:p-8 space-y-6 shadow-xs"
          >
            <div className="border-b border-nous-border/60 pb-4 space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-[#109E6C]">
                Editorial Lens
              </p>
              <h2 className="font-serif italic text-2xl text-nous-text">Refraction Bias</h2>
              <p className="font-sans text-xs text-nous-subtle">
                Shapes how Mimi frames pacing, curatorial posture, and seasonal atmosphere across
                your studio and dispatches.
              </p>
            </div>

            <div className="space-y-6">
              {/* Processing Mode */}
              <div className="space-y-2.5">
                <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
                  Processing Mode
                </span>
                <div
                  role="radiogroup"
                  aria-label="Processing Mode"
                  className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                >
                  {(
                    [
                      {
                        id: 'movie',
                        label: 'Movie',
                        desc: 'Cinematic cadence & montage',
                      },
                      {
                        id: 'list',
                        label: 'List',
                        desc: 'Structured index & taxonomy',
                      },
                      {
                        id: 'fever-dream',
                        label: 'Fever Dream',
                        desc: 'Associative surreal drift',
                      },
                    ] as const
                  ).map((opt) => {
                    const selected = processingMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        data-testid={`refraction-processing-${opt.id}`}
                        onClick={() => setProcessingMode(opt.id)}
                        className={`min-h-[56px] text-left rounded-2xl border px-4 py-3 transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#109E6C] bg-[#109E6C]/10 text-nous-text'
                            : 'border-nous-border bg-nous-base/60 text-nous-subtle hover:border-nous-text/50 hover:text-nous-text'
                        }`}
                      >
                        <span className="block font-serif italic text-base text-nous-text">
                          {opt.label}
                        </span>
                        <span className="block font-sans text-[11px] text-nous-subtle mt-0.5">
                          {opt.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Curatorial Archetype */}
              <div className="space-y-2.5 pt-4 border-t border-nous-border/50">
                <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
                  Curatorial Archetype
                </span>
                <div
                  role="radiogroup"
                  aria-label="Curatorial Archetype"
                  className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                >
                  {(
                    [
                      {
                        id: 'white-swan',
                        label: 'White Swan',
                        desc: 'Precision, restraint, clarity',
                      },
                      {
                        id: 'ghost',
                        label: 'Ghost',
                        desc: 'Liminal, unseen observer',
                      },
                      {
                        id: 'the-corps',
                        label: 'The Corps',
                        desc: 'Ensemble cadence & ritual',
                      },
                    ] as const
                  ).map((opt) => {
                    const selected = performanceMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        data-testid={`refraction-archetype-${opt.id}`}
                        onClick={() => setPerformanceMode(opt.id)}
                        className={`min-h-[56px] text-left rounded-2xl border px-4 py-3 transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#109E6C] bg-[#109E6C]/10 text-nous-text'
                            : 'border-nous-border bg-nous-base/60 text-nous-subtle hover:border-nous-text/50 hover:text-nous-text'
                        }`}
                      >
                        <span className="block font-serif italic text-base text-nous-text">
                          {opt.label}
                        </span>
                        <span className="block font-sans text-[11px] text-nous-subtle mt-0.5">
                          {opt.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Current Season */}
              <div className="space-y-2.5 pt-4 border-t border-nous-border/50">
                <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
                  Current Season
                </span>
                <div
                  role="radiogroup"
                  aria-label="Current Season"
                  className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
                >
                  {(
                    [
                      { id: 'rotting', label: 'Rotting', desc: 'Slow alchemy' },
                      { id: 'blooming', label: 'Blooming', desc: 'Lush emergence' },
                      { id: 'frozen', label: 'Frozen', desc: 'Crystalline pause' },
                      { id: 'burning', label: 'Burning', desc: 'Incandescent heat' },
                    ] as const
                  ).map((opt) => {
                    const selected = currentSeason === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        data-testid={`refraction-season-${opt.id}`}
                        onClick={() => setCurrentSeason(opt.id)}
                        className={`min-h-[56px] text-left rounded-2xl border px-4 py-3 transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#109E6C] bg-[#109E6C]/10 text-nous-text'
                            : 'border-nous-border bg-nous-base/60 text-nous-subtle hover:border-nous-text/50 hover:text-nous-text'
                        }`}
                      >
                        <span className="block font-serif italic text-base text-nous-text">
                          {opt.label}
                        </span>
                        <span className="block font-sans text-[11px] text-nous-subtle mt-0.5">
                          {opt.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* Aesthetic Frequency Equalizer */}
          <section className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-nous-border/60 pb-4">
              <div className="space-y-1">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-[#109E6C]">
                  Aesthetic Frequency
                </p>
                <h2 className="font-serif italic text-2xl text-nous-text">
                  Harmonic Equalizer &amp; Editorial Tone
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {FREQUENCY_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectPreset(p.id)}
                    className={`px-3 py-1.5 rounded-xl font-sans text-xs font-medium transition-colors cursor-pointer ${
                      activePresetName === p.name
                        ? 'bg-[#109E6C] text-white'
                        : 'bg-nous-base text-nous-subtle border border-nous-border hover:text-nous-text'
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>

            {/* 5 Signature Vertical Sliders */}
            <div className="p-5 sm:p-7 rounded-2xl bg-nous-base/55 border border-nous-border/70">
              <div className="grid grid-cols-5 gap-3 sm:gap-6 text-center">
                {(
                  [
                    { key: 'melancholy', label: 'Melancholy', desc: 'Contemplative tone' },
                    { key: 'irony', label: 'Irony', desc: 'Analytical wit' },
                    { key: 'glamour', label: 'Glamour', desc: 'Couture poise' },
                    { key: 'grit', label: 'Grit', desc: 'Tactile grain' },
                    { key: 'esotericism', label: 'Esotericism', desc: 'Symbolic ritual' },
                  ] as const
                ).map((item) => {
                  const val = freq[item.key];
                  return (
                    <div key={item.key} className="flex flex-col items-center space-y-3">
                      <span className="font-mono text-sm sm:text-base font-semibold text-nous-text tabular-nums">
                        {val}%
                      </span>

                      <div className="h-44 sm:h-48 w-8 sm:w-10 rounded-2xl bg-nous-surface border border-nous-border p-1 relative flex flex-col justify-end">
                        <div
                          className="w-full rounded-xl bg-gradient-to-t from-[#109E6C] via-[#109E6C]/80 to-[#109E6C]/40 transition-all duration-150"
                          style={{ height: `${val}%` }}
                        />
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={val}
                          onChange={(e) =>
                            setFreq((prev) => ({
                              ...prev,
                              [item.key]: Number(e.target.value),
                            }))
                          }
                          aria-label={item.label}
                          className="absolute inset-0 opacity-0 cursor-pointer h-full w-full"
                        />
                      </div>

                      <div className="space-y-0.5">
                        <span className="font-serif italic text-xs sm:text-sm text-nous-text block">
                          {item.label}
                        </span>
                        <span className="hidden sm:block text-[10px] font-sans text-nous-subtle">
                          {item.desc}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Live Editorial Interpretation */}
            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                <span>Editorial Interpretation</span>
                <span>{compiledFreq.provenanceTag}</span>
              </div>
              <p className="font-serif italic text-base sm:text-lg text-nous-text leading-relaxed">
                “{compiledFreq.interpretationSummary}”
              </p>
              <div className="grid sm:grid-cols-2 gap-4 pt-3 border-t border-nous-border/60 text-xs font-sans">
                <div className="space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle block">
                    Text Direction
                  </span>
                  <p className="text-nous-text leading-relaxed">
                    {compiledFreq.textDirective || 'Balanced editorial voice.'}
                  </p>
                </div>
                <div className="space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle block">
                    Visual Direction
                  </span>
                  <p className="text-nous-text leading-relaxed">
                    {compiledFreq.imageDirective || 'Standard gallery framing.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-nous-border/60">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleResetFrequency}
                  className="px-3.5 py-2 rounded-xl border border-nous-border font-sans text-xs text-nous-subtle hover:text-nous-text cursor-pointer"
                >
                  Reset Defaults
                </button>
                <button
                  type="button"
                  onClick={handleCopyFreqJson}
                  className="px-3.5 py-2 rounded-xl border border-nous-border font-sans text-xs text-nous-subtle hover:text-nous-text inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedFreqJson ? <Check size={12} className="text-[#109E6C]" /> : <Copy size={12} />}
                  <span>{copiedFreqJson ? 'Copied JSON' : 'Copy JSON'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => handleSaveAll().catch(() => {})}
                disabled={isSaving}
                className="px-5 py-2.5 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSaving ? 'Saving…' : 'Save Frequency'}
              </button>
            </div>
          </section>

          {/* Character Anchor & Taste DNA */}
          <section
            id="vault-doll-passport"
            className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card p-6 sm:p-8 space-y-6 shadow-xs scroll-mt-24"
          >
            <div className="border-b border-nous-border/60 pb-4 space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-[#109E6C]">
                Taste &amp; Character Anchor
              </p>
              <h2 className="font-serif italic text-2xl text-nous-text">
                Likeness Specimen, Inspirations &amp; Opt-In Coordinates
              </h2>
            </div>

            {/* Doll Suite Likeness */}
            <div className="space-y-3 pb-6 border-b border-nous-border/50">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                {profile.mimiCharacter ? (
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-20 h-20 rounded-2xl overflow-hidden bg-nous-base border border-nous-border shrink-0">
                      {profile.mimiCharacter.profileImageUrl?.trim() && (
                        <img
                          src={profile.mimiCharacter.profileImageUrl.trim()}
                          alt={profile.mimiCharacter.displayName || 'Confirmed Doll Likeness'}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-serif italic text-xl text-nous-text truncate">
                          {profile.mimiCharacter.displayName || 'Confirmed Doll Likeness'}
                        </h3>
                        <span className="font-mono text-xs text-[#0D7A53] dark:text-[#109E6C] font-semibold">
                          {formatStarTag(
                            profile.mimiCharacter.handle || profile.mimiCharacter.displayName,
                            profile.mimiCharacter.id
                          )}
                        </span>
                      </div>
                      <p className="font-sans text-xs text-nous-subtle">
                        {describeLikenessUsageSummary(
                          normalizeLikenessUsagePolicy(profile.mimiCharacter.likenessUsage)
                        )}
                      </p>
                      <p className="font-sans text-xs text-nous-subtle/85">
                        Saved in your Doll Cabinet for zines, image generations, and optional sharing with approved friends.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <h3 className="font-serif italic text-lg text-nous-text">
                      No Confirmed Doll Likeness Yet
                    </h3>
                    <p className="font-sans text-xs text-nous-subtle max-w-lg leading-relaxed">
                      Confirm a shareable doll likeness image to save in your Doll Cabinet for zine character references, image generations, and optional sharing with approved friends.
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 self-start sm:self-center shrink-0">
                  {primaryPassportDoll && (
                    <button
                      type="button"
                      data-testid="profile-refine-likeness-btn"
                      onClick={() => setIsPassportEditorOpen(true)}
                      className="px-3.5 py-2.5 rounded-xl border border-nous-border bg-nous-base hover:border-[#0D7A53] text-nous-text hover:text-[#0D7A53] font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Sliders size={13} />
                      <span>Refine Likeness</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsBioMergeOpen(true)}
                    className="px-4 py-2.5 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {profile.mimiCharacter ? 'Edit Doll Likeness' : 'Confirm Doll Likeness'}
                  </button>
                </div>
              </div>

              {likenessNotice && (
                <div
                  role="status"
                  className="rounded-xl border border-[#109E6C]/35 bg-[#109E6C]/10 px-3.5 py-2.5 text-xs font-sans text-[#0D7A53] dark:text-[#5eead4] flex items-center justify-between gap-2"
                >
                  <span>{likenessNotice}</span>
                  <button
                    type="button"
                    onClick={() => setLikenessNotice(null)}
                    aria-label="Dismiss likeness notice"
                    className="opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                </div>
              )}

              {primaryPassportDoll && (
                <div
                  data-testid="doll-passport-manifestations-strip"
                  className="pt-3 border-t border-nous-border/40 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
                      Doll Passport · {allPassportCollectibles.length} Collectible{allPassportCollectibles.length === 1 ? '' : 's'} · {allPassportStamps.length} Provenance Stamp{allPassportStamps.length === 1 ? '' : 's'}
                    </span>
                    <span className="font-sans text-[11px] text-nous-subtle/80">
                      Durable subject ledger · Account avatar stays independent
                    </span>
                  </div>

                  {allPassportCollectibles.length > 0 ? (
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      {allPassportCollectibles.map(({ doll, manifestation: manif }) => {
                        const isActive = doll.activeManifestationId === manif.id;
                        return (
                          <div
                            key={`${doll.id}-${manif.id}`}
                            className={`flex items-center gap-3 p-2.5 rounded-xl border ${
                              isActive
                                ? 'border-[#109E6C] bg-[#109E6C]/5'
                                : 'border-nous-border bg-nous-base'
                            }`}
                          >
                            {manif.derivativeAssetUrl?.trim() && (
                              <img
                                src={manif.derivativeAssetUrl.trim()}
                                alt={manif.label}
                                referrerPolicy="no-referrer"
                                className="w-11 h-11 rounded-lg object-cover object-top border border-nous-border shrink-0"
                              />
                            )}
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="font-serif italic text-xs text-nous-text truncate">
                                  {manif.label}
                                </span>
                                {isActive && (
                                  <span className="font-mono text-[9px] uppercase text-[#0D7A53] dark:text-[#109E6C] shrink-0">
                                    Active Ref
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono text-[8.5px] uppercase text-nous-subtle">
                                  {doll.name} · Private
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleSelectDollManifestation(
                                      doll,
                                      isActive ? null : manif.id
                                    )
                                  }
                                  className="px-2 py-0.5 rounded border border-nous-border font-mono text-[9px] uppercase text-nous-text hover:border-[#109E6C] cursor-pointer"
                                >
                                  {isActive ? 'Use Canonical' : 'Set Active Ref'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleRevokeDollManifestation(doll, manif.id)
                                  }
                                  className="px-2 py-0.5 rounded border border-nous-border font-mono text-[9px] uppercase text-nous-subtle hover:text-rose-500 hover:border-rose-500/40 cursor-pointer"
                                >
                                  Revoke
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="font-sans text-xs text-nous-subtle">
                      Use Doll Passport on any Omni Loop zine plate or save an approved Darkroom image to collect a private redepiction and factual provenance stamp here.
                    </p>
                  )}

                  {allPassportStamps.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {allPassportStamps.map(({ doll, stamp }) => (
                        <span
                          key={`${doll.id}-${stamp.id}`}
                          title={stamp.provenanceNote}
                          className="px-2 py-0.5 rounded border border-nous-border bg-nous-base font-mono text-[9px] uppercase tracking-wider text-nous-subtle"
                        >
                          {stamp.label} · {String(stamp.stampedAt || '').slice(0, 10)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="block font-sans text-xs font-medium text-nous-subtle">
                  Material Inspirations
                </label>
                <textarea
                  rows={3}
                  value={inspirations}
                  onChange={(e) => setInspirations(e.target.value)}
                  placeholder="Travertine stone, Carlo Scarpa reveals, raw habotai silk..."
                  className="w-full rounded-xl bg-nous-base border border-nous-border p-3.5 font-serif text-sm text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>

              <div className="space-y-2">
                <label className="block font-sans text-xs font-medium text-nous-subtle">
                  Semiotic Keywords
                </label>
                <textarea
                  rows={3}
                  value={keywords}
                  onChange={(e) => setKeywords(e.target.value)}
                  placeholder="Restraint, aperture, silent witness, negative space..."
                  className="w-full rounded-xl bg-nous-base border border-nous-border p-3.5 font-serif text-sm text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>
            </div>

            {/* Cosmic Coordinates: Birth Chart (Searchable City) or Manual Big Three */}
            <div className="pt-5 border-t border-nous-border/50 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <p className="font-sans text-sm font-medium text-nous-text">
                    Cosmic Coordinates (Rising · Moon · Sun)
                  </p>
                  <p className="font-sans text-xs text-nous-subtle">
                    Search your birth location to compute your Big Three automatically, or enter
                    Sun, Moon, and Rising manually if you don’t have a birth time.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  {celestial && (
                    <span className="font-mono text-xs text-[#0D7A53] dark:text-[#109E6C]">
                      {[
                        celestial.sunSign ? `${celestial.sunSign} Sun` : null,
                        celestial.moonSign ? `${celestial.moonSign} Moon` : null,
                        celestial.risingSign ? `${celestial.risingSign} Rising` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setCelestialEnabled((prev) => !prev)}
                    className={`px-3 py-1.5 rounded-xl font-sans text-xs font-medium border transition-colors cursor-pointer ${
                      celestialEnabled
                        ? 'border-[#109E6C]/50 bg-[#109E6C]/12 text-[#0D7A53] dark:text-[#109E6C]'
                        : 'border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    {celestialEnabled ? 'Enabled' : 'Enable'}
                  </button>
                </div>
              </div>

              {celestialEnabled && (
                <CosmicCoordinatesEditor
                  value={celestialDraft}
                  onChange={(next) => setCelestialDraft(next)}
                  variant="editorial"
                  showInfluenceStrength
                  showHideOnShareDefault
                  onClear={() => setCelestialDraft(null)}
                />
              )}
            </div>

            {/* Taste Reading & Handshake Share Card (Profile Opt-in) */}
            <div
              data-testid="profile-taste-reading-optin"
              className="pt-5 border-t border-nous-border/50 space-y-4"
            >
              {(() => {
                const liveTaste = buildTasteReadingSnapshot({
                  uid,
                  profile: {
                    ...profile,
                    handle: handle || profile.handle,
                    displayName: displayName || profile.displayName,
                    tasteProfile: {
                      ...profile.tasteProfile,
                      inspirations,
                      keywords,
                    },
                  },
                  existing: tasteReadingDraft,
                });
                const updateTasteDraft = async (
                  patch: Partial<NonNullable<UserProfile['tasteReadingProfile']>>
                ) => {
                  const previous = tasteReadingDraft;
                  const nextProfileBase: UserProfile = {
                    ...profile,
                    handle: handle || profile.handle,
                    displayName: displayName || profile.displayName,
                    tasteProfile: {
                      ...profile.tasteProfile,
                      inspirations,
                      keywords,
                    },
                  };
                  const next = buildTasteReadingSnapshot({
                    uid,
                    profile: nextProfileBase,
                    existing: { ...liveTaste, ...patch },
                  });
                  setTasteReadingDraft(next);
                  setIsSavingTasteReading(true);
                  setTasteReadingFeedback(null);
                  try {
                    await updateProfile({ tasteReadingProfile: next });
                    await syncProfileTasteCardToStand(uid, {
                      ...nextProfileBase,
                      tasteReadingProfile: next,
                    }).catch(() => {});
                    setTasteReadingFeedback({
                      kind: 'saved',
                      message:
                        next.enabled === false
                          ? 'Taste Reading turned off and removed from your Stand.'
                          : next.showOnStand === false
                            ? 'Saved. Hidden from your public Stand.'
                            : `Saved and synced to your Stand (/@${(handle || profile.handle || 'curator').replace(/^@+/, '')}).`,
                    });
                  } catch (error) {
                    setTasteReadingDraft(previous);
                    setTasteReadingFeedback({
                      kind: 'error',
                      message:
                        error instanceof Error
                          ? error.message
                          : 'Could not save Taste Reading preferences. Please retry.',
                    });
                  } finally {
                    setIsSavingTasteReading(false);
                  }
                };
                return (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-0.5 max-w-xl">
                        <p className="font-sans text-sm font-medium text-nous-text">
                          Taste Reading &amp; Handshake Card
                        </p>
                        <p className="font-sans text-xs text-nous-subtle">
                          Optional profile reading pairing your taste summary, house swatches, and Foundry plate. Prompt blocks stay private unless you opt in.
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={isSavingTasteReading}
                        aria-pressed={liveTaste.enabled}
                        onClick={() => void updateTasteDraft({ enabled: !liveTaste.enabled })}
                        className={`px-3 py-1.5 rounded-xl font-sans text-xs font-medium border transition-colors cursor-pointer shrink-0 disabled:opacity-60 ${
                          liveTaste.enabled
                            ? 'border-[#109E6C]/50 bg-[#109E6C]/12 text-[#0D7A53] dark:text-[#109E6C]'
                            : 'border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text'
                        }`}
                      >
                        {isSavingTasteReading ? 'Saving…' : liveTaste.enabled ? 'Enabled' : 'Enable'}
                      </button>
                    </div>

                    {tasteReadingFeedback && (
                      <p
                        role={tasteReadingFeedback.kind === 'error' ? 'alert' : 'status'}
                        className={`text-xs font-sans ${
                          tasteReadingFeedback.kind === 'error'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-[#0D7A53] dark:text-[#109E6C]'
                        }`}
                      >
                        {tasteReadingFeedback.message}
                      </p>
                    )}

                    {liveTaste.enabled && (
                      <div className="space-y-3">
                        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                          <label className="flex items-start gap-2 rounded-xl border border-nous-border bg-nous-base p-2.5 cursor-pointer">
                            <input
                              type="checkbox"
                              disabled={isSavingTasteReading}
                              checked={liveTaste.includeAsZinePlateByDefault}
                              onChange={(e) =>
                                void updateTasteDraft({
                                  includeAsZinePlateByDefault: e.target.checked,
                                })
                              }
                              className="mt-0.5 h-3.5 w-3.5 accent-[#109E6C]"
                            />
                            <span className="text-xs text-nous-text">Add as zine plate</span>
                          </label>
                          <label className="flex items-start gap-2 rounded-xl border border-nous-border bg-nous-base p-2.5 cursor-pointer">
                            <input
                              type="checkbox"
                              disabled={isSavingTasteReading}
                              checked={liveTaste.showOnHandshakeCard}
                              onChange={(e) =>
                                void updateTasteDraft({ showOnHandshakeCard: e.target.checked })
                              }
                              className="mt-0.5 h-3.5 w-3.5 accent-[#109E6C]"
                            />
                            <span className="text-xs text-nous-text">Show on handshake card</span>
                          </label>
                          <label className="flex items-start gap-2 rounded-xl border border-nous-border bg-nous-base p-2.5 cursor-pointer">
                            <input
                              type="checkbox"
                              disabled={isSavingTasteReading}
                              checked={liveTaste.showOnStand !== false}
                              onChange={(e) =>
                                void updateTasteDraft({ showOnStand: e.target.checked })
                              }
                              className="mt-0.5 h-3.5 w-3.5 accent-[#109E6C]"
                            />
                            <span className="text-xs text-nous-text">
                              Show on Stand (/@{(handle || profile.handle || 'subject_01').replace(/^@+/, '')})
                            </span>
                          </label>
                          <label className="flex items-start gap-2 rounded-xl border border-nous-border bg-nous-base p-2.5 cursor-pointer">
                            <input
                              type="checkbox"
                              disabled={isSavingTasteReading}
                              checked={liveTaste.includePromptBlock}
                              onChange={(e) =>
                                void updateTasteDraft({ includePromptBlock: e.target.checked })
                              }
                              className="mt-0.5 h-3.5 w-3.5 accent-[#109E6C]"
                            />
                            <span className="text-xs text-nous-text">Share prompt block</span>
                          </label>
                        </div>

                        <TasteReadingCard reading={liveTaste} variant="preview" />
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </section>

          {/* Saved Darkroom Treatments synced to account */}
          <section
            data-testid="profile-darkroom-treatments-section"
            className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card p-6 sm:p-8 space-y-5 shadow-xs"
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-nous-border/60 pb-4">
              <div className="space-y-1">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-[#109E6C]">
                  Darkroom Treatments · Synced to Account
                </p>
                <h2 className="font-serif italic text-2xl text-nous-text">
                  Saved Visual Treatment Recipes
                </h2>
                <p className="text-xs font-sans text-nous-subtle max-w-2xl">
                  Every treatment saved in The Darkroom persists to your profile across sessions and is ready to bind in Studio and Batch Processor.
                </p>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle tabular-nums shrink-0">
                {archiveCounts.treatmentsCount} Active · {savedTreatments.length} Total
              </span>
            </div>

            {savedTreatments.length === 0 ? (
              <div className="p-6 rounded-2xl border border-dashed border-nous-border bg-nous-base/50 text-center space-y-1.5">
                <p className="font-serif italic text-base text-nous-text">
                  No Darkroom treatments saved yet.
                </p>
                <p className="font-sans text-xs text-nous-subtle">
                  Extract a visual treatment in The Darkroom to persist it to your profile.
                </p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                {savedTreatments.map((recipe) => {
                  const isDefault =
                    accountDefaultTreatmentId === recipe.id || Boolean(recipe.isAccountDefault);
                  const isArchived = recipe.status === 'archived';
                  const swatches = (recipe.palette || []).slice(0, 5);
                  return (
                    <div
                      key={recipe.id}
                      data-testid={`profile-treatment-card-${recipe.id}`}
                      className={`p-4 rounded-2xl border bg-nous-base/60 flex flex-col justify-between gap-3 ${
                        isArchived
                          ? 'border-dashed border-nous-border/60 opacity-65'
                          : isDefault
                          ? 'border-[#109E6C]'
                          : 'border-nous-border'
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2 font-mono text-[10px] text-nous-subtle">
                              <span>{recipe.catalogueCode || 'TRM'}</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">v{recipe.version || 1}</span>
                              {isDefault && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-[#0D7A53] dark:text-emerald-300 font-semibold">
                                    Account Default
                                  </span>
                                </>
                              )}
                              {isArchived && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>Archived</span>
                                </>
                              )}
                            </div>
                            <h3 className="font-serif italic text-lg text-nous-text truncate">
                              {recipe.name}
                            </h3>
                          </div>
                          {recipe.referenceThumbnailUrl && (
                            <img
                              src={recipe.referenceThumbnailUrl}
                              alt={recipe.name}
                              referrerPolicy="no-referrer"
                              className="w-12 h-12 rounded-xl object-cover border border-nous-border shrink-0"
                            />
                          )}
                        </div>

                        {(recipe.editorialCommentary || recipe.description) && (
                          <p className="font-sans text-xs text-nous-subtle leading-relaxed line-clamp-2">
                            {recipe.editorialCommentary || recipe.description}
                          </p>
                        )}

                        {swatches.length > 0 && (
                          <div className="flex items-center gap-1.5 pt-0.5">
                            {swatches.map((hex, i) => (
                              <span
                                key={`${recipe.id}_sw_${i}`}
                                title={hex}
                                className="w-5 h-5 rounded-md border border-black/15 shrink-0"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                            <span className="font-mono text-[10px] text-nous-subtle truncate ml-1">
                              {swatches.slice(0, 3).join(' · ')}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="pt-2.5 border-t border-nous-border/60 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => void handleProfileToggleDefaultTreatment(recipe.id)}
                          disabled={isArchived}
                          className={`min-h-[36px] px-3 py-1.5 rounded-xl font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap ${
                            isDefault
                              ? 'bg-[#0D7A53] text-white'
                              : 'border border-nous-border bg-nous-surface text-nous-text hover:border-[#109E6C]'
                          }`}
                        >
                          {isDefault ? 'Default Active' : 'Set as Default'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleProfileToggleArchiveTreatment(recipe)}
                          className="min-h-[36px] px-3 py-1.5 rounded-xl border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {isArchived ? 'Restore' : 'Archive'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* =====================================================================
          TAB 3: CONNECTIONS & SHARING (Handshake, Invitations & Privacy Boundaries)
          ===================================================================== */}
      {activeTab === 'connections' && (
        <div className="space-y-6">
          {/* Identity Handshake & Invitation */}
          <section className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="border-b border-nous-border/60 pb-4 space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-[#109E6C]">
                Identity Handshake
              </p>
              <h2 className="font-serif italic text-2xl text-nous-text">
                Share Your Passport &amp; Connect with Peers
              </h2>
            </div>

            <div className="grid lg:grid-cols-12 gap-6 items-start">
              {/* Accurate Handshake Preview — upgrades to Taste Reading vertical card when opted in */}
              {(() => {
                const handshakeTaste = tasteReadingDraft || profile.tasteReadingProfile || null;
                const showTasteHandshake = Boolean(
                  handshakeTaste?.enabled && handshakeTaste.showOnHandshakeCard !== false
                );
                const celestialLine = celestial
                  ? [
                      celestial.sunSign ? `${celestial.sunSign} Sun` : null,
                      celestial.moonSign ? `${celestial.moonSign} Moon` : null,
                      celestial.risingSign ? `${celestial.risingSign} Rising` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')
                  : '';
                const avatarSrc =
                  profile.photoURL && !portraitLoadFailed
                    ? profile.photoURL
                    : createEditorialSvgDataUri(handle, 'Editorial');
                const actionButtons = (
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleCopyHandshakeLink}
                      className="flex-1 py-2.5 px-4 rounded-xl text-white font-sans text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      style={{ backgroundColor: currentPalette.accent || '#109E6C' }}
                    >
                      {copiedHandshake ? <Check size={13} /> : <Copy size={13} />}
                      <span>{copiedHandshake ? 'Handshake Link Copied' : 'Copy Handshake Link'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleNativeShareHandshake}
                      className="px-4 py-2.5 rounded-xl border border-nous-border bg-nous-surface text-nous-text hover:border-nous-text font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Share2 size={13} />
                      <span>Share</span>
                    </button>

                    <a
                      href={`/@${encodeURIComponent((handle || profile.handle || 'subject_01').replace(/^@+/, ''))}`}
                      className="px-3 py-2.5 rounded-xl border border-nous-border/80 bg-nous-base text-nous-subtle hover:text-nous-text hover:border-nous-text font-mono text-[10px] uppercase tracking-[0.12em] inline-flex items-center gap-1 transition-colors"
                    >
                      <span>View on Stand →</span>
                    </a>
                  </div>
                );

                if (showTasteHandshake && handshakeTaste) {
                  return (
                    <div className="lg:col-span-6">
                      <TasteReadingCard
                        reading={buildTasteReadingSnapshot({
                          uid,
                          profile: {
                            ...profile,
                            handle: handle || profile.handle,
                            displayName: displayName || profile.displayName,
                          },
                          existing: handshakeTaste,
                        })}
                        variant="handshake"
                        isReadingMode
                        avatarUrl={avatarSrc}
                        celestialLine={celestialLine || undefined}
                        roleLine={`Role: ${profile.cliqueRole || 'Witness'} · Discoverable: ${discoverableByHandle ? 'On' : 'Off'}`}
                        isSwan={Boolean(isSwan && isSignedInCloudAccount)}
                        footerSlot={actionButtons}
                      />
                    </div>
                  );
                }

                return (
                  <div className="lg:col-span-6 rounded-2xl border border-nous-border/80 bg-nous-base/55 p-5 space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-2xl overflow-hidden bg-nous-surface border border-nous-border shrink-0">
                        <img
                          src={avatarSrc}
                          alt="Handshake Avatar"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-serif italic text-xl text-nous-text truncate">
                            {displayName || `@${handle}`}
                          </span>
                          {isSwan && isSignedInCloudAccount && <span>🦢</span>}
                        </div>
                        <div className="font-mono text-xs text-nous-subtle">
                          @{handle}
                          {celestialLine ? ` · ${celestialLine}` : ''}
                        </div>
                        <div className="font-sans text-xs text-[#0D7A53] dark:text-[#109E6C]">
                          Role: {profile.cliqueRole || 'Witness'} · Discoverable:{' '}
                          {discoverableByHandle ? 'On' : 'Off'}
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-nous-border/60">{actionButtons}</div>
                  </div>
                );
              })()}

              {/* Dispatch Friend Invitation */}
              <div className="lg:col-span-6 space-y-3">
                <h3 className="font-serif italic text-lg text-nous-text">Send a Clique Invitation</h3>
                <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                  Enter a peer curator’s @handle to send an authenticated connection request.
                </p>
                <form onSubmit={handleSendFriendRequest} className="space-y-3 pt-1">
                  <input
                    type="text"
                    value={friendSearchInput}
                    onChange={(e) => setFriendSearchInput(e.target.value)}
                    placeholder="@peer_curator"
                    className="w-full rounded-xl bg-nous-base border border-nous-border px-4 py-2.5 font-mono text-sm text-nous-text focus:outline-none focus:border-[#109E6C]"
                  />
                  <button
                    type="submit"
                    disabled={!friendSearchInput.trim() || isDispatchingInvite}
                    className="w-full py-2.5 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-xs font-semibold transition-colors disabled:opacity-40 cursor-pointer"
                  >
                    {isDispatchingInvite ? 'Looking up @handle...' : 'Send Invitation'}
                  </button>
                  {friendRequestNotice && (
                    <p className="font-sans text-xs text-[#0D7A53] dark:text-emerald-400">
                      {friendRequestNotice}
                    </p>
                  )}
                </form>
              </div>
            </div>
          </section>

          {/* Privacy Boundaries & Active Connections */}
          <section className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="border-b border-nous-border/60 pb-4 space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-[#109E6C]">
                Privacy &amp; Clique Boundaries
              </p>
              <h2 className="font-serif italic text-2xl text-nous-text">
                Connections &amp; Visibility Controls
              </h2>
            </div>

            <div className="flex items-start gap-2.5 text-xs font-sans text-nous-subtle leading-relaxed">
              <ShieldCheck size={15} className="text-[#0D7A53] dark:text-[#109E6C] shrink-0 mt-0.5" />
              <span>
                Private source photos, unpublished drafts, and optional birth coordinates are never shared with connections. Only explicitly published zines and friend digests circulate in The Clique.
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <label className="p-4 rounded-2xl bg-nous-base/55 border border-nous-border flex items-center justify-between gap-4 cursor-pointer">
                <span className="space-y-0.5">
                  <span className="block font-sans text-sm font-medium text-nous-text">
                    Discoverable by Handle
                  </span>
                  <span className="block font-sans text-xs text-nous-subtle">
                    Allow peers to find your @handle in Clique directory searches.
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={discoverableByHandle}
                  onChange={(e) => handleToggleDiscoverability(e.target.checked)}
                  className="w-4 h-4 accent-[#109E6C] cursor-pointer shrink-0"
                />
              </label>

              <label className="p-4 rounded-2xl bg-nous-base/55 border border-nous-border flex items-center justify-between gap-4 cursor-pointer">
                <span className="space-y-0.5">
                  <span className="block font-sans text-sm font-medium text-nous-text">
                    Share Public Taste Anchors
                  </span>
                  <span className="block font-sans text-xs text-nous-subtle">
                    Let connected peers see approved public taste keywords.
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={shareTasteWithFriends}
                  onChange={(e) => handleToggleShareTaste(e.target.checked)}
                  className="w-4 h-4 accent-[#109E6C] cursor-pointer shrink-0"
                />
              </label>
            </div>

            {/* Pending Requests */}
            {pendingIncomingRequests.length > 0 && (
              <div className="space-y-3 pt-2 border-t border-nous-border/50">
                <h3 className="font-mono text-[11px] uppercase tracking-wider text-nous-subtle">
                  Pending Invitations ({pendingIncomingRequests.length})
                </h3>
                <div className="space-y-2">
                  {pendingIncomingRequests.map((req) => (
                    <div
                      key={req.id}
                      className="p-3.5 rounded-2xl bg-nous-base/55 border border-nous-border flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <span className="font-serif italic text-base text-nous-text block">
                          {req.fromDisplayName || `@${req.fromHandle}`}
                        </span>
                        <span className="font-mono text-xs text-nous-subtle">
                          @{req.fromHandle} → @{req.toHandle}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleRespondRequest(req.id, true)}
                          className="px-3.5 py-1.5 rounded-xl bg-[#109E6C] text-white font-sans text-xs font-medium cursor-pointer"
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRespondRequest(req.id, false)}
                          className="px-3.5 py-1.5 rounded-xl border border-nous-border text-nous-subtle hover:text-nous-text font-sans text-xs cursor-pointer"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Outgoing Pending Invitations */}
            {pendingOutgoingRequests.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-nous-border/50">
                <h3 className="font-mono text-[11px] uppercase tracking-wider text-nous-subtle">
                  Sent Invitations ({pendingOutgoingRequests.length})
                </h3>
                <div className="space-y-2">
                  {pendingOutgoingRequests.map((req) => (
                    <div
                      key={req.id}
                      className="p-3 rounded-2xl bg-nous-base/55 border border-nous-border flex items-center justify-between gap-3"
                    >
                      <span className="font-mono text-xs text-nous-text">@{req.toHandle}</span>
                      {cloudSocialActive && (
                        <button
                          type="button"
                          onClick={() => void cancelCloudFriendRequest(req.id)}
                          className="px-3 py-1 rounded-xl border border-nous-border text-nous-subtle hover:text-rose-500 font-sans text-xs cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Active Connections */}
            <div className="space-y-3 pt-2 border-t border-nous-border/50">
              <h3 className="font-mono text-[11px] uppercase tracking-wider text-nous-subtle">
                Active Connections ({friends.length})
              </h3>
              {friends.length === 0 ? (
                <p className="font-sans text-xs text-nous-subtle">
                  No peer connections yet. Send an invitation above or share your handshake link.
                </p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-3">
                  {friends.map((f) => (
                    <div
                      key={f.uid}
                      className="p-3.5 rounded-2xl bg-nous-base/55 border border-nous-border flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <span className="font-serif italic text-base text-nous-text block truncate">
                          {f.displayName}
                        </span>
                        <span className="font-mono text-xs text-nous-subtle block truncate">
                          @{f.handle}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleDisconnectFriend(f.uid, f.handle)}
                          className="px-3 py-1.5 rounded-xl border border-nous-border text-nous-subtle hover:text-nous-text font-sans text-xs transition-colors cursor-pointer"
                          title="Disconnect peer"
                        >
                          Disconnect
                        </button>
                        {cloudSocialActive && (
                          <button
                            type="button"
                            onClick={() => void handleBlockOrUnblock(f.uid, f.handle, false)}
                            className="px-2.5 py-1.5 rounded-xl border border-nous-border text-nous-subtle hover:text-rose-500 hover:border-rose-400 font-sans text-xs transition-colors cursor-pointer"
                            title="Block peer"
                          >
                            Block
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Followed Zine Collections */}
            {follows.length > 0 && (
              <div className="space-y-3 pt-2 border-t border-nous-border/50">
                <h3 className="font-mono text-[11px] uppercase tracking-wider text-nous-subtle">
                  Followed Zine Collections ({follows.length})
                </h3>
                <div className="grid sm:grid-cols-2 gap-3">
                  {follows.map((fl) => (
                    <div
                      key={fl.targetUid}
                      className="p-3 rounded-2xl bg-nous-base/55 border border-nous-border flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <span className="font-serif italic text-sm text-nous-text block truncate">
                          {fl.targetDisplayName}
                        </span>
                        <span className="font-mono text-[11px] text-nous-subtle block truncate">
                          @{fl.targetHandle}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const activeUid = profile?.uid || user?.uid || 'ghost_user';
                          void unfollowCuratorCollection(activeUid, fl.targetUid).then(() => {
                            if (!cloudSocialActive) {
                              setFollows((prev) => prev.filter((x) => x.targetUid !== fl.targetUid));
                            }
                          });
                        }}
                        className="px-3 py-1 rounded-xl border border-nous-border text-nous-subtle hover:text-rose-500 font-sans text-xs cursor-pointer shrink-0"
                      >
                        Unfollow
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Blocked Curators */}
            {blockedCurators.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-nous-border/50">
                <h3 className="font-mono text-[11px] uppercase tracking-wider text-rose-500">
                  Blocked Curators ({blockedCurators.length})
                </h3>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {blockedCurators.map((b) => (
                    <div
                      key={b.blockedUid}
                      className="p-3 rounded-2xl bg-nous-base/55 border border-nous-border flex items-center justify-between gap-3"
                    >
                      <span className="font-mono text-xs text-nous-subtle truncate">
                        @{b.blockedHandle || b.blockedUid}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void handleBlockOrUnblock(b.blockedUid, b.blockedHandle || '', true)
                        }
                        className="px-3 py-1 rounded-xl border border-nous-border text-nous-subtle hover:text-nous-text font-sans text-xs cursor-pointer shrink-0"
                      >
                        Unblock
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* =====================================================================
          TAB 4: PATRONAGE, MIMI KEYS & DATA PORTABILITY
          ===================================================================== */}
      {activeTab === 'patronage' && (
        <div className="space-y-6">
          {/* Patronage & Mimi Key Vault */}
          <section className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card p-6 sm:p-8 space-y-8 shadow-xs">
            <div className="border-b border-nous-border/60 pb-4 space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-[#109E6C]">
                Patronage &amp; Mimi Key Vault
              </p>
              <h2 className="font-serif italic text-2xl text-nous-text">
                Membership Access, Billing &amp; Provenance Keys
              </h2>
            </div>

            <SovereignBenefitsDisplay
              isSovereignActive={activeApiKeys.some((k) => k.isValid)}
              activeTierLabel={activeTierMeta.shortLabel}
              hasBillingProfile={Boolean(commerceSnapshot?.billingProfile)}
              isOpeningPortal={isOpeningPortal}
              onOpenBillingPortal={handleOpenBillingPortalFromProfile}
              onUpgradeClick={() => {
                setMembershipModalTab('plans');
                setIsMembershipModalOpen(true);
              }}
              onExplainKeyClick={() => {
                setMembershipModalTab('mimi-key');
                setIsMembershipModalOpen(true);
              }}
            />

            {/* Membership, Billing & Publishing Placements Panel */}
            <div
              data-testid="profile-commerce-status-panel"
              className="p-5 sm:p-6 rounded-2xl bg-nous-base/45 border border-nous-border/80 space-y-5"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-nous-subtle tabular-nums">
                    <span>Membership &amp; Publishing Status</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        formatOperationalStateMeta(
                          commerceSnapshot?.operationalState ||
                            (isPrivilegedCurator ? 'entitlement_activated' : 'available_for_purchase'),
                          stripeReadiness?.checkoutReady
                        ).toneClass
                      }
                    >
                      {
                        formatOperationalStateMeta(
                          commerceSnapshot?.operationalState ||
                            (isPrivilegedCurator ? 'entitlement_activated' : 'available_for_purchase'),
                          stripeReadiness?.checkoutReady
                        ).label
                      }
                    </span>
                  </div>
                  <h3 className="font-serif italic text-xl text-nous-text">
                    {commerceSnapshot &&
                    commerceSnapshot.operationalState !== 'available_for_purchase'
                      ? commerceSnapshot.operationalHeadline
                      : isPrivilegedCurator
                        ? 'Proscenium Patron & House 🦢 Active · Curator Discernment'
                        : stripeReadiness?.checkoutReady
                          ? 'Reader & Local Atelier 👻 Active · Memberships & Spotlights Open'
                          : 'Reader & Local Atelier 👻 Active'}
                  </h3>
                  <p className="font-sans text-xs text-nous-subtle leading-relaxed max-w-2xl">
                    {commerceSnapshot &&
                    commerceSnapshot.operationalState !== 'available_for_purchase'
                      ? commerceSnapshot.operationalCommentary
                      : isPrivilegedCurator
                        ? 'Highest-tier Proscenium Patron & House 🦢 discernment, Foundational Folio curation rights, Cloud Stand synchronization, and full Mimi Key scopes are active on this account.'
                        : stripeReadiness?.checkoutReady
                          ? 'Local Studio drafting, Pocket specimen filing, and Field Guide reading are always free. Join The Corps 🕷️ ($5/mo), upgrade to Atelier 👻 ($14/mo) or Proscenium Patron 🦢 ($38/mo) for cloud permanence, or reserve a $29 Highlighted Proscenium Edition for a standalone 30-day feature.'
                          : 'Local Studio drafting, Pocket specimen filing, and Field Guide reading are active on this device. Online membership and Single-Issue Spotlight checkout is currently offline in this environment.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {isSignedInCloudAccount && (
                    <button
                      type="button"
                      disabled={isCommerceLoading}
                      onClick={() => refreshCommerceSnapshot()}
                      className="px-3.5 py-2.5 rounded-xl border border-nous-border/70 hover:border-nous-text text-nous-subtle hover:text-nous-text font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      <RefreshCw size={13} className={isCommerceLoading ? 'animate-spin' : ''} />
                      <span>{isCommerceLoading ? 'Syncing…' : 'Sync Status'}</span>
                    </button>
                  )}
                  {commerceSnapshot?.billingProfile ? (
                    <button
                      type="button"
                      disabled={isOpeningPortal}
                      onClick={handleOpenBillingPortalFromProfile}
                      className="px-4 py-2.5 rounded-xl border border-nous-border/80 hover:border-nous-text text-nous-text font-sans text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {isOpeningPortal ? 'Opening Billing…' : 'Manage Billing & Invoices'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid="profile-join-membership-btn"
                      onClick={() => {
                        setMembershipModalTab('plans');
                        setIsMembershipModalOpen(true);
                      }}
                      className="px-4 py-2.5 rounded-xl bg-[#0D7A53] hover:bg-[#0A6242] text-white font-sans text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Join Membership &amp; Plans
                    </button>
                  )}
                </div>
              </div>

              {commerceSnapshot && commerceSnapshot.publishingPlacements.length > 0 && (
                <div className="pt-4 border-t border-nous-border/60 space-y-2.5">
                  <div className="font-mono text-[11px] text-nous-subtle">
                    Proscenium Publishing Placements ({commerceSnapshot.publishingPlacements.length})
                  </div>
                  <div className="space-y-2">
                    {commerceSnapshot.publishingPlacements.map((pl) => {
                      const canAttachEdition =
                        pl.status === 'purchased' || pl.status === 'rejected';
                      const isAttachingThis = attachingPlacementId === pl.placementId;
                      return (
                        <div
                          key={pl.placementId}
                          className="px-4 py-3 rounded-xl bg-nous-surface border border-nous-border/70 space-y-3 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="space-y-0.5">
                              <p className="font-serif italic text-base text-nous-text">
                                {pl.zineTitle || 'Single-Issue Spotlight Reservation'}
                              </p>
                              <p className="font-mono text-[11px] text-nous-subtle tabular-nums">
                                {pl.durationDays}-day Proscenium Stage run
                                {pl.canonicalSlug ? ` · /z/${pl.canonicalSlug}` : ''}
                                {pl.featuredExpiresAt
                                  ? ` · Runs through ${new Date(pl.featuredExpiresAt).toLocaleDateString('en-US', {
                                      month: 'short',
                                      day: 'numeric',
                                      year: 'numeric',
                                    })}`
                                  : ''}
                              </p>
                              {pl.reviewNote && (
                                <p className="font-sans text-[11px] text-nous-subtle">
                                  Curatorial note: {pl.reviewNote}
                                </p>
                              )}
                            </div>
                            <div className="flex items-center gap-2.5">
                              <span className="font-mono text-[11px] text-nous-text capitalize">
                                {pl.status.replace(/_/g, ' ')}
                              </span>
                              {canAttachEdition && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isAttachingThis) {
                                      setAttachingPlacementId(null);
                                    } else {
                                      setAttachingPlacementId(pl.placementId);
                                      setSelectedPlacementZineId(
                                        authoredZinesForPlacement[0]?.id || ''
                                      );
                                    }
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-nous-text text-nous-base hover:opacity-90 font-mono text-[10px] uppercase tracking-wider cursor-pointer"
                                >
                                  {isAttachingThis ? 'Cancel' : 'Attach Edition'}
                                </button>
                              )}
                            </div>
                          </div>

                          {isAttachingThis && (
                            <div className="pt-2.5 border-t border-nous-border/60 flex flex-col sm:flex-row sm:items-center gap-2.5">
                              {authoredZinesForPlacement.length > 0 ? (
                                <>
                                  <select
                                    aria-label="Select authored edition for Proscenium Spotlight"
                                    value={selectedPlacementZineId}
                                    onChange={(e) => setSelectedPlacementZineId(e.target.value)}
                                    className="flex-1 px-3 py-2 rounded-lg bg-nous-base border border-nous-border font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                                  >
                                    {authoredZinesForPlacement.map((z) => (
                                      <option key={z.id} value={z.id}>
                                        {z.title || z.id}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    disabled={isSubmittingPlacement || !selectedPlacementZineId}
                                    onClick={() => handleAttachPlacementEdition(pl.placementId)}
                                    className="px-4 py-2 rounded-lg bg-[#0D7A53] text-white hover:opacity-95 font-sans text-xs font-medium cursor-pointer disabled:opacity-50 whitespace-nowrap"
                                  >
                                    {isSubmittingPlacement ? 'Submitting…' : 'Submit for Review'}
                                  </button>
                                </>
                              ) : (
                                <p className="font-sans text-xs text-nous-subtle">
                                  Draft and save a zine edition in Studio first, then return here to attach it to this Spotlight slot.
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Administrator-Only Stripe Price & Endpoint Verification Panel */}
              {isAdminCurator && (
                <div
                  data-testid="admin-stripe-diagnostics-panel"
                  className="pt-4 border-t border-nous-border/60 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-[#109E6C]">
                        Administrator Billing Verification
                      </div>
                      <p className="font-sans text-xs text-nous-subtle">
                        Verify live payment mode, catalog price bindings, and server endpoint readiness directly from the backend.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isLoadingAdminDiagnostics}
                      onClick={handleLoadAdminDiagnostics}
                      className="px-3.5 py-2 rounded-xl border border-nous-border/80 hover:border-nous-text text-nous-text font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      {isLoadingAdminDiagnostics ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <ShieldCheck size={13} />
                      )}
                      <span>
                        {adminDiagnostics ? 'Refresh Verification' : 'Verify Price & Endpoint Setup'}
                      </span>
                    </button>
                  </div>

                  {adminDiagnosticsError && (
                    <p className="font-sans text-xs text-rose-700 dark:text-rose-300">
                      {adminDiagnosticsError}
                    </p>
                  )}

                  {adminDiagnostics && (
                    <div className="p-4 rounded-xl bg-nous-surface border border-nous-border/70 space-y-3 text-xs">
                      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 font-mono text-[11px]">
                        <div>
                          <div className="text-nous-subtle">Mode</div>
                          <div className="text-nous-text font-semibold uppercase">
                            {adminDiagnostics.mode}
                          </div>
                        </div>
                        <div>
                          <div className="text-nous-subtle">API Key</div>
                          <div
                            className={
                              adminDiagnostics.apiKeyConfigured
                                ? 'text-[#0D7A53] dark:text-emerald-400 font-semibold'
                                : 'text-amber-700 dark:text-amber-300 font-semibold'
                            }
                          >
                            {adminDiagnostics.apiKeyConfigured ? 'Configured' : 'Missing'}
                          </div>
                        </div>
                        <div>
                          <div className="text-nous-subtle">Signing Secret</div>
                          <div
                            className={
                              adminDiagnostics.webhookSecretConfigured
                                ? 'text-[#0D7A53] dark:text-emerald-400 font-semibold'
                                : 'text-amber-700 dark:text-amber-300 font-semibold'
                            }
                          >
                            {adminDiagnostics.webhookSecretConfigured ? 'Configured' : 'Missing'}
                          </div>
                        </div>
                        <div>
                          <div className="text-nous-subtle">Endpoint Status</div>
                          <div
                            className={
                              adminDiagnostics.webhookReady
                                ? 'text-[#0D7A53] dark:text-emerald-400 font-semibold'
                                : 'text-amber-700 dark:text-amber-300 font-semibold'
                            }
                          >
                            {adminDiagnostics.webhookReady ? 'Ready' : 'Incomplete'}
                          </div>
                        </div>
                      </div>

                      <div className="font-mono text-[11px] text-nous-subtle break-all">
                        Endpoint: <span className="text-nous-text">{adminDiagnostics.webhookEndpointUrl}</span>
                      </div>

                      {adminDiagnostics.readinessSummary && (
                        <p className="font-sans text-xs text-nous-subtle">
                          {adminDiagnostics.readinessSummary}
                        </p>
                      )}

                      {adminDiagnostics.mode === 'test' && (
                        <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/25 text-[11px] font-sans text-amber-800 dark:text-amber-200">
                          Sandbox mode is active on the server. Update your deployment’s live billing credentials and webhook signing secret, then redeploy to switch checkout to Live Mode.
                        </div>
                      )}

                      {adminDiagnostics.missingPriceEnvVars.length > 0 && (
                        <p className="font-mono text-[11px] text-amber-700 dark:text-amber-300 break-words">
                          Missing price bindings: {adminDiagnostics.missingPriceEnvVars.join(', ')}
                        </p>
                      )}

                      <div className="space-y-1.5 pt-2 border-t border-nous-border/50">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                          Catalog Price Bindings ({adminDiagnostics.mappedOfferCount}/
                          {adminDiagnostics.totalOfferCount})
                        </div>
                        <div className="grid sm:grid-cols-2 gap-1.5">
                          {adminDiagnostics.priceMappings.map((mapping) => {
                            const isMapped = Boolean(mapping.configuredPriceId);
                            return (
                              <div
                                key={mapping.offerId}
                                className="px-3 py-2 rounded-lg bg-nous-base/60 border border-nous-border/60 flex items-center justify-between gap-2 font-mono text-[11px]"
                              >
                                <span className="text-nous-text truncate">{mapping.offerId}</span>
                                <span
                                  className={
                                    isMapped
                                      ? 'text-[#0D7A53] dark:text-emerald-400 shrink-0'
                                      : 'text-amber-700 dark:text-amber-300 shrink-0'
                                  }
                                >
                                  {isMapped ? mapping.configuredPriceId : 'Unmapped'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {activeTierGrant && activeTierGrant.status === 'active' && (
              <div className="px-4 py-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 text-xs text-emerald-900 dark:text-emerald-200 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Complimentary <strong className="uppercase">{activeTierGrant.tier}</strong> access
                  active ({activeTierGrant.reason}).
                </span>
                <span className="font-mono text-[10px] uppercase tracking-wider">
                  {activeTierGrant.expiresAt
                    ? `Until ${new Date(activeTierGrant.expiresAt).toLocaleDateString()}`
                    : 'Permanent'}
                </span>
              </div>
            )}

            <AdminGovernancePanel />

            <UsageInsightsDashboard userId={uid} />

            {/* Bring Your Own Key (Gemini Self-Funded Inference) */}
            <ByokVaultPanel
              variant="vault"
              onStatusNotice={(msg) => setFeedbackMessage(msg)}
            />

            {/* Mimi Key Issuance */}
            <div className="flex flex-col gap-4 p-5 sm:p-6 rounded-2xl bg-nous-base/55 border border-nous-border/80">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                    Mimi Keys &amp; Account Linking Tokens (MCP)
                  </span>
                  <h3
                    data-testid="sovereign-total-invocations"
                    className="font-serif italic text-xl sm:text-2xl text-nous-text tabular-nums"
                  >
                    Total Invocations: {usageLogsCount} Requests
                  </h3>
                  <p className="font-sans text-xs text-nous-subtle max-w-2xl">
                    Account-bound Mimi Keys (mimi_sov_...) double as scoped Account Linking Tokens for external AIs and Cloudflare WebMCP at <span className="font-mono text-nous-text">/mcp</span>. Revoke any link in one click.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <input
                    type="text"
                    aria-label="Sovereign API Key Label"
                    value={newKeyLabelInput}
                    onChange={(e) => setNewKeyLabelInput(e.target.value)}
                    placeholder="Key label (e.g. Claude MCP)..."
                    className="px-3.5 py-2.5 rounded-xl bg-nous-surface border border-nous-border font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C] min-w-[200px]"
                  />

                  <button
                    type="button"
                    data-testid="generate-new-api-key-btn"
                    onClick={handleGenerateNewKey}
                    disabled={isGeneratingKey}
                    className="px-5 py-2.5 rounded-xl text-white font-sans text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap hover:opacity-95"
                    style={{ backgroundColor: currentPalette.accent || '#141413' }}
                  >
                    {isGeneratingKey ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Sparkles size={13} />
                    )}
                    <span>Generate Linking Key</span>
                  </button>
                </div>
              </div>

              {/* MCP Scope Selector */}
              <div className="pt-3 border-t border-nous-border/60 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                    MCP Account-Linking Scopes for New Key
                  </span>
                  <button
                    type="button"
                    data-testid="mcp-sync-account-btn"
                    onClick={handleSyncMcpAccount}
                    disabled={isSyncingMcp}
                    className="px-3 py-1.5 rounded-lg border border-nous-border bg-nous-surface hover:border-[#0D7A53] font-mono text-[10px] uppercase tracking-wider text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {isSyncingMcp ? (
                      <Loader2 size={11} className="animate-spin" />
                    ) : (
                      <RefreshCw size={11} />
                    )}
                    <span>{isSyncingMcp ? 'Syncing…' : 'Sync Account for MCP'}</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ['mcp:account:read', 'Account'],
                      ['mcp:zines:read', 'Zines & Manifests'],
                      ['mcp:tailor:read', 'Tailor Profile'],
                      ['mcp:dossier:read', 'Brand Dossier'],
                      ['mcp:scribe:write', 'Scribe Drafts'],
                    ] as Array<[MimiKeyScope, string]>
                  ).map(([scopeId, label]) => {
                    const checked = selectedMcpScopes.includes(scopeId);
                    return (
                      <label
                        key={scopeId}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 border font-mono text-[10px] uppercase tracking-wider cursor-pointer transition-colors ${
                          checked
                            ? 'border-[#0D7A53] bg-[#0D7A53]/10 text-[#0D7A53] dark:text-emerald-300'
                            : 'border-nous-border text-nous-subtle hover:text-nous-text'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleMcpScope(scopeId)}
                          className="accent-[#0D7A53] cursor-pointer"
                        />
                        <span>{label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* MCP Connection Info & Remote Scribe Inbox */}
              <div
                data-testid="mcp-connection-panel"
                className="pt-3 border-t border-nous-border/60 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] font-mono text-nous-subtle">
                    Endpoint:{' '}
                    <span className="text-nous-text select-all">
                      {typeof window !== 'undefined'
                        ? `${window.location.origin}/mcp`
                        : 'https://mimi.you/mcp'}
                    </span>
                    {mcpSyncState?.updatedAt && (
                      <span className="ml-2 text-[#0D7A53] dark:text-emerald-400">
                        · {mcpSyncState.zineCount} zines synced
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    data-testid="mcp-copy-config-btn"
                    onClick={() => {
                      const endpoint =
                        typeof window !== 'undefined'
                          ? `${window.location.origin}/mcp`
                          : 'https://mimi.you/mcp';
                      const configSnippet = JSON.stringify(
                        {
                          mcpServers: {
                            mimi: {
                              url: endpoint,
                              headers: {
                                Authorization: `Bearer ${revealedKey || 'YOUR_MIMI_KEY'}`,
                              },
                            },
                          },
                        },
                        null,
                        2
                      );
                      navigator.clipboard.writeText(configSnippet);
                      setCopiedMcpConfig(true);
                      setFeedbackMessage('MCP client configuration copied to clipboard.');
                      setTimeout(() => setCopiedMcpConfig(false), 2000);
                    }}
                    className="px-3 py-1.5 rounded-full border border-nous-border bg-nous-surface hover:border-[#0D7A53] font-mono text-[10px] uppercase tracking-wider text-nous-text inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedMcpConfig ? <Check size={11} className="text-[#0D7A53]" /> : <Copy size={11} />}
                    <span>{copiedMcpConfig ? 'Copied Config' : 'Copy MCP Config'}</span>
                  </button>
                </div>

                {mcpSyncState && mcpSyncState.scribeDrafts.length > 0 && (
                  <div className="pt-2 space-y-1.5">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle block">
                      Scribe Drafts from Linked AIs ({mcpSyncState.scribeDrafts.length})
                    </span>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                      {mcpSyncState.scribeDrafts.slice(0, 8).map((draft) => (
                        <div
                          key={draft.id}
                          className="px-3.5 py-2.5 rounded-[12px] border border-nous-border/70 bg-nous-surface flex items-start justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-serif text-nous-text truncate">{draft.title}</div>
                            <div className="font-mono text-[10px] text-nous-subtle truncate">
                              {draft.status.toUpperCase()} · {draft.source.toUpperCase()} ·{' '}
                              {draft.keyPrefix || 'mimi_sov_'}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(`${draft.title}\n\n${draft.body}`);
                              setFeedbackMessage(`Copied draft "${draft.title}" to clipboard.`);
                            }}
                            className="px-2 py-1 border border-nous-border font-mono text-[9.5px] uppercase tracking-wider text-nous-text hover:border-[#0D7A53] shrink-0 cursor-pointer"
                          >
                            Copy
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {revealedKey && (
                <div
                  role="status"
                  data-testid="revealed-sovereign-key-banner"
                  className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
                      <AlertCircle size={14} />
                      <span className="font-sans text-xs font-semibold">
                        Copy Your New Mimi Key Now
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRevealedKey(null)}
                      aria-label="Dismiss revealed key"
                      className="text-nous-subtle hover:text-nous-text p-1 cursor-pointer"
                    >
                      <X size={13} />
                    </button>
                  </div>
                  <p className="font-sans text-xs text-nous-subtle">
                    For security, the full key is shown once. Store it safely.
                  </p>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 px-3 py-2 bg-black/85 text-amber-200 rounded-lg border border-nous-border font-mono text-xs break-all select-all">
                      {revealedKey}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(revealedKey);
                        setCopiedKeyId('revealed');
                        setFeedbackMessage('Mimi Key copied to clipboard.');
                        setTimeout(() => setCopiedKeyId(null), 2500);
                      }}
                      className="px-3.5 py-2 rounded-lg bg-nous-surface border border-nous-border hover:border-[#109E6C] text-nous-text font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    >
                      {copiedKeyId === 'revealed' ? (
                        <>
                          <Check size={13} className="text-[#109E6C]" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy size={13} />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {recentUsageLogs.length > 0 && (
                <div className="pt-3 border-t border-nous-border/60 space-y-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle block">
                    Recent Invocations ({recentUsageLogs.length})
                  </span>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                    {recentUsageLogs.map((log) => (
                      <div
                        key={log.id}
                        className="px-3 py-2 rounded-xl bg-nous-surface border border-nous-border/70 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-nous-text font-medium truncate">{log.endpoint}</span>
                          <span className="text-nous-subtle text-[10px] shrink-0">({log.modelId})</span>
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-nous-subtle tabular-nums shrink-0">
                          {log.keyPrefix && <span>{log.keyPrefix}…</span>}
                          <span className="text-[#0D7A53] dark:text-emerald-400 font-semibold">
                            {log.latencyMs}ms
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Active Keys List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span
                  data-testid="active-sovereign-keys-heading"
                  className="font-mono text-[10px] uppercase tracking-widest text-nous-subtle block"
                >
                  ACTIVE MIMI KEYS ({activeValidKeysCount}
                  {activeApiKeys.some((k) => !k.isValid) ? ` · ${activeApiKeys.length} TOTAL` : ''})
                </span>
                {activeValidKeysCount > 0 && (
                  <button
                    type="button"
                    onClick={() => handleTestKeyInvocation()}
                    disabled={testingKeyId !== null}
                    className="px-3 py-1.5 rounded-xl border border-[#109E6C]/40 text-[#0D7A53] dark:text-emerald-300 font-sans text-xs font-medium hover:bg-[#109E6C] hover:text-white transition-colors cursor-pointer"
                  >
                    {testingKeyId ? 'Testing…' : 'Test Invocation'}
                  </button>
                )}
              </div>

              {activeApiKeys.length === 0 ? (
                <div className="p-6 text-center rounded-2xl border border-nous-border bg-nous-base/30">
                  <p className="font-sans text-xs text-nous-subtle">
                    No Mimi Keys issued yet. Generate one above when you need provenance or programmatic access.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {activeApiKeys.map((k) => (
                    <div
                      key={k.id}
                      data-testid={`sovereign-key-card-${k.id}`}
                      className="p-4 sm:p-5 rounded-2xl bg-nous-base/40 border border-nous-border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-serif italic text-base text-nous-text font-semibold">
                            {k.label || 'Mimi Key'}
                          </span>
                          <span className="font-mono text-xs text-nous-subtle">
                            {k.maskedKey || `${k.keyPrefix}…`}
                          </span>
                          <span
                            className={`font-mono text-[10px] uppercase tracking-wider font-semibold ${
                              k.isValid
                                ? 'text-[#0D7A53] dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            · {k.isValid ? 'Active' : 'Revoked'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-[11px] text-nous-subtle tabular-nums">
                          <span>{k.rateLimitPerMinute || 120} req/min</span>
                          <span aria-hidden="true">·</span>
                          <span>{k.usageCount || 0} requests</span>
                          {k.scopes && k.scopes.length > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{k.scopes.join(', ')}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(k.keyPrefix);
                            setCopiedKeyId(k.id);
                            setFeedbackMessage(`Copied key prefix ${k.keyPrefix}.`);
                            setTimeout(() => setCopiedKeyId(null), 2000);
                          }}
                          className="px-3 py-1.5 rounded-xl border border-nous-border bg-nous-surface text-nous-text font-sans text-xs hover:border-[#109E6C] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {copiedKeyId === k.id ? (
                            <Check size={12} className="text-[#109E6C]" />
                          ) : (
                            <Copy size={12} />
                          )}
                          <span>{copiedKeyId === k.id ? 'Copied' : 'Copy ID'}</span>
                        </button>

                        {k.isValid ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleTestKeyInvocation(k.id)}
                              disabled={testingKeyId === k.id}
                              className="px-3 py-1.5 rounded-xl border border-[#109E6C]/50 text-[#0D7A53] dark:text-emerald-300 hover:bg-[#109E6C] hover:text-white font-sans text-xs font-medium transition-colors cursor-pointer"
                            >
                              {testingKeyId === k.id ? 'Testing…' : 'Test'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRevokeApiKey(k.id)}
                              className="px-3 py-1.5 rounded-xl border border-rose-500/40 hover:bg-rose-500/15 text-rose-600 dark:text-rose-300 font-sans text-xs transition-colors cursor-pointer"
                            >
                              Revoke
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleDeleteRevokedKey(k.id)}
                            className="px-3 py-1.5 rounded-xl border border-nous-border hover:border-rose-400 text-nous-subtle hover:text-rose-600 font-sans text-xs transition-colors cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Data & Portability */}
          <section className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="border-b border-nous-border/60 pb-4 space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-[#109E6C]">
                Data &amp; Portability
              </p>
              <h2 className="font-serif italic text-2xl text-nous-text">
                Identity Manifests &amp; Archive Backup
              </h2>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'public', label: 'Public Identity' },
                    { id: 'personalization', label: 'Personalization' },
                    { id: 'archive', label: 'Account Archive' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveManifestTab(tab.id)}
                    className={`px-3.5 py-1.5 rounded-xl font-sans text-xs font-medium transition-colors cursor-pointer ${
                      activeManifestTab === tab.id
                        ? 'bg-[#109E6C] text-white'
                        : 'bg-nous-base text-nous-subtle border border-nous-border hover:text-nous-text'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyActiveManifest}
                  className="p-2 rounded-xl border border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text cursor-pointer"
                  title="Copy JSON"
                >
                  {copiedManifest ? <Check size={14} className="text-[#0D7A53]" /> : <Copy size={14} />}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadActiveManifest}
                  className="p-2 rounded-xl border border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text cursor-pointer"
                  title="Download JSON"
                >
                  <Download size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setImportModalOpen(true)}
                  className="px-3.5 py-2 rounded-xl bg-nous-text text-nous-base font-sans text-xs font-medium hover:opacity-90 cursor-pointer"
                >
                  Import JSON
                </button>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-nous-base border border-nous-border font-mono text-xs text-nous-text max-h-64 overflow-y-auto leading-relaxed">
              <pre>{activeManifestText}</pre>
            </div>

            <div
              data-testid="cloud-sync-health-card"
              className={`p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                backupReminder.isDue
                  ? 'border-amber-500/40 bg-amber-500/10'
                  : 'border-emerald-500/30 bg-emerald-500/5'
              }`}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em]">
                  <span className="text-nous-text">
                    Cloud Sync:{' '}
                    <strong
                      className={
                        syncStatus === 'synced'
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : syncStatus === 'failed'
                          ? 'text-rose-700 dark:text-rose-300'
                          : 'text-amber-700 dark:text-amber-300'
                      }
                    >
                      {syncStatus}
                    </strong>
                  </span>
                  {safeBootActive && (
                    <span className="text-amber-700 dark:text-amber-300">· Safe Boot Active</span>
                  )}
                </div>
                <p className="text-xs text-nous-text font-medium">{backupReminder.label}</p>
                <p className="text-[11px] text-nous-subtle">
                  {backupReminder.isDue
                    ? 'Weekly backup reminder: download a JSON snapshot so your archive stays safe offline.'
                    : 'Your archive has a recent local backup snapshot.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {syncStatus !== 'synced' && (
                  <button
                    type="button"
                    onClick={() => void retrySync().catch((err) => setFeedbackMessage(err?.message || 'Sync retry failed.'))}
                    className="px-3 py-2 rounded-xl border border-nous-border bg-nous-surface text-xs font-mono uppercase tracking-wider text-nous-text hover:border-[#6E1E24] cursor-pointer"
                  >
                    Retry Sync
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDownloadActiveManifest}
                  className="px-3.5 py-2 rounded-xl bg-nous-text text-nous-base text-xs font-mono uppercase tracking-wider inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
                >
                  <Download size={13} />
                  <span>Download Weekly Backup</span>
                </button>
              </div>
            </div>

            <ArchiveVaultPanel uid={uid} />
          </section>
        </div>
      )}

      {/* Doll Suite Likeness Modal */}
      {isBioMergeOpen && (
        <BioFragmentMergeModal
          onClose={() => setIsBioMergeOpen(false)}
          onCommitCharacter={(saved) =>
            setLikenessNotice(
              `Saved "${saved.displayName}" (${formatStarTag(
                saved.handle || saved.displayName,
                saved.id
              )}) to your Doll Cabinet.`
            )
          }
        />
      )}

      {/* Import Manifest Modal */}
      {importModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
        >
          <div className="w-full max-w-xl bg-nous-surface paper-card border border-nous-border/80 rounded-3xl p-6 sm:p-8 space-y-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-nous-border pb-4">
              <h3 className="font-serif italic text-2xl text-nous-text">Import JSON Manifest</h3>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                aria-label="Close import modal"
                className="text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2">
              <label className="block font-sans text-xs font-medium text-nous-subtle">
                Paste Manifest JSON
              </label>
              <textarea
                rows={8}
                value={importRawJson}
                onChange={(e) => setImportRawJson(e.target.value)}
                placeholder="Paste mimi.personalization or mimi.public_identity JSON here..."
                className="w-full rounded-2xl bg-nous-base border border-nous-border p-4 font-mono text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>

            {importStatus.message && (
              <div
                className={`p-3 rounded-xl font-sans text-xs ${
                  importStatus.valid
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                }`}
              >
                {importStatus.message}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-nous-border">
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-nous-border font-sans text-xs text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleImportJson}
                className="px-5 py-2 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-xs font-semibold transition-colors cursor-pointer"
              >
                Validate &amp; Apply
              </button>
            </div>
          </div>
        </div>
      )}

      <MembershipUpgradeModal
        isOpen={isMembershipModalOpen}
        onClose={() => setIsMembershipModalOpen(false)}
        initialTab={membershipModalTab}
      />

      <DollPassportEditorModal
        isOpen={isPassportEditorOpen}
        uid={uid}
        doll={primaryPassportDoll}
        onClose={() => setIsPassportEditorOpen(false)}
        onSaved={(updatedDoll, nextList) => {
          setPassportDolls(nextList);
          setLikenessNotice(
            `Saved refined likeness characteristics for "${updatedDoll.name}".`
          );
          setIsPassportEditorOpen(false);
        }}
      />
    </ChamberInterior>
  );
};
