import {
  fetchCompleteIdiolect,
  fetchCompleteTreatmentRecipes,
  migrateWorkspaceIdentity,
  retryWorkspaceSync,
} from '../services/workspaceRecords';
import { fetchCompleteSemioticSlips } from '../services/semioticSlips';
import {
  migrateLocalArchivesToAccount,
  startAccountArchiveAutoPush,
  syncFullAccountArchive,
  type AccountArchiveSyncReport,
} from '../services/accountArchiveSync';
import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { UserProfile, EditorialFrequencyProfile } from '../types';
import { getLocalProfile, saveProfileLocally } from '../services/localArchive';
import { useTheme } from './ThemeContext';
import {
  auth,
  getUserProfile,
  saveUserProfile,
  signInWithGoogle,
  linkGoogleAccount,
  signInWithEmail,
  signUpWithEmail,
  requestPasswordReset,
  requestEmailUpdate,
  changeAccountPassword,
  resendVerificationEmail,
  signOutAccount,
} from '../services/firebase';
import {
  fetchMyActiveTierGrant,
  getActiveGrantedTier,
  getServerAdminRole,
  type ServerAdminRole,
} from '../services/adminGovernance';
import type { CuratorTierGrantRecord } from '../types';
import { reconcileProfile, serializeProfile, writeSavedState } from '../services/userStatePersistence';
import { migrateTailorIdentity } from '../services/tailorPersistence';
import { generateNeutralSubjectHandle } from '../utils/zineLogic';
import {
  migrateLegacyFrequency,
  DEFAULT_EDITORIAL_FREQUENCY,
} from '../utils/editorialFrequency';
import { coerceSafeFallbackUsername } from '../utils/usernameValidation';
import type {
  EntitlementTierId,
  StripeOperationalReadiness,
  UserCommerceSnapshot,
} from '../types/commerce';
import {
  fetchAuthenticatedCommerceSnapshot,
  fetchStripeOperationalReadiness,
  verifyAuthenticatedCheckoutReturn,
} from '../services/commerceClient';
import {
  isPrivilegedCuratorSnapshot,
  resolveEffectivePlanTier,
} from '../utils/founderAndTierDiscernment';
import { clearByokSessionKey, hydrateAccountByokVault } from '../utils/byokVault';
import { isConstrainedMobileBrowser, isSafeBootMode } from '../utils/mobileRuntime';
import {
  ensureDefaultMimigawdConnection,
  hasPendingMimigawdWelcome,
  markPendingMimigawdWelcome,
} from '../services/socialGraphService';

export interface CheckoutStatusBanner {
  tone: 'success' | 'info' | 'warning' | 'error';
  headline: string;
  detail: string;
  offerId?: string | null;
  requiresRefresh?: boolean;
}

interface UserContextType {
  user: {
    uid: string;
    isAnonymous: boolean;
    email?: string | null;
    emailVerified?: boolean;
    providerIds?: string[];
  } | null;
  profile: UserProfile | null;
  loading: boolean;
  syncStatus: 'local' | 'synced' | 'failed';
  lastFullSyncReport: AccountArchiveSyncReport | null;
  updateProfile: (profile: Partial<UserProfile>) => Promise<void>;
  retrySync: () => Promise<void>;
  syncAllToAccount: (includeDeviceGuestData?: boolean) => Promise<AccountArchiveSyncReport>;
  loadAccountVersion: () => Promise<void>;
  isOnboardingOpen: boolean;
  setIsOnboardingOpen: (open: boolean) => void;
  login: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateAccountEmail: (newEmail: string, currentPassword?: string) => Promise<void>;
  updateAccountPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  resendEmailVerification: () => Promise<void>;
  logout: () => Promise<void>;
  ghostLogin: (customHandle?: string) => Promise<void>;
  linkAccount: () => Promise<void>;
  isEnvironmentRestricted: boolean;
  sonicDecouplingEnabled: boolean;
  setSonicDecouplingEnabled: (enabled: boolean) => void;
  commerceSnapshot: UserCommerceSnapshot | null;
  stripeReadiness: StripeOperationalReadiness | null;
  activeTier: EntitlementTierId;
  activeTierGrant: CuratorTierGrantRecord | null;
  adminRole: ServerAdminRole;
  isAdminCurator: boolean;
  isSuperAdmin: boolean;
  isPrivilegedCurator: boolean;
  isCommerceLoading: boolean;
  checkoutBanner: CheckoutStatusBanner | null;
  dismissCheckoutBanner: () => void;
  refreshCommerceSnapshot: () => Promise<UserCommerceSnapshot | null>;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

function sanitizeHydratedCelestialProfile(
  uid: string,
  celestial?: UserProfile['celestialProfile']
): UserProfile['celestialProfile'] {
  if (!celestial) return null;
  // Strip legacy auto-fabricated ghost default ('1999-11-05' without explicit user authorization)
  if (
    uid.startsWith('ghost_') &&
    celestial.isUserAuthorized !== true &&
    celestial.birthDate === '1999-11-05' &&
    !celestial.birthTime &&
    !celestial.birthLocation
  ) {
    return null;
  }
  return celestial;
}

const createDefaultGhostProfile = (customHandle?: string): UserProfile => {
  const uid = `ghost_${Date.now().toString(16)}`;
  const handle = customHandle || generateNeutralSubjectHandle(uid);

  return {
    uid,
    handle,
    processingMode: 'movie',
    currentSeason: 'blooming',
    coreNeed: 'truth',
    createdAt: Date.now(),
    aestheticFrequency: {
      restraint: 82,
      granularity: 68,
      chiaroscuro: 74,
      temporalDrift: 45,
    },
    celestialProfile: null,
    tasteProfile: {
      inspirations:
        'Travertine stone, Carlo Scarpa reveal joints, 35mm silver halide, unsent correspondence',
      keywords: 'restraint, porcelain, negative space',
      primary_palette: ['Porcelain'],
      dominant_archetypes: ['white-swan'],
    },
  };
};

export const UserProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialLocalProfileRef = useRef<UserProfile | null>(null);
  if (initialLocalProfileRef.current === null) {
    const rawLocal = getLocalProfile() || createDefaultGhostProfile();
    const normalizedFreq = migrateLegacyFrequency(rawLocal.frequencyProfile || rawLocal.aestheticFrequency);
    initialLocalProfileRef.current = {
      ...rawLocal,
      frequencyProfile: normalizedFreq,
      aestheticFrequency: normalizedFreq,
      celestialProfile: sanitizeHydratedCelestialProfile(rawLocal.uid, rawLocal.celestialProfile),
    };
  }
  const initialLocalProfile = initialLocalProfileRef.current;

  const [user, setUser] = useState<{
    uid: string;
    isAnonymous: boolean;
    email?: string | null;
    emailVerified?: boolean;
    providerIds?: string[];
  } | null>(() => ({
    uid: initialLocalProfile.uid,
    isAnonymous: initialLocalProfile.uid.startsWith('ghost_'),
  }));
  const [profile, setProfile] = useState<UserProfile | null>(() => initialLocalProfile);
  const [loading, setLoading] = useState(true);
  const [syncStatus, setSyncStatus] = useState<'local' | 'synced' | 'failed'>('local');
  const [lastFullSyncReport, setLastFullSyncReport] = useState<AccountArchiveSyncReport | null>(null);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [isEnvironmentRestricted, setIsEnvironmentRestricted] = useState(false);
  const [sonicDecouplingEnabled, setSonicDecouplingEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mimi_sonic_decoupling') === 'true';
    } catch {
      return false;
    }
  });
  const [commerceSnapshot, setCommerceSnapshot] = useState<UserCommerceSnapshot | null>(null);
  const [stripeReadiness, setStripeReadiness] = useState<StripeOperationalReadiness | null>(null);
  const [isCommerceLoading, setIsCommerceLoading] = useState<boolean>(false);
  const [checkoutBanner, setCheckoutBanner] = useState<CheckoutStatusBanner | null>(null);
  const { applyPalette } = useTheme();
  const commerceRefreshEpoch = useRef(0);
  const handledStripeReturnRef = useRef<string | null>(null);
  const lastFocusSyncMsRef = useRef<number>(0);
  const lastArchiveFocusSyncMsRef = useRef<number>(0);

  useEffect(() => {
    try {
      localStorage.setItem('mimi_sonic_decoupling', String(sonicDecouplingEnabled));
    } catch {}
  }, [sonicDecouplingEnabled]);

  const profileRef = useRef<UserProfile | null>(initialLocalProfile);
  const lastAppliedPaletteRef = useRef<string | null>(null);
  const syncQueue = useRef<Promise<unknown>>(Promise.resolve());
  const identityEpoch = useRef(0);
  const hydrationFailed = useRef(false);

  const presentProfile = useCallback((next: UserProfile) => {
    const normalizedFreq = migrateLegacyFrequency(next.frequencyProfile || next.aestheticFrequency);
    const normalized = {
      ...next, frequencyProfile: normalizedFreq, aestheticFrequency: normalizedFreq,
      celestialProfile: sanitizeHydratedCelestialProfile(next.uid, next.celestialProfile),
    };
    profileRef.current = normalized;
    setProfile(normalized);
    const nextPalette = normalized.tasteProfile?.primary_palette?.[0] || null;
    if (nextPalette && nextPalette !== lastAppliedPaletteRef.current) {
      lastAppliedPaletteRef.current = nextPalette;
      applyPalette(nextPalette);
    }
    return normalized;
  }, [applyPalette]);

  useEffect(() => {
    let disposed = false;
    const local = profileRef.current || getLocalProfile() || createDefaultGhostProfile();
    const initialPalette = local.tasteProfile?.primary_palette?.[0] || null;
    if (initialPalette && initialPalette !== lastAppliedPaletteRef.current) {
      lastAppliedPaletteRef.current = initialPalette;
      applyPalette(initialPalette);
    }
    try { saveProfileLocally(local); } catch { setSyncStatus('failed'); }

    let authCallbackFired = false;
    const authBootFallbackTimer = window.setTimeout(() => {
      if (!disposed && !authCallbackFired) {
        setLoading(false);
      }
    }, 4000);

    let deferredSyncTimer: number | null = null;
    const unsubscribe = onAuthStateChanged(auth, async fbUser => {
      authCallbackFired = true;
      window.clearTimeout(authBootFallbackTimer);
      if (deferredSyncTimer !== null) {
        window.clearTimeout(deferredSyncTimer);
        deferredSyncTimer = null;
      }
      const epoch = ++identityEpoch.current;
      hydrationFailed.current = false;
      const current = () => !disposed && epoch === identityEpoch.current;
      if (!fbUser) {
        const previous = profileRef.current;
        const guest = previous?.uid.startsWith('ghost_') ? previous : createDefaultGhostProfile();
        if (current()) {
          presentProfile(guest);
          setUser({ uid: guest.uid, isAnonymous: true });
          setSyncStatus('local');
          try { saveProfileLocally(guest); } catch { setSyncStatus('failed'); }
          setLoading(false);
        }
        return;
      }
      const sameAccount = getLocalProfile(fbUser.uid);
      const nextAuthUser = {
        uid: fbUser.uid,
        isAnonymous: fbUser.isAnonymous,
        email: fbUser.email,
        emailVerified: fbUser.emailVerified,
        providerIds: fbUser.providerData.map((p) => p.providerId),
      };
      // Instant local-first paint when cached profile already exists on device
      if (sameAccount && current()) {
        presentProfile(sameAccount);
        setUser(nextAuthUser);
        setLoading(false);
      } else {
        setLoading(true);
      }
      try {
        const previousGuest = profileRef.current?.uid.startsWith('ghost_') ? profileRef.current : null;
        const PROFILE_READ_TIMEOUT_MS = 3500;
        const cloud = await new Promise<UserProfile | null>((resolve, reject) => {
          const timer = window.setTimeout(() => {
            reject(new Error('Profile hydration timed out.'));
          }, PROFILE_READ_TIMEOUT_MS);
          getUserProfile(fbUser.uid)
            .then((result) => {
              window.clearTimeout(timer);
              resolve(result);
            })
            .catch((err) => {
              window.clearTimeout(timer);
              reject(err);
            });
        });
        if (!current()) return;
        let next: UserProfile;
        if (cloud) {
          next = reconcileProfile(sameAccount, cloud);
          // Also preserve any local/Ghost work created on this device before signing into an existing account
          if (previousGuest) {
            await migrateTailorIdentity(previousGuest.uid, fbUser.uid).catch(() => {});
            await migrateWorkspaceIdentity(previousGuest.uid, fbUser.uid).catch(() => {});
            await migrateLocalArchivesToAccount(previousGuest.uid, fbUser.uid).catch(() => {});
          }
        } else {
          // Brand-new cloud signup (Google or Email): queue one-time @mimigawd house welcome connection
          markPendingMimigawdWelcome(fbUser.uid);
          next = sameAccount || {
            ...(previousGuest || createDefaultGhostProfile()), uid: fbUser.uid,
            handle: coerceSafeFallbackUsername(
              previousGuest?.handle || fbUser.displayName || generateNeutralSubjectHandle(fbUser.uid),
              fbUser.uid
            ),
            photoURL: previousGuest?.photoURL || fbUser.photoURL || undefined,
            cloudRevision: 0, syncStatus: 'local',
          };
          if (previousGuest) {
            await migrateTailorIdentity(previousGuest.uid, fbUser.uid).catch(() => {});
            await migrateWorkspaceIdentity(previousGuest.uid, fbUser.uid).catch(() => {});
            await migrateLocalArchivesToAccount(previousGuest.uid, fbUser.uid).catch(() => {});
          }
        }
        const normalized = presentProfile(next);
        setUser(nextAuthUser);
        saveProfileLocally(normalized);
        // Unblock interactive UI immediately once local profile is ready; never wait on background sync writes
        if (current()) setLoading(false);
        // Defer full 18-collection cross-device archive hydration:
        // On mobile or Safe Boot Mode, chambers hydrate on demand so opening the app never triggers WebKit Jetsam OOM.
        const guestUidToMigrate = previousGuest?.uid || null;
        if (!isSafeBootMode() && !isConstrainedMobileBrowser()) {
          deferredSyncTimer = window.setTimeout(() => {
            if (!current()) return;
            void syncFullAccountArchive(fbUser.uid, {
              sourceGuestUid: guestUidToMigrate,
            })
              .then((report) => {
                if (current()) setLastFullSyncReport(report);
              })
              .catch(() => {
                void Promise.allSettled([
                  fetchCompleteTreatmentRecipes(fbUser.uid),
                  fetchCompleteSemioticSlips(fbUser.uid),
                  fetchCompleteIdiolect(fbUser.uid),
                ]);
              });
          }, 6000);
        }
        setSyncStatus(next.syncStatus === 'local' || next.syncStatus === 'failed' ? 'local' : 'synced');
        if (!cloud || next.syncStatus === 'local' || next.syncStatus === 'failed' || !cloud.cloudRevision) {
          void saveUserProfile(normalized)
            .then((revision) => {
              if (current() && profileRef.current === normalized) {
                const saved = { ...normalized, cloudRevision: revision ?? normalized.cloudRevision, syncStatus: revision === null ? 'local' as const : 'synced' as const };
                presentProfile(saved);
                saveProfileLocally(saved);
                setSyncStatus(saved.syncStatus);
              }
            })
            .catch(() => {
              if (current()) setSyncStatus('local');
            });
        }
      } catch (error) {
        if (current()) {
          // A read error is not evidence that the account is empty. Never create over it.
          const retained = getLocalProfile(fbUser.uid);
          presentProfile(retained || { ...createDefaultGhostProfile(), uid: fbUser.uid, handle: generateNeutralSubjectHandle(fbUser.uid) });
          setUser({
            uid: fbUser.uid,
            isAnonymous: fbUser.isAnonymous,
            email: fbUser.email,
            emailVerified: fbUser.emailVerified,
            providerIds: fbUser.providerData.map((p) => p.providerId),
          });
          hydrationFailed.current = !retained;
          setSyncStatus('failed');
          console.warn('Profile hydration failed; existing account data retained:', error);
        }
      } finally {
        if (current()) setLoading(false);
      }
    });
    return () => {
      disposed = true;
      window.clearTimeout(authBootFallbackTimer);
      if (deferredSyncTimer !== null) {
        window.clearTimeout(deferredSyncTimer);
      }
      ++identityEpoch.current;
      unsubscribe();
    };
  }, []);

  const updateProfile = useCallback(async (patch: Partial<UserProfile>) => {
    const previous = profileRef.current;
    if (hydrationFailed.current) throw new Error('Your saved account could not be loaded safely. Reload before saving.');
    if (!previous || (patch.uid && previous.uid !== patch.uid)) throw new Error('Your account changed. Reload this profile before saving.');
    const newProfile = { ...previous, ...patch };
    const normalizedFrequency = migrateLegacyFrequency(newProfile.frequencyProfile || newProfile.aestheticFrequency);
    const normalized = {
      ...newProfile, cloudRevision: previous.cloudRevision || 0, syncStatus: 'local' as const,
      frequencyProfile: normalizedFrequency, aestheticFrequency: normalizedFrequency,
    };
    // Persist before replacing the current form or claiming success.
    serializeProfile(normalized);
    try { saveProfileLocally(normalized); } catch (error) { setSyncStatus('failed'); throw error; }
    presentProfile(normalized);
    setSyncStatus('local');
    const epoch = identityEpoch.current;
    const operation = syncQueue.current.catch(() => {}).then(async () => {
      if (epoch !== identityEpoch.current) return;
      const revision = await saveUserProfile({ ...normalized, cloudRevision: profileRef.current?.cloudRevision || 0 });
      if (epoch !== identityEpoch.current) return;
      const latest = profileRef.current;
      if (!latest || latest.uid !== normalized.uid) return;
      const isLatest = serializeProfile(latest) === serializeProfile(normalized);
      const saved = { ...latest, cloudRevision: revision ?? latest.cloudRevision,
        syncStatus: isLatest && revision !== null ? 'synced' as const : 'local' as const };
      saveProfileLocally(saved);
      presentProfile(saved);
      setSyncStatus(saved.syncStatus);
    });
    syncQueue.current = operation;
    try { await operation; } catch (error) { setSyncStatus('failed'); throw error; }
  }, [presentProfile]);

  const retrySync = async () => {
    if (profileRef.current) await updateProfile(profileRef.current);
  };

  const loadAccountVersion = async () => {
    const current = profileRef.current;
    if (!current || current.uid.startsWith('ghost_')) return;
    await syncQueue.current.catch(() => {});
    await writeSavedState(current.uid, `account_recovery_${crypto.randomUUID()}`, current, current.cloudRevision || 0, true);
    const remote = await getUserProfile(current.uid);
    if (!remote) throw new Error('No account version is available. Your local profile is retained.');
    const restored = { ...remote, syncStatus: 'synced' as const, lastSyncedAt: Date.now() };
    saveProfileLocally(restored);
    hydrationFailed.current = false;
    presentProfile(restored);
    setSyncStatus('synced');
  };

  const login = async () => {
    try {
      await signInWithGoogle(); // The auth listener is the single hydration path.
      setIsEnvironmentRestricted(false);
    } catch (e: any) {
      if (e?.code === 'auth/unauthorized-domain' || e?.code === 'auth/popup-blocked') setIsEnvironmentRestricted(true);
      throw e;
    }
  };

  const loginWithEmail = async (email: string, password: string) => {
    const guest = profileRef.current;
    const result = await signInWithEmail(email, password);
    if (guest?.uid.startsWith('ghost_')) {
      await migrateTailorIdentity(guest.uid, result.user.uid).catch(() => {});
      await migrateWorkspaceIdentity(guest.uid, result.user.uid).catch(() => {});
      await migrateLocalArchivesToAccount(guest.uid, result.user.uid).catch(() => {});
    }
  };

  const registerWithEmail = async (email: string, password: string) => {
    const guest = profileRef.current;
    const result = await signUpWithEmail(email, password);
    markPendingMimigawdWelcome(result.user.uid);
    if (guest?.uid.startsWith('ghost_')) {
      await migrateTailorIdentity(guest.uid, result.user.uid).catch(() => {});
      await migrateWorkspaceIdentity(guest.uid, result.user.uid).catch(() => {});
      await migrateLocalArchivesToAccount(guest.uid, result.user.uid).catch(() => {});
    }
  };

  const resetPassword = async (email: string) => {
    await requestPasswordReset(email);
  };

  const updateAccountEmail = async (newEmail: string, currentPassword?: string) => {
    await requestEmailUpdate(newEmail, currentPassword);
  };

  const updateAccountPassword = async (currentPassword: string, newPassword: string) => {
    await changeAccountPassword(currentPassword, newPassword);
  };

  const resendEmailVerification = async () => {
    await resendVerificationEmail();
  };

  const logout = async () => {
    clearByokSessionKey();
    setLastFullSyncReport(null);
    await signOutAccount();
  };

  const ghostLogin = async (customHandle?: string) => {
    const existing = profileRef.current;
    const guest = existing?.uid.startsWith('ghost_')
      ? { ...existing, handle: customHandle || existing.handle }
      : createDefaultGhostProfile(customHandle);
    saveProfileLocally(guest);
    presentProfile(guest);
    setUser({ uid: guest.uid, isAnonymous: true, providerIds: [] });
    setSyncStatus('local');
  };

  const linkAccount = async () => {
    const guest = profileRef.current;
    const result = await linkGoogleAccount();
    markPendingMimigawdWelcome(result.user.uid);
    setUser({
      uid: result.user.uid,
      email: result.user.email || undefined,
      emailVerified: Boolean(result.user.emailVerified),
      isAnonymous: result.user.isAnonymous,
      providerIds: result.user.providerData.map((p) => p.providerId).filter(Boolean),
    });
    // Preserve guest Tailor, workspace, and local archive work even if the linked account already exists.
    if (guest?.uid.startsWith('ghost_')) {
      await migrateTailorIdentity(guest.uid, result.user.uid).catch(() => {});
      await migrateWorkspaceIdentity(guest.uid, result.user.uid).catch(() => {});
      await migrateLocalArchivesToAccount(guest.uid, result.user.uid).catch(() => {});
    }
  };

  const isSignedInCloudAccount = Boolean(
    user && !user.isAnonymous && !user.uid.startsWith('ghost_')
  );

  const syncAllToAccount = useCallback(
    async (includeDeviceGuestData = true): Promise<AccountArchiveSyncReport> => {
      const targetUid = user?.uid || 'ghost_user';
      if (profileRef.current && !profileRef.current.uid.startsWith('ghost_') && !hydrationFailed.current) {
        try {
          await updateProfile(profileRef.current);
        } catch {
          // Continue syncing workspace & archive collections even if profile write deferred
        }
      }
      const report = await syncFullAccountArchive(targetUid, { includeDeviceGuestData });
      setLastFullSyncReport(report);
      if (report.ok) {
        setSyncStatus('synced');
      }
      return report;
    },
    [user?.uid, updateProfile]
  );

  // One-time auto-add of @mimigawd for newly signed-up verified accounts
  useEffect(() => {
    if (!isSignedInCloudAccount || !user?.uid || !user?.emailVerified || !profile?.handle) return;
    if (!hasPendingMimigawdWelcome(user.uid)) return;

    void ensureDefaultMimigawdConnection({
      uid: user.uid,
      handle: profile.handle,
      displayName: profile.handle ? `@${profile.handle}` : 'Curator',
      avatarUrl: profile.photoURL,
    });
  }, [isSignedInCloudAccount, user?.uid, user?.emailVerified, profile?.handle, profile?.photoURL]);

  // Automatic local-archive cloud push + cross-device refresh when switching between phone & desktop
  useEffect(() => {
    if (!isSignedInCloudAccount || !user?.uid || !user?.emailVerified) return;
    const uid = user.uid;
    const stopAutoPush = startAccountArchiveAutoPush(uid);

    const triggerCrossDeviceRefresh = () => {
      if (isSafeBootMode()) return;
      const now = Date.now();
      if (isConstrainedMobileBrowser()) {
        // On mobile, avoid re-downloading all 18 collections on every app switch; only flush pending writes on reconnect.
        if (now - lastArchiveFocusSyncMsRef.current < 120_000) return;
        lastArchiveFocusSyncMsRef.current = now;
        void retryWorkspaceSync(uid).catch(() => {});
        return;
      }
      if (now - lastArchiveFocusSyncMsRef.current < 300_000) return;
      lastArchiveFocusSyncMsRef.current = now;
      void syncFullAccountArchive(uid)
        .then((report) => setLastFullSyncReport(report))
        .catch(() => {});
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        triggerCrossDeviceRefresh();
      }
    };

    if (isConstrainedMobileBrowser()) {
      window.addEventListener('online', triggerCrossDeviceRefresh);
    } else {
      window.addEventListener('focus', triggerCrossDeviceRefresh);
      window.addEventListener('online', triggerCrossDeviceRefresh);
      document.addEventListener('visibilitychange', handleVisibility);
    }

    return () => {
      stopAutoPush();
      window.removeEventListener('focus', triggerCrossDeviceRefresh);
      window.removeEventListener('online', triggerCrossDeviceRefresh);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isSignedInCloudAccount, user?.uid, user?.emailVerified]);

  // Restore account-saved encrypted BYOK envelope on verified cloud sign-in so users never re-enter keys
  useEffect(() => {
    if (!isSignedInCloudAccount || !user?.uid) return;
    let active = true;
    hydrateAccountByokVault(user.uid).catch((err) => {
      if (active) {
        console.warn('[BYOK Vault] Account hydration skipped:', err);
      }
    });
    return () => {
      active = false;
    };
  }, [isSignedInCloudAccount, user?.uid]);

  const refreshCommerceSnapshot = useCallback(async (): Promise<UserCommerceSnapshot | null> => {
    const reqEpoch = ++commerceRefreshEpoch.current;
    setIsCommerceLoading(true);
    try {
      const [readiness, snap] = await Promise.all([
        fetchStripeOperationalReadiness(),
        isSignedInCloudAccount ? fetchAuthenticatedCommerceSnapshot() : Promise.resolve(null),
      ]);
      if (reqEpoch !== commerceRefreshEpoch.current) return snap;
      if (readiness) setStripeReadiness(readiness);
      if (isSignedInCloudAccount) {
        if (snap) setCommerceSnapshot(snap);
      } else {
        setCommerceSnapshot(null);
      }
      return snap;
    } finally {
      if (reqEpoch === commerceRefreshEpoch.current) {
        setIsCommerceLoading(false);
      }
    }
  }, [isSignedInCloudAccount]);

  useEffect(() => {
    if (isSignedInCloudAccount) return;
    let active = true;
    const timer = window.setTimeout(() => {
      fetchStripeOperationalReadiness().then((readiness) => {
        if (active && readiness) setStripeReadiness(readiness);
      });
    }, 1500);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [isSignedInCloudAccount]);

  useEffect(() => {
    if (!isSignedInCloudAccount) {
      setCommerceSnapshot(null);
      return;
    }
    const timer = window.setTimeout(() => {
      refreshCommerceSnapshot().catch(() => {});
    }, 900);
    return () => {
      window.clearTimeout(timer);
    };
  }, [isSignedInCloudAccount, user?.uid, refreshCommerceSnapshot]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const success = params.get('stripe_success');
    const cancel = params.get('stripe_cancel');
    const portalReturn = params.get('billing_portal_return');
    const sessionId = params.get('session_id');
    const offerId = params.get('offer');

    if (success !== 'true' && cancel !== 'true' && portalReturn !== '1') {
      return;
    }

    const returnKey = `${success || ''}|${cancel || ''}|${portalReturn || ''}|${sessionId || ''}|${
      isSignedInCloudAccount ? user?.uid : 'guest'
    }`;
    if (handledStripeReturnRef.current === returnKey) return;

    const cleanUrlParams = () => {
      try {
        const nextUrl = new URL(window.location.href);
        nextUrl.searchParams.delete('stripe_success');
        nextUrl.searchParams.delete('stripe_cancel');
        nextUrl.searchParams.delete('billing_portal_return');
        nextUrl.searchParams.delete('session_id');
        nextUrl.searchParams.delete('offer');
        if (nextUrl.searchParams.get('chamber') === 'profile') {
          nextUrl.searchParams.delete('chamber');
        }
        window.history.replaceState({}, '', `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`);
      } catch {
        // Non-fatal
      }
    };

    if (cancel === 'true') {
      handledStripeReturnRef.current = returnKey;
      setCheckoutBanner({
        tone: 'info',
        headline: 'Stripe Checkout Canceled',
        detail: 'No charge was created. Your existing Mimi entitlements remain unchanged.',
        offerId,
      });
      cleanUrlParams();
      return;
    }

    if (loading) {
      return;
    }

    if (!isSignedInCloudAccount) {
      handledStripeReturnRef.current = returnKey;
      setCheckoutBanner({
        tone: 'warning',
        headline: 'Sign In to Sync Membership',
        detail:
          'Sign in with the Google or email account used at checkout so Mimi can verify your receipt and activate entitlements.',
        offerId,
      });
      return;
    }

    handledStripeReturnRef.current = returnKey;
    let active = true;
    let followUpTimer: number | null = null;

    if (portalReturn === '1') {
      refreshCommerceSnapshot().then((snap) => {
        if (!active) return;
        setCheckoutBanner({
          tone: snap?.entitlement.billingActionRequired ? 'warning' : 'info',
          headline: snap?.entitlement.billingActionRequired
            ? 'Billing Action Still Required'
            : 'Billing Status Synchronized',
          detail:
            snap?.operationalCommentary ||
            'Your subscription tier, renewal schedule, and active Mimi Keys have been synchronized with Stripe.',
        });
        cleanUrlParams();
      });
    } else if (success === 'true') {
      (async () => {
        if (sessionId) {
          const verified = await verifyAuthenticatedCheckoutReturn(sessionId);
          if (!active) return;
          if (verified?.snapshot) {
            setCommerceSnapshot(verified.snapshot);
            const settled =
              verified.status === 'paid' || verified.status === 'no_payment_required';
            setCheckoutBanner({
              tone: settled ? 'success' : 'warning',
              headline: settled
                ? verified.snapshot.operationalHeadline
                : 'Checkout Processing · Awaiting Settlement',
              detail: settled
                ? verified.snapshot.operationalCommentary
                : 'Stripe recorded your session and is waiting for payment settlement. Your tier will activate automatically as soon as funds clear.',
              offerId: verified.offerId || offerId,
              requiresRefresh: !settled,
            });
            cleanUrlParams();
            if (!settled) {
              followUpTimer = window.setTimeout(() => {
                refreshCommerceSnapshot().catch(() => {});
              }, 4000);
            }
            return;
          }
        }
        const snap = await refreshCommerceSnapshot();
        if (!active) return;
        setCheckoutBanner({
          tone: 'success',
          headline: snap?.operationalHeadline || 'Checkout Confirmed',
          detail:
            snap?.operationalCommentary ||
            'Your Stripe checkout completed and your Mimi membership ledger has been refreshed.',
          offerId,
        });
        cleanUrlParams();
      })();
    }

    return () => {
      active = false;
      if (followUpTimer !== null) window.clearTimeout(followUpTimer);
    };
  }, [loading, isSignedInCloudAccount, user?.uid, refreshCommerceSnapshot]);

  useEffect(() => {
    if (!isSignedInCloudAccount) return;
    const needsLivePoll =
      commerceSnapshot?.operationalState === 'checkout_processing' ||
      Boolean(commerceSnapshot?.entitlement.billingActionRequired) ||
      Boolean(checkoutBanner?.requiresRefresh);
    if (!needsLivePoll) return;

    const handleWindowFocus = () => {
      const now = Date.now();
      if (now - lastFocusSyncMsRef.current < 15_000) return;
      lastFocusSyncMsRef.current = now;
      refreshCommerceSnapshot().catch(() => {});
    };
    window.addEventListener('focus', handleWindowFocus);
    return () => window.removeEventListener('focus', handleWindowFocus);
  }, [
    isSignedInCloudAccount,
    commerceSnapshot?.operationalState,
    commerceSnapshot?.entitlement.billingActionRequired,
    checkoutBanner?.requiresRefresh,
    refreshCommerceSnapshot,
  ]);

  const [serverAdminRole, setServerAdminRole] = useState<ServerAdminRole>(null);
  const [activeTierGrant, setActiveTierGrant] = useState<CuratorTierGrantRecord | null>(null);

  useEffect(() => {
    let active = true;
    if (!isSignedInCloudAccount || !user?.uid) {
      setServerAdminRole(null);
      setActiveTierGrant(null);
      return;
    }
    Promise.all([
      getServerAdminRole(user.uid).catch(() => null),
      fetchMyActiveTierGrant(user.uid).catch(() => null),
    ]).then(([role, grant]) => {
      if (!active) return;
      setServerAdminRole(role);
      setActiveTierGrant(grant);
    });
    return () => {
      active = false;
    };
  }, [isSignedInCloudAccount, user?.uid, user?.emailVerified]);

  const isFirestoreAdminVerified = serverAdminRole !== null;
  const isSuperAdmin = Boolean(isSignedInCloudAccount && serverAdminRole === 'super_admin');
  const isAdminCurator = Boolean(
    isSignedInCloudAccount && (commerceSnapshot?.isAdmin || isFirestoreAdminVerified)
  );
  const isPrivilegedCurator = Boolean(
    isSignedInCloudAccount &&
      (isPrivilegedCuratorSnapshot(commerceSnapshot) || isFirestoreAdminVerified)
  );
  const grantedTier = isSignedInCloudAccount ? getActiveGrantedTier(activeTierGrant) : null;
  const activeTier: EntitlementTierId = isSignedInCloudAccount
    ? resolveEffectivePlanTier(commerceSnapshot?.entitlement.activeTier || 'free_reader', {
        isAdminCurator,
        isPrivilegedCurator,
        grantedTier,
      })
    : 'free_reader';

  const dismissCheckoutBanner = useCallback(() => {
    setCheckoutBanner(null);
  }, []);

  useEffect(() => {
    const retry = () => {
      const current = profileRef.current;
      if (current && current.syncStatus !== 'synced' && !hydrationFailed.current) updateProfile(current).catch(() => {});
    };
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [updateProfile]);

  return (
    <UserContext.Provider
      value={{
        user,
        profile,
        loading,
        syncStatus,
        lastFullSyncReport,
        updateProfile,
        retrySync,
        syncAllToAccount,
        loadAccountVersion,
        isOnboardingOpen,
        setIsOnboardingOpen,
        login,
        loginWithEmail,
        registerWithEmail,
        resetPassword,
        updateAccountEmail,
        updateAccountPassword,
        resendEmailVerification,
        logout,
        ghostLogin,
        linkAccount,
        isEnvironmentRestricted,
        sonicDecouplingEnabled,
        setSonicDecouplingEnabled,
        commerceSnapshot,
        stripeReadiness,
        activeTier,
        activeTierGrant,
        adminRole: serverAdminRole,
        isAdminCurator,
        isSuperAdmin,
        isPrivilegedCurator,
        isCommerceLoading,
        checkoutBanner,
        dismissCheckoutBanner,
        refreshCommerceSnapshot,
      }}
    >
      {children}
    </UserContext.Provider>
  );
};

export const useOptionalUser = () => {
  return useContext(UserContext);
};

export const useUser = () => {
  const context = useContext(UserContext);
  if (!context) throw new Error('useUser must be used within a UserProvider');
  return context;
};

