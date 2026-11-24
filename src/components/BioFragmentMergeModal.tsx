import React, { useMemo, useRef, useState } from 'react';
import {
  LikenessFriendAccessMode,
  MimiCharacter,
  UserProfile,
} from '../types';
import {
  CANONICAL_BASE_DOLL_URL,
  compressLikenessImageDataUrl,
  generateBaseDoll,
  saveMimiCharacterToCabinetWithResult,
} from '../services/characterPipeline';
import {
  DEFAULT_LIKENESS_USAGE_POLICY,
  describeLikenessUsageSummary,
  normalizeLikenessUsagePolicy,
} from '../utils/likenessUsage';
import { formatStarTag } from '../utils/starTagLedger';
import { useUser } from '../contexts/UserContext';
import { MimiWordmark } from './MimiWordmark';
import {
  ArrowRight,
  Camera,
  Check,
  Copy,
  Layers,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Upload,
  Users,
  X,
} from 'lucide-react';

interface BioFragmentMergeModalProps {
  onClose: () => void;
  onNavigateToCabinet?: () => void;
  onCommitCharacter?: (character: MimiCharacter) => void;
  initialHandle?: string;
}

export const BioFragmentMergeModal: React.FC<BioFragmentMergeModalProps> = ({
  onClose,
  onNavigateToCabinet,
  onCommitCharacter,
  initialHandle,
}) => {
  const { user, profile, updateProfile } = useUser();
  const uid = user?.uid || profile?.uid || 'ghost_user';
  const existingChar = profile?.mimiCharacter || null;

  const effectiveHandle = initialHandle?.trim() || profile?.handle || '';

  // Confirmed Likeness Image state (uploaded photo is immediately confirmable; stylized render is optional)
  const [uploadedPhoto, setUploadedPhoto] = useState<string>(
    existingChar?.userPhotoUrl || existingChar?.profileImageUrl || ''
  );
  const [stylizedPhoto, setStylizedPhoto] = useState<string>(
    existingChar?.profileImageUrl && existingChar?.profileImageUrl !== existingChar?.userPhotoUrl
      ? existingChar.profileImageUrl
      : ''
  );
  const [selectedSource, setSelectedSource] = useState<'uploaded' | 'stylized'>(
    existingChar?.profileImageUrl && existingChar?.profileImageUrl !== existingChar?.userPhotoUrl
      ? 'stylized'
      : 'uploaded'
  );
  const [photoName, setPhotoName] = useState<string>('');
  const [isUsingSample, setIsUsingSample] = useState(false);
  const [isGeneratingStylized, setIsGeneratingStylized] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [copiedTag, setCopiedTag] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    tone: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Character Identity & Reference Notes
  const [characterName, setCharacterName] = useState<string>(
    existingChar?.displayName || (effectiveHandle ? `Mimi · ${effectiveHandle}` : 'My Likeness')
  );
  const [likenessNotes, setLikenessNotes] = useState<string>(
    existingChar?.likenessDescription || ''
  );

  // Sharing & Usage Permissions
  const initialPolicy = normalizeLikenessUsagePolicy(
    existingChar?.likenessUsage || DEFAULT_LIKENESS_USAGE_POLICY
  );
  const [allowSelfGeneration, setAllowSelfGeneration] = useState<boolean>(
    initialPolicy.allowSelfGeneration
  );
  const [allowPublication, setAllowPublication] = useState<boolean>(
    initialPolicy.allowPublication
  );
  const [friendAccessMode, setFriendAccessMode] = useState<LikenessFriendAccessMode>(
    initialPolicy.friendAccessMode
  );
  const [friendHandlesInput, setFriendHandlesInput] = useState<string>(
    (initialPolicy.authorizedFriendHandles || []).map((h) => `@${h}`).join(', ')
  );

  const parsedFriendHandles = useMemo(
    () =>
      friendHandlesInput
        .split(/[,\s]+/)
        .map((h) => h.trim().replace(/^@+/, '').toLowerCase())
        .filter(Boolean),
    [friendHandlesInput]
  );

  const activeLikenessPolicy = useMemo(
    () =>
      normalizeLikenessUsagePolicy({
        allowProfileAvatar: false,
        allowSelfGeneration,
        allowPublication,
        friendAccessMode,
        authorizedFriendHandles:
          friendAccessMode === 'approved_friends' ? parsedFriendHandles : [],
      }),
    [allowSelfGeneration, allowPublication, friendAccessMode, parsedFriendHandles]
  );

  const likenessUsageSummary = describeLikenessUsageSummary(activeLikenessPolicy);

  const cleanHandle = useMemo(
    () =>
      characterName
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 24) || 'my_likeness',
    [characterName]
  );

  const previewStarTag = useMemo(() => formatStarTag(cleanHandle), [cleanHandle]);

  const confirmedPortraitUrl =
    selectedSource === 'stylized' && stylizedPhoto ? stylizedPhoto : uploadedPhoto;

  const handleFileUpload = (file: File) => {
    setPhotoName(file.name);
    setIsUsingSample(false);
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        const compressed = await compressLikenessImageDataUrl(reader.result, 900, 0.82);
        setUploadedPhoto(compressed);
        setStylizedPhoto('');
        setSelectedSource('uploaded');
        setStatusMessage({
          tone: 'info',
          text: `Portrait "${file.name}" loaded and ready to confirm for your Doll Cabinet.`,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleLoadSample = () => {
    setUploadedPhoto(CANONICAL_BASE_DOLL_URL);
    setStylizedPhoto('');
    setSelectedSource('uploaded');
    setPhotoName('Sample Likeness Portrait');
    setIsUsingSample(true);
    setStatusMessage({
      tone: 'info',
      text: 'Loaded sample reference portrait.',
    });
  };

  const handleOptionalStylize = async () => {
    if (!uploadedPhoto) return;
    setIsGeneratingStylized(true);
    setStatusMessage({
      tone: 'info',
      text: 'Generating an optional stylized doll reference from your photo...',
    });
    try {
      const result = await generateBaseDoll({
        photoBase64: uploadedPhoto,
        finish: 'porcelain',
        clothingTone: 'ivory',
        adjustments: likenessNotes.trim()
          ? `Preserve exact subject likeness and features. Notes: ${likenessNotes.trim()}`
          : 'Preserve exact subject facial features, bone structure, and hairstyle cleanly.',
        isFounderPreset: isUsingSample,
      });
      const compressed = await compressLikenessImageDataUrl(result.imageUrl, 900, 0.82);
      setStylizedPhoto(compressed);
      setSelectedSource('stylized');
      setStatusMessage({
        tone: 'success',
        text:
          result.fallbackNotice ||
          'Stylized doll render ready. Toggle between your uploaded photo and the render below.',
      });
    } catch (err: any) {
      setStatusMessage({
        tone: 'error',
        text:
          err?.message ||
          'Could not generate a stylized render right now—your uploaded photo remains ready to confirm.',
      });
    } finally {
      setIsGeneratingStylized(false);
    }
  };

  const handleCopyTag = () => {
    try {
      navigator.clipboard.writeText(previewStarTag);
      setCopiedTag(true);
      setTimeout(() => setCopiedTag(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleConfirmAndSave = async (openCabinetAfter: boolean) => {
    if (!confirmedPortraitUrl) {
      setStatusMessage({
        tone: 'error',
        text: 'Upload or select a likeness portrait first before saving to the Doll Cabinet.',
      });
      return;
    }

    setIsSaving(true);
    setStatusMessage(null);

    try {
      const compactPrimary = await compressLikenessImageDataUrl(confirmedPortraitUrl, 900, 0.82);
      const compactAlternate =
        uploadedPhoto && uploadedPhoto !== confirmedPortraitUrl
          ? await compressLikenessImageDataUrl(uploadedPhoto, 900, 0.8)
          : undefined;

      const characterId = existingChar?.id || `doll_${Date.now()}`;
      const newChar: MimiCharacter = {
        id: characterId,
        userId: uid,
        displayName: characterName.trim() || 'My Likeness',
        handle: cleanHandle,
        baseImageUrl: compactAlternate || compactPrimary,
        codeImageUrl: compactPrimary,
        profileImageUrl: compactPrimary,
        userPhotoUrl: compactAlternate,
        style: {
          finish: 'porcelain',
          clothingTone: 'ivory',
          simulationIntensity: 'subtle',
        },
        likenessUsage: {
          ...activeLikenessPolicy,
          allowProfileAvatar: false,
        },
        likenessDescription:
          likenessNotes.trim() ||
          (isUsingSample
            ? 'Sample reference portrait likeness.'
            : `Confirmed character likeness reference (${photoName || 'uploaded portrait'}).`),
        tier: 'ghost',
        characterVersion: 3,
        promptVersion: 'mimi_v3_confirmed_doll_likeness',
        createdAt: existingChar?.createdAt || new Date().toISOString(),
      };

      // Persist directly to Doll Cabinet with verified storage feedback
      const { writeResult } = saveMimiCharacterToCabinetWithResult(newChar, uid);

      if (!writeResult.ok) {
        setStatusMessage({
          tone: 'error',
          text: `Could not save to Doll Cabinet (${writeResult.error?.reason || 'storage_full'}). Try a smaller image or clear unused archive items.`,
        });
        setIsSaving(false);
        return;
      }

      // Sync to UserProfile (never overwriting account profile photoURL)
      if (profile) {
        const updatedProfile: UserProfile = {
          ...profile,
          handle: profile.handle || cleanHandle,
          photoURL: profile.photoURL,
          mimiCharacter: newChar,
        };
        await updateProfile(updatedProfile).catch(() => {
          // Local Doll Cabinet save already succeeded
        });
      }

      onCommitCharacter?.(newChar);

      if (openCabinetAfter && onNavigateToCabinet) {
        onNavigateToCabinet();
      }
      onClose();
    } catch (err: any) {
      setStatusMessage({
        tone: 'error',
        text: err?.message || 'Could not save likeness to the Doll Cabinet. Please try again.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="doll-suite-modal-title"
      className="fixed inset-0 z-[260] bg-black/75 backdrop-blur-md flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="relative w-full max-w-4xl bg-nous-surface text-nous-text border border-nous-border rounded-3xl p-6 sm:p-8 md:p-10 space-y-7 shadow-2xl my-auto">
        {/* Clean Editorial Header */}
        <div className="space-y-2.5 border-b border-nous-border/70 pb-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2 text-xs font-sans text-nous-subtle min-w-0">
              <MimiWordmark height={18} title={null} className="text-nous-text shrink-0" />
              <span aria-hidden="true">·</span>
              <span className="font-medium text-nous-text">Doll Suite</span>
              <span aria-hidden="true">·</span>
              <span>Shareable Character Likeness</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Doll Suite"
              className="min-h-[40px] min-w-[40px] -mr-1 rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5 text-nous-subtle hover:text-nous-text transition-colors shrink-0 cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          <h2
            id="doll-suite-modal-title"
            className="font-serif italic text-3xl sm:text-4xl text-nous-text text-balance leading-tight"
          >
            Confirm Your Shareable Doll Likeness
          </h2>

          <p className="font-sans text-sm text-nous-subtle max-w-2xl leading-relaxed">
            Save one confirmed likeness portrait to your Doll Cabinet. Reference it with{' '}
            <code className="font-mono text-xs text-[#0D7A53] dark:text-[#109E6C]">
              {previewStarTag}
            </code>{' '}
            to keep your character consistent in your own zines and image generations—or share
            access so approved friends can include your likeness in theirs.
          </p>
        </div>

        {/* Status / Validation Notice */}
        {statusMessage && (
          <div
            role="status"
            className={`px-4 py-3 rounded-2xl border font-sans text-xs flex items-start justify-between gap-3 leading-relaxed ${
              statusMessage.tone === 'error'
                ? 'bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-300'
                : statusMessage.tone === 'success'
                ? 'bg-[#109E6C]/10 border-[#109E6C]/35 text-[#0D7A53] dark:text-[#109E6C]'
                : 'bg-nous-base border-nous-border text-nous-text'
            }`}
          >
            <span>{statusMessage.text}</span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              aria-label="Dismiss message"
              className="text-nous-subtle hover:text-nous-text p-0.5 shrink-0 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Main Two-Column Layout */}
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Confirmed Likeness Portrait */}
          <div className="lg:col-span-5 space-y-4">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              aria-label="Upload likeness portrait"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileUpload(file);
                e.target.value = '';
              }}
            />

            {/* Portrait Frame */}
            <div className="relative aspect-[3/4] w-full rounded-2xl overflow-hidden border border-nous-border bg-nous-base flex flex-col items-center justify-center">
              {confirmedPortraitUrl ? (
                <>
                  <img
                    src={confirmedPortraitUrl}
                    alt={characterName || 'Confirmed doll likeness'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-3 left-3 right-3 px-3.5 py-2.5 rounded-xl bg-black/75 backdrop-blur-xs text-white flex items-center justify-between gap-2 text-xs">
                    <span className="font-sans font-medium truncate">
                      {selectedSource === 'stylized' && stylizedPhoto
                        ? 'Stylized Doll Reference'
                        : 'Confirmed Likeness Photo'}
                    </span>
                    <span className="font-mono text-[10px] text-emerald-300 shrink-0">
                      {previewStarTag}
                    </span>
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full h-full p-6 flex flex-col items-center justify-center text-center gap-3 hover:bg-nous-panel/50 transition-colors cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-2xl bg-nous-surface border border-nous-border flex items-center justify-center text-nous-text">
                    <Camera size={20} />
                  </div>
                  <div className="space-y-1">
                    <span className="block font-sans text-sm font-medium text-nous-text">
                      Upload Likeness Photo
                    </span>
                    <span className="block font-sans text-xs text-nous-subtle max-w-[220px] leading-relaxed">
                      Choose a clear, well-lit portrait to use as your character reference in zines
                      and image generations.
                    </span>
                  </div>
                </button>
              )}
            </div>

            {/* Toggle between Uploaded Photo & Optional Stylized Render when both exist */}
            {uploadedPhoto && stylizedPhoto && (
              <div className="grid grid-cols-2 p-1 rounded-xl bg-nous-base border border-nous-border gap-1">
                <button
                  type="button"
                  onClick={() => setSelectedSource('uploaded')}
                  className={`py-2 px-3 rounded-lg font-sans text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    selectedSource === 'uploaded'
                      ? 'bg-nous-surface text-nous-text shadow-2xs border border-nous-border'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  Uploaded Photo
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedSource('stylized')}
                  className={`py-2 px-3 rounded-lg font-sans text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    selectedSource === 'stylized'
                      ? 'bg-nous-surface text-nous-text shadow-2xs border border-nous-border'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  Stylized Render
                </button>
              </div>
            )}

            {/* Clean Image Utility Row */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl border border-nous-border bg-nous-base hover:border-nous-text font-sans text-xs font-medium text-nous-text inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Upload size={13} />
                <span>{uploadedPhoto ? 'Replace Photo' : 'Upload Photo'}</span>
              </button>

              {!uploadedPhoto ? (
                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl border border-nous-border bg-nous-surface hover:border-nous-text font-sans text-xs font-medium text-nous-subtle hover:text-nous-text transition-colors cursor-pointer whitespace-nowrap"
                >
                  Try Sample
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleOptionalStylize}
                  disabled={isGeneratingStylized}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl border border-nous-border bg-nous-surface hover:border-nous-text font-sans text-xs font-medium text-nous-subtle hover:text-nous-text inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  {isGeneratingStylized ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Sparkles size={13} />
                  )}
                  <span>{stylizedPhoto ? 'Re-stylize' : 'Optional Doll Render'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Right Column: Identity, Reference Notes & Sharing Controls */}
          <div className="lg:col-span-7 space-y-6">
            {/* 01. Character Name & Studio Tag */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="doll-character-name"
                  className="font-sans text-xs font-medium text-nous-text"
                >
                  01. Likeness Name
                </label>
                <button
                  type="button"
                  onClick={handleCopyTag}
                  className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#0D7A53] dark:text-[#109E6C] hover:underline cursor-pointer"
                >
                  <span>Studio tag: {previewStarTag}</span>
                  {copiedTag ? <Check size={12} /> : <Copy size={12} />}
                </button>
              </div>
              <input
                id="doll-character-name"
                type="text"
                value={characterName}
                onChange={(e) => setCharacterName(e.target.value)}
                placeholder="e.g. Ava · Editorial Muse"
                className="w-full px-4 py-2.5 rounded-xl bg-nous-base border border-nous-border font-serif italic text-lg text-nous-text focus:outline-none focus:border-[#109E6C] transition-colors"
              />
            </div>

            {/* 02. Character Reference Notes */}
            <div className="space-y-2">
              <label
                htmlFor="doll-likeness-notes"
                className="block font-sans text-xs font-medium text-nous-text"
              >
                02. Visual Traits to Preserve (Optional)
              </label>
              <textarea
                id="doll-likeness-notes"
                rows={2}
                value={likenessNotes}
                onChange={(e) => setLikenessNotes(e.target.value)}
                placeholder="e.g. Dark bob haircut, warm olive undertone, small gold hoops, minimalist black tailoring..."
                className="w-full px-4 py-2.5 rounded-xl bg-nous-base border border-nous-border font-sans text-xs text-nous-text placeholder:text-nous-subtle focus:outline-none focus:border-[#109E6C] leading-relaxed transition-colors"
              />
            </div>

            {/* 03. Zine & Sharing Permissions */}
            <div
              data-testid="doll-likeness-usage-controls"
              className="space-y-4 pt-5 border-t border-nous-border/70"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-sans text-xs font-semibold text-nous-text inline-flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-[#109E6C] shrink-0" />
                  <span>03. Zine &amp; Sharing Permissions</span>
                </span>
                <span className="font-mono text-[10px] text-nous-subtle">
                  {likenessUsageSummary}
                </span>
              </div>

              <div className="space-y-2.5">
                <label className="flex items-start gap-3 py-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowSelfGeneration}
                    onChange={(e) => setAllowSelfGeneration(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#109E6C] shrink-0"
                  />
                  <div className="min-w-0">
                    <span className="block font-sans text-xs font-medium text-nous-text">
                      Use in my zines &amp; image generations
                    </span>
                    <span className="block font-sans text-xs text-nous-subtle">
                      Type <code className="font-mono text-[11px]">{previewStarTag}</code> in
                      Studio to cast this likeness as a character reference.
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-3 py-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowPublication}
                    onChange={(e) => setAllowPublication(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#109E6C] shrink-0"
                  />
                  <div className="min-w-0">
                    <span className="block font-sans text-xs font-medium text-nous-text">
                      Allow in published &amp; exported zines
                    </span>
                    <span className="block font-sans text-xs text-nous-subtle">
                      Permit scenes containing this likeness to appear in shared zine issues and
                      exports.
                    </span>
                  </div>
                </label>
              </div>

              {/* Friend Sharing Choice */}
              <div className="space-y-2.5 pt-2">
                <span className="block font-sans text-xs font-medium text-nous-text">
                  Allow others to use your likeness
                </span>

                <div className="grid sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    data-testid="likeness-access-private-btn"
                    onClick={() => setFriendAccessMode('private_only')}
                    className={`p-3.5 rounded-2xl border text-left transition-colors cursor-pointer ${
                      friendAccessMode === 'private_only'
                        ? 'border-nous-text bg-nous-base text-nous-text'
                        : 'border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    <div className="font-sans text-xs font-semibold flex items-center gap-1.5">
                      <Lock size={13} className="shrink-0" />
                      <span>Private Only</span>
                    </div>
                    <p className="font-sans text-xs text-nous-subtle mt-1 leading-relaxed">
                      Only you can include this likeness in your zines and image gens.
                    </p>
                  </button>

                  <button
                    type="button"
                    data-testid="likeness-access-friends-btn"
                    onClick={() => setFriendAccessMode('approved_friends')}
                    className={`p-3.5 rounded-2xl border text-left transition-colors cursor-pointer ${
                      friendAccessMode === 'approved_friends'
                        ? 'border-[#109E6C] bg-[#109E6C]/10 text-nous-text'
                        : 'border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    <div className="font-sans text-xs font-semibold flex items-center gap-1.5">
                      <Users size={13} className="text-[#109E6C] shrink-0" />
                      <span>Share with Approved Friends</span>
                    </div>
                    <p className="font-sans text-xs text-nous-subtle mt-1 leading-relaxed">
                      Friends you approve can cast your likeness in their zines and image gens.
                    </p>
                  </button>
                </div>

                {friendAccessMode === 'approved_friends' && (
                  <div className="pt-1 space-y-1.5">
                    <label
                      htmlFor="doll-authorized-friends"
                      className="block font-sans text-xs text-nous-subtle"
                    >
                      Limit to specific friend handles (optional — leave blank for all mutual
                      friends)
                    </label>
                    <input
                      id="doll-authorized-friends"
                      type="text"
                      value={friendHandlesInput}
                      onChange={(e) => setFriendHandlesInput(e.target.value)}
                      placeholder="e.g. @claire, @marco"
                      className="w-full px-3.5 py-2 rounded-xl bg-nous-base border border-nous-border font-mono text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Footer Save Actions */}
            <div className="pt-5 border-t border-nous-border/70 space-y-3">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
                {onNavigateToCabinet && (
                  <button
                    type="button"
                    onClick={() => handleConfirmAndSave(true)}
                    disabled={isSaving || !confirmedPortraitUrl}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl border border-nous-border bg-nous-base hover:border-nous-text text-nous-text font-sans text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap"
                  >
                    <Layers size={14} />
                    <span>Save &amp; Open Doll Cabinet</span>
                  </button>
                )}

                <button
                  type="button"
                  data-testid="confirm-save-doll-btn"
                  onClick={() => handleConfirmAndSave(false)}
                  disabled={isSaving || !confirmedPortraitUrl}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  {isSaving ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Saving to Doll Cabinet...</span>
                    </>
                  ) : (
                    <>
                      <span>Confirm &amp; Save to Doll Cabinet</span>
                      <ArrowRight size={14} />
                    </>
                  )}
                </button>
              </div>

              <p className="font-sans text-xs text-nous-subtle text-right">
                Saves directly to your Doll Cabinet. Your account profile photo remains unchanged.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
