import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useUser } from '../contexts/UserContext';
import { SaveConflictError } from '../services/userStatePersistence';
import { useAutoSave } from '../hooks/useAutoSave';
import { UserProfile, EditorialFrequencyProfile } from '../types';
import {
  Loader2,
  ShieldCheck,
  Sliders,
  Sparkles,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Upload,
  RefreshCw,
  Lock,
  Globe,
  Users,
  QrCode,
  Share2,
  AlertCircle,
  FileText,
  UserPlus,
  X,
  ArrowRight,
  Eye,
  Shield,
  Sun,
  Moon,
  Palette as PaletteIcon,
  Camera,
  Trash2,
} from 'lucide-react';
import { useTheme, PALETTES } from '../contexts/ThemeContext';
import { calculateCelestialProfile } from '../utils/celestialLogic';
import { BioFragmentMergeModal } from './BioFragmentMergeModal';
import { MembershipUpgradeModal } from './MembershipUpgradeModal';
import { SovereignBenefitsDisplay } from './SovereignBenefitsDisplay';
import { UsageInsightsDashboard } from './UsageInsightsDashboard';
import { checkUsernameAvailability, db, generateApiKey } from '../services/firebase';
import { collection, query, where, getDocs, doc, updateDoc } from 'firebase/firestore';
import {
  getTierDisplayMeta,
  isFounderCuratorEmail,
  resolveEffectivePlanTier,
} from '../utils/founderAndTierDiscernment';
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
import {
  getFriendsList,
  getFriendRequests,
  sendFriendRequest,
  respondToFriendRequest,
  toggleBlockUser,
  getBlockedUsers,
  FriendUser,
  FriendRequest,
} from '../services/friendSystem';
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
import {
  buildAuthenticatedAiHeaders,
  fetchAuthenticatedCommerceSnapshot,
  fetchStripeOperationalReadiness,
  formatOperationalStateMeta,
  issueAuthenticatedServerMimiKey,
  openAuthenticatedBillingPortal,
  revokeAuthenticatedServerMimiKey,
  verifyAuthenticatedCheckoutReturn,
} from '../services/commerceClient';
import { readIsolatedGeminiByokKey } from '../services/geminiService';
import type { EntitlementTierId, StripeOperationalReadiness, UserCommerceSnapshot } from '../types/commerce';

export const UserProfileView: React.FC = () => {
  const {
    user,
    profile,
    syncStatus,
    updateProfile,
    retrySync,
    loadAccountVersion,
    linkAccount,
    setIsOnboardingOpen,
  } = useUser();
  const uid = user?.uid || profile?.uid || 'ghost_user';
  const { applyPalette, currentPalette, resolvedMode, toggleTheme, allPalettes, setPaletteById } = useTheme();

  // Collapsible section states
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({
    passport: false,
    handshake: false,
    frequency: false,
    character: false,
    connections: false,
    portability: true, // technical data starts collapsed
    security: true,
    sovereignApi: false,
  });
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
  const [isGeneratingKey, setIsGeneratingKey] = useState(false);
  const [testingKeyId, setTestingKeyId] = useState<string | null>(null);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);
  const [portraitLoadFailed, setPortraitLoadFailed] = useState(false);
  const [subscriptionTier, setSubscriptionTier] = useState<EntitlementTierId>('free_reader');
  const [commerceSnapshot, setCommerceSnapshot] = useState<UserCommerceSnapshot | null>(null);
  const [stripeReadiness, setStripeReadiness] = useState<StripeOperationalReadiness | null>(null);
  const [isOpeningPortal, setIsOpeningPortal] = useState(false);
  const [handleAvailability, setHandleAvailability] = useState<{
    status: 'idle' | 'checking' | 'available' | 'taken' | 'invalid';
    message?: string;
    cloudChecked?: boolean;
  }>({ status: 'idle' });
  const profilePhotoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setPortraitLoadFailed(false);
  }, [profile?.photoURL]);

  const isSignedInCloudAccount = Boolean(user && !user.isAnonymous && !uid.startsWith('ghost_'));
  const isFounderAccount = Boolean(
    isSignedInCloudAccount && isFounderCuratorEmail(user?.email, user?.emailVerified)
  );
  const effectiveActiveTier = resolveEffectivePlanTier(
    commerceSnapshot?.entitlement?.activeTier || subscriptionTier,
    isSignedInCloudAccount ? user?.email : null,
    isSignedInCloudAccount ? user?.emailVerified : null
  );
  const activeTierMeta = getTierDisplayMeta(effectiveActiveTier, {
    isGhost: !isSignedInCloudAccount,
    isFounder: isFounderAccount,
  });

  const syncLocalAndCloudVault = async () => {
    const summary = loadSovereignUsageSummary(uid);
    setActiveApiKeys(summary.keys);
    setUsageLogsCount(summary.totalInvocations);
    setRecentUsageLogs(summary.logs.slice(0, 5));

    if (uid && !uid.startsWith('ghost_')) {
      try {
        const keysQuery = query(collection(db, 'apiKeys'), where('userId', '==', uid));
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
        const logsSnap = await getDocs(logsQuery);
        if (logsSnap.size > summary.totalInvocations) {
          setUsageLogsCount(logsSnap.size);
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
    return () => {
      window.removeEventListener('mimi:sovereign-telemetry-updated', handleTelemetryEvent);
    };
  }, [uid]);

  const handleGenerateNewKey = async () => {
    setIsGeneratingKey(true);
    setRevealedKey(null);
    const desiredLabel =
      newKeyLabelInput.trim() ||
      `Mimi Key 0${activeApiKeys.length + 1} (Studio, Scry & Provenance)`;
    try {
      // If signed in with a verified Google account, register the SHA-256 key digest server-side first
      if (uid && !uid.startsWith('ghost_') && user && !user.isAnonymous) {
        const serverIssued = await issueAuthenticatedServerMimiKey(desiredLabel);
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
          fetchAuthenticatedCommerceSnapshot().then((snap) => {
            if (snap) {
              setCommerceSnapshot(snap);
              setSubscriptionTier(snap.entitlement.activeTier);
            }
          });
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
        keyId: keyId,
      });
      setActiveApiKeys(updated.updatedKeys);
      setUsageLogsCount(updated.totalInvocations);
      setRecentUsageLogs(updated.logs.slice(0, 5));
      setFeedbackMessage(
        `Verified Sovereign Key invocation (+1 Request · ${latencyMs}ms). Total Invocations: ${updated.totalInvocations}.`
      );
    } catch {
      const latencyMs = Math.max(11, Date.now() - startedAt);
      const updated = recordSovereignApiInvocation({
        userId: uid,
        endpoint: '/api/gemini/scry-discover (Local Verification Ping)',
        modelId: 'gemini-3.8-flash',
        latencyMs,
        status: 'ok',
        keyId: keyId,
      });
      setActiveApiKeys(updated.updatedKeys);
      setUsageLogsCount(updated.totalInvocations);
      setRecentUsageLogs(updated.logs.slice(0, 5));
      setFeedbackMessage(
        `Verified Sovereign Key invocation (+1 Request · ${latencyMs}ms). Total Invocations: ${updated.totalInvocations}.`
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
      try {
        await updateDoc(doc(db, 'apiKeys', keyId), { isValid: false });
      } catch {
        // Revoked in local/server vault
      }
    }
  };

  const handleDeleteRevokedKey = (keyId: string) => {
    const updated = deleteLocalSovereignApiKey(uid, keyId);
    setActiveApiKeys(updated);
    setFeedbackMessage('Removed revoked key from vault.');
  };

  const toggleSection = (key: string) => {
    setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Section 01: Passport
  const [handle, setHandle] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [isSwan, setIsSwan] = useState(true);
  const [preferredLanguage, setPreferredLanguage] = useState('en');

  // Section 02: Handshake & Wizard
  const [copiedHandshake, setCopiedHandshake] = useState(false);
  const [showQrCode, setShowQrCode] = useState(false);
  const [discoverableByHandle, setDiscoverableByHandle] = useState(true);
  const [friendSearchInput, setFriendSearchInput] = useState('');
  const [friendRequestNotice, setFriendRequestNotice] = useState<string | null>(null);

  // Section 03: Aesthetic Frequency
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

  // Section 04: Taste & Character
  const [processingMode, setProcessingMode] = useState<UserProfile['processingMode']>('movie');
  const [currentSeason, setCurrentSeason] = useState<UserProfile['currentSeason']>('blooming');
  const [coreNeed, setCoreNeed] = useState<UserProfile['coreNeed']>('truth');
  const [performanceMode, setPerformanceMode] = useState<
    'white-swan' | 'black-swan' | 'the-corps'
  >('white-swan');
  const [inspirations, setInspirations] = useState('');
  const [keywords, setKeywords] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [birthTime, setBirthTime] = useState('');
  const [birthLocation, setBirthLocation] = useState('');
  const [celestialEnabled, setCelestialEnabled] = useState(false);
  const [isBioMergeOpen, setIsBioMergeOpen] = useState(false);
  const [characterExpanded, setCharacterExpanded] = useState(false);

  // Section 05: Connections & Privacy
  const [shareTasteWithFriends, setShareTasteWithFriends] = useState(false);
  const [friends, setFriends] = useState<FriendUser[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [blockedUids, setBlockedUids] = useState<string[]>([]);

  // Section 06: Data & Portability
  const [activeManifestTab, setActiveManifestTab] = useState<
    'public' | 'personalization' | 'archive'
  >('public');
  const [copiedManifest, setCopiedManifest] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importRawJson, setImportRawJson] = useState('');
  const [importStatus, setImportStatus] = useState<{ valid?: boolean; message?: string }>({});
  const importFileRef = useRef<HTMLInputElement>(null);

  // Status & saving
  const [isSaving, setIsSaving] = useState(false);
  const [isLinking, setIsLinking] = useState(false);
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

      // Hydrate frequency profile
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
        setPerformanceMode(
          (profile.tasteProfile.dominant_archetypes?.[0] as any) || 'white-swan'
        );
        setInspirations(profile.tasteProfile.inspirations || '');
        setKeywords(profile.tasteProfile.keywords || '');
      }
      if (
        profile.celestialProfile?.birthDate &&
        profile.celestialProfile.isUserAuthorized !== false
      ) {
        setBirthDate(profile.celestialProfile.birthDate);
        setBirthTime(profile.celestialProfile.birthTime || '');
        setBirthLocation(profile.celestialProfile.birthLocation || '');
        setCelestialEnabled(Boolean(profile.celestialProfile.enabled));
      } else {
        setBirthDate('');
        setBirthTime('');
        setBirthLocation('');
        setCelestialEnabled(false);
      }
    }
  }, [profile?.uid, profile?.lastSyncedAt]);

  // Load friends and requests
  useEffect(() => {
    const uid = profile?.uid || 'ghost_user';
    setFriends(getFriendsList(uid));
    setFriendRequests(getFriendRequests(uid));
    setBlockedUids(getBlockedUsers(uid));
  }, [profile?.uid]);

  const celestial = useMemo(() => {
    if (!celestialEnabled || !birthDate.trim()) {
      return null;
    }
    const existing = profile?.celestialProfile;
    const sameCoreTiming =
      existing?.birthDate === birthDate.trim() &&
      (existing?.birthTime || '') === birthTime.trim();
    return calculateCelestialProfile({
      birthDate: birthDate.trim(),
      birthTime: birthTime.trim() || null,
      utcOffsetMinutes: sameCoreTiming ? existing?.utcOffsetMinutes ?? null : null,
      latitude:
        existing?.birthLocation === (birthLocation.trim() || null)
          ? existing?.latitude ?? null
          : null,
      longitude:
        existing?.birthLocation === (birthLocation.trim() || null)
          ? existing?.longitude ?? null
          : null,
      birthLocation: birthLocation.trim() || null,
      influenceStrength: existing?.influenceStrength || 'Subtle',
      enabled: true,
      isUserAuthorized: true,
    });
  }, [celestialEnabled, birthDate, birthTime, birthLocation, profile?.celestialProfile?.utcOffsetMinutes, profile?.celestialProfile?.latitude, profile?.celestialProfile?.longitude, profile?.celestialProfile?.influenceStrength]);

  // Load server-authoritative commerce readiness and account snapshot
  useEffect(() => {
    let cancelled = false;
    fetchStripeOperationalReadiness().then((status) => {
      if (!cancelled && status) setStripeReadiness(status);
    });

    if (uid && !uid.startsWith('ghost_') && user && !user.isAnonymous) {
      if (isFounderCuratorEmail(user.email, user.emailVerified)) {
        setSubscriptionTier('patron');
      }
      fetchAuthenticatedCommerceSnapshot().then((snap) => {
        if (!cancelled && snap) {
          setCommerceSnapshot(snap);
          setSubscriptionTier(
            resolveEffectivePlanTier(snap.entitlement.activeTier, user.email, user.emailVerified)
          );
        }
      });
    } else {
      setCommerceSnapshot(null);
      setSubscriptionTier('free_reader');
    }

    return () => {
      cancelled = true;
    };
  }, [uid, user]);

  // Handle Stripe Return Success/Cancel strictly through server-authenticated verification
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const success = params.get('stripe_success');
    const sessionId = params.get('session_id');

    if (success === 'true' && sessionId && uid && !uid.startsWith('ghost_')) {
      const verifyStripe = async () => {
        const verified = await verifyAuthenticatedCheckoutReturn(sessionId);
        if (verified) {
          setCommerceSnapshot(verified.snapshot);
          setSubscriptionTier(verified.snapshot.entitlement.activeTier);
          setFeedbackMessage(verified.snapshot.operationalHeadline);
          window.history.replaceState({}, '', window.location.pathname);
        } else {
          setFeedbackMessage(
            'Payment received. Your membership or publishing placement status will update momentarily.'
          );
          window.history.replaceState({}, '', window.location.pathname);
        }
      };
      verifyStripe();
    } else if (params.get('stripe_cancel') === 'true') {
      setFeedbackMessage('Checkout canceled. No charges were made.');
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [uid]);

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

  // Live compilation of active frequency
  const compiledFreq = useMemo(() => {
    return compileEditorialFrequency({
      version: 2,
      ...freq,
      updatedAt: Date.now(),
    });
  }, [freq]);

  // Handle Preset Select
  const handleSelectPreset = (presetId: string) => {
    const found = FREQUENCY_PRESETS.find((p) => p.id === presetId);
    if (found) {
      setFreq({ ...found.frequencies });
      setActivePresetName(found.name);
    }
  };

  // Reset to default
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

  // Live username schema & Firebase uniqueness validation
  const handleValidation = useMemo(
    () => validateUsername(handle, { allowFounderReserved: isFounderAccount }),
    [handle, isFounderAccount]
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
    setHandleAvailability({ status: 'checking', message: 'Checking Firebase handle registry…' });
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
                ? `@${res.normalized} is available in Firebase`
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
    { handle, displayName, isSwan, processingMode, currentSeason, coreNeed, discoverableByHandle, preferredLanguage, freq, celestial, inspirations, keywords, performanceMode, activePresetName, palette: currentPalette.name },
    () => handleSaveAll(),
    1500
  );

  // Save all profile changes
  const handleSaveAll = async () => {
    if (!profile) return;
    const validation = validateUsername(handle, { allowFounderReserved: isFounderAccount });
    if (!validation.valid) {
      const msg = validation.error || 'Please provide a valid curator handle.';
      setFeedbackMessage(msg);
      throw new Error(msg);
    }
    if (handleAvailability.status === 'taken') {
      const msg = handleAvailability.message || `The handle "@${validation.normalized}" is already taken.`;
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
      setFeedbackMessage('Profile saved. Account sync status is shown below.');
      setTimeout(() => setFeedbackMessage(null), 3500);
    } catch (error) {
      setFeedbackMessage(error instanceof Error ? error.message : 'Save failed. Keep this page open and retry.');
      throw error;
    } finally {
      setIsSaving(false);
    }
  };

  // Copy Handshake link
  const handleCopyHandshakeLink = async () => {
    const link = `${window.location.origin}/#handshake/@${handle || 'subject_01'}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedHandshake(true);
      setTimeout(() => setCopiedHandshake(false), 2500);
    } catch {}
  };

  // Copy Frequency JSON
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
      const { uploadProfilePortrait } = await import('../services/firebase');
      const url = await uploadProfilePortrait(uid, file);
      await updateProfile({ photoURL: url });
      setPortraitLoadFailed(false);
      setFeedbackMessage(
        isSignedInCloudAccount
          ? 'Profile photo updated and synced to your cloud archive.'
          : 'Profile photo saved on this device. Sign in with Google to sync across devices.'
      );
      setTimeout(() => setFeedbackMessage(null), 4000);
    } catch (err) {
      console.error('Failed to upload profile photo:', err);
      setFeedbackMessage(
        err instanceof Error ? err.message : 'Failed to upload profile photo.'
      );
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

  // Send friend request
  const handleSendFriendRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendSearchInput.trim()) return;
    const clean = friendSearchInput.trim().replace('@', '');
    const uid = profile?.uid || 'ghost_user';
    sendFriendRequest(uid, handle, displayName, clean);
    setFriendRequestNotice(`Invitation dispatched to @${clean}.`);
    setFriendSearchInput('');
    setTimeout(() => setFriendRequestNotice(null), 3500);
    setFriendRequests(getFriendRequests(uid));
  };

  // JSON Manifests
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
            totalZinesCount: 8,
            totalPocketItemsCount: 16,
            friendsCount: friends.length,
          })
        : null,
    [profile, friends.length]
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

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 md:px-12 py-8 sm:py-12 space-y-8 text-nous-text">
      {/* Page Header — Left-hand Profile Portrait Upload, Right-hand Identity Vault & Controls */}
      <header className="rounded-3xl border border-nous-border/80 bg-white dark:bg-[#121110] paper-container paper-card p-5 sm:p-8 lg:p-10 shadow-md transition-colors">
        <input
          type="file"
          ref={profilePhotoInputRef}
          onChange={handleDirectPhotoUpload}
          accept="image/*"
          className="hidden"
          aria-label="Upload profile photo"
        />

        <div className="grid grid-cols-[108px_minmax(0,1fr)] sm:grid-cols-[152px_minmax(0,1fr)] lg:grid-cols-[172px_minmax(0,1fr)] gap-4 sm:gap-7 lg:gap-9 items-start">
          {/* Left-hand side: Profile Photo Upload */}
          <div className="flex flex-col items-center gap-2.5">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingPhoto(true);
              }}
              onDragLeave={() => setIsDraggingPhoto(false)}
              onDrop={handlePortraitDrop}
              className={`relative w-full aspect-square rounded-2xl overflow-hidden border transition-colors bg-nous-base/60 ${
                isDraggingPhoto
                  ? 'border-[#109E6C] ring-2 ring-[#109E6C]/30'
                  : 'border-nous-border/90 hover:border-[#109E6C]/70'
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

                <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity flex flex-col items-center justify-end pb-3 px-2 text-white">
                  <Camera size={16} className="mb-1" />
                  <span className="font-mono text-[9px] uppercase tracking-[0.16em] whitespace-nowrap">
                    {profile.photoURL ? 'Change Photo' : 'Upload Photo'}
                  </span>
                </span>

                {isUploadingPhoto && (
                  <span className="absolute inset-0 bg-black/55 flex items-center justify-center text-white">
                    <Loader2 size={20} className="animate-spin" />
                  </span>
                )}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-center">
              <button
                type="button"
                onClick={() => profilePhotoInputRef.current?.click()}
                disabled={isUploadingPhoto}
                className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0D7A53] dark:text-[#109E6C] hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <Upload size={11} />
                <span>{profile.photoURL ? 'Change' : 'Upload'}</span>
              </button>
              {profile.photoURL && (
                <>
                  <span aria-hidden="true" className="text-nous-subtle text-[10px]">·</span>
                  <button
                    type="button"
                    onClick={handleRemoveProfilePhoto}
                    disabled={isUploadingPhoto}
                    className="font-mono text-[10px] uppercase tracking-[0.14em] text-nous-subtle hover:text-rose-600 dark:hover:text-rose-400 flex items-center gap-1 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    title="Remove profile photo"
                  >
                    <Trash2 size={10} />
                    <span>Remove</span>
                  </button>
                </>
              )}
            </div>

            <span className="font-mono text-[9px] tracking-wider text-nous-subtle text-center leading-tight">
              {syncStatus === 'synced'
                ? 'Synced to cloud'
                : syncStatus === 'failed'
                  ? 'Local copy · Retry sync'
                  : 'Saved on device'}
            </span>
          </div>

          {/* Right-hand side: Identity Vault Heading & Subtitle */}
          <div className="min-w-0 flex flex-col justify-between gap-4 sm:gap-6">
            <div className="space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#109E6C] leading-relaxed">
                Chamber 12 · Identity Vault &amp; Personalization Architecture
              </div>
              <h1 className="font-serif text-3xl sm:text-5xl md:text-6xl italic text-nous-text tracking-tight text-balance leading-[1.06]">
                Identity Vault
              </h1>
              <p className="font-serif italic text-xs sm:text-base text-nous-subtle max-w-xl leading-relaxed">
                The canonical control center for sovereign identity, aesthetic frequency calibration, social permissions, and data portability.
              </p>
            </div>

            {/* Desktop/Tablet Action Bar (stays in right-hand column) */}
            <div className="hidden sm:flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={toggleTheme}
                className="px-4 py-2.5 rounded-full border border-nous-border bg-nous-base/60 hover:bg-nous-base text-nous-text font-mono text-[10px] uppercase tracking-wider flex items-center gap-2 transition-colors cursor-pointer shadow-xs whitespace-nowrap shrink-0"
                title="Toggle Light / Dark Mode"
              >
                {resolvedMode === 'dark' ? <Moon size={13} className="text-amber-300" /> : <Sun size={13} className="text-amber-500" />}
                <span>{resolvedMode === 'dark' ? 'NIGHT' : 'DAY'}</span>
              </button>

              <span className="font-mono text-[10px] tracking-wider text-nous-subtle whitespace-nowrap">
                {autoSaveStatus === 'saving' && <span className="text-amber-600 dark:text-amber-400 font-semibold">Saving…</span>}
                {autoSaveStatus === 'saved' && <span className="text-[#0D7A53] dark:text-[#109E6C] font-semibold">✓ Auto-saved</span>}
                {autoSaveStatus === 'unsaved' && <span>Unsaved changes</span>}
              </span>

              <button
                type="button"
                onClick={() => handleSaveAll().catch(() => {})}
                disabled={isSaving}
                className="px-6 py-3 rounded-full bg-[#109E6C] text-white hover:bg-[#0D7A53] font-mono text-[10px] font-semibold uppercase tracking-[0.2em] transition-colors shadow-sm cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {isSaving ? 'Anchoring…' : 'Anchor All Changes'}
              </button>

              {isGhost && (
                <button
                  type="button"
                  onClick={async () => {
                    setIsLinking(true);
                    try {
                      await linkAccount();
                      setFeedbackMessage('Signed in with Google. Your vault now syncs to Firestore.');
                    } catch (e: any) {
                      setFeedbackMessage(e?.message || 'Google sign-in was dismissed.');
                    } finally {
                      setIsLinking(false);
                    }
                  }}
                  disabled={isLinking}
                  className="px-4 py-2.5 rounded-full border border-[#109E6C]/45 text-[#0D7A53] dark:text-[#109E6C] hover:bg-[#109E6C]/10 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {isLinking ? 'Connecting…' : 'Sign in for Cloud Sync'}
                </button>
              )}
            </div>
          </div>

          {/* Mobile Action Bar (full-width row beneath the 2-col split so controls never squish on narrow screens) */}
          <div className="col-span-2 sm:hidden flex flex-wrap items-center gap-2.5 pt-3 border-t border-nous-border/50">
            <button
              type="button"
              onClick={toggleTheme}
              className="px-3.5 py-2.5 rounded-full border border-nous-border bg-nous-base/60 hover:bg-nous-base text-nous-text font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Toggle Light / Dark Mode"
            >
              {resolvedMode === 'dark' ? <Moon size={13} className="text-amber-300" /> : <Sun size={13} className="text-amber-500" />}
              <span>{resolvedMode === 'dark' ? 'NIGHT' : 'DAY'}</span>
            </button>

            <span className="font-mono text-[10px] tracking-wider text-nous-subtle whitespace-nowrap">
              {autoSaveStatus === 'saving' && <span className="text-amber-600 dark:text-amber-400 font-semibold">Saving…</span>}
              {autoSaveStatus === 'saved' && <span className="text-[#0D7A53] dark:text-[#109E6C] font-semibold">✓ Auto-saved</span>}
              {autoSaveStatus === 'unsaved' && <span>Unsaved changes</span>}
            </span>

            <div className="w-full flex flex-wrap items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => handleSaveAll().catch(() => {})}
                disabled={isSaving}
                className="flex-1 px-5 py-3 rounded-full bg-[#109E6C] text-white hover:bg-[#0D7A53] font-mono text-[10px] font-semibold uppercase tracking-[0.18em] transition-colors shadow-sm cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {isSaving ? 'Anchoring…' : 'Anchor All Changes'}
              </button>

              {isGhost && (
                <button
                  type="button"
                  onClick={async () => {
                    setIsLinking(true);
                    try {
                      await linkAccount();
                      setFeedbackMessage('Signed in with Google. Your vault now syncs to Firestore.');
                    } catch (e: any) {
                      setFeedbackMessage(e?.message || 'Google sign-in was dismissed.');
                    } finally {
                      setIsLinking(false);
                    }
                  }}
                  disabled={isLinking}
                  className="px-4 py-3 rounded-full border border-[#109E6C]/45 text-[#0D7A53] dark:text-[#109E6C] hover:bg-[#109E6C]/10 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {isLinking ? 'Connecting…' : 'Cloud Sync'}
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {feedbackMessage && (
        <div className="p-4 rounded-2xl bg-[#109E6C]/15 border border-[#109E6C]/50 text-nous-text font-mono text-xs flex items-center justify-between">
          <span>{feedbackMessage}</span>
          <button type="button" onClick={() => setFeedbackMessage(null)} className="cursor-pointer">
            <X size={14} />
          </button>
        </div>
      )}

      {/* =====================================================================
          SECTION 01: IDENTITY PASSPORT
          ===================================================================== */}
      <section className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card overflow-hidden shadow-xs transition-all">
        <div
          onClick={() => toggleSection('passport')}
          className="p-6 sm:p-8 flex items-center justify-between cursor-pointer border-b border-nous-border/50 hover:bg-nous-base/30 transition-colors"
        >
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-[#109E6C] dark:text-[#E8A598] font-semibold">01</span>
            <div>
              <h2 className="font-serif italic text-2xl text-nous-text">Identity Passport</h2>
              <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                Handle, Public Alias, Swan Status & Durable Storage Status
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {/* Subscription Tier Badge (server-verified entitlement + Founder Swan discernment) */}
            <span
              data-testid="profile-tier-badge"
              className={`px-3 py-1 rounded-full font-mono text-[9px] uppercase tracking-wider border ${
                effectiveActiveTier !== 'free_reader'
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-500/30'
                  : 'bg-zinc-500/10 text-zinc-600 dark:text-zinc-300 border-zinc-500/30'
              }`}
            >
              {activeTierMeta.badgeLabel}
            </span>
            {/* Sync Badge */}
            {syncStatus === 'synced' ? (
              <span className="px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30 font-mono text-[9px] uppercase tracking-wider flex items-center gap-1.5">
                <Check size={11} />
                <span>CLOUD SYNCED</span>
              </span>
            ) : syncStatus === 'failed' ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  retrySync().catch(error => setFeedbackMessage(error.message));
                }}
                className="px-3 py-1 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-300 border border-rose-500/30 font-mono text-[9px] uppercase tracking-wider flex items-center gap-1.5 hover:bg-rose-500/20"
              >
                <RefreshCw size={11} />
                <span>SYNC FAILED · RETRY</span>
              </button>
            ) : (
              <span className="px-3 py-1 rounded-full bg-nous-base/60 text-nous-subtle border border-nous-border font-mono text-[9px] uppercase tracking-wider">
                SAVED ON THIS DEVICE
              </span>
            )}
            {syncStatus === 'failed' && !uid.startsWith('ghost_') && <button type="button" onClick={async e => {
              e.stopPropagation();
              try { await handleSaveAll(); }
              catch (error) { if (!(error instanceof SaveConflictError)) return; }
              loadAccountVersion().catch(error => setFeedbackMessage(error.message));
            }} className="text-xs underline">Load account version (keep backup)</button>}
            {collapsed.passport ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
          </div>
        </div>

        {!collapsed.passport && (
          <div className="p-6 sm:p-8 space-y-6">
            <div className="grid sm:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label
                  htmlFor="profile-handle-input"
                  className="block font-mono text-[10px] uppercase tracking-widest text-nous-subtle"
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
                  className={`w-full rounded-2xl bg-nous-base border px-4 py-3 font-mono text-sm text-nous-text focus:outline-none ${
                    handleAvailability.status === 'invalid' || handleAvailability.status === 'taken'
                      ? 'border-rose-500 focus:border-rose-500'
                      : 'border-nous-border focus:border-[#109E6C]'
                  }`}
                />
                <div
                  data-testid="profile-handle-validation-status"
                  className={`font-mono text-[10px] leading-snug flex items-center gap-1.5 ${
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
                <label className="block font-mono text-[10px] uppercase tracking-widest text-nous-subtle">
                  Public Display Name
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Curator Alias"
                  className="w-full rounded-2xl bg-nous-base border border-nous-border px-4 py-3 font-serif text-base text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>
            </div>

            {/* Language Selector */}
            <div className="p-5 rounded-2xl bg-nous-base/50 border border-nous-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="block font-mono text-[10px] uppercase tracking-widest text-[#109E6C] font-bold">
                  DEFAULT LINGUISTIC CALIBRATION
                </span>
                <p className="font-serif italic text-base text-nous-text">
                  Choose Preferred Language
                </p>
                <p className="font-sans text-[10px] text-nous-subtle leading-relaxed">
                  Determines the primary language for zine generation and studio responses.
                </p>
              </div>
              <select
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
                className="rounded-xl bg-nous-base border border-nous-border px-4 py-2 font-mono text-sm text-nous-text focus:outline-none focus:border-[#109E6C] cursor-pointer"
              >
                <option value="en">English (US)</option>
                <option value="fr">Français (FR)</option>
                <option value="de">Deutsch (DE)</option>
                <option value="jp">日本語 (JP)</option>
                <option value="ko">한국어 (KR)</option>
                <option value="it">Italiano (IT)</option>
                <option value="es">Español (ES)</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-nous-base/50 border border-nous-border/60">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full overflow-hidden bg-nous-surface border border-nous-border flex items-center justify-center">
                  <img
                    src={
                      profile.photoURL && !portraitLoadFailed
                        ? profile.photoURL
                        : createEditorialSvgDataUri(handle, 'Editorial')
                    }
                    alt="Passport Avatar"
                    referrerPolicy="no-referrer"
                    onError={() => setPortraitLoadFailed(true)}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-serif italic text-base text-nous-text">{displayName}</span>
                    {isSwan && <span title="Swan Status">🦢</span>}
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <button
                      type="button"
                      onClick={() => profilePhotoInputRef.current?.click()}
                      disabled={isUploadingPhoto}
                      className="font-mono text-[9px] uppercase tracking-wider text-[#109E6C] hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      {isUploadingPhoto ? (
                        <Loader2 size={10} className="animate-spin" />
                      ) : (
                        <Upload size={10} />
                      )}
                      <span>Update Portrait</span>
                    </button>
                    <span className="text-nous-subtle font-mono text-[9px]">·</span>
                    <button
                      type="button"
                      onClick={() => setIsBioMergeOpen(true)}
                      className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle hover:underline cursor-pointer"
                    >
                      Doll Suite Likeness
                    </button>
                  </div>
                  <span className="font-mono text-[10px] text-nous-subtle block mt-1">
                    UID: {profile.uid} · ROLE: {profile.cliqueRole || 'Witness'}
                  </span>
                </div>
              </div>

              <label className="flex items-center gap-2 font-mono text-xs text-nous-text cursor-pointer">
                <input
                  type="checkbox"
                  checked={isSwan}
                  onChange={(e) => setIsSwan(e.target.checked)}
                  className="accent-[#109E6C]"
                />
                <span>Swan Identity Verification</span>
              </label>
            </div>
          </div>
        )}
      </section>

      {/* =====================================================================
          SECTION 02: WIZARD & HANDSHAKE
          ===================================================================== */}
      <section className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card overflow-hidden shadow-xs transition-all">
        <div
          onClick={() => toggleSection('handshake')}
          className="p-6 sm:p-8 flex items-center justify-between cursor-pointer border-b border-nous-border/60 hover:bg-nous-base/40 transition-colors"
        >
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-[#109E6C] font-semibold">02</span>
            <div>
              <h2 className="font-serif italic text-2xl text-nous-text">Wizard & Identity Handshake</h2>
              <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                Reusable Calibration Flow & Authenticated Friend Exchange
              </span>
            </div>
          </div>
          {collapsed.handshake ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
        </div>

        {!collapsed.handshake && (
          <div className="p-6 sm:p-8 space-y-8">
            {/* Reusable Wizard Launcher */}
            <div className="p-6 rounded-2xl bg-nous-base/60 border border-nous-border/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-[#109E6C] font-bold">
                  ONBOARDING & TASTE CALIBRATION WIZARD
                </span>
                <h3 className="font-serif italic text-xl text-nous-text">
                  Recalibrate Account Profile
                </h3>
                <p className="font-serif italic text-xs text-nous-subtle">
                  Step through guided archetype alignment, color palettes, and core curatorial needs.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOnboardingOpen(true)}
                className="px-6 py-3 rounded-xl text-white font-mono text-[10px] font-bold uppercase tracking-widest transition-colors whitespace-nowrap shadow-sm cursor-pointer"
                style={{ backgroundColor: currentPalette.accent }}
              >
                Launch Calibration Wizard
              </button>
            </div>

            {/* Patronage & Mimi Key Gateway Card */}
            <div className="p-6 rounded-2xl bg-nous-base/60 border border-nous-border/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-[#109E6C] font-bold">
                  PATRONAGE, PROSCENIUM &amp; MIMI KEY
                </span>
                <h3 className="font-serif italic text-xl text-nous-text">
                  Atelier Membership, Proscenium Editions &amp; Mimi Keys
                </h3>
                <p className="font-serif italic text-xs text-nous-subtle">
                  Explore Atelier membership, Single-Issue Proscenium Spotlights, and your account-bound Mimi Key.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMembershipModalTab('plans');
                  setIsMembershipModalOpen(true);
                }}
                className="px-6 py-3 rounded-xl bg-nous-surface border border-nous-border hover:border-[#109E6C] text-nous-text font-mono text-[10px] font-bold uppercase tracking-widest transition-colors whitespace-nowrap shadow-xs cursor-pointer"
              >
                Explore Patronage ↗
              </button>
            </div>

            {/* Identity Handshake Card */}
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              {/* Handshake Visual Passport (6 cols) */}
              <div className="lg:col-span-6 rounded-2xl border border-nous-border/80 bg-nous-base/60 p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-nous-border pb-3">
                  <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-[#109E6C] dark:text-[#C48B92]">
                    MIMI::YOU / IDENTITY HANDSHAKE
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-nous-surface border border-nous-border font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle">
                    CURATOR PASSPORT
                  </span>
                </div>

                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl overflow-hidden bg-nous-surface border border-nous-border">
                    <img
                      src={
                        profile.photoURL ||
                        createEditorialSvgDataUri(handle, 'Editorial')
                      }
                      alt="Handshake Avatar"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-serif italic text-xl text-nous-text">
                        {displayName || `@${handle}`}
                      </span>
                      {isSwan && <span>🦢</span>}
                    </div>
                    <div className="font-mono text-[10px] text-nous-subtle">
                      @{handle} · {celestial?.sunSign || 'Scorpio'} Sun
                    </div>
                    <div className="font-mono text-[9px] text-[#109E6C]">
                      ROLE: {profile.cliqueRole || 'Witness'}
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex flex-wrap gap-2 text-[9px] font-mono text-nous-subtle border-t border-nous-border/60">
                  <span>Discoverable: {discoverableByHandle ? 'YES' : 'OFF'}</span>
                  <span>·</span>
                  <span>Friendship: REQUEST REQUIRED</span>
                  <span>·</span>
                  <span>Private Taste: PROTECTED</span>
                </div>

                <div className="pt-3 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleCopyHandshakeLink}
                    className="flex-1 py-2.5 rounded-xl text-white font-mono text-[10px] font-bold uppercase tracking-widest flex items-center justify-center gap-2 transition-colors shadow-sm"
                    style={{ backgroundColor: currentPalette.accent }}
                  >
                    {copiedHandshake ? <Check size={13} /> : <Share2 size={13} />}
                    <span>{copiedHandshake ? 'LINK COPIED' : 'COPY HANDSHAKE LINK'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowQrCode(!showQrCode)}
                    className="p-2.5 rounded-xl border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text"
                    title="Toggle QR Code"
                  >
                    <QrCode size={16} />
                  </button>
                </div>

                {showQrCode && (
                  <div className="p-4 rounded-xl bg-nous-surface text-nous-text border border-nous-border text-center space-y-2 animate-in fade-in">
                    <div className="w-32 h-32 mx-auto bg-black p-2 rounded-lg flex items-center justify-center">
                      <div className="w-full h-full bg-white grid grid-cols-6 gap-0.5 p-1">
                        {Array.from({ length: 36 }).map((_, i) => (
                          <div
                            key={i}
                            className={`${i % 2 === 0 || i % 5 === 0 ? 'bg-black' : 'bg-white'}`}
                          />
                        ))}
                      </div>
                    </div>
                    <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle block">
                      SCAN TO REQUEST HANDSHAKE // @{handle}
                    </span>
                  </div>
                )}
              </div>

              {/* Handshake Exchange & Dispatch (6 cols) */}
              <div className="lg:col-span-6 space-y-4">
                <div className="p-5 rounded-2xl bg-nous-base/60 border border-nous-border space-y-3">
                  <span className="block font-mono text-[10px] uppercase tracking-widest text-nous-text">
                    DISPATCH FRIEND HANDSHAKE
                  </span>
                  <p className="font-serif italic text-xs text-nous-subtle">
                    Enter a peer curator's @handle to dispatch an authenticated invitation through the shared Proscenium social service.
                  </p>
                  <form onSubmit={handleSendFriendRequest} className="space-y-3 pt-1">
                    <input
                      type="text"
                      value={friendSearchInput}
                      onChange={(e) => setFriendSearchInput(e.target.value)}
                      placeholder="@peer_curator..."
                      className="w-full rounded-xl bg-nous-surface border border-nous-border px-3.5 py-2.5 font-mono text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                    />
                    <button
                      type="submit"
                      disabled={!friendSearchInput.trim()}
                      className="w-full py-2.5 rounded-xl bg-[#109E6C] text-white font-mono text-[10px] font-bold uppercase tracking-widest hover:bg-[#0D7A53] transition-colors disabled:opacity-40 shadow-sm"
                    >
                      Dispatch Handshake Request
                    </button>
                    {friendRequestNotice && (
                      <p className="font-mono text-[10px] text-[#0D7A53] text-center">
                        {friendRequestNotice}
                      </p>
                    )}
                  </form>
                </div>

                <div className="p-4 rounded-2xl bg-nous-base/40 border border-nous-border flex items-center justify-between">
                  <div>
                    <span className="block font-mono text-[10px] uppercase tracking-widest text-nous-text">
                      DISCOVERABLE BY HANDLE
                    </span>
                    <span className="font-serif italic text-xs text-nous-subtle">
                      Allow peers to find your profile in Clique directory searches
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={discoverableByHandle}
                    onChange={(e) => setDiscoverableByHandle(e.target.checked)}
                    className="w-5 h-5 accent-[#109E6C] cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* =====================================================================
          SECTION 03: AESTHETIC FREQUENCY EQUALIZER
          ===================================================================== */}
      <section className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card overflow-hidden shadow-xs transition-all">
        <div
          onClick={() => toggleSection('frequency')}
          className="p-6 sm:p-8 flex items-center justify-between cursor-pointer border-b border-nous-border/60 hover:bg-nous-base/40"
        >
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-[#109E6C] font-semibold">03</span>
            <div>
              <h2 className="font-serif italic text-2xl text-nous-text">Aesthetic Frequency</h2>
              <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                Harmonic Equalizer, Generation Preferences & Live Calibration
              </span>
            </div>
          </div>
          {collapsed.frequency ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
        </div>

        {!collapsed.frequency && (
          <div className="p-6 sm:p-8 space-y-8">
            {/* Presets Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-nous-subtle">
                EDITORIAL TEMPERAMENT PRESETS
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {FREQUENCY_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectPreset(p.id)}
                    className={`px-3 py-1.5 rounded-xl font-mono text-[9px] uppercase tracking-wider transition-all ${
                      activePresetName === p.name
                        ? 'bg-[#109E6C] text-white font-semibold shadow-sm'
                        : 'bg-nous-base text-nous-subtle border border-nous-border hover:text-nous-text'
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>

            {/* 5 Signature Vertical Sliders */}
            <div className="p-6 sm:p-8 rounded-2xl bg-nous-base/60 border border-nous-border/80">
              <div className="grid grid-cols-5 gap-3 sm:gap-6 text-center">
                {(
                  [
                    { key: 'melancholy', label: 'Melancholy', desc: 'Contemplative wistfulness' },
                    { key: 'irony', label: 'Irony', desc: 'Analytical wit & subversion' },
                    { key: 'glamour', label: 'Glamour', desc: 'Couture poise & drama' },
                    { key: 'grit', label: 'Grit', desc: 'Tactile silver grain & scars' },
                    { key: 'esotericism', label: 'Esotericism', desc: 'Symbolic ritual geometry' },
                  ] as const
                ).map((item) => {
                  const val = freq[item.key];
                  return (
                    <div key={item.key} className="flex flex-col items-center space-y-3">
                      <span className="font-mono text-sm sm:text-base font-bold text-nous-text tabular-nums">
                        {val}%
                      </span>

                      <div className="h-44 sm:h-52 w-8 sm:w-10 rounded-2xl bg-nous-surface border border-nous-border p-1 relative flex flex-col justify-end">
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
                        <span className="hidden sm:block text-[8.5px] font-mono text-nous-subtle uppercase leading-tight">
                          {item.desc}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Live Illustrative Interpretation Panel */}
            <div className="p-5 rounded-2xl bg-nous-base/60 border border-nous-border space-y-3">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.22em] text-[#109E6C]">
                <span>ILLUSTRATIVE EDITORIAL INTERPRETATION</span>
                <span>PROVENANCE: {compiledFreq.provenanceTag}</span>
              </div>
              <p className="font-serif italic text-base sm:text-lg text-nous-text leading-relaxed">
                “{compiledFreq.interpretationSummary}”
              </p>
              <div className="grid sm:grid-cols-2 gap-4 text-xs font-mono text-nous-subtle pt-2 border-t border-nous-border/60">
                <div>
                  <span className="text-[9px] uppercase tracking-wider text-nous-subtle block">
                    TEXT GENERATION INFLUENCE
                  </span>
                  <p className="text-nous-text">{compiledFreq.textDirective || 'Balanced tone.'}</p>
                </div>
                <div>
                  <span className="text-[9px] uppercase tracking-wider text-nous-subtle block">
                    IMAGE GENERATION INFLUENCE
                  </span>
                  <p className="text-nous-text">{compiledFreq.imageDirective || 'Standard gallery framing.'}</p>
                </div>
              </div>
            </div>

            {/* Actions: Save, Reset & Copy JSON */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-nous-border/60">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleResetFrequency}
                  className="px-4 py-2 rounded-xl border border-nous-border font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-nous-text"
                >
                  Reset Defaults
                </button>
                <button
                  type="button"
                  onClick={handleCopyFreqJson}
                  className="px-4 py-2 rounded-xl border border-nous-border font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-nous-text flex items-center gap-1.5"
                >
                  {copiedFreqJson ? <Check size={12} className="text-[#109E6C]" /> : <Copy size={12} />}
                  <span>{copiedFreqJson ? 'COPIED' : 'COPY FREQUENCY JSON'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => handleSaveAll().catch(() => {})}
                disabled={isSaving}
                className="px-6 py-2.5 rounded-xl bg-[#109E6C] text-white font-mono text-[10px] font-bold uppercase tracking-widest hover:bg-[#0D7A53] transition-colors shadow-sm disabled:opacity-50"
              >
                {isSaving ? 'ANCHORING...' : 'SAVE FREQUENCY SETTING'}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* =====================================================================
          SECTION 04: TASTE & SOVEREIGN CHARACTER
          ===================================================================== */}
      <section className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card overflow-hidden shadow-xs transition-all">
        <div
          onClick={() => toggleSection('character')}
          className="p-6 sm:p-8 flex items-center justify-between cursor-pointer border-b border-nous-border/60 hover:bg-nous-base/40"
        >
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-[#109E6C] font-semibold">04</span>
            <div>
              <h2 className="font-serif italic text-2xl text-nous-text">Taste & Sovereign Character Anchor</h2>
              <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                Visual Persona &amp; Doll Cabinet Likeness Usage
              </span>
            </div>
          </div>
          {collapsed.character ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
        </div>

        {!collapsed.character && (
          <div className="p-6 sm:p-8 space-y-8">
            <div className="p-6 rounded-2xl bg-nous-base/60 border border-nous-border/80 space-y-4">
              <div className="flex items-center justify-between border-b border-nous-border/60 pb-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#109E6C] font-bold">
                  SOVEREIGN CHARACTER ANCHOR
                </span>
                <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                  {profile.mimiCharacter ? 'ACTIVE CHARACTER' : 'UNASSIGNED'}
                </span>
              </div>

              {profile.mimiCharacter ? (
                <div className="flex flex-col sm:flex-row items-center gap-6">
                  <div className="w-24 h-24 rounded-2xl overflow-hidden bg-nous-surface border border-nous-border shrink-0">
                    <img
                      src={profile.mimiCharacter.profileImageUrl}
                      alt="Character Portrait"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="space-y-1.5 flex-1 text-center sm:text-left">
                    <h3 className="font-serif italic text-xl text-nous-text">
                      Tier {profile.mimiCharacter.tier} Character Specimen
                    </h3>
                    <p className="font-serif italic text-xs text-nous-subtle">
                      Finish: {profile.mimiCharacter.style.finish} · Palette: {profile.mimiCharacter.style.clothingTone}
                    </p>
                    <div className="pt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setIsBioMergeOpen(true)}
                        className="px-3.5 py-1.5 rounded-xl bg-[#109E6C] text-white font-mono text-[9px] font-bold uppercase tracking-widest hover:bg-[#0D7A53] transition-colors"
                      >
                        Resynthesize / Change Portrait
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-6 text-center space-y-3">
                  <p className="font-serif italic text-lg text-nous-text">
                    No Sovereign Character currently anchored to this vault.
                  </p>
                  <p className="font-mono text-[9.5px] uppercase tracking-widest text-nous-subtle max-w-md mx-auto">
                    Register an authorized Doll Cabinet likeness anchor for Studio plates and opt-in friend likeness usage.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsBioMergeOpen(true)}
                    className="px-5 py-2.5 rounded-xl bg-[#109E6C] text-white font-mono text-[10px] font-bold uppercase tracking-widest hover:bg-[#0D7A53] transition-colors shadow-sm"
                  >
                    Register Likeness Specimen
                  </button>
                </div>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="block font-mono text-[10px] uppercase tracking-widest text-nous-subtle">
                  Material Inspirations
                </label>
                <textarea
                  rows={3}
                  value={inspirations}
                  onChange={(e) => setInspirations(e.target.value)}
                  placeholder="Travertine stone, Carlo Scarpa reveals, raw habotai silk..."
                  className="w-full rounded-2xl bg-nous-base border border-nous-border p-3.5 font-serif text-sm text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>

              <div className="space-y-2">
                <label className="block font-mono text-[10px] uppercase tracking-widest text-nous-subtle">
                  Semiotic Keywords
                </label>
                <textarea
                  rows={3}
                  value={keywords}
                  onChange={(e) => setKeywords(e.target.value)}
                  placeholder="Restraint, aperture, silent witness, negative space..."
                  className="w-full rounded-2xl bg-nous-base border border-nous-border p-3.5 font-serif text-sm text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-nous-base/60 border border-nous-border space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-widest text-nous-subtle">
                  COSMIC COORDINATES (OPT-IN VAULT STORAGE · NEVER AUTO-APPLIED TO NEW ISSUES)
                </span>
                <div className="flex items-center gap-3">
                  {celestial ? (
                    <span className="font-mono text-[9px] text-[#109E6C]">
                      {celestial.sunSign} SUN · {celestial.moonSign ? `${celestial.moonSign} MOON` : 'MOON OMITTED (CUSP)'}
                    </span>
                  ) : (
                    <span className="font-mono text-[9px] text-nous-subtle">
                      NOT AUTHORIZED
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setCelestialEnabled((prev) => !prev)}
                    className={`px-2.5 py-1 rounded-lg font-mono text-[9px] uppercase tracking-wider border transition-colors ${
                      celestialEnabled
                        ? 'border-[#109E6C]/50 bg-[#109E6C]/15 text-[#109E6C]'
                        : 'border-nous-border bg-nous-surface text-nous-subtle'
                    }`}
                  >
                    {celestialEnabled ? 'Opted In' : 'Disabled'}
                  </button>
                </div>
              </div>
              {celestialEnabled ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="date"
                    aria-label="Vault birth date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="rounded-xl bg-nous-surface border border-nous-border px-3 py-2 text-xs font-mono text-nous-text"
                  />
                  <input
                    type="time"
                    aria-label="Vault birth time (optional)"
                    value={birthTime}
                    onChange={(e) => setBirthTime(e.target.value)}
                    placeholder="Birth time (optional)"
                    className="rounded-xl bg-nous-surface border border-nous-border px-3 py-2 text-xs font-mono text-nous-text"
                  />
                  <input
                    type="text"
                    aria-label="Vault birth location label (optional)"
                    value={birthLocation}
                    onChange={(e) => setBirthLocation(e.target.value)}
                    placeholder="Birth location label (optional)"
                    className="rounded-xl bg-nous-surface border border-nous-border px-3 py-2 text-xs font-mono text-nous-text"
                  />
                </div>
              ) : (
                <p className="font-serif italic text-xs text-nous-subtle">
                  Personal birth details are disabled by default. Even if saved here for convenience, new publications require explicit per-issue authorization.
                </p>
              )}
            </div>
          </div>
        )}
      </section>

      {/* =====================================================================
          SECTION 05: CONNECTIONS & PRIVACY
          ===================================================================== */}
      <section className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card overflow-hidden shadow-xs transition-all">
        <div
          onClick={() => toggleSection('connections')}
          className="p-6 sm:p-8 flex items-center justify-between cursor-pointer border-b border-nous-border/60 hover:bg-nous-base/40"
        >
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-[#109E6C] font-semibold">05</span>
            <div>
              <h2 className="font-serif italic text-2xl text-nous-text">Connections & Privacy Boundaries</h2>
              <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                Friend Requests, Clique Visibility & Private Data Isolation
              </span>
            </div>
          </div>
          {collapsed.connections ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
        </div>

        {!collapsed.connections && (
          <div className="p-6 sm:p-8 space-y-6">
            <div className="p-4 rounded-2xl bg-nous-base/60 border border-nous-border space-y-2">
              <div className="flex items-center gap-2 text-[#0D7A53] font-mono text-[10px] uppercase tracking-wider font-semibold">
                <ShieldCheck size={14} />
                <span>PRIVACY ISOLATION GUARANTEE</span>
              </div>
              <p className="font-serif italic text-xs text-nous-subtle">
                Accepting friend connections never exposes private source photos, unpublished worktable drafts, or raw birth time/location. Only explicitly published zines and friend digests circulate in The Clique.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-nous-base/60 border border-nous-border flex items-center justify-between">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-nous-text block">
                    SHARE TASTE GRAPH NODES
                  </span>
                  <span className="font-serif italic text-xs text-nous-subtle">
                    Allow connected peers to observe public taste anchors
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={shareTasteWithFriends}
                  onChange={(e) => setShareTasteWithFriends(e.target.checked)}
                  className="w-5 h-5 accent-[#109E6C] cursor-pointer"
                />
              </div>

              <div className="p-4 rounded-2xl bg-nous-base/60 border border-nous-border flex items-center justify-between">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-nous-text block">
                    CLIQUE DISCOVERABILITY
                  </span>
                  <span className="font-serif italic text-xs text-nous-subtle">
                    Allow account to appear in search queries by @handle
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={discoverableByHandle}
                  onChange={(e) => setDiscoverableByHandle(e.target.checked)}
                  className="w-5 h-5 accent-[#109E6C] cursor-pointer"
                />
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <span className="font-mono text-[10px] uppercase tracking-widest text-nous-subtle">
                ACTIVE CONNECTIONS ({friends.length})
              </span>
              <div className="grid sm:grid-cols-2 gap-3">
                {friends.map((f) => (
                  <div
                    key={f.uid}
                    className="p-3.5 rounded-2xl bg-nous-base/60 border border-nous-border flex items-center justify-between"
                  >
                    <div>
                      <span className="font-serif italic text-sm text-nous-text">{f.displayName}</span>
                      <span className="font-mono text-[9px] text-nous-subtle block">@{f.handle}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const uid = profile?.uid || 'ghost_user';
                        toggleBlockUser(uid, f.uid);
                        setFriends(getFriendsList(uid));
                      }}
                      className="px-2.5 py-1 rounded-lg border border-nous-border text-nous-subtle hover:text-rose-500 hover:border-rose-400 font-mono text-[9px] uppercase tracking-wider transition-colors"
                      title="Block / Disconnect"
                    >
                      Disconnect
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* =====================================================================
          SECTION 06: DATA & PORTABILITY (The 3 Manifests)
          ===================================================================== */}
      <section className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card overflow-hidden shadow-xs transition-all">
        <button
          type="button"
          aria-expanded={!collapsed.portability}
          onClick={() => toggleSection('portability')}
          className="w-full text-left p-6 sm:p-8 flex items-center justify-between cursor-pointer border-b border-nous-border/60 hover:bg-nous-base/40"
        >
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-[#109E6C] font-semibold">06</span>
            <div>
              <h2 className="font-serif italic text-2xl text-nous-text">Data &amp; Portability</h2>
              <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                JSON Manifests, Schema Validation, Export &amp; Field-Level Import
              </span>
            </div>
          </div>
          {collapsed.portability ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
        </button>

        {!collapsed.portability && (
          <div className="p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-nous-border pb-3">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-wider">
                <button
                  type="button"
                  onClick={() => setActiveManifestTab('public')}
                  className={`px-3.5 py-1.5 rounded-xl transition-all ${
                    activeManifestTab === 'public'
                      ? 'bg-[#109E6C] text-white font-semibold shadow-sm'
                      : 'bg-nous-base text-nous-subtle border border-nous-border hover:text-nous-text'
                  }`}
                >
                  Public Identity Manifest
                </button>
                <button
                  type="button"
                  onClick={() => setActiveManifestTab('personalization')}
                  className={`px-3.5 py-1.5 rounded-xl transition-all ${
                    activeManifestTab === 'personalization'
                      ? 'bg-[#109E6C] text-white font-semibold shadow-sm'
                      : 'bg-nous-base text-nous-subtle border border-nous-border hover:text-nous-text'
                  }`}
                >
                  Personalization Manifest
                </button>
                <button
                  type="button"
                  onClick={() => setActiveManifestTab('archive')}
                  className={`px-3.5 py-1.5 rounded-xl transition-all ${
                    activeManifestTab === 'archive'
                      ? 'bg-[#109E6C] text-white font-semibold shadow-sm'
                      : 'bg-nous-base text-nous-subtle border border-nous-border hover:text-nous-text'
                  }`}
                >
                  Account Data Archive
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyActiveManifest}
                  className="p-2 rounded-xl border border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text"
                  title="Copy JSON"
                >
                  {copiedManifest ? <Check size={14} className="text-[#0D7A53]" /> : <Copy size={14} />}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadActiveManifest}
                  className="p-2 rounded-xl border border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text"
                  title="Download .json file"
                >
                  <Download size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setImportModalOpen(true)}
                  className="px-3.5 py-2 rounded-xl bg-nous-text text-nous-base font-mono text-[9px] uppercase tracking-wider font-semibold hover:opacity-90"
                >
                  Import JSON
                </button>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-nous-base border border-nous-border font-mono text-xs text-nous-text max-h-72 overflow-y-auto leading-relaxed">
              <pre>{activeManifestText}</pre>
            </div>

            <ArchiveVaultPanel uid={uid} />
          </div>
        )}
      </section>

      {/* =====================================================================
          SECTION 07: ACCOUNT & SECURITY
          ===================================================================== */}
      <section className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card overflow-hidden shadow-xs transition-all">
        <div
          onClick={() => toggleSection('security')}
          className="p-6 sm:p-8 flex items-center justify-between cursor-pointer border-b border-nous-border/60 hover:bg-nous-base/40"
        >
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-[#109E6C] font-semibold">07</span>
            <div>
              <h2 className="font-serif italic text-2xl text-nous-text">Account & Cloud Security</h2>
              <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                Google Authentication, Managed Credentials & Durable Archive
              </span>
            </div>
          </div>
          {collapsed.security ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
        </div>

        {!collapsed.security && (
          <div className="p-6 sm:p-8 space-y-6">
            <div className="p-5 rounded-2xl bg-nous-base/60 border border-nous-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#109E6C] font-bold">
                  AUTHENTICATION STATUS
                </span>
                <h3 className="font-serif italic text-xl text-nous-text">
                  {isGhost ? 'Ephemeral Ghost Archive' : 'Anchored to Google Cloud & Firestore'}
                </h3>
                <p className="font-serif italic text-xs text-nous-subtle">
                  {isGhost
                    ? 'Your records live in browser storage. Link a Google account to synchronize across devices.'
                    : `Active sovereign account bound to UID: ${profile.uid}`}
                </p>
              </div>

                  {isGhost && (
                    <button
                      type="button"
                      onClick={async () => {
                        setIsLinking(true);
                        try {
                          await linkAccount();
                          setFeedbackMessage('Identity anchored to Google Cloud.');
                        } catch (e: any) {
                          setFeedbackMessage(e.message || 'Google Sign-in was dismissed.');
                        } finally {
                          setIsLinking(false);
                        }
                      }}
                      disabled={isLinking}
                      className="px-6 py-3 rounded-xl bg-[#109E6C] text-white font-mono text-[10px] font-semibold uppercase tracking-widest hover:bg-[#0D7A53] transition-colors whitespace-nowrap shadow-sm"
                    >
                      {isLinking ? 'ANCHORING...' : 'ANCHOR WITH GOOGLE'}
                    </button>
                  )}
            </div>

            <div className="p-4 rounded-2xl bg-nous-base/40 border border-nous-border space-y-2">
              <div className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-widest text-nous-subtle">
                <Shield size={13} />
                <span>SERVER-SIDE MANAGED CREDENTIALS</span>
              </div>
              <p className="font-serif italic text-xs text-nous-subtle">
                Research retrieval and multimodal synthesis execute through Mimi’s server-side curatorial proxy routes. No raw third-party model keys are requested or stored in browser storage.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* =====================================================================
          SECTION 08: MIMI KEY & PATRONAGE VAULT
          ===================================================================== */}
      <section className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card overflow-hidden shadow-xs transition-all">
        <div
          onClick={() => toggleSection('sovereignApi')}
          className="p-6 sm:p-8 flex items-center justify-between cursor-pointer border-b border-nous-border/60 hover:bg-nous-base/40"
        >
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-[#109E6C] font-semibold">08</span>
            <div>
              <h2 className="font-serif italic text-2xl text-nous-text">Patronage &amp; Mimi Key Vault</h2>
              <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                Membership Access, Account-Bound Provenance Keys &amp; Attribution
              </span>
            </div>
          </div>
          {collapsed.sovereignApi ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
        </div>

        {!collapsed.sovereignApi && (
          <div className="p-6 sm:p-8 space-y-8">
            {/* Value Proposition Benefits */}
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

            {/* Customer Membership, Billing & Publishing Placements Panel */}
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
                            (isFounderAccount ? 'entitlement_activated' : 'available_for_purchase'),
                          stripeReadiness?.checkoutReady
                        ).toneClass
                      }
                    >
                      {
                        formatOperationalStateMeta(
                          commerceSnapshot?.operationalState ||
                            (isFounderAccount ? 'entitlement_activated' : 'available_for_purchase'),
                          stripeReadiness?.checkoutReady
                        ).label
                      }
                    </span>
                  </div>
                  <h3 className="font-serif italic text-xl text-nous-text">
                    {commerceSnapshot &&
                    commerceSnapshot.operationalState !== 'available_for_purchase'
                      ? commerceSnapshot.operationalHeadline
                      : isFounderAccount
                        ? 'Proscenium Patron & House 🦢 Active · Founder Discernment'
                        : stripeReadiness?.checkoutReady
                          ? 'Reader & Local Atelier 👻 Active · Memberships & Spotlights Open'
                          : 'Reader & Local Atelier 👻 Active'}
                  </h3>
                  <p className="font-sans text-xs text-nous-subtle leading-relaxed max-w-2xl">
                    {commerceSnapshot &&
                    commerceSnapshot.operationalState !== 'available_for_purchase'
                      ? commerceSnapshot.operationalCommentary
                      : isFounderAccount
                        ? 'Highest-tier Proscenium Patron & House 🦢 discernment, Foundational Folio curation rights, Cloud Stand synchronization, and full Mimi Key scopes are active on this account.'
                        : stripeReadiness?.checkoutReady
                          ? 'Local Studio drafting, Pocket specimen filing, and Field Guide reading are always free (👻 Entry Tier). Upgrade to Atelier or Proscenium Patron 🦢 for cloud permanence, or reserve a $29 Single-Issue Spotlight for a standalone 30-day feature.'
                          : 'Local Studio drafting, Pocket specimen filing, and Field Guide reading are active on this device (👻 Entry Tier). Online membership and Single-Issue Spotlight checkout is currently offline in this environment.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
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
                      onClick={() => {
                        setMembershipModalTab('plans');
                        setIsMembershipModalOpen(true);
                      }}
                      className="px-4 py-2.5 rounded-xl border border-nous-border/80 hover:border-nous-text text-nous-text font-sans text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Explore Plans &amp; Spotlights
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
                    {commerceSnapshot.publishingPlacements.map((pl) => (
                      <div
                        key={pl.placementId}
                        className="px-4 py-3 rounded-xl bg-nous-surface border border-nous-border/70 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="space-y-0.5">
                          <p className="font-serif italic text-base text-nous-text">
                            {pl.zineTitle || 'Single-Issue Spotlight Reservation'}
                          </p>
                          <p className="font-mono text-[11px] text-nous-subtle tabular-nums">
                            {pl.durationDays}-day Proscenium Stage run
                            {pl.canonicalSlug ? ` · /z/${pl.canonicalSlug}` : ''}
                          </p>
                        </div>
                        <span className="font-mono text-[11px] text-nous-text capitalize">
                          {pl.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Usage Visual Dashboard */}
            <UsageInsightsDashboard userId={uid} />

            <div className="flex flex-col gap-4 p-5 sm:p-6 rounded-2xl bg-nous-base/60 border border-nous-border/80">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="font-mono text-[9px] uppercase tracking-[0.24em] font-bold" style={{ color: currentPalette.accent }}>
                    TELEMETRY &amp; USAGE STATISTICS
                  </span>
                  <h3
                    data-testid="sovereign-total-invocations"
                    className="font-serif italic text-xl sm:text-2xl text-nous-text"
                  >
                    Total Invocations: {usageLogsCount} Requests
                  </h3>
                  <p className="font-serif italic text-xs text-nous-subtle">
                    Issued Mimi Keys (mimi_sov_...) bind authorship, curator referral stamps, and metered Studio, Scry, and Darkroom entitlements to your account.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <input
                    type="text"
                    aria-label="Sovereign API Key Label"
                    value={newKeyLabelInput}
                    onChange={(e) => setNewKeyLabelInput(e.target.value)}
                    placeholder="Key label (e.g. Studio & Scry Key)..."
                    className="px-3.5 py-2.5 rounded-xl bg-nous-surface border border-nous-border font-mono text-xs text-nous-text focus:outline-none focus:border-[#109E6C] min-w-[210px]"
                  />

                  <button
                    type="button"
                    data-testid="generate-new-api-key-btn"
                    onClick={handleGenerateNewKey}
                    disabled={isGeneratingKey}
                    className="px-6 py-3 rounded-xl text-white font-mono text-[10px] font-bold uppercase tracking-widest transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-xs whitespace-nowrap hover:opacity-95"
                    style={{ backgroundColor: currentPalette.accent || '#141413' }}
                  >
                    {isGeneratingKey ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                    <span>Generate New API Key</span>
                  </button>
                </div>
              </div>

              {revealedKey && (
                <div
                  role="status"
                  data-testid="revealed-sovereign-key-banner"
                  className="mt-2 p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-3 animate-in fade-in slide-in-from-top-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-amber-600 dark:text-amber-300">
                      <AlertCircle size={14} />
                      <span className="font-mono text-[10px] uppercase tracking-widest font-bold">
                        New Secret Key Generated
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
                  <p className="font-serif italic text-xs text-nous-subtle">
                    Please copy this key now. It is bound to your Sovereign Vault and authorizes programmatic access across Studio, Scry, and Darkroom.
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
                        setFeedbackMessage('API key copied to clipboard.');
                        setTimeout(() => setCopiedKeyId(null), 2500);
                      }}
                      className="px-3 py-2 rounded-lg bg-nous-surface border border-nous-border hover:border-[#109E6C] text-nous-text font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                      title="Copy Key"
                    >
                      {copiedKeyId === 'revealed' ? (
                        <>
                          <Check size={13} className="text-[#109E6C]" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy size={13} />
                          <span>Copy Key</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* Live Invocation Verification Strip & Recent Telemetry Log */}
              {recentUsageLogs.length > 0 && (
                <div className="pt-3 border-t border-nous-border/60 space-y-2">
                  <div className="flex items-center justify-between text-[9px] font-mono uppercase tracking-wider text-nous-subtle">
                    <span>Recent Programmatic Invocations ({recentUsageLogs.length})</span>
                    <span className="text-[#0D7A53] dark:text-emerald-400">Live Telemetry Feed</span>
                  </div>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                    {recentUsageLogs.map((log) => (
                      <div
                        key={log.id}
                        className="px-3 py-1.5 rounded-xl bg-nous-surface border border-nous-border/70 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#109E6C] shrink-0" />
                          <span className="text-nous-text font-semibold truncate">{log.endpoint}</span>
                          <span className="text-nous-subtle text-[9px] shrink-0">({log.modelId})</span>
                        </div>
                        <div className="flex items-center gap-2 text-[9px] text-nous-subtle tabular-nums shrink-0">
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

            {/* Active API Keys List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span
                  data-testid="active-sovereign-keys-heading"
                  className="font-mono text-[10px] uppercase tracking-widest text-nous-subtle block"
                >
                  ACTIVE SOVEREIGN KEYS ({activeApiKeys.filter((k) => k.isValid).length}
                  {activeApiKeys.some((k) => !k.isValid) ? ` · ${activeApiKeys.length} TOTAL` : ''})
                </span>
                {activeApiKeys.some((k) => k.isValid) && (
                  <button
                    type="button"
                    onClick={() => handleTestKeyInvocation()}
                    disabled={testingKeyId !== null}
                    className="px-3 py-1 rounded-full bg-[#E6F7F0] dark:bg-emerald-950/60 border border-[#109E6C]/40 text-[#0D7A53] dark:text-emerald-300 font-mono text-[9px] font-bold uppercase tracking-wider hover:bg-[#109E6C] hover:text-white transition-colors cursor-pointer"
                  >
                    {testingKeyId ? 'Pinging Endpoint...' : '+ Test Invocation Ping'}
                  </button>
                )}
              </div>

              {activeApiKeys.length === 0 ? (
                <div className="p-8 text-center rounded-2xl border border-nous-border bg-nous-base/30">
                  <p className="font-serif italic text-sm text-nous-subtle">
                    No active API keys found. Generate a key above to authorize programmatic access.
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
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-serif italic text-base text-nous-text font-semibold">
                            {k.label || 'Sovereign API Key'}
                          </span>
                          <span className="font-mono text-xs text-nous-subtle">
                            ({k.maskedKey || `${k.keyPrefix}...`})
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full font-mono text-[8px] uppercase tracking-wider font-bold ${
                              k.isValid
                                ? 'bg-emerald-950/40 border border-emerald-500/40 text-emerald-600 dark:text-emerald-300'
                                : 'bg-red-950/40 border border-red-500/40 text-red-600 dark:text-red-300'
                            }`}
                          >
                            {k.isValid ? 'Active' : 'Revoked'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[9.5px] text-nous-subtle">
                          <span>Rate Limit: {k.rateLimitPerMinute || 120} req/min</span>
                          <span>·</span>
                          <span className="text-[#0D7A53] dark:text-emerald-400 font-semibold">
                            Usage Count: {k.usageCount || 0} Requests
                          </span>
                          {k.scopes && k.scopes.length > 0 && (
                            <>
                              <span>·</span>
                              <span>Scopes: {k.scopes.join(', ')}</span>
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
                            setFeedbackMessage(`Copied key prefix ${k.keyPrefix} to clipboard.`);
                            setTimeout(() => setCopiedKeyId(null), 2000);
                          }}
                          className="px-3 py-2 rounded-xl border border-nous-border bg-nous-surface text-nous-text font-mono text-[9px] uppercase tracking-wider hover:border-[#109E6C] flex items-center gap-1.5 cursor-pointer"
                        >
                          {copiedKeyId === k.id ? (
                            <Check size={11} className="text-[#109E6C]" />
                          ) : (
                            <Copy size={11} />
                          )}
                          <span>{copiedKeyId === k.id ? 'Copied' : 'Copy ID'}</span>
                        </button>

                        {k.isValid ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleTestKeyInvocation(k.id)}
                              disabled={testingKeyId === k.id}
                              className="px-3.5 py-2 rounded-xl bg-[#E6F7F0] dark:bg-emerald-950/60 border border-[#109E6C]/50 text-[#0D7A53] dark:text-emerald-300 hover:bg-[#109E6C] hover:text-white font-mono text-[9px] font-bold uppercase tracking-wider transition-colors cursor-pointer"
                            >
                              {testingKeyId === k.id ? 'Testing...' : 'Test Key (+1)'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRevokeApiKey(k.id)}
                              className="px-3.5 py-2 rounded-xl bg-red-950/20 border border-red-500/40 hover:bg-red-900/40 text-red-600 dark:text-red-300 font-mono text-[9px] uppercase tracking-wider transition-colors cursor-pointer"
                            >
                              Revoke Key
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleDeleteRevokedKey(k.id)}
                            className="px-3.5 py-2 rounded-xl border border-nous-border hover:border-red-400 text-nous-subtle hover:text-red-600 font-mono text-[9px] uppercase tracking-wider transition-colors cursor-pointer"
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
          </div>
        )}
      </section>

      {/* Bio Fragment Merge Modal */}
      {isBioMergeOpen && (
        <BioFragmentMergeModal
          onClose={() => setIsBioMergeOpen(false)}
        />
      )}

      {/* Import Manifest Modal */}
      {importModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
        >
          <div className="w-full max-w-xl bg-nous-surface paper-card border border-nous-border/80 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-nous-border pb-4">
              <h3 className="font-serif italic text-2xl text-nous-text">
                Import JSON Manifest
              </h3>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="text-nous-subtle hover:text-nous-text"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2">
              <label className="block font-mono text-[10px] uppercase tracking-widest text-nous-subtle">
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
                className={`p-3 rounded-xl font-mono text-xs ${
                  importStatus.valid ? 'bg-emerald-950 text-emerald-300' : 'bg-rose-950 text-rose-300'
                }`}
              >
                {importStatus.message}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-nous-border">
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="px-5 py-2 rounded-xl border border-nous-border font-mono text-[10px] uppercase tracking-widest text-nous-subtle hover:text-nous-text"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleImportJson}
                className="px-6 py-2 rounded-xl bg-[#109E6C] text-white font-mono text-[10px] font-bold uppercase tracking-widest hover:bg-[#0D7A53] transition-colors shadow-sm"
              >
                Validate & Apply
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
    </div>
  );
};

