import { migrateWorkspaceIdentity } from '../services/workspaceRecords';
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
import { reconcileProfile, serializeProfile, writeSavedState } from '../services/userStatePersistence';
import { migrateTailorIdentity } from '../services/tailorPersistence';
import { generateNeutralSubjectHandle } from '../utils/zineLogic';
import {
  migrateLegacyFrequency,
  DEFAULT_EDITORIAL_FREQUENCY,
} from '../utils/editorialFrequency';
import { coerceSafeFallbackUsername } from '../utils/usernameValidation';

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
  updateProfile: (profile: Partial<UserProfile>) => Promise<void>;
  retrySync: () => Promise<void>;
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
  const [user, setUser] = useState<{
    uid: string;
    isAnonymous: boolean;
    email?: string | null;
    emailVerified?: boolean;
    providerIds?: string[];
  } | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncStatus, setSyncStatus] = useState<'local' | 'synced' | 'failed'>('local');
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [isEnvironmentRestricted, setIsEnvironmentRestricted] = useState(false);
  const [sonicDecouplingEnabled, setSonicDecouplingEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mimi_sonic_decoupling') === 'true';
    } catch {
      return false;
    }
  });
  const { applyPalette } = useTheme();

  useEffect(() => {
    try {
      localStorage.setItem('mimi_sonic_decoupling', String(sonicDecouplingEnabled));
    } catch {}
  }, [sonicDecouplingEnabled]);

  const profileRef = useRef<UserProfile | null>(null);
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
    if (normalized.tasteProfile?.primary_palette?.[0]) applyPalette(normalized.tasteProfile.primary_palette[0]);
    return normalized;
  }, [applyPalette]);

  useEffect(() => {
    let disposed = false;
    const local = getLocalProfile() || createDefaultGhostProfile();
    presentProfile(local);
    try { saveProfileLocally(local); } catch { setSyncStatus('failed'); }
    setUser({ uid: local.uid, isAnonymous: local.uid.startsWith('ghost_') });

    let authCallbackFired = false;
    const authBootFallbackTimer = window.setTimeout(() => {
      if (!disposed && !authCallbackFired) {
        setLoading(false);
      }
    }, 4000);

    const unsubscribe = onAuthStateChanged(auth, async fbUser => {
      authCallbackFired = true;
      window.clearTimeout(authBootFallbackTimer);
      const epoch = ++identityEpoch.current;
      setLoading(true);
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
      try {
        const sameAccount = getLocalProfile(fbUser.uid);
        const cloud = await getUserProfile(fbUser.uid);
        if (!current()) return;
        let next: UserProfile;
        if (cloud) {
          next = reconcileProfile(sameAccount, cloud);
        } else {
          const guest = profileRef.current?.uid.startsWith('ghost_') ? profileRef.current : null;
          next = sameAccount || {
            ...(guest || createDefaultGhostProfile()), uid: fbUser.uid,
            handle: coerceSafeFallbackUsername(
              guest?.handle || fbUser.displayName || generateNeutralSubjectHandle(fbUser.uid),
              fbUser.uid
            ),
            photoURL: guest?.photoURL || fbUser.photoURL || undefined,
            cloudRevision: 0, syncStatus: 'local',
          };
          if (guest) { await migrateTailorIdentity(guest.uid, fbUser.uid); await migrateWorkspaceIdentity(guest.uid, fbUser.uid); }
        }
        const normalized = presentProfile(next);
        setUser({
          uid: fbUser.uid,
          isAnonymous: fbUser.isAnonymous,
          email: fbUser.email,
          emailVerified: fbUser.emailVerified,
          providerIds: fbUser.providerData.map((p) => p.providerId),
        });
        saveProfileLocally(normalized);
        setSyncStatus(next.syncStatus === 'local' || next.syncStatus === 'failed' ? 'local' : 'synced');
        if (!cloud || next.syncStatus === 'local' || next.syncStatus === 'failed' || !cloud.cloudRevision) {
          const revision = await saveUserProfile(normalized);
          if (current() && profileRef.current === normalized) {
            const saved = { ...normalized, cloudRevision: revision ?? normalized.cloudRevision, syncStatus: revision === null ? 'local' as const : 'synced' as const };
            presentProfile(saved);
            saveProfileLocally(saved);
            setSyncStatus(saved.syncStatus);
          }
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
      await migrateTailorIdentity(guest.uid, result.user.uid);
      await migrateWorkspaceIdentity(guest.uid, result.user.uid);
    }
  };

  const registerWithEmail = async (email: string, password: string) => {
    const guest = profileRef.current;
    const result = await signUpWithEmail(email, password);
    if (guest?.uid.startsWith('ghost_')) {
      await migrateTailorIdentity(guest.uid, result.user.uid);
      await migrateWorkspaceIdentity(guest.uid, result.user.uid);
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
    // Preserve guest Tailor work separately, even if the linked account already exists.
    if (guest?.uid.startsWith('ghost_')) { await migrateTailorIdentity(guest.uid, result.user.uid); await migrateWorkspaceIdentity(guest.uid, result.user.uid); }
  };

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
        updateProfile,
        retrySync,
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

