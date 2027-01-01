import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ExternalLink,
  Loader2,
  Lock,
  LogIn,
  Mail,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { useUser } from '../contexts/UserContext';
import { MimiWordmark } from './MimiWordmark';
import { DollPassportEditorModal } from './DollPassportEditorModal';
import { formatFirebaseAuthError } from '../services/firebase';
import { fetchCompleteDolls, saveCompleteDoll } from '../services/workspaceRecords';
import {
  attachUploadedImageToDollPassport,
  registerDollManifestationAndStamp,
} from '../utils/dollPassport';
import {
  applyLikenessPresetToDoll,
  getLikenessPresetById,
  LIKENESS_PRESETS,
} from '../utils/dollLikenessPresets';
import { normalizeUploadedImageFile } from '../utils/imageNormalization';
import {
  imageUrlToBase64,
  translateVisualAssetWithProvider,
} from '../services/geminiService';
import {
  saveDollPassportPlateToPersonalIssue,
  stageOpenIssueInStudio,
} from '../utils/dollPassportIssueSave';
import {
  buildPassportSaveMembershipContext,
  canSaveAndRepublishPassportPlate,
  openContextualMembershipReview,
} from '../utils/membershipGating';
import { useByokStatus } from '../utils/byokVault';
import {
  resolvePostAuthOnboardingAction,
  type OnboardingStep,
} from '../utils/onboardingFlow';
import { OMNI_LOOP_DRAFT_EDITIONS } from '../data/omniLoopHouseContent';
import type { DollRecord, ZineMetadata } from '../types';

function resolvePortraitUrl(doll?: DollRecord | null): string {
  if (!doll) return '';
  return (
    doll.characterMeta?.userPhotoUrl ||
    doll.canonicalPortraitUrl ||
    doll.characterMeta?.profileImageUrl ||
    doll.baseDollUrl ||
    ''
  );
}

async function resolveImageForProvider(url: string): Promise<string> {
  const trimmed = String(url || '').trim();
  if (!trimmed) throw new Error('Image reference is missing.');
  if (trimmed.startsWith('data:')) return trimmed;
  if (trimmed.startsWith('/assets/')) return trimmed.split('?')[0];
  return await imageUrlToBase64(trimmed);
}

function buildHookRedepictionPrompt(params: {
  headline: string;
  subhead?: string;
  imagePrompt?: string;
  doll: DollRecord;
}): string {
  const { headline, subhead, imagePrompt, doll } = params;
  const subjectName = doll.name?.trim() || 'the character';
  const likenessDesc = doll.characterMeta?.likenessDescription?.trim() || '';
  const traits = Array.isArray(doll.appearanceTraits)
    ? doll.appearanceTraits.map((t) => String(t).trim()).filter(Boolean)
    : [];
  const finish = doll.characterMeta?.style?.finish;
  const clothingTone = doll.characterMeta?.style?.clothingTone;
  const intensity = doll.characterMeta?.style?.simulationIntensity;
  const strength =
    typeof doll.identityConsistencyStrength === 'number'
      ? Math.max(40, Math.min(100, Math.round(doll.identityConsistencyStrength)))
      : 92;
  const styleLine = [
    finish ? `${finish} sculpt finish` : '',
    clothingTone ? `${clothingTone.replace(/_/g, ' ')} wardrobe tone` : '',
    intensity ? `${intensity} stylization intensity` : '',
  ]
    .filter(Boolean)
    .join(', ');
  const avoidList = Array.isArray(doll.negativeConstraints)
    ? doll.negativeConstraints.map((n) => String(n).trim()).filter(Boolean)
    : [];

  return [
    `ORIGINAL EDITORIAL REDEPICTION — STARRING ${subjectName.toUpperCase()} AS THE PRIMARY CHARACTER.`,
    `Do NOT paste, cut, overlay, swap, or composite a face onto an existing figure or body. Re-photograph the entire scene from the ground up as a cohesive fine-art editorial portrait.`,
    `Concept & Aesthetic Reference: "${[headline, subhead].filter(Boolean).join(' — ')}".`,
    `Primary Character Reference: depict the person naturally and holistically with their authentic facial structure, eye shape, brows, nose, lips, skin tone, hair silhouette, neck, shoulders, and poised gaze seamlessly integrated inside the scene.`,
    `Identity fidelity target: ${strength}%.`,
    likenessDesc ? `Defined likeness characteristics: ${likenessDesc}` : '',
    traits.length > 0 ? `Key visual traits to honor: ${traits.join(', ')}.` : '',
    styleLine ? `Material & styling language: ${styleLine}.` : '',
    doll.personalityAndVoiceNotes?.trim()
      ? `Presence & expression nuance: ${doll.personalityAndVoiceNotes.trim()}`
      : '',
    imagePrompt?.trim() ? `Concept & art direction notes: ${imagePrompt.trim()}` : '',
    `Shoot on medium-format editorial optics with unified north-window daylight, realistic shadows, harmonious skin-to-environment color bounce, and museum-grade composition.`,
    `No pasted heads, mismatched lighting, double faces, text overlays, watermarks, split frames, or collage borders${
      avoidList.length > 0 ? `. Also avoid: ${avoidList.join(', ')}` : ''
    }.`,
  ]
    .filter(Boolean)
    .join(' ');
}

export const OnboardingModal: React.FC<{ onClose?: () => void }> = ({ onClose }) => {
  const {
    user,
    profile,
    activeTier,
    isAdminCurator,
    isPrivilegedCurator,
    login,
    loginWithEmail,
    registerWithEmail,
    resetPassword,
    ghostLogin,
  } = useUser();
  const byok = useByokStatus();

  const [step, setStep] = useState<OnboardingStep>('auth');

  // Step 0: Auth
  const [authMode, setAuthMode] = useState<'google' | 'email_login' | 'email_signup'>('google');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Step 1: Lightweight Doll Passport Setup (60 seconds: base portrait + 1 preset)
  const [activeUid, setActiveUid] = useState<string>('');
  const [portraitDataUrl, setPortraitDataUrl] = useState<string>('');
  const [portraitFileName, setPortraitFileName] = useState<string>('passport-portrait.jpg');
  const [selectedPresetId, setSelectedPresetId] = useState<string>('porcelain_swan');
  const [existingDoll, setExistingDoll] = useState<DollRecord | null>(null);
  const [savedDoll, setSavedDoll] = useState<DollRecord | null>(null);
  const [isUploadingPortrait, setIsUploadingPortrait] = useState(false);
  const [isSavingPassport, setIsSavingPassport] = useState(false);
  const [passportError, setPassportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Step 2: The Omni Loop Hook (1 interactive curated plate)
  const [hookGeneratedUrl, setHookGeneratedUrl] = useState<string | null>(null);
  const [isRenderingHook, setIsRenderingHook] = useState(false);
  const [hookError, setHookError] = useState<string | null>(null);
  const [hookShowOriginal, setHookShowOriginal] = useState(false);
  const [isSavingToIssue, setIsSavingToIssue] = useState(false);
  const [savedIssue, setSavedIssue] = useState<ZineMetadata | null>(null);
  const [issueActionNotice, setIssueActionNotice] = useState<string | null>(null);
  const [isRefineEditorOpen, setIsRefineEditorOpen] = useState(false);
  const autoRenderedKeyRef = useRef<string | null>(null);

  const curatedEdition = OMNI_LOOP_DRAFT_EDITIONS[0];
  const curatedPlate = curatedEdition?.content?.pages?.[0];
  const curatedBaseImageUrl =
    curatedPlate?.originalMediaUrl || curatedEdition?.coverImageUrl || '';
  const curatedHeadline =
    curatedPlate?.headline || '001 · The First Manifestation — Become Mimi.';
  const curatedSubhead =
    curatedPlate?.subhead || 'PLATE 001 · MANIFESTATION · BLOOMING · BIOPRAXIS / ORIGIN';

  const effectiveUid = activeUid || user?.uid || '';
  const selectedPreset = useMemo(
    () => getLikenessPresetById(selectedPresetId),
    [selectedPresetId]
  );

  const canSaveIssue = canSaveAndRepublishPassportPlate({
    activeTier,
    isAdminCurator,
    isPrivilegedCurator,
    byokActive: Boolean(byok.active),
  });

  // Escape closes onboarding unless nested DollPassportEditorModal is open.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isRefineEditorOpen) {
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isRefineEditorOpen, onClose]);

  const hydrateExistingDollForSetup = useCallback(async (uid: string) => {
    if (!uid) return;
    try {
      const list = await fetchCompleteDolls(uid);
      const firstWithPhoto = list.find((d) => Boolean(resolvePortraitUrl(d))) || list[0] || null;
      if (firstWithPhoto) {
        setExistingDoll(firstWithPhoto);
        const existingUrl = resolvePortraitUrl(firstWithPhoto);
        if (existingUrl) {
          setPortraitDataUrl(existingUrl);
        }
      }
    } catch {
      // Non-fatal: user can upload fresh portrait.
    }
  }, []);

  const handleAuthSubmit = async (mode: 'google' | 'email' | 'ghost') => {
    setIsSubmitting(true);
    setStatusError(null);
    setStatusNotice(null);
    try {
      if (mode === 'ghost') {
        if (!user) {
          await ghostLogin();
        }
        onClose?.();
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

      // Resolve Firebase auth user after login/signup settles.
      const { auth } = await import('../services/firebase');
      const currentAuthUser = auth.currentUser;
      const nextUid = currentAuthUser?.uid || user?.uid || '';
      if (nextUid) {
        setActiveUid(nextUid);
      }

      let hasExistingDollPortrait: boolean | undefined = undefined;
      if (mode === 'google' && nextUid) {
        try {
          const dolls = await fetchCompleteDolls(nextUid);
          hasExistingDollPortrait = dolls.some((d) => Boolean(resolvePortraitUrl(d)));
          const first = dolls.find((d) => Boolean(resolvePortraitUrl(d))) || dolls[0] || null;
          if (first) {
            setExistingDoll(first);
            const url = resolvePortraitUrl(first);
            if (url) setPortraitDataUrl(url);
          }
        } catch {
          hasExistingDollPortrait = false;
        }
      }

      const postAuthAction = resolvePostAuthOnboardingAction({
        authAction: mode === 'google' ? 'google' : authMode,
        hasExistingDollPortrait,
        firebaseCreationTime: currentAuthUser?.metadata?.creationTime || null,
        firebaseLastSignInTime: currentAuthUser?.metadata?.lastSignInTime || null,
      });

      if (postAuthAction === 'start_passport_setup') {
        if (nextUid && authMode === 'email_signup') {
          void hydrateExistingDollForSetup(nextUid);
        }
        setStep('passport_setup');
        return;
      }
      onClose?.();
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
      setStatusError(
        formatFirebaseAuthError(err) || err?.message || 'Unable to send reset email.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePortraitUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || isUploadingPortrait) return;

    setIsUploadingPortrait(true);
    setPassportError(null);
    try {
      const normalized = await normalizeUploadedImageFile(file, {
        maxEdge: 1280,
        quality: 0.88,
        maxBytes: 420_000,
      });
      setPortraitDataUrl(normalized.dataUrl);
      setPortraitFileName(normalized.fileName || file.name);
    } catch {
      setPassportError('Could not read that image. Try a clear JPG, PNG, or WebP portrait.');
    } finally {
      setIsUploadingPortrait(false);
    }
  };

  const handleCompletePassportSetup = async () => {
    if (!portraitDataUrl) {
      setPassportError('Upload a base portrait first so we can render your Omni Loop plate.');
      return;
    }
    const uidToSave = effectiveUid || 'ghost_user';
    setIsSavingPassport(true);
    setPassportError(null);
    try {
      const attached = attachUploadedImageToDollPassport({
        dataUrl: portraitDataUrl,
        fileName: portraitFileName,
        uid: uidToSave,
        targetDoll: existingDoll,
        slotLabel: 'Base Doll Passport Portrait',
        editionSlug: curatedEdition?.slug,
        editionTitle: curatedEdition?.title,
      });
      const baseWithPrivatePhoto: DollRecord = {
        ...attached.doll,
        canonicalPortraitUrl: attached.doll.canonicalPortraitUrl || portraitDataUrl,
        characterMeta: attached.doll.characterMeta
          ? {
              ...attached.doll.characterMeta,
              userPhotoUrl: portraitDataUrl,
            }
          : undefined,
        visibility: 'private',
      };
      const styledDoll = applyLikenessPresetToDoll(baseWithPrivatePhoto, selectedPreset, uidToSave);
      await saveCompleteDoll(uidToSave, styledDoll);
      setExistingDoll(styledDoll);
      setSavedDoll(styledDoll);
      setHookGeneratedUrl(null);
      setHookError(null);
      setHookShowOriginal(false);
      setSavedIssue(null);
      setIssueActionNotice(null);
      autoRenderedKeyRef.current = null;
      setStep('omni_hook');
    } catch (err) {
      setPassportError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not save your Doll Passport right now. Please retry.'
      );
    } finally {
      setIsSavingPassport(false);
    }
  };

  const renderOmniHookPlate = useCallback(
    async (dollToUse: DollRecord) => {
      const faceUrl = resolvePortraitUrl(dollToUse) || portraitDataUrl;
      if (!faceUrl || !curatedBaseImageUrl) return;
      setIsRenderingHook(true);
      setHookError(null);
      setHookShowOriginal(false);
      setSavedIssue(null);
      setIssueActionNotice(null);

      try {
        const faceRef = await resolveImageForProvider(faceUrl);
        let conceptRef: string | null = null;
        try {
          conceptRef = await resolveImageForProvider(curatedBaseImageUrl);
        } catch {
          conceptRef = null;
        }

        const prompt = buildHookRedepictionPrompt({
          headline: curatedHeadline,
          subhead: curatedSubhead,
          imagePrompt: curatedPlate?.imagePrompt,
          doll: dollToUse,
        });

        const result = await translateVisualAssetWithProvider({
          prompt,
          aspectRatio: '3:4',
          size: '1K',
          translationMode: 'translation',
          allowFallbackToInterpretation: true,
          referenceImages: [
            ...(conceptRef
              ? [
                  {
                    objectId: curatedPlate?.id || 'ol_001_p1',
                    handle: 'omni-loop-plate-001',
                    title: curatedHeadline,
                    role: 'composition' as const,
                    imageInput: conceptRef,
                    allowGeneration: true,
                    preserveDirectives: [
                      'Draw inspiration from the concept, mood, north-window daylight, limestone palette, and sculptural editorial sensibility.',
                    ],
                    excludeDirectives: [
                      'Do not paste, overlay, or face-swap onto the original figure; render a brand-new cohesive portrait.',
                    ],
                  },
                ]
              : []),
            {
              objectId: dollToUse.id,
              handle: dollToUse.starTag || '*UserPassport',
              title: `${dollToUse.name || 'User'} Doll Passport Character Reference`,
              role: 'character' as const,
              imageInput: faceRef,
              allowGeneration: true,
              preserveDirectives: [
                'Use as primary character reference for natural facial likeness, hair, neck, shoulders, and organic poise.',
              ],
            },
          ],
        });

        setHookGeneratedUrl(result.imageUrl);

        // Save privately into the user's Doll Passport as their first collectible.
        const uidToSave = effectiveUid || 'ghost_user';
        try {
          const registered = registerDollManifestationAndStamp(dollToUse, {
            label: `Omni Loop 001 · ${curatedHeadline}`,
            role: 'treated_derivative',
            derivativeAssetUrl: result.imageUrl,
            sourceAssetRef: curatedBaseImageUrl,
            recipeId: 'doll_passport_collectible',
            recipeName: `Onboarding Hook · ${selectedPreset.label}`,
            editionSlug: curatedEdition?.slug,
            mode: 'cloud_ai',
            model: 'gemini-image',
            allowPublication: false,
            setAsActive: false,
          });
          await saveCompleteDoll(uidToSave, registered.doll);
          setSavedDoll(registered.doll);
        } catch {
          // Non-fatal: the rendered preview remains visible and downloadable.
        }
      } catch (err) {
        setHookError(
          err instanceof Error && err.message
            ? err.message
            : 'Could not render your Omni Loop plate right now. Tap Retry below.'
        );
      } finally {
        setIsRenderingHook(false);
      }
    },
    [
      curatedBaseImageUrl,
      curatedEdition?.slug,
      curatedHeadline,
      curatedPlate?.id,
      curatedPlate?.imagePrompt,
      curatedSubhead,
      effectiveUid,
      portraitDataUrl,
      selectedPreset.label,
    ]
  );

  // Immediately render the single curated Omni Loop essay plate on arrival at Step 2.
  useEffect(() => {
    if (step !== 'omni_hook' || !savedDoll) return;
    const renderKey = `${savedDoll.id}:${savedDoll.updatedAt}`;
    if (autoRenderedKeyRef.current === renderKey) return;
    autoRenderedKeyRef.current = renderKey;
    void renderOmniHookPlate(savedDoll);
  }, [step, savedDoll, renderOmniHookPlate]);

  const handleSaveOrRepublish = async (action: 'save_plate_to_issue' | 'edit_republish_plate') => {
    const previewUrl = hookGeneratedUrl || curatedBaseImageUrl;
    if (!canSaveIssue) {
      // Contextual Membership Review triggered at the exact moment they want to keep/republish!
      onClose?.();
      openContextualMembershipReview(
        buildPassportSaveMembershipContext({
          action,
          plateTitle: curatedHeadline,
          handle: profile?.handle,
          previewImageUrl: previewUrl,
        })
      );
      return;
    }

    if (!hookGeneratedUrl || !curatedEdition) return;
    if (action === 'edit_republish_plate' && savedIssue) {
      onClose?.();
      stageOpenIssueInStudio(savedIssue);
      return;
    }

    setIsSavingToIssue(true);
    setHookError(null);
    try {
      const result = await saveDollPassportPlateToPersonalIssue({
        uid: effectiveUid || 'ghost_user',
        userHandle: profile?.handle,
        sourceZine: curatedEdition,
        target: {
          plateKey: `${curatedEdition.slug}-plate-0`,
          plateKind: 'plate',
          plateIndex: 0,
          plateCode: 'PLATE 001',
          headline: curatedHeadline,
          baseImageUrl: curatedBaseImageUrl,
        },
        imageUrl: hookGeneratedUrl,
        doll: savedDoll,
      });
      setSavedIssue(result.issue);
      setIssueActionNotice(result.message);
      if (action === 'edit_republish_plate') {
        onClose?.();
        stageOpenIssueInStudio(result.issue);
      }
    } catch (err) {
      setHookError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not save this plate to your issue right now.'
      );
    } finally {
      setIsSavingToIssue(false);
    }
  };

  const modalMaxWidth =
    step === 'auth' ? 'max-w-md' : step === 'passport_setup' ? 'max-w-2xl' : 'max-w-4xl';

  const stepMeta =
    step === 'auth'
      ? 'Sign In'
      : step === 'passport_setup'
        ? 'Step 1 of 2 · 60-Second Doll Passport'
        : 'Step 2 of 2 · Omni Loop Preview';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      className="fixed inset-0 z-[250] bg-black/65 backdrop-blur-sm flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div
        className={`relative w-full ${modalMaxWidth} bg-nous-base text-nous-text border border-nous-border rounded-2xl p-5 sm:p-7 space-y-5 my-auto shadow-2xl transition-all duration-200`}
      >
        {/* Top Header Row */}
        <div className="flex items-center justify-between gap-3 border-b border-nous-border/60 pb-4">
          <div className="flex items-center gap-2.5 text-xs font-sans text-nous-subtle min-w-0">
            <MimiWordmark height={20} title={null} className="text-nous-text shrink-0" />
            <span aria-hidden="true">·</span>
            <span className="truncate font-mono text-[10px] tracking-[0.14em] tabular-nums">
              {stepMeta}
            </span>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Onboarding Modal"
              className="min-h-[40px] min-w-[40px] -mr-2 rounded-lg flex items-center justify-center text-nous-subtle hover:text-nous-text hover:bg-nous-surface transition-colors shrink-0 cursor-pointer"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* STEP 0: AUTHENTICATION */}
        {step === 'auth' && (
          <div className="space-y-6" data-testid="onboarding-step-auth">
            <div className="space-y-1.5">
              <h2
                id="onboarding-title"
                className="font-serif text-3xl sm:text-4xl italic text-balance"
              >
                Sign In to Mimi
              </h2>
              <p className="font-sans text-sm text-nous-subtle leading-relaxed">
                Sign in with Google or Email to sync your archive, Public Stand, and preferences
                across devices.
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
                  onClick={() => void handleAuthSubmit('google')}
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
                    void handleAuthSubmit('email');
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
                onClick={() => void handleAuthSubmit('ghost')}
                disabled={isSubmitting}
                className="w-full min-h-[44px] py-3 px-5 rounded-xl border border-nous-border text-nous-subtle hover:text-nous-text hover:border-nous-text font-sans text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                Continue in Ghost Mode (Local Session)
              </button>
            </div>
          </div>
        )}

        {/* STEP 1: LIGHTWEIGHT DOLL PASSPORT SETUP (60 SECONDS) */}
        {step === 'passport_setup' && (
          <div className="space-y-6" data-testid="onboarding-step-passport">
            <div className="space-y-1.5">
              <h2
                id="onboarding-title"
                className="font-serif text-3xl sm:text-4xl italic text-balance"
              >
                Set up your Doll Passport in 60 seconds
              </h2>
              <p className="font-sans text-sm text-nous-subtle leading-relaxed max-w-xl">
                Add just two things—a private base portrait and one likeness preset—to see yourself
                inside an Omni Loop essay plate right away. Everything stays private unless you
                choose to publish.
              </p>
            </div>

            {passportError && (
              <div className="p-3 border border-rose-500/40 bg-rose-500/10 text-xs font-sans text-rose-700 dark:text-rose-300 rounded-xl">
                {passportError}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
              {/* Input 1: Base Portrait */}
              <div className="md:col-span-5 flex flex-col gap-3">
                <span className="font-mono text-[10.5px] tracking-[0.14em] text-nous-subtle">
                  01 · Base Portrait
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.heic,.heif"
                  onChange={handlePortraitUpload}
                  className="hidden"
                  aria-label="Upload base portrait for Doll Passport"
                />
                <button
                  type="button"
                  data-testid="onboarding-portrait-upload-btn"
                  disabled={isUploadingPortrait}
                  onClick={() => fileInputRef.current?.click()}
                  className="relative flex-1 min-h-[210px] rounded-2xl border border-dashed border-nous-border hover:border-[#0D7A53] bg-nous-surface overflow-hidden flex flex-col items-center justify-center gap-2.5 p-4 text-center transition-colors cursor-pointer group"
                >
                  {portraitDataUrl ? (
                    <>
                      <img
                        src={portraitDataUrl}
                        alt="Uploaded base portrait"
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover object-top"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-3 flex items-center justify-center">
                        <span className="font-mono text-[10px] tracking-[0.12em] text-white inline-flex items-center gap-1.5">
                          <Upload size={12} />
                          <span>Replace Portrait</span>
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      {isUploadingPortrait ? (
                        <Loader2 size={22} className="animate-spin text-[#0D7A53]" />
                      ) : (
                        <Upload
                          size={22}
                          className="text-nous-subtle group-hover:text-[#0D7A53] transition-colors"
                        />
                      )}
                      <span className="font-sans text-xs font-medium text-nous-text">
                        {isUploadingPortrait ? 'Reading portrait…' : 'Upload a clear portrait'}
                      </span>
                      <span className="font-sans text-[11px] text-nous-subtle">
                        JPG, PNG, WebP · Private to your account
                      </span>
                    </>
                  )}
                </button>
              </div>

              {/* Input 2: One Quick-Apply Likeness Preset */}
              <div className="md:col-span-7 flex flex-col gap-3">
                <span className="font-mono text-[10.5px] tracking-[0.14em] text-nous-subtle">
                  02 · Quick-Apply Likeness Preset
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {LIKENESS_PRESETS.map((preset) => {
                    const isSelected = preset.id === selectedPresetId;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`onboarding-preset-${preset.id}`}
                        onClick={() => setSelectedPresetId(preset.id)}
                        className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer space-y-1 ${
                          isSelected
                            ? 'border-[#0D7A53] bg-[#0D7A53]/[0.07] dark:bg-emerald-950/30'
                            : 'border-nous-border bg-nous-surface hover:border-nous-text/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-serif italic text-base text-nous-text leading-tight">
                            {preset.label}
                          </span>
                          {isSelected && (
                            <Check size={14} className="text-[#0D7A53] shrink-0" />
                          )}
                        </div>
                        <div className="font-mono text-[10px] text-nous-subtle tabular-nums">
                          {preset.finish} · {preset.consistencyStrength}% anchor
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="font-sans text-[11.5px] text-nous-subtle leading-relaxed">
                  Custom traits, avoid guardrails, sculpt finish, and permissions stay tucked
                  behind <strong className="font-medium text-nous-text">Refine Likeness</strong>{' '}
                  for whenever you want deeper control.
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-nous-border/60 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
              <button
                type="button"
                data-testid="onboarding-skip-passport-btn"
                onClick={onClose}
                className="font-sans text-xs text-nous-subtle hover:text-nous-text transition-colors cursor-pointer whitespace-nowrap"
              >
                Skip for now
              </button>

              <button
                type="button"
                data-testid="onboarding-continue-to-hook-btn"
                disabled={isSavingPassport || isUploadingPortrait || !portraitDataUrl}
                onClick={() => void handleCompletePassportSetup()}
                className="min-h-[46px] px-6 rounded-xl bg-[#0D7A53] hover:bg-[#0A6242] text-white font-sans text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {isSavingPassport ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Sparkles size={15} />
                )}
                <span>
                  {isSavingPassport
                    ? 'Saving Passport…'
                    : 'Preview My Omni Loop Plate'}
                </span>
                {!isSavingPassport && <ArrowRight size={15} />}
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: THE OMNI LOOP HOOK (1 INTERACTIVE ESSAY PLATE) */}
        {step === 'omni_hook' && (
          <div className="space-y-5" data-testid="onboarding-step-omni-hook">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
              {/* Left: Live Rendered Curated Omni Loop Plate */}
              <div className="md:col-span-5 flex flex-col gap-2.5">
                <div className="relative rounded-2xl overflow-hidden border border-nous-border bg-[#121214] aspect-[3/4]">
                  <img
                    src={
                      !hookShowOriginal && hookGeneratedUrl
                        ? hookGeneratedUrl
                        : curatedBaseImageUrl
                    }
                    alt={curatedHeadline}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                  {isRenderingHook && (
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] flex flex-col items-center justify-center gap-2.5 text-white p-5 text-center">
                      <Loader2 size={24} className="animate-spin text-emerald-400" />
                      <span className="font-sans text-xs font-medium">
                        Rendering Plate 001 with {selectedPreset.label}…
                      </span>
                    </div>
                  )}
                  {hookGeneratedUrl && !isRenderingHook && (
                    <button
                      type="button"
                      onClick={() => setHookShowOriginal((prev) => !prev)}
                      className="absolute bottom-3 left-3 rounded-lg bg-black/75 hover:bg-black/90 text-white px-3 py-1.5 font-sans text-[11px] font-medium border border-white/20 cursor-pointer transition-colors whitespace-nowrap"
                    >
                      {hookShowOriginal ? 'Show Your Collectible' : 'View Base Plate'}
                    </button>
                  )}
                </div>

                {hookGeneratedUrl && !isRenderingHook && (
                  <div className="flex items-center justify-between gap-2 text-[11px] font-sans text-nous-subtle">
                    <span className="inline-flex items-center gap-1 text-[#0D7A53] dark:text-emerald-400 font-medium">
                      <Check size={12} />
                      <span>Collected privately in Passport</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => savedDoll && void renderOmniHookPlate(savedDoll)}
                      className="inline-flex items-center gap-1 hover:text-nous-text cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw size={11} />
                      <span>Re-render</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Right: Editorial Framing + Contextual Save / Republish */}
              <div className="md:col-span-7 flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] text-nous-subtle">
                    <span>The Biofragment Merge</span>
                    <span aria-hidden="true">·</span>
                    <span>Plate 001</span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedPreset.label}</span>
                  </div>
                  <h2
                    id="onboarding-title"
                    style={{ textWrap: 'balance' }}
                    className="font-serif italic text-2xl sm:text-3xl text-nous-text leading-snug"
                  >
                    {curatedHeadline}
                  </h2>
                  <p className="font-sans text-sm text-nous-subtle leading-relaxed">
                    Your Doll Passport redepicted this Omni Loop essay plate from the ground
                    up—lighting, wardrobe, and atmosphere rebuilt around your likeness rather than a
                    pasted face swap.
                  </p>

                  {hookError && (
                    <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs font-sans text-rose-700 dark:text-rose-300 space-y-2">
                      <p>{hookError}</p>
                      <button
                        type="button"
                        onClick={() => savedDoll && void renderOmniHookPlate(savedDoll)}
                        className="font-medium underline underline-offset-4 cursor-pointer"
                      >
                        Retry render
                      </button>
                    </div>
                  )}

                  {issueActionNotice && (
                    <div className="p-3 rounded-xl border border-[#0D7A53]/30 bg-[#0D7A53]/10 text-xs font-sans text-[#0D7A53] dark:text-emerald-300">
                      {issueActionNotice}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      data-testid="onboarding-back-to-setup-btn"
                      onClick={() => setStep('passport_setup')}
                      className="inline-flex items-center gap-1.5 font-sans text-xs text-nous-subtle hover:text-nous-text transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <ArrowLeft size={13} />
                      <span>Change Portrait or Preset</span>
                    </button>
                    <span aria-hidden="true" className="text-nous-border">
                      ·
                    </span>
                    <button
                      type="button"
                      data-testid="onboarding-refine-likeness-btn"
                      onClick={() => setIsRefineEditorOpen(true)}
                      className="inline-flex items-center gap-1.5 font-sans text-xs text-nous-text hover:text-[#0D7A53] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <SlidersHorizontal size={13} />
                      <span>Refine Likeness</span>
                    </button>
                  </div>
                </div>

                {/* Primary Value Moment: Save Plate to Issue / Edit & Republish */}
                <div className="space-y-3 pt-4 border-t border-nous-border/60">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      data-testid="onboarding-save-plate-btn"
                      disabled={isRenderingHook || isSavingToIssue || (!hookGeneratedUrl && canSaveIssue)}
                      onClick={() => void handleSaveOrRepublish('save_plate_to_issue')}
                      className="min-h-[46px] px-4 rounded-xl bg-[#0D7A53] hover:bg-[#0A6242] text-white font-sans text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      {isSavingToIssue ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : savedIssue ? (
                        <Check size={14} />
                      ) : (
                        <Sparkles size={14} />
                      )}
                      <span>
                        {savedIssue ? 'Saved to Issue' : 'Save Plate to Issue'}
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="onboarding-edit-republish-btn"
                      disabled={isRenderingHook || isSavingToIssue || (!hookGeneratedUrl && canSaveIssue)}
                      onClick={() => void handleSaveOrRepublish('edit_republish_plate')}
                      className="min-h-[46px] px-4 rounded-xl border border-nous-text text-nous-text hover:bg-nous-text hover:text-nous-base font-sans text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      <span>Edit &amp; Republish</span>
                      <ExternalLink size={14} />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="font-sans text-[11px] text-nous-subtle">
                      {canSaveIssue
                        ? 'Included with your active membership.'
                        : 'Private collectible is free. Publishing under your handle requires The Corps ($5/mo).'}
                    </span>
                    <button
                      type="button"
                      data-testid="onboarding-finish-private-btn"
                      onClick={onClose}
                      className="font-sans text-xs font-medium text-nous-subtle hover:text-nous-text underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Enter Studio
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Tucked-away full Doll Passport Editor (opened only when user clicks Refine Likeness) */}
      <DollPassportEditorModal
        isOpen={isRefineEditorOpen}
        uid={effectiveUid || 'ghost_user'}
        doll={savedDoll || existingDoll}
        onClose={() => setIsRefineEditorOpen(false)}
        onSaved={(updatedDoll) => {
          setSavedDoll(updatedDoll);
          setExistingDoll(updatedDoll);
          setIsRefineEditorOpen(false);
          autoRenderedKeyRef.current = `${updatedDoll.id}:${updatedDoll.updatedAt}`;
          void renderOmniHookPlate(updatedDoll);
        }}
      />
    </div>
  );
};
