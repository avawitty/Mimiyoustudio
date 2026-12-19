import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useUser } from '../contexts/UserContext';
import { MimiCharacter, UserProfile } from '../types';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Layers,
  Loader2,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { useTheme, PALETTES } from '../contexts/ThemeContext';
import { MimiWordmark } from './MimiWordmark';
import { BioFragmentMergeModal } from './BioFragmentMergeModal';
import {
  auth,
  checkUsernameAvailability,
  formatFirebaseAuthError,
  getUserProfile,
} from '../services/firebase';
import {
  buildEditorialMonogramDataUrl,
  OnboardingAvatarMode,
  PortraitOpticalFinish,
  renderPortraitWithOpticalFinish,
  resolveOnboardingAvatarSelection,
} from '../utils/onboardingIdentityCompromise';
import { validateUsername } from '../utils/usernameValidation';
import {
  ONBOARDING_STEP_INDEX,
  resolveInitialOnboardingStep,
  resolvePostAuthOnboardingAction,
  type OnboardingStep,
} from '../utils/onboardingFlow';

export const OnboardingModal: React.FC<{ onClose?: () => void }> = ({ onClose }) => {
  const {
    user,
    profile,
    updateProfile,
    login,
    loginWithEmail,
    registerWithEmail,
    resetPassword,
    ghostLogin,
    isAdminCurator,
  } = useUser();
  const { applyPalette, currentPalette } = useTheme();

  const isSignedInAccount = Boolean(
    user && !user.isAnonymous && !(user.uid || '').startsWith('ghost_')
  );

  const [step, setStep] = useState<OnboardingStep>(() =>
    resolveInitialOnboardingStep(isSignedInAccount)
  );
  const [handle, setHandle] = useState(profile?.handle || 'subject_01');
  const [processingMode, setProcessingMode] = useState<UserProfile['processingMode']>(
    profile?.processingMode || 'movie'
  );
  const [currentSeason, setCurrentSeason] = useState<UserProfile['currentSeason']>(
    profile?.currentSeason || 'blooming'
  );
  const [coreNeed, setCoreNeed] = useState<UserProfile['coreNeed']>(
    profile?.coreNeed || 'truth'
  );
  const [performanceMode, setPerformanceMode] = useState<
    'white-swan' | 'black-swan' | 'the-corps'
  >((profile?.tasteProfile?.dominant_archetypes?.[0] as any) || 'white-swan');

  const [inspirations, setInspirations] = useState(
    profile?.tasteProfile?.inspirations ||
      'Travertine stone, Carlo Scarpa reveal joints, 35mm silver halide, unsent correspondence'
  );
  const [keywords] = useState(
    profile?.tasteProfile?.keywords || 'restraint, negative space, monograph'
  );
  const [selectedPaletteName, setSelectedPaletteName] = useState<string>(currentPalette.name);

  // Profile Mark & Doll Suite Compromise State
  const [avatarMode, setAvatarMode] = useState<OnboardingAvatarMode>(() => {
    if (profile?.mimiCharacter) return 'doll';
    if (profile?.photoURL && !profile.photoURL.startsWith('data:image/svg+xml')) {
      return 'portrait';
    }
    return 'monogram';
  });
  const [rawPortraitDataUrl, setRawPortraitDataUrl] = useState<string | null>(
    profile?.photoURL && !profile.photoURL.startsWith('data:image/svg+xml')
      ? profile.photoURL
      : null
  );
  const [gradedPortraitUrl, setGradedPortraitUrl] = useState<string | null>(
    profile?.photoURL && !profile.photoURL.startsWith('data:image/svg+xml')
      ? profile.photoURL
      : null
  );
  const [portraitFinish, setPortraitFinish] = useState<PortraitOpticalFinish>('natural');
  const [committedCharacter, setCommittedCharacter] = useState<MimiCharacter | null>(
    profile?.mimiCharacter || null
  );
  const portraitInputRef = useRef<HTMLInputElement>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [showBioMerge, setShowBioMerge] = useState(false);

  const allowFounderReserved = Boolean(user && !user.isAnonymous && isAdminCurator);
  const handleValidation = useMemo(
    () => validateUsername(handle, { allowFounderReserved }),
    [handle, allowFounderReserved]
  );

  // Email Auth State
  const [authMode, setAuthMode] = useState<'google' | 'email_login' | 'email_signup'>('google');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setHandle((prev) => (!prev || prev === 'subject_01' ? profile.handle : prev));
      setProcessingMode(profile.processingMode);
      setCurrentSeason(profile.currentSeason);
      setCoreNeed(profile.coreNeed);
      if (profile.mimiCharacter && !committedCharacter) {
        setCommittedCharacter(profile.mimiCharacter);
      }
    }
  }, [profile]);

  const activePaletteObj = useMemo(
    () => PALETTES.find((p) => p.name === selectedPaletteName) || PALETTES[0],
    [selectedPaletteName]
  );

  const liveMonogramUrl = useMemo(
    () =>
      buildEditorialMonogramDataUrl(handle, {
        base: activePaletteObj.base,
        text: activePaletteObj.text,
        accent: activePaletteObj.accent,
      }),
    [handle, activePaletteObj]
  );

  // Apply non-destructive client-side optical finish when portrait or finish changes
  useEffect(() => {
    let cancelled = false;
    if (!rawPortraitDataUrl) {
      setGradedPortraitUrl(null);
      return;
    }
    renderPortraitWithOpticalFinish(rawPortraitDataUrl, portraitFinish)
      .then((rendered) => {
        if (!cancelled) setGradedPortraitUrl(rendered);
      })
      .catch(() => {
        if (!cancelled) setGradedPortraitUrl(rawPortraitDataUrl);
      });
    return () => {
      cancelled = true;
    };
  }, [rawPortraitDataUrl, portraitFinish]);

  const handleDirectPortraitUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawPortraitDataUrl(reader.result);
        setAvatarMode('portrait');
        setStatusError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePaletteSelect = (name: string) => {
    setSelectedPaletteName(name);
    applyPalette(name);
  };

  const previewAvatarUrl = useMemo(() => {
    if (avatarMode === 'doll' && committedCharacter) {
      return (
        committedCharacter.profileImageUrl ||
        committedCharacter.codeImageUrl ||
        committedCharacter.baseImageUrl
      );
    }
    if (avatarMode === 'portrait' && gradedPortraitUrl) {
      return gradedPortraitUrl;
    }
    return liveMonogramUrl;
  }, [avatarMode, committedCharacter, gradedPortraitUrl, liveMonogramUrl]);

  const handleStepOneAuth = async (mode: 'google' | 'email' | 'ghost') => {
    setIsSubmitting(true);
    setStatusError(null);
    setStatusNotice(null);
    try {
      if (mode === 'ghost') {
        if (!user) {
          await ghostLogin(handle || undefined);
        }
        setStep('identity');
        return;
      }

      if (mode === 'google') {
        await login();
      } else {
        if (!email.trim() || !password) {
          setStatusError('Email and password are required.');
          return;
        }
        if (authMode === 'email_login') {
          await loginWithEmail(email.trim(), password);
        } else {
          await registerWithEmail(email.trim(), password);
        }
      }

      const activeAuthUser = auth.currentUser;
      const existingCloudProfile =
        activeAuthUser?.uid && !activeAuthUser.isAnonymous
          ? await getUserProfile(activeAuthUser.uid).catch(() => null)
          : null;

      const postAuthAction = resolvePostAuthOnboardingAction({
        authAction: mode === 'google' ? 'google' : authMode,
        hasExistingCloudProfile: Boolean(existingCloudProfile),
        cloudRevision: existingCloudProfile?.cloudRevision,
        firebaseCreationTime: activeAuthUser?.metadata?.creationTime ?? null,
        firebaseLastSignInTime: activeAuthUser?.metadata?.lastSignInTime ?? null,
      });

      if (postAuthAction === 'close_returning') {
        onClose?.();
        return;
      }

      if (existingCloudProfile?.handle) {
        setHandle(existingCloudProfile.handle);
      }
      setStep('identity');
    } catch (err: any) {
      setStatusError(
        formatFirebaseAuthError(err) ||
          err?.message ||
          'Authentication could not complete; you can continue in Ghost Mode.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!email.trim()) {
      setStatusError('Enter your email address first to receive a password reset link.');
      return;
    }
    setIsSubmitting(true);
    setStatusError(null);
    setStatusNotice(null);
    try {
      await resetPassword(email.trim());
      setStatusNotice(`Password reset link sent to ${email.trim()}.`);
    } catch (err: any) {
      setStatusError(formatFirebaseAuthError(err) || err?.message || 'Unable to send reset email.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveCalibration = async () => {
    const preCheck = validateUsername(handle, { allowFounderReserved });
    if (!preCheck.valid) {
      setStatusError(preCheck.error || 'Please enter a valid curator handle before saving.');
      setStep('identity');
      return;
    }
    const cleanHandle = preCheck.normalized;
    setIsSubmitting(true);
    setStatusError(null);
    try {
      const activeAuthUser = auth.currentUser;
      const isSignedIn = Boolean(activeAuthUser && !activeAuthUser.isAnonymous);

      if (!isSignedIn && !user) {
        await ghostLogin(cleanHandle);
      }

      const effectiveUid =
        (isSignedIn && activeAuthUser?.uid) ||
        user?.uid ||
        profile?.uid ||
        `ghost_${Date.now()}`;

      if (isSignedIn && activeAuthUser) {
        const availability = await checkUsernameAvailability(cleanHandle, effectiveUid);
        if (!availability.valid || !availability.available) {
          setStatusError(
            availability.reason || `The curator handle "@${cleanHandle}" is already claimed.`
          );
          setStep('identity');
          return;
        }
      }

      const avatarResolution = resolveOnboardingAvatarSelection({
        mode: avatarMode,
        handle: cleanHandle,
        palette: {
          base: activePaletteObj.base,
          text: activePaletteObj.text,
          accent: activePaletteObj.accent,
        },
        uploadedPortraitUrl: gradedPortraitUrl,
        committedCharacter,
        existingPhotoUrl: profile?.photoURL,
        providerPhotoUrl: activeAuthUser?.photoURL,
      });

      const updated: UserProfile = {
        ...(profile || {}),
        uid: effectiveUid,
        handle: cleanHandle,
        photoURL: avatarResolution.photoURL,
        mimiCharacter: avatarResolution.mimiCharacter,
        processingMode,
        currentSeason,
        coreNeed,
        createdAt: profile?.createdAt || Date.now(),
        tasteProfile: {
          ...(profile?.tasteProfile || {}),
          inspirations,
          keywords,
          primary_palette: [
            activePaletteObj.name,
            activePaletteObj.base,
            activePaletteObj.text,
            activePaletteObj.accent,
          ],
          dominant_archetypes: [performanceMode],
        },
      };
      await updateProfile(updated);
      onClose?.();
    } catch (err: any) {
      setStatusError(
        formatFirebaseAuthError(err) ||
          err?.message ||
          'Could not save profile calibration. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentStepNumber = ONBOARDING_STEP_INDEX[step];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      className="fixed inset-0 z-[250] bg-black/65 backdrop-blur-sm flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="relative w-full max-w-xl bg-nous-base text-nous-text border border-nous-border rounded-2xl p-5 sm:p-8 md:p-10 space-y-6 my-auto shadow-2xl">
        {/* Top Header Row — Non-colliding Wordmark, Step Counter & 44px Close Target */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 sm:gap-2.5 text-xs font-sans text-nous-subtle min-w-0">
              <MimiWordmark height={20} title={null} className="text-nous-text shrink-0" />
              <span aria-hidden="true">·</span>
              <span className="truncate">
                {step === 'auth' ? 'Sign In & Entry' : 'Identity Calibration'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums font-medium text-nous-text whitespace-nowrap shrink-0">
                0{currentStepNumber} / 04
              </span>
            </div>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Calibration Modal"
                className="min-h-[44px] min-w-[44px] -mr-2 rounded-lg flex items-center justify-center text-nous-subtle hover:text-nous-text hover:bg-nous-surface transition-colors shrink-0 cursor-pointer"
              >
                <X size={18} />
              </button>
            )}
          </div>

          {/* Subtle 4-Step Progress Rule */}
          <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
            {([1, 2, 3, 4] as const).map((idx) => (
              <div
                key={idx}
                className={`h-1 rounded-full transition-colors ${
                  idx <= currentStepNumber ? 'bg-nous-text' : 'bg-nous-border'
                }`}
              />
            ))}
          </div>
        </div>

        {/* STEP 01: SIGN IN & ACCOUNT ENTRY (BEFORE DOLL PASSPORT & REFRACTION BIAS) */}
        {step === 'auth' && (
          <div className="space-y-6" data-testid="onboarding-step-auth">
            <div className="space-y-1.5">
              <h2
                id="onboarding-title"
                className="font-serif text-3xl sm:text-4xl italic text-balance"
              >
                01. Sign In &amp; Entry
              </h2>
              <p className="font-sans text-sm text-nous-subtle leading-relaxed">
                Returning curators sign straight into their archive with Google or Email. New
                accounts continue into Doll Passport &amp; Refraction Bias setup.
              </p>
            </div>

            {statusError && (
              <div className="p-3 border border-rose-500/40 bg-rose-500/10 text-xs font-sans text-rose-700 dark:text-rose-300 rounded-xl">
                {statusError}
              </div>
            )}

            {statusNotice && (
              <div className="p-3 border border-emerald-500/40 bg-emerald-500/10 text-xs font-sans text-emerald-800 dark:text-emerald-300 rounded-xl">
                {statusNotice}
              </div>
            )}

            <div className="space-y-4">
              {/* Segmented Auth Mode Selector */}
              <div
                role="tablist"
                aria-label="Sign-in method"
                className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-nous-surface border border-nous-border"
              >
                {(
                  [
                    { id: 'google', label: 'Google' },
                    { id: 'email_login', label: 'Email' },
                    { id: 'email_signup', label: 'Sign Up' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={authMode === m.id}
                    onClick={() => {
                      setAuthMode(m.id);
                      setStatusError(null);
                      setStatusNotice(null);
                    }}
                    className={`min-h-[40px] px-2 py-2 rounded-lg font-sans text-xs font-medium transition-colors whitespace-nowrap truncate cursor-pointer ${
                      authMode === m.id
                        ? 'bg-nous-base text-nous-text shadow-2xs font-semibold border border-nous-border/70'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {authMode === 'google' ? (
                <button
                  type="button"
                  data-testid="onboarding-google-signin-btn"
                  onClick={() => void handleStepOneAuth('google')}
                  disabled={isSubmitting}
                  className="w-full min-h-[48px] py-3.5 px-5 rounded-xl bg-nous-text text-nous-base font-sans text-xs font-semibold flex items-center justify-center gap-2.5 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {isSubmitting ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <ShieldCheck size={16} />
                  )}
                  <span>Continue with Google</span>
                </button>
              ) : (
                <form
                  className="space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleStepOneAuth('email');
                  }}
                >
                  <div className="space-y-2.5">
                    <div className="relative">
                      <Mail
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-nous-subtle"
                        size={15}
                      />
                      <input
                        type="email"
                        aria-label="Email address"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          setStatusError(null);
                        }}
                        placeholder="Email address"
                        className="w-full bg-nous-surface border border-nous-border rounded-xl pl-10 pr-4 py-3 font-sans text-sm text-nous-text focus:outline-none focus:border-nous-text"
                      />
                    </div>
                    <div className="relative">
                      <Lock
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-nous-subtle"
                        size={15}
                      />
                      <input
                        type="password"
                        aria-label="Password"
                        autoComplete={
                          authMode === 'email_login' ? 'current-password' : 'new-password'
                        }
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          setStatusError(null);
                        }}
                        placeholder="Password"
                        className="w-full bg-nous-surface border border-nous-border rounded-xl pl-10 pr-4 py-3 font-sans text-sm text-nous-text focus:outline-none focus:border-nous-text"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    data-testid="onboarding-email-submit-btn"
                    disabled={isSubmitting}
                    className="w-full min-h-[48px] py-3.5 px-5 rounded-xl bg-nous-text text-nous-base font-sans text-xs font-semibold flex items-center justify-center gap-2.5 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {isSubmitting ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : authMode === 'email_login' ? (
                      <LogIn size={16} />
                    ) : (
                      <UserPlus size={16} />
                    )}
                    <span>{authMode === 'email_login' ? 'Sign In' : 'Create Account'}</span>
                  </button>

                  {authMode === 'email_login' && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => void handlePasswordReset()}
                        disabled={isSubmitting}
                        className="font-sans text-xs text-nous-subtle hover:text-nous-text underline underline-offset-4 cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                  )}
                </form>
              )}

              <button
                type="button"
                data-testid="onboarding-ghost-mode-btn"
                onClick={() => void handleStepOneAuth('ghost')}
                disabled={isSubmitting}
                className="w-full min-h-[44px] py-3 px-5 rounded-xl border border-nous-border text-nous-subtle hover:text-nous-text hover:border-nous-text font-sans text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                Continue in Ghost Mode 👻 (Set Up Locally)
              </button>
            </div>
          </div>
        )}

        {/* STEP 02: EDITORIAL IDENTITY & DOLL PASSPORT */}
        {step === 'identity' && (
          <div className="space-y-6" data-testid="onboarding-step-identity">
            <div className="space-y-1.5">
              <h2
                id="onboarding-title"
                className="font-serif text-3xl sm:text-4xl italic text-balance"
              >
                02. Editorial Identity
              </h2>
              <p className="font-sans text-sm text-nous-subtle leading-relaxed">
                Choose your curator handle and profile mark. Start immediately with a monogram or
                personal portrait, or set up your Doll Passport.
              </p>
            </div>

            {/* Curator Handle Input */}
            <div className="space-y-1.5">
              <label
                htmlFor="onboarding-handle-input"
                className="block font-sans text-xs font-medium text-nous-subtle"
              >
                Curator Handle
              </label>
              <div className="flex items-baseline gap-1.5 border-b border-nous-border focus-within:border-nous-text transition-colors">
                <span className="font-serif italic text-xl sm:text-2xl text-nous-subtle select-none">
                  @
                </span>
                <input
                  id="onboarding-handle-input"
                  type="text"
                  value={handle}
                  onChange={(e) => {
                    setHandle(e.target.value);
                    setStatusError(null);
                  }}
                  placeholder="margaux_v"
                  aria-invalid={!handleValidation.valid}
                  className="w-full bg-transparent font-serif text-2xl sm:text-3xl py-2.5 focus:outline-none text-nous-text min-w-0"
                />
              </div>
              {statusError ? (
                <p className="text-xs text-red-600 font-sans pt-1">{statusError}</p>
              ) : !handleValidation.valid ? (
                <p className="text-xs text-rose-600 dark:text-rose-400 font-sans pt-1">
                  {handleValidation.error}
                </p>
              ) : (
                <p className="text-[11px] text-nous-subtle font-mono pt-1">
                  3–30 chars · lowercase letters, numbers, ., _, - · unique handle enforced in Firebase
                </p>
              )}
            </div>

            {/* Profile Mark & Doll Suite Compromise Selector */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-sans text-xs font-medium text-nous-subtle">
                  Profile Mark
                </span>
                <span className="font-sans text-xs text-nous-subtle">
                  {avatarMode === 'monogram'
                    ? 'Archival Seal'
                    : avatarMode === 'portrait'
                    ? 'Personal Portrait'
                    : 'Doll Cabinet'}
                </span>
              </div>

              {/* Clean 3-Way Segmented Control */}
              <div
                role="tablist"
                aria-label="Profile Mark Mode"
                className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-nous-surface border border-nous-border"
              >
                {(
                  [
                    { id: 'monogram', label: 'Monogram' },
                    { id: 'portrait', label: 'Upload Photo' },
                    { id: 'doll', label: 'Doll Suite' },
                  ] as const
                ).map((tab) => {
                  const active = avatarMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setAvatarMode(tab.id)}
                      className={`min-h-[40px] px-2.5 py-2 rounded-lg font-sans text-xs font-medium transition-colors whitespace-nowrap truncate cursor-pointer ${
                        active
                          ? 'bg-nous-base text-nous-text shadow-2xs font-semibold border border-nous-border/70'
                          : 'text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <input
                ref={portraitInputRef}
                type="file"
                accept="image/*"
                aria-label="Upload personal profile portrait"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleDirectPortraitUpload(file);
                }}
              />

              {/* Mode Detail Surface */}
              <div className="p-4 rounded-xl bg-nous-surface border border-nous-border space-y-3">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden border border-nous-border bg-nous-base shrink-0 flex items-center justify-center">
                    <img
                      src={previewAvatarUrl}
                      alt="Selected profile mark preview"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    {avatarMode === 'monogram' && (
                      <>
                        <div className="font-sans text-xs font-semibold text-nous-text">
                          Live Editorial Monogram
                        </div>
                        <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                          Generated locally from your handle and paper palette. Add a photo or
                          sculpt a Doll Cabinet character anytime later.
                        </p>
                      </>
                    )}

                    {avatarMode === 'portrait' && (
                      <>
                        <div className="font-sans text-xs font-semibold text-nous-text">
                          {gradedPortraitUrl ? 'Personal Portrait Ready' : 'Upload Your Portrait'}
                        </div>
                        <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                          Cropped locally on your device with optional darkroom tone grading—works
                          offline in Ghost Mode and keeps your own likeness.
                        </p>
                      </>
                    )}

                    {avatarMode === 'doll' && (
                      <>
                        <div className="font-sans text-xs font-semibold text-nous-text">
                          {committedCharacter
                            ? committedCharacter.displayName
                            : 'Doll Suite Likeness (Optional)'}
                        </div>
                        <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                          {committedCharacter
                            ? 'Confirmed shareable likeness saved to your Doll Cabinet for zines and image generations.'
                            : 'Confirm a shareable doll likeness image for zines, image generations, and your Doll Cabinet—or skip and set it up anytime in Identity Vault.'}
                        </p>
                      </>
                    )}
                  </div>
                </div>

                {avatarMode === 'portrait' && (
                  <div className="space-y-2.5 pt-1 border-t border-nous-border/60">
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => portraitInputRef.current?.click()}
                        className="min-h-[40px] px-3.5 py-2 rounded-lg bg-nous-base border border-nous-border hover:border-nous-text font-sans text-xs font-medium text-nous-text inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Camera size={14} />
                        <span>{gradedPortraitUrl ? 'Replace Photo' : 'Choose Portrait Photo'}</span>
                      </button>

                      {gradedPortraitUrl && (
                        <div className="flex items-center gap-1">
                          {(
                            [
                              { id: 'natural', label: 'Natural' },
                              { id: 'porcelain_bisque', label: 'Porcelain' },
                              { id: 'silver_halide', label: 'Silver Halide' },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setPortraitFinish(opt.id)}
                              className={`min-h-[36px] px-2.5 py-1.5 rounded-lg font-sans text-xs transition-colors whitespace-nowrap cursor-pointer ${
                                portraitFinish === opt.id
                                  ? 'bg-nous-text text-nous-base font-medium'
                                  : 'text-nous-subtle hover:text-nous-text'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {avatarMode === 'doll' && (
                  <div className="pt-2 border-t border-nous-border/60 flex items-center justify-between gap-3">
                    <span className="font-serif italic text-xs text-nous-subtle">
                      {committedCharacter
                        ? 'Confirmed & saved in your Doll Cabinet'
                        : 'Shareable character reference for zines & image gens'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowBioMerge(true)}
                      className="min-h-[40px] px-3.5 py-2 rounded-lg bg-nous-base border border-nous-text text-nous-text hover:bg-nous-text hover:text-nous-base font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Layers size={13} />
                      <span>{committedCharacter ? 'Edit in Doll Suite' : 'Open Doll Suite'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              {!isSignedInAccount ? (
                <button
                  type="button"
                  onClick={() => {
                    setStatusError(null);
                    setStep('auth');
                  }}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl border border-nous-border text-xs font-sans font-medium hover:border-nous-text cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
                >
                  <ArrowLeft size={14} />
                  <span>Sign In</span>
                </button>
              ) : (
                <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle truncate">
                  Signed in{user?.email ? ` · ${user.email}` : ''}
                </span>
              )}

              <button
                type="button"
                onClick={() => {
                  const check = validateUsername(handle, { allowFounderReserved });
                  if (!check.valid) {
                    setStatusError(check.error || 'Valid curator handle is required to proceed.');
                    return;
                  }
                  setHandle(check.normalized);
                  setStatusError(null);
                  setStep('calibration');
                }}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-nous-text text-nous-base font-sans text-xs font-semibold flex items-center gap-2 cursor-pointer hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <span>Continue</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 03: REFRACTION BIAS (ZERO CLIPPING / ZERO OVAL WRAPPING) */}
        {step === 'calibration' && (
          <div className="space-y-6" data-testid="onboarding-step-calibration">
            <div className="space-y-1.5">
              <h2
                id="onboarding-title"
                className="font-serif text-3xl sm:text-4xl italic text-balance"
              >
                03. Refraction Bias
              </h2>
              <p className="font-sans text-sm text-nous-subtle leading-relaxed">
                Configure how Mimi structures your raw fragments into visual spreads.
              </p>
            </div>

            <div className="space-y-5">
              <div className="space-y-2">
                <span className="font-sans text-xs font-medium text-nous-subtle block">
                  Processing Mode
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'movie', label: 'Movie' },
                      { id: 'list', label: 'List' },
                      { id: 'fever-dream', label: 'Fever-Dream' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setProcessingMode(opt.id)}
                      className={`min-h-[44px] py-2.5 px-2.5 rounded-xl border text-xs font-sans transition-colors cursor-pointer whitespace-nowrap truncate ${
                        processingMode === opt.id
                          ? 'bg-nous-text text-nous-base border-nous-text font-semibold shadow-2xs'
                          : 'border-nous-border text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="font-sans text-xs font-medium text-nous-subtle block">
                  Curatorial Archetype (Swan Mode)
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'white-swan', label: 'White Swan' },
                      { id: 'black-swan', label: 'Black Swan' },
                      { id: 'the-corps', label: 'The Corps' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPerformanceMode(item.id)}
                      className={`min-h-[44px] py-2.5 px-2.5 rounded-xl border text-xs font-sans transition-colors cursor-pointer whitespace-nowrap truncate ${
                        performanceMode === item.id
                          ? 'bg-nous-text text-nous-base border-nous-text font-semibold shadow-2xs'
                          : 'border-nous-border text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="font-sans text-xs font-medium text-nous-subtle block">
                  Current Season
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'rotting', label: 'Rotting' },
                      { id: 'blooming', label: 'Blooming' },
                      { id: 'frozen', label: 'Frozen' },
                      { id: 'burning', label: 'Burning' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCurrentSeason(opt.id)}
                      className={`min-h-[44px] py-2.5 px-3 rounded-xl border text-xs font-sans transition-colors cursor-pointer whitespace-nowrap truncate ${
                        currentSeason === opt.id
                          ? 'bg-nous-text text-nous-base border-nous-text font-semibold shadow-2xs'
                          : 'border-nous-border text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => setStep('identity')}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-nous-border text-xs font-sans font-medium hover:border-nous-text cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
              >
                <ArrowLeft size={14} />
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={() => setStep('taste')}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-nous-text text-nous-base font-sans text-xs font-semibold flex items-center gap-2 cursor-pointer hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <span>Configure Palette</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 04: AESTHETIC SIGNIFIERS (3x3 PALETTE GRID — ZERO PORCELAIN CLIPPING) */}
        {step === 'taste' && (
          <div className="space-y-6" data-testid="onboarding-step-taste">
            <div className="space-y-1.5">
              <h2
                id="onboarding-title"
                className="font-serif text-3xl sm:text-4xl italic text-balance"
              >
                04. Aesthetic Signifiers
              </h2>
              <p className="font-sans text-sm text-nous-subtle leading-relaxed">
                Specify your visual references and select a paper &amp; ink stock to finish setup.
              </p>
            </div>

            {statusError && (
              <div className="p-3 border border-rose-500/40 bg-rose-500/10 text-xs font-sans text-rose-700 dark:text-rose-300 rounded-xl">
                {statusError}
              </div>
            )}

            <div className="space-y-2">
              <label
                htmlFor="onboarding-inspirations"
                className="block font-sans text-xs font-medium text-nous-subtle"
              >
                Visual Signifiers &amp; References
              </label>
              <textarea
                id="onboarding-inspirations"
                value={inspirations}
                onChange={(e) => setInspirations(e.target.value)}
                rows={3}
                className="w-full bg-nous-surface border border-nous-border p-3.5 rounded-xl font-serif text-base sm:text-lg focus:outline-none focus:border-nous-text leading-relaxed"
              />
            </div>

            <div className="space-y-2.5">
              <span className="block font-sans text-xs font-medium text-nous-subtle">
                Paper &amp; Ink Palette
              </span>
              <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                {Object.values(PALETTES).map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => handlePaletteSelect(p.name)}
                    className={`min-h-[60px] min-w-0 p-2.5 sm:p-3 rounded-xl border text-left flex flex-col justify-between gap-2 transition-colors cursor-pointer ${
                      selectedPaletteName === p.name
                        ? 'border-nous-text bg-nous-surface font-semibold shadow-2xs'
                        : 'border-nous-border hover:border-nous-text/60'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: p.base }}
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: p.text }}
                      />
                    </div>
                    <span className="font-sans text-xs font-medium leading-tight truncate w-full">
                      {p.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => setStep('calibration')}
                disabled={isSubmitting}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-nous-border text-xs font-sans font-medium hover:border-nous-text cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
              >
                <ArrowLeft size={14} />
                <span>Back</span>
              </button>
              <button
                type="button"
                data-testid="onboarding-save-finish-btn"
                onClick={() => void handleSaveCalibration()}
                disabled={isSubmitting}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-nous-text text-nous-base font-sans text-xs font-semibold flex items-center gap-2 cursor-pointer hover:opacity-90 transition-opacity disabled:opacity-50 whitespace-nowrap"
              >
                {isSubmitting ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <ShieldCheck size={14} />
                )}
                <span>Save &amp; Enter Studio</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {showBioMerge && (
        <BioFragmentMergeModal
          initialHandle={handle}
          onCommitCharacter={(char) => {
            setCommittedCharacter(char);
            setAvatarMode('doll');
          }}
          onClose={() => setShowBioMerge(false)}
        />
      )}
    </div>
  );
};
