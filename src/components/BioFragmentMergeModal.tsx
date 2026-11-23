import React, { useState, useRef } from 'react';
import {
  MimiCharacter,
  DollFinish,
  DollClothingTone,
  SimulationIntensity,
  UserProfile,
  LikenessFriendAccessMode,
} from '../types';
import {
  generateBaseDoll,
  generateCodeDoll,
  saveMimiCharacterToCabinet,
  CANONICAL_BASE_DOLL_URL,
  CANONICAL_CODE_DOLL_URL,
} from '../services/characterPipeline';
import {
  DEFAULT_LIKENESS_USAGE_POLICY,
  describeLikenessUsageSummary,
  normalizeLikenessUsagePolicy,
} from '../utils/likenessUsage';
import { useUser } from '../contexts/UserContext';
import { MimiWordmark } from './MimiWordmark';
import {
  Upload,
  Sparkles,
  Check,
  RotateCcw,
  Sliders,
  ShieldCheck,
  X,
  ArrowRight,
  Loader2,
  Lock,
  Layers,
  Eye,
  Camera,
  UserCheck,
} from 'lucide-react';

interface BioFragmentMergeModalProps {
  onClose: () => void;
  onNavigateToCabinet?: () => void;
  onCommitCharacter?: (character: MimiCharacter) => void;
  initialHandle?: string;
}

type MergeStage = 'upload_finish' | 'base_review' | 'scan_reveal';

export const BioFragmentMergeModal: React.FC<BioFragmentMergeModalProps> = ({
  onClose,
  onNavigateToCabinet,
  onCommitCharacter,
  initialHandle,
}) => {
  const { user, profile, updateProfile } = useUser();
  const uid = user?.uid || profile?.uid || 'ghost_user';

  const [stage, setStage] = useState<MergeStage>('upload_finish');
  const [userPhoto, setUserPhoto] = useState<string>('');
  const [photoName, setPhotoName] = useState<string>('');
  const [isUsingFounderPreset, setIsUsingFounderPreset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Style Selections
  const [finish, setFinish] = useState<DollFinish>('porcelain');
  const [clothingTone, setClothingTone] = useState<DollClothingTone>('ivory');
  const [simulationIntensity, setSimulationIntensity] =
    useState<SimulationIntensity>('balanced');

  // Adjustments & Likeness Fine-tuning
  const [isAdjusting, setIsAdjusting] = useState(false);
  const [adjustments, setAdjustments] = useState('');
  const [likenessStrength, setLikenessStrength] = useState(95);

  // Synthesized Images & Honest Provenance
  const [baseDollUrl, setBaseDollUrl] = useState<string>('');
  const [codeDollUrl, setCodeDollUrl] = useState<string>('');
  const [isSynthesizingBase, setIsSynthesizingBase] = useState(false);
  const [isSynthesizingCode, setIsSynthesizingCode] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [synthesisMode, setSynthesisMode] = useState<
    'cloud_ai' | 'local_optical' | 'founder_preset' | null
  >(null);

  // Likeness Usage & Friend Authorization Policy (cabinet dolls never overwrite profile picture)
  const [allowSelfGeneration, setAllowSelfGeneration] = useState(
    DEFAULT_LIKENESS_USAGE_POLICY.allowSelfGeneration
  );
  const [allowPublication, setAllowPublication] = useState(
    DEFAULT_LIKENESS_USAGE_POLICY.allowPublication
  );
  const [friendAccessMode, setFriendAccessMode] = useState<LikenessFriendAccessMode>(
    DEFAULT_LIKENESS_USAGE_POLICY.friendAccessMode
  );

  const activeLikenessPolicy = normalizeLikenessUsagePolicy({
    allowProfileAvatar: false,
    allowSelfGeneration,
    allowPublication,
    friendAccessMode,
  });
  const likenessUsageSummary = describeLikenessUsageSummary(activeLikenessPolicy);

  const effectiveHandle = initialHandle?.trim() || profile?.handle;
  const [characterName, setCharacterName] = useState(
    effectiveHandle ? `Mimi · ${effectiveHandle}` : 'Mimi · Subject 01'
  );

  // Theatrical Scan Table Reveal State
  const [crossfadeValue, setCrossfadeValue] = useState(50); // 0 = base, 100 = code
  const [isScanning, setIsScanning] = useState(false);

  // Quick Preset: Load Sample Reference Portrait
  const handleLoadFounderPreset = () => {
    setUserPhoto(CANONICAL_BASE_DOLL_URL);
    setPhotoName('Sample Reference Portrait');
    setIsUsingFounderPreset(true);
    setStatusMessage('Loaded sample reference portrait.');
  };

  const handleFileUpload = (file: File) => {
    setPhotoName(file.name);
    setIsUsingFounderPreset(false);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUserPhoto(reader.result);
        setBaseDollUrl('');
        setCodeDollUrl('');
        setSynthesisMode(null);
        setStatusMessage(`Portrait "${file.name}" ready for sculpting.`);
      }
    };
    reader.readAsDataURL(file);
  };

  // Stage 1: Synthesize Base Doll
  const handleSynthesizeBase = async () => {
    setIsSynthesizingBase(true);
    setStatusMessage('Preparing articulated porcelain sculpt from your portrait...');
    try {
      const traitAdjustment = isUsingFounderPreset
        ? 'Maintain exact beauty mark on right cheek and brunette bob parting.'
        : "Extract and preserve the subject's unique facial features, bone structure, and hairstyle from the uploaded portrait.";

      const result = await generateBaseDoll({
        photoBase64: userPhoto || CANONICAL_BASE_DOLL_URL,
        finish,
        clothingTone,
        adjustments: `${adjustments} Likeness strength: ${likenessStrength}%. ${traitAdjustment}`,
        isFounderPreset: isUsingFounderPreset,
      });
      setBaseDollUrl(result.imageUrl);
      setSynthesisMode(result.synthesisMode);
      setStage('base_review');
      setStatusMessage(
        result.fallbackNotice ||
          'Base doll sculpted. Confirm likeness fidelity and choose how this specimen may be used.'
      );
    } catch (e: any) {
      setStatusMessage(
        e?.message ||
          'Could not run cloud synthesis; preserved your uploaded portrait as the base reference.'
      );
      if (isUsingFounderPreset) {
        setBaseDollUrl(CANONICAL_BASE_DOLL_URL);
        setSynthesisMode('founder_preset');
      } else {
        setBaseDollUrl(userPhoto);
        setSynthesisMode('local_optical');
      }
      setStage('base_review');
    } finally {
      setIsSynthesizingBase(false);
    }
  };

  // Stage 2: Render Reflective Code-Doll Surface for Cabinet Specimen
  const handleSynthesizeCodeDoll = async () => {
    setIsSynthesizingCode(true);
    setStatusMessage('Aligning scan table and mapping reflective micro-mosaic tiles...');
    try {
      const sourceBase = baseDollUrl || (isUsingFounderPreset ? CANONICAL_BASE_DOLL_URL : userPhoto);
      const result = await generateCodeDoll({
        baseDollBase64: sourceBase,
        intensity: simulationIntensity,
        isFounderPreset: isUsingFounderPreset,
      });
      setCodeDollUrl(result.imageUrl);
      setSynthesisMode(result.synthesisMode);
      setStage('scan_reveal');
      setStatusMessage(result.fallbackNotice || null);
      setIsScanning(true);
      setTimeout(() => setIsScanning(false), 2600);
    } catch (e: any) {
      setStatusMessage(
        e?.message || 'Cloud code-doll pass unavailable; preserved your base reference.'
      );
      if (isUsingFounderPreset) {
        setCodeDollUrl(CANONICAL_CODE_DOLL_URL);
      } else {
        setCodeDollUrl(baseDollUrl || userPhoto);
      }
      setStage('scan_reveal');
    } finally {
      setIsSynthesizingCode(false);
    }
  };

  // Safe image getters that never substitute founder images for custom user uploads
  const resolvedBasePreview =
    baseDollUrl || (isUsingFounderPreset ? CANONICAL_BASE_DOLL_URL : userPhoto);
  const resolvedCodePreview =
    codeDollUrl || (isUsingFounderPreset ? CANONICAL_CODE_DOLL_URL : resolvedBasePreview);

  // Finalize & Persist Likeness Specimen to Cabinet (never overwrites account profile picture)
  const handleCommitCharacter = async (andNavigateCabinet: boolean = false) => {
    const characterId = `char_${Date.now()}`;
    const cleanHandle =
      characterName
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '_')
        .slice(0, 20) || 'mimi_ghost';

    const newChar: MimiCharacter = {
      id: characterId,
      userId: uid,
      displayName: characterName,
      handle: cleanHandle,
      baseImageUrl: resolvedBasePreview,
      codeImageUrl: resolvedCodePreview,
      profileImageUrl: resolvedCodePreview,
      userPhotoUrl: userPhoto || undefined,
      style: {
        finish,
        clothingTone,
        simulationIntensity,
      },
      likenessUsage: {
        ...activeLikenessPolicy,
        allowProfileAvatar: false,
      },
      likenessDescription: isUsingFounderPreset
        ? 'Warm brunette shoulder-length bob with center parting, almond eyes, and right cheek beauty mark.'
        : `Custom subject portrait likeness mapping (${photoName || 'uploaded portrait'}).`,
      tier: 'ghost',
      characterVersion: 2,
      promptVersion:
        synthesisMode === 'local_optical'
          ? 'mimi_v2_local_optical_likeness'
          : 'mimi_v2_doll_cabinet_likeness',
      createdAt: new Date().toISOString(),
    };

    // Save to Doll Cabinet in localStorage / Archive
    saveMimiCharacterToCabinet(newChar, uid);

    // Register sovereign character anchor on profile WITHOUT changing account profile picture
    if (profile) {
      const updatedProfile: UserProfile = {
        ...profile,
        handle: profile.handle || cleanHandle,
        photoURL: profile.photoURL,
        tier: 'ghost',
        mimiCharacter: newChar,
      };
      await updateProfile(updatedProfile);
    }

    onCommitCharacter?.(newChar);

    if (andNavigateCabinet && onNavigateToCabinet) {
      onNavigateToCabinet();
    }
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="bio-merge-modal-title"
      className="fixed inset-0 z-[260] bg-black/80 backdrop-blur-md flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="relative w-full max-w-4xl bg-nous-surface text-nous-text border border-nous-border rounded-2xl p-5 sm:p-8 md:p-10 space-y-6 shadow-2xl my-auto">
        {/* Header Row */}
        <div className="space-y-3 border-b border-nous-border/70 pb-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-sans text-nous-subtle min-w-0">
              <MimiWordmark height={19} title={null} className="text-nous-text shrink-0" />
              <span aria-hidden="true">·</span>
              <span className="font-medium text-nous-text whitespace-nowrap">Doll Suite</span>
              <span aria-hidden="true" className="hidden sm:inline">
                ·
              </span>
              <span className="hidden sm:inline whitespace-nowrap tabular-nums">
                {stage === 'upload_finish'
                  ? '01 / 03 Likeness'
                  : stage === 'base_review'
                  ? '02 / 03 Usage Rights'
                  : '03 / 03 Scan Table'}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Doll Suite"
              className="min-h-[44px] min-w-[44px] -mr-2 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5 text-nous-subtle hover:text-nous-text transition-colors shrink-0 cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          {/* Unboxed Editorial Chapter Trail */}
          <div className="flex items-center gap-2 text-xs font-sans text-nous-subtle overflow-x-auto">
            <span
              className={`whitespace-nowrap ${
                stage === 'upload_finish' ? 'text-nous-text font-semibold' : ''
              }`}
            >
              01. Portrait & Finish
            </span>
            <span aria-hidden="true">/</span>
            <span
              className={`whitespace-nowrap ${
                stage === 'base_review' ? 'text-nous-text font-semibold' : ''
              }`}
            >
              02. Likeness Usage
            </span>
            <span aria-hidden="true">/</span>
            <span
              className={`whitespace-nowrap ${
                stage === 'scan_reveal' ? 'text-nous-text font-semibold' : ''
              }`}
            >
              03. Scan Table
            </span>
          </div>

          <h2
            id="bio-merge-modal-title"
            className="font-serif italic text-2xl sm:text-3xl md:text-4xl text-nous-text text-balance"
          >
            {stage === 'upload_finish' && '01. Likeness Input & Porcelain Sculpt'}
            {stage === 'base_review' && '02. Likeness Anchor & Friend Permissions'}
            {stage === 'scan_reveal' && '03. Scan Table & Cabinet Registration'}
          </h2>
          <p className="font-sans text-sm text-nous-subtle max-w-2xl leading-relaxed">
            {stage === 'upload_finish' &&
              (isUsingFounderPreset
                ? 'Preview the sample reference portrait as an articulated porcelain likeness specimen for Studio and friend-authorized scenes.'
                : 'Register a portrait as a Doll Cabinet likeness anchor for Studio plates and opt-in friend likeness usage. Cabinet dolls stay separate from your profile picture.')}
            {stage === 'base_review' &&
              'Confirm facial fidelity and define likeness permissions for your own Studio scenes and opt-in approved friends.'}
            {stage === 'scan_reveal' &&
              'Compare the base sculpt and micro-mosaic finish, then save this likeness specimen to the Doll Cabinet for Studio and approved friend usage.'}
          </p>
        </div>

        {/* Feedback / Status Notice */}
        {statusMessage && (
          <div
            role="status"
            className="px-4 py-3 rounded-xl bg-nous-panel border border-nous-border text-nous-text font-sans text-xs flex items-start justify-between gap-3 leading-relaxed"
          >
            <span>{statusMessage}</span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              aria-label="Dismiss status message"
              className="text-nous-subtle hover:text-nous-text p-1 shrink-0 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* STAGE 1: UPLOAD PHOTO & SCULPT FINISH */}
        {stage === 'upload_finish' && (
          <div className="grid lg:grid-cols-12 gap-6 sm:gap-8 items-start">
            {/* Left Column: Portrait Upload Area */}
            <div className="lg:col-span-6 space-y-4">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                aria-label="Upload portrait photograph"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileUpload(file);
                }}
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`w-full p-5 sm:p-6 rounded-2xl border border-dashed transition-colors cursor-pointer text-center space-y-4 flex flex-col items-center justify-center min-h-[260px] sm:min-h-[300px] ${
                  userPhoto
                    ? 'border-nous-text bg-nous-panel/50'
                    : 'border-nous-border hover:border-nous-text bg-nous-panel/40'
                }`}
              >
                {userPhoto ? (
                  <div className="space-y-3 w-full">
                    <div className="relative aspect-[3/4] max-w-[210px] mx-auto rounded-xl overflow-hidden border border-nous-border shadow-md">
                      <img
                        src={userPhoto}
                        alt="Uploaded subject portrait"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <span className="block font-sans text-xs font-medium text-nous-text">
                      Replace Portrait Photo
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="w-12 h-12 rounded-xl bg-nous-surface border border-nous-border flex items-center justify-center text-nous-text">
                      <Camera size={20} />
                    </div>
                    <div className="space-y-1">
                      <span className="font-sans text-sm font-medium text-nous-text block">
                        Upload Portrait Photograph
                      </span>
                      <span className="font-serif italic text-xs text-nous-subtle max-w-xs block">
                        Select a clear portrait from your device. Your own likeness is preserved.
                      </span>
                    </div>
                  </>
                )}
              </button>

              {/* Sample Preset Row */}
              <div className="p-3.5 rounded-xl bg-nous-panel border border-nous-border flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="block font-sans text-xs font-medium text-nous-text">
                    Try Sample Specimen
                  </span>
                  <span className="block font-serif italic text-xs text-nous-subtle truncate">
                    Preview the Doll Suite workflow without uploading a photo
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleLoadFounderPreset}
                  className="min-h-[40px] px-3.5 py-2 rounded-lg bg-nous-surface border border-nous-border hover:border-nous-text text-nous-text font-sans text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  Load Sample
                </button>
              </div>
            </div>

            {/* Right Column: Doll Sculpt Customization */}
            <div className="lg:col-span-6 space-y-5">
              {/* Finish Options */}
              <div className="space-y-2">
                <span className="block font-sans text-xs font-medium text-nous-subtle">
                  01. Doll Sculpt Finish
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    {
                      id: 'porcelain',
                      label: 'Porcelain',
                      sub: 'Satin bisque',
                    },
                    {
                      id: 'opalescent',
                      label: 'Opalescent',
                      sub: 'Pearl sheen',
                    },
                    {
                      id: 'resin',
                      label: 'Resin',
                      sub: 'Matte sculpt',
                    },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFinish(opt.id as DollFinish)}
                      className={`min-h-[56px] p-2.5 sm:p-3 rounded-xl border text-left transition-colors cursor-pointer min-w-0 ${
                        finish === opt.id
                          ? 'border-nous-text bg-nous-base text-nous-text font-semibold shadow-2xs'
                          : 'border-nous-border bg-nous-panel text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      <div className="font-sans text-xs font-medium truncate">{opt.label}</div>
                      <div className="font-serif italic text-[11px] opacity-80 truncate">
                        {opt.sub}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Bodice Tone Options */}
              <div className="space-y-2">
                <span className="block font-sans text-xs font-medium text-nous-subtle">
                  02. Atelier Bodice Tone
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    {
                      id: 'ivory',
                      label: 'Ivory',
                      color: '#FAF8F5',
                      sub: 'Warm silk',
                    },
                    {
                      id: 'ballet_blush',
                      label: 'Blush',
                      color: '#F4DCD6',
                      sub: 'Muted rose',
                    },
                    {
                      id: 'taupe',
                      label: 'Taupe',
                      color: '#D8CFC4',
                      sub: 'Travertine',
                    },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setClothingTone(opt.id as DollClothingTone)}
                      className={`min-h-[56px] p-2.5 sm:p-3 rounded-xl border text-left transition-colors flex items-center gap-2 cursor-pointer min-w-0 ${
                        clothingTone === opt.id
                          ? 'border-nous-text bg-nous-base text-nous-text font-semibold shadow-2xs'
                          : 'border-nous-border bg-nous-panel text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: opt.color }}
                      />
                      <div className="min-w-0">
                        <div className="font-sans text-xs font-medium truncate">{opt.label}</div>
                        <div className="font-serif italic text-[11px] opacity-80 truncate">
                          {opt.sub}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Honest Likeness & Compute Disclosure */}
              <div className="p-4 rounded-xl bg-nous-panel border border-nous-border space-y-1.5">
                <span className="block font-sans text-xs font-semibold text-nous-text">
                  Likeness & Privacy Guarantee
                </span>
                <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                  {isUsingFounderPreset
                    ? 'Using the sample specimen to demonstrate Stage 01 porcelain sculpting and Stage 02 micro-mosaic crossfade.'
                    : 'Your uploaded portrait is never replaced with another person’s face. If you have not signed in yet, Mimi applies a private on-device Porcelain & Micro-Mosaic optical pass to your own photo.'}
                </p>
              </div>

              {/* Synthesize Button */}
              <button
                type="button"
                onClick={handleSynthesizeBase}
                disabled={isSynthesizingBase || (!userPhoto && !photoName)}
                className="w-full min-h-[48px] py-3.5 px-5 rounded-xl bg-nous-text text-nous-base hover:opacity-90 transition-opacity font-sans text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                {isSynthesizingBase ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Sculpting Base Reference...</span>
                  </>
                ) : (
                  <>
                    <span>Create Base Sculpt</span>
                    <ArrowRight size={14} />
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* STAGE 2: BASE DOLL REVIEW & BIO FRAGMENT AUTHORING */}
        {stage === 'base_review' && (
          <div className="grid lg:grid-cols-12 gap-6 sm:gap-8 items-start">
            {/* Left Column: Approved Base Doll Preview */}
            <div className="lg:col-span-5 space-y-4">
              <div className="relative aspect-[3/4] rounded-2xl overflow-hidden border border-nous-border bg-nous-panel/50 shadow-md">
                <img
                  src={resolvedBasePreview}
                  alt="Base Doll Reference"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-3 left-3 right-3 p-2.5 rounded-xl bg-white/90 dark:bg-black/85 backdrop-blur-xs border border-nous-border text-xs font-sans flex items-center justify-between gap-2">
                  <span className="font-medium text-nous-text truncate">
                    {synthesisMode === 'local_optical'
                      ? 'Local Optical Pass'
                      : synthesisMode === 'founder_preset'
                      ? 'Sample Sculpt'
                      : 'Studio AI Sculpt'}
                  </span>
                  <span className="text-nous-subtle capitalize shrink-0">
                    {finish} · {clothingTone.replace('_', ' ')}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setIsAdjusting((prev) => !prev)}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-nous-border bg-nous-panel hover:border-nous-text font-sans text-xs font-medium flex items-center gap-1.5 text-nous-text transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Sliders size={13} />
                  <span>{isAdjusting ? 'Hide Adjustments' : 'Adjust Details'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setStage('upload_finish')}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-nous-border bg-nous-panel hover:border-nous-text font-sans text-xs font-medium flex items-center gap-1.5 text-nous-subtle hover:text-nous-text transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw size={13} />
                  <span>Change Photo</span>
                </button>
              </div>

              {/* Adjust Doll Panel */}
              {isAdjusting && (
                <div className="p-4 rounded-xl bg-nous-panel border border-nous-border space-y-3 font-sans text-xs">
                  <div className="flex items-center justify-between tabular-nums">
                    <span className="text-nous-subtle">Likeness Retention</span>
                    <span className="font-semibold text-nous-text">{likenessStrength}%</span>
                  </div>
                  <input
                    type="range"
                    min="70"
                    max="100"
                    aria-label="Likeness retention percentage"
                    value={likenessStrength}
                    onChange={(e) => setLikenessStrength(Number(e.target.value))}
                    className="w-full accent-nous-text"
                  />
                  <input
                    type="text"
                    value={adjustments}
                    onChange={(e) => setAdjustments(e.target.value)}
                    placeholder="Refinement note (e.g. softer lighting, warmer highlights)..."
                    className="w-full px-3 py-2 rounded-lg bg-nous-base border border-nous-border font-serif italic text-xs text-nous-text"
                  />
                  <button
                    type="button"
                    onClick={handleSynthesizeBase}
                    disabled={isSynthesizingBase}
                    className="w-full min-h-[40px] py-2 rounded-lg bg-nous-text text-nous-base font-sans text-xs font-medium cursor-pointer whitespace-nowrap"
                  >
                    Re-render Base Sculpt
                  </button>
                </div>
              )}
            </div>

            {/* Right Column: Likeness Usage Rights & Surface Intensity */}
            <div className="lg:col-span-7 space-y-5">
              {/* Specimen Identity */}
              <div className="space-y-2">
                <label
                  htmlFor="doll-character-name"
                  className="block font-sans text-xs font-medium text-nous-subtle"
                >
                  Specimen Display Name
                </label>
                <input
                  id="doll-character-name"
                  type="text"
                  value={characterName}
                  onChange={(e) => setCharacterName(e.target.value)}
                  placeholder="e.g. Mimi · Margaux"
                  className="w-full px-4 py-2.5 rounded-xl bg-nous-panel border border-nous-border font-serif italic text-lg text-nous-text focus:outline-none focus:border-nous-text"
                />
              </div>

              {/* Likeness Usage Rights */}
              <div
                data-testid="doll-likeness-usage-controls"
                className="space-y-3 p-4 rounded-2xl bg-nous-panel border border-nous-border"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-sans text-xs font-semibold text-nous-text flex items-center gap-1.5">
                    <ShieldCheck size={14} className="text-[#109E6C] shrink-0" />
                    <span>Doll Cabinet Likeness Usage</span>
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#0D7A53]">
                    CONSENT LEDGER
                  </span>
                </div>

                <label className="flex items-start gap-3 p-2.5 rounded-xl bg-nous-surface border border-nous-border cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowSelfGeneration}
                    onChange={(e) => setAllowSelfGeneration(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-nous-text shrink-0"
                  />
                  <div className="min-w-0">
                    <span className="block font-sans text-xs font-medium text-nous-text">
                      Self Studio &amp; Zine Likeness
                    </span>
                    <span className="block font-sans text-[11px] text-nous-subtle leading-snug">
                      Reference this specimen via <code className="font-mono text-[10px]">*tag</code> in your own Studio plates and zines.
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-3 p-2.5 rounded-xl bg-nous-surface border border-nous-border cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowPublication}
                    onChange={(e) => setAllowPublication(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-nous-text shrink-0"
                  />
                  <div className="min-w-0">
                    <span className="block font-sans text-xs font-medium text-nous-text">
                      Include in Published Zines & PNG Exports
                    </span>
                    <span className="block font-sans text-[11px] text-nous-subtle leading-snug">
                      Permit plates containing this likeness to appear in your exported issues.
                    </span>
                  </div>
                </label>

                {/* Friend / Clique Likeness Authorization Scope */}
                <div className="pt-1 space-y-2">
                  <span className="block font-sans text-xs font-medium text-nous-subtle">
                    Friend Likeness Authorization
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="likeness-access-private-btn"
                      onClick={() => setFriendAccessMode('private_only')}
                      className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        friendAccessMode === 'private_only'
                          ? 'border-nous-text bg-nous-base text-nous-text font-semibold'
                          : 'border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      <div className="font-sans text-xs flex items-center gap-1.5">
                        <Lock size={12} className="shrink-0" />
                        <span>Private Only</span>
                      </div>
                      <div className="font-serif italic text-[11px] opacity-80 mt-0.5">
                        Only you may use this likeness
                      </div>
                    </button>

                    <button
                      type="button"
                      data-testid="likeness-access-friends-btn"
                      onClick={() => setFriendAccessMode('approved_friends')}
                      className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        friendAccessMode === 'approved_friends'
                          ? 'border-[#109E6C] bg-[#109E6C]/10 text-nous-text font-semibold'
                          : 'border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      <div className="font-sans text-xs flex items-center gap-1.5">
                        <UserCheck size={12} className="text-[#109E6C] shrink-0" />
                        <span>Approved Friends</span>
                      </div>
                      <div className="font-serif italic text-[11px] opacity-80 mt-0.5">
                        Opt-in for mutual friend add
                      </div>
                    </button>
                  </div>
                </div>
              </div>

              {/* Code Simulation Intensity */}
              <div className="space-y-2">
                <span className="block font-sans text-xs font-medium text-nous-subtle">
                  Micro-Mosaic Intensity
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    {
                      id: 'subtle',
                      label: 'Subtle',
                      desc: 'Soft shimmer',
                    },
                    {
                      id: 'balanced',
                      label: 'Balanced',
                      desc: 'Faceted tiles',
                    },
                    {
                      id: 'intense',
                      label: 'Intense',
                      desc: 'Deep chamber',
                    },
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setSimulationIntensity(mode.id as SimulationIntensity)}
                      className={`min-h-[56px] p-2.5 sm:p-3 rounded-xl border text-left transition-colors cursor-pointer min-w-0 ${
                        simulationIntensity === mode.id
                          ? 'border-nous-text bg-nous-base text-nous-text font-semibold shadow-2xs'
                          : 'border-nous-border bg-nous-panel text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      <div className="font-sans text-xs font-medium truncate">{mode.label}</div>
                      <div className="font-serif italic text-[11px] opacity-80 truncate">
                        {mode.desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Action Button */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleSynthesizeCodeDoll}
                  disabled={isSynthesizingCode}
                  className="w-full min-h-[48px] py-3.5 px-5 rounded-xl bg-nous-text text-nous-base hover:opacity-90 transition-opacity font-sans text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  {isSynthesizingCode ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>Rendering Micro-Mosaic Pass...</span>
                    </>
                  ) : (
                    <>
                      <span>Continue to Scan Table</span>
                      <ArrowRight size={14} />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STAGE 3: SCAN TABLE REVEAL */}
        {stage === 'scan_reveal' && (
          <div className="space-y-6">
            {/* The Scan Table Display Unit */}
            <div className="relative aspect-[4/5] sm:aspect-[16/10] max-w-2xl mx-auto rounded-2xl overflow-hidden border border-nous-border bg-[#090C0B] shadow-xl flex items-center justify-center">
              {/* Clean Top Metadata Overlay */}
              <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2 text-[11px] font-sans text-white/90 bg-black/60 backdrop-blur-xs px-3 py-1.5 rounded-lg border border-white/15">
                <span className="truncate">
                  {synthesisMode === 'local_optical'
                    ? 'Optical Scan Table (Local Portrait Pass)'
                    : 'Scan Table Preview'}
                </span>
                <span className="tabular-nums shrink-0">{crossfadeValue}% Mosaic</span>
              </div>

              {/* Base Doll Layer */}
              <img
                src={resolvedBasePreview}
                alt="Base Doll Layer"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
                style={{ opacity: 1 - crossfadeValue / 100 }}
              />

              {/* Code Doll Layer */}
              <img
                src={resolvedCodePreview}
                alt="Micro-Mosaic Layer"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
                style={{ opacity: crossfadeValue / 100 }}
              />

              {/* Subtle Optical Scan Line during initial reveal */}
              {isScanning && (
                <div className="absolute inset-x-0 top-1/2 h-px bg-gradient-to-r from-transparent via-white/80 to-transparent z-10" />
              )}

              {/* Bottom Caption Scrim */}
              <div className="absolute bottom-3 left-3 right-3 z-20 p-3 rounded-xl bg-black/80 backdrop-blur-md border border-white/15 text-white flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-serif italic text-sm text-white truncate">
                    {characterName}
                  </div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-emerald-300/90 truncate">
                    {likenessUsageSummary}
                  </p>
                </div>
              </div>
            </div>

            {/* Interactive Crossfade Slider */}
            <div className="max-w-xl mx-auto space-y-2">
              <div className="flex items-center justify-between font-sans text-xs text-nous-subtle">
                <span className={crossfadeValue < 50 ? 'text-nous-text font-semibold' : ''}>
                  Base Sculpt
                </span>
                <span>Crossfade</span>
                <span className={crossfadeValue >= 50 ? 'text-nous-text font-semibold' : ''}>
                  Micro-Mosaic
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                aria-label="Crossfade between base sculpt and micro-mosaic finish"
                value={crossfadeValue}
                onChange={(e) => setCrossfadeValue(Number(e.target.value))}
                className="w-full accent-nous-text cursor-ew-resize"
              />
            </div>

            {/* Likeness Cabinet Notice */}
            <div className="max-w-xl mx-auto p-4 rounded-xl bg-nous-panel border border-nous-border flex items-center gap-3">
              <ShieldCheck size={16} className="text-[#109E6C] shrink-0" />
              <div className="min-w-0">
                <span className="block font-sans text-xs font-semibold text-nous-text">
                  Saved strictly as a Doll Cabinet likeness specimen
                </span>
                <span className="font-sans text-[11px] text-nous-subtle block">
                  Available via *tag in Studio and for approved friend likeness usage — your account profile picture remains unchanged.
                </span>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-2">
              {onNavigateToCabinet && (
                <button
                  type="button"
                  onClick={() => handleCommitCharacter(true)}
                  className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl border border-nous-border bg-nous-surface hover:border-nous-text text-nous-text font-sans text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Layers size={14} />
                  <span>Save &amp; Open Doll Cabinet</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => handleCommitCharacter(false)}
                className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-nous-text text-nous-base hover:opacity-90 font-sans text-xs font-semibold flex items-center justify-center gap-2 transition-opacity cursor-pointer whitespace-nowrap"
              >
                <UserCheck size={14} />
                <span>Save Likeness Specimen</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
