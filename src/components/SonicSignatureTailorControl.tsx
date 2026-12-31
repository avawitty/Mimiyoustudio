import React, { useEffect, useRef, useState } from 'react';
import { Music, Sparkles, ChevronDown, ChevronUp, RefreshCw, X, Upload, Trash2, Share2, Download } from 'lucide-react';
import {
  SonicColophonMode,
  SonicColophonSpec,
  SonicSignatureConfig,
} from '../types/sonicSignature';
import {
  SONIC_COLOPHON_PRESETS,
  loadSonicSignature,
  saveSonicSignature,
  resolveEditionSonicColophon,
  saveEditionSonicPreference,
  generateZineSoundtrack,
} from '../services/sonicSignatureService';
import { useOptionalUser } from '../contexts/UserContext';
import {
  downloadAudioAsset,
  extractAudioFileFromDataTransfer,
  ingestDroppedAudioFile,
  resolvePlayableAudioUrl,
  resolveShareableAudioUrl,
} from '../utils/audioAssetIntake';

interface SonicSignatureTailorControlProps {
  userId: string;
  zineId?: string;
  imageBase64?: string;
  queryPremise?: string;
  onAudioGenerated?: (
    audioUrl: string,
    meta?: { trackTitle?: string; sourceType?: 'lyria' | 'uploaded_mp3'; playbackUrl?: string }
  ) => void;
  onChangeSonicSpec?: (spec: SonicColophonSpec | null) => void;
  compact?: boolean;
  embedded?: boolean;
  onClose?: () => void;
}

export const SonicSignatureTailorControl: React.FC<SonicSignatureTailorControlProps> = ({
  userId,
  zineId,
  imageBase64,
  queryPremise,
  onAudioGenerated,
  onChangeSonicSpec,
  compact = false,
  embedded = false,
  onClose,
}) => {
  const targetKey = zineId || 'studio_draft';
  const [isOpen, setIsOpen] = useState(embedded);
  const [signature, setSignature] = useState<SonicSignatureConfig>(() => loadSonicSignature(userId));
  const [colophonMode, setColophonMode] = useState<SonicColophonMode>('query_curated');
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(
    SONIC_COLOPHON_PRESETS[0].id
  );
  const [activePromptInput, setActivePromptInput] = useState('');
  const [preCompositionNotes, setPreCompositionNotes] = useState('');
  const userCtx = useOptionalUser();
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isUploadingMp3, setIsUploadingMp3] = useState(false);
  const [isDraggingAudio, setIsDraggingAudio] = useState(false);
  const [attachedAudioUrl, setAttachedAudioUrl] = useState<string | null>(null);
  const [attachedPlaybackUrl, setAttachedPlaybackUrl] = useState<string | null>(null);
  const [attachedTrackTitle, setAttachedTrackTitle] = useState<string | undefined>(undefined);
  const [attachedSourceType, setAttachedSourceType] = useState<'lyria' | 'uploaded_mp3' | undefined>(
    undefined
  );
  const mp3InputRef = useRef<HTMLInputElement | null>(null);
  const [generationNotice, setGenerationNotice] = useState<string | null>(null);
  const [noticeTone, setNoticeTone] = useState<'success' | 'error' | 'auth'>('success');

  const syncFromStore = () => {
    const sig = loadSonicSignature(userId);
    setSignature(sig);
    const storedMode = sig.perZineModes?.[targetKey] || 'query_curated';
    setColophonMode(storedMode);
    const overridePrompt =
      (storedMode === 'overridden' && sig.perZineOverrides?.[targetKey]) || sig.defaultStylePrompt;
    setActivePromptInput(overridePrompt);
    setPreCompositionNotes(sig.perZineNotes?.[targetKey] || '');
    setSelectedPresetId(sig.defaultPresetId || SONIC_COLOPHON_PRESETS[0].id);
    const resolved = resolveEditionSonicColophon({
      userId,
      zineId: targetKey,
      modeOverride: storedMode,
      preCompositionNotes: sig.perZineNotes?.[targetKey] || '',
    });
    setAttachedAudioUrl(resolved?.audioAssetUrl || null);
    setAttachedTrackTitle(resolved?.audioTrackTitle);
    setAttachedSourceType(resolved?.audioSourceType);
    onChangeSonicSpec?.(resolved);
  };

  useEffect(() => {
    syncFromStore();
    const handleExternalUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<SonicSignatureConfig>).detail;
      if (detail && detail.userId !== userId) return;
      const sig = detail || loadSonicSignature(userId);
      setSignature(sig);
      const spec = sig.perZineSpecs?.[targetKey];
      const refUrl = spec?.audioAssetUrl || sig.audioAssetReferences?.[targetKey] || null;
      setAttachedAudioUrl(refUrl);
      setAttachedTrackTitle(spec?.audioTrackTitle);
      setAttachedSourceType(spec?.audioSourceType);
    };
    window.addEventListener('mimi:sonic-signature-updated', handleExternalUpdate);
    return () => {
      window.removeEventListener('mimi:sonic-signature-updated', handleExternalUpdate);
    };
  }, [userId, targetKey]);

  useEffect(() => {
    let cancelled = false;
    if (!attachedAudioUrl) {
      setAttachedPlaybackUrl(null);
      return;
    }
    void resolvePlayableAudioUrl(attachedAudioUrl).then((resolved) => {
      if (!cancelled) setAttachedPlaybackUrl(resolved);
    });
    return () => {
      cancelled = true;
    };
  }, [attachedAudioUrl]);

  const currentSpec = resolveEditionSonicColophon({
    userId,
    zineId: targetKey,
    modeOverride: colophonMode,
    customPrompt: colophonMode === 'query_curated' ? '' : activePromptInput,
    preCompositionNotes,
    presetId: colophonMode === 'query_curated' ? null : selectedPresetId,
  });

  const handleModeChange = (nextMode: SonicColophonMode) => {
    setColophonMode(nextMode);
    const nextSpec = saveEditionSonicPreference({
      userId,
      zineId: targetKey,
      mode: nextMode,
      stylePrompt:
        nextMode === 'omitted' || nextMode === 'query_curated' ? undefined : activePromptInput,
      preCompositionNotes: nextMode === 'omitted' ? undefined : preCompositionNotes,
      presetId: nextMode === 'query_curated' ? null : selectedPresetId,
    });
    setSignature(loadSonicSignature(userId));
    onChangeSonicSpec?.(nextSpec);
  };

  const handleNotesChange = (nextNotes: string) => {
    setPreCompositionNotes(nextNotes);
    if (colophonMode !== 'omitted') {
      const nextSpec = saveEditionSonicPreference({
        userId,
        zineId: targetKey,
        mode: colophonMode,
        stylePrompt: colophonMode === 'query_curated' ? undefined : activePromptInput,
        preCompositionNotes: nextNotes,
        presetId: colophonMode === 'query_curated' ? null : selectedPresetId,
      });
      onChangeSonicSpec?.(nextSpec);
    }
  };

  const handleSelectPreset = (presetId: string) => {
    const preset = SONIC_COLOPHON_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const effectiveMode: SonicColophonMode =
      colophonMode === 'omitted' || colophonMode === 'query_curated' ? 'overridden' : colophonMode;
    setColophonMode(effectiveMode);
    setSelectedPresetId(preset.id);
    setActivePromptInput(preset.stylePrompt);
    const nextSpec = saveEditionSonicPreference({
      userId,
      zineId: targetKey,
      mode: effectiveMode,
      stylePrompt: preset.stylePrompt,
      preCompositionNotes,
      presetId: preset.id,
      title: preset.title,
    });
    setSignature(loadSonicSignature(userId));
    onChangeSonicSpec?.(nextSpec);
  };

  const handleSaveSignature = () => {
    const effectiveMode: SonicColophonMode =
      colophonMode === 'omitted' ? 'query_curated' : colophonMode;
    setColophonMode(effectiveMode);
    const nextSpec = saveEditionSonicPreference({
      userId,
      zineId: targetKey,
      mode: effectiveMode,
      stylePrompt: effectiveMode === 'query_curated' ? undefined : activePromptInput,
      preCompositionNotes,
      presetId: effectiveMode === 'query_curated' ? null : selectedPresetId,
    });
    setSignature(loadSonicSignature(userId));
    onChangeSonicSpec?.(nextSpec);
    setNoticeTone('success');
    setGenerationNotice(
      nextSpec
        ? `Sonic direction saved (${nextSpec.registrationCode} · ${nextSpec.title}). Ready for zine formulation.`
        : 'Sonic Colophon omitted for this issue.'
    );
    setTimeout(() => setGenerationNotice(null), 3000);
  };

  const handleGenerateAudio = async () => {
    setIsGenerating(true);
    setGenerationNotice(null);
    setNoticeTone('success');
    try {
      const effectiveMode: SonicColophonMode =
        colophonMode === 'omitted' ? 'query_curated' : colophonMode;
      const res = await generateZineSoundtrack({
        userId,
        zineId: targetKey,
        customPrompt: effectiveMode === 'query_curated' ? undefined : activePromptInput,
        preCompositionNotes,
        queryPremise,
        imageBase64,
      });
      setColophonMode(effectiveMode);
      const nextSpec = saveEditionSonicPreference({
        userId,
        zineId: targetKey,
        mode: effectiveMode,
        stylePrompt: effectiveMode === 'query_curated' ? undefined : activePromptInput,
        preCompositionNotes,
        presetId: effectiveMode === 'query_curated' ? null : selectedPresetId,
        audioAssetUrl: res.audioDataUrl,
        audioTrackTitle: undefined,
        audioSourceType: 'lyria',
      });
      setAttachedAudioUrl(res.audioDataUrl);
      setAttachedPlaybackUrl(res.audioDataUrl);
      setAttachedTrackTitle(undefined);
      setAttachedSourceType('lyria');
      onChangeSonicSpec?.(nextSpec);
      if (onAudioGenerated) {
        onAudioGenerated(res.audioDataUrl, {
          sourceType: 'lyria',
          playbackUrl: res.audioDataUrl,
        });
      }
      setNoticeTone('success');
      setGenerationNotice('Soundtrack attached to Sonic Colophon (manual playback only).');
      setTimeout(() => setGenerationNotice(null), 3500);
    } catch (err: any) {
      const rawMsg = String(err?.message || 'Failed to generate soundtrack.');
      const isAuthErr =
        err?.code === 'AUTH_REQUIRED' ||
        /firebase id token|sign in with google|unauthenticated/i.test(rawMsg);
      setNoticeTone(isAuthErr ? 'auth' : 'error');
      setGenerationNotice(
        isAuthErr
          ? 'Sign in with Google to generate an optional AI soundtrack.'
          : rawMsg
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAttachAudioFile = async (file: File) => {
    setIsUploadingMp3(true);
    setGenerationNotice(null);
    try {
      const effectiveUid = userCtx?.user?.uid || userId;
      const asset = await ingestDroppedAudioFile({ file, userId: effectiveUid });
      const effectiveMode: SonicColophonMode =
        colophonMode === 'omitted' ? 'overridden' : colophonMode;
      setColophonMode(effectiveMode);
      const nextSpec = saveEditionSonicPreference({
        userId,
        zineId: targetKey,
        mode: effectiveMode,
        stylePrompt: effectiveMode === 'query_curated' ? undefined : activePromptInput,
        preCompositionNotes,
        presetId: effectiveMode === 'query_curated' ? null : selectedPresetId,
        audioAssetUrl: asset.audioUrl,
        audioTrackTitle: asset.trackTitle,
        audioSourceType: 'uploaded_mp3',
      });
      setAttachedAudioUrl(asset.audioUrl);
      setAttachedPlaybackUrl(asset.playbackUrl);
      setAttachedTrackTitle(asset.trackTitle);
      setAttachedSourceType('uploaded_mp3');
      setSignature(loadSonicSignature(userId));
      onChangeSonicSpec?.(nextSpec);
      onAudioGenerated?.(asset.audioUrl, {
        trackTitle: asset.trackTitle,
        sourceType: 'uploaded_mp3',
        playbackUrl: asset.playbackUrl,
      });
      setNoticeTone('success');
      setGenerationNotice(
        `Saved "${asset.trackTitle}" in Sonic Direction — attached to this issue and replaces the Lyria jingle.`
      );
      setTimeout(() => setGenerationNotice(null), 4500);
    } catch (err: any) {
      setNoticeTone('error');
      setGenerationNotice(err?.message || 'Could not load audio file.');
    } finally {
      setIsUploadingMp3(false);
    }
  };

  const handleShareAttachedAudio = async () => {
    if (!attachedAudioUrl) return;
    const effectiveUid = userCtx?.user?.uid || userId;
    const shareTitle = attachedTrackTitle || currentSpec?.title || 'Soundtrack';
    const shareUrl = await resolveShareableAudioUrl({
      audioUrl: attachedAudioUrl,
      userId: effectiveUid,
      filename: shareTitle,
    });
    if (shareUrl) {
      if (shareUrl !== attachedAudioUrl) {
        const nextSpec = saveEditionSonicPreference({
          userId,
          zineId: targetKey,
          mode: colophonMode === 'omitted' ? 'overridden' : colophonMode,
          stylePrompt: colophonMode === 'query_curated' ? undefined : activePromptInput,
          preCompositionNotes,
          presetId: colophonMode === 'query_curated' ? null : selectedPresetId,
          audioAssetUrl: shareUrl,
          audioTrackTitle: attachedTrackTitle,
          audioSourceType: attachedSourceType || 'lyria',
        });
        setAttachedAudioUrl(shareUrl);
        setAttachedPlaybackUrl(shareUrl);
        onChangeSonicSpec?.(nextSpec);
      }
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          await navigator.share({ title: shareTitle, url: shareUrl });
          return;
        } catch {
          // Fall back to clipboard copy
        }
      }
      try {
        await navigator.clipboard.writeText(shareUrl);
        setNoticeTone('success');
        setGenerationNotice(`Copied shareable link for "${shareTitle}".`);
        setTimeout(() => setGenerationNotice(null), 3500);
        return;
      } catch {
        setNoticeTone('error');
        setGenerationNotice('Could not copy audio link automatically.');
        return;
      }
    }
    const downloaded = await downloadAudioAsset(attachedAudioUrl, shareTitle);
    setNoticeTone(downloaded ? 'success' : 'error');
    setGenerationNotice(
      downloaded
        ? `Downloaded "${shareTitle}". Sign in to create a shareable link.`
        : 'Could not share audio while offline.'
    );
    setTimeout(() => setGenerationNotice(null), 4000);
  };

  const handleDownloadAttachedAudio = async () => {
    if (!attachedAudioUrl) return;
    await downloadAudioAsset(attachedAudioUrl, attachedTrackTitle || currentSpec?.title || 'soundtrack');
  };

  const handleClearAttachedAudio = () => {
    const effectiveMode: SonicColophonMode =
      colophonMode === 'omitted' ? 'query_curated' : colophonMode;
    const nextSpec = saveEditionSonicPreference({
      userId,
      zineId: targetKey,
      mode: effectiveMode,
      stylePrompt: effectiveMode === 'query_curated' ? undefined : activePromptInput,
      preCompositionNotes,
      presetId: effectiveMode === 'query_curated' ? null : selectedPresetId,
      audioAssetUrl: null,
      audioTrackTitle: '',
      audioSourceType: 'lyria',
    });
    setAttachedAudioUrl(null);
    setAttachedPlaybackUrl(null);
    setAttachedTrackTitle(undefined);
    setAttachedSourceType(undefined);
    setSignature(loadSonicSignature(userId));
    onChangeSonicSpec?.(nextSpec);
  };

  const handleSignInAndGenerateAudio = async () => {
    if (!userCtx) return;
    setIsSigningIn(true);
    try {
      await userCtx.login();
      setGenerationNotice(null);
      await handleGenerateAudio();
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code === 'auth/popup-blocked' || code === 'auth/unauthorized-domain') {
        setNoticeTone('error');
        setGenerationNotice('Popup blocked in preview. Allow popups or sign in from Account.');
      } else if (code !== 'auth/popup-closed-by-user') {
        setNoticeTone('error');
        setGenerationNotice(err?.message || 'Sign-in could not complete.');
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const expanded = embedded ? true : isOpen;
  const modeSummaryLabel =
    colophonMode === 'omitted'
      ? 'Omitted for this edition'
      : colophonMode === 'query_curated'
      ? `${currentSpec?.registrationCode || 'SC-AUTO'} · Unique to Query${
          preCompositionNotes.trim() ? ' · Pre-Composition Notes Set' : ''
        }`
      : `${currentSpec?.registrationCode || 'SC-0001'} · ${
          currentSpec?.title || 'Tape & Travertine'
        } · ${colophonMode === 'overridden' ? 'Custom Score' : 'Atelier Default'}`;

  return (
    <div
      className={
        embedded
          ? 'space-y-3'
          : 'rounded-2xl border border-nous-border bg-nous-base/60 dark:bg-stone-900/60 p-4 space-y-3 transition-all'
      }
    >
      {embedded ? (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="font-serif italic text-base text-nous-text font-medium block">
              Lyria · Sonic Direction
            </span>
            <span className="font-mono text-[10px] tabular-nums text-nous-subtle block truncate mt-0.5">
              {modeSummaryLabel}
            </span>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Lyria Sonic Direction panel"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-nous-subtle hover:text-nous-text hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer shrink-0"
            >
              <X size={15} />
            </button>
          )}
        </div>
      ) : (
        <button
          type="button"
          aria-expanded={isOpen}
          data-testid="tailor-sound-toggle"
          onClick={() => setIsOpen(!isOpen)}
          className="w-full flex items-center justify-between cursor-pointer text-left"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-xl bg-[#109E6C]/15 text-[#109E6C] flex items-center justify-center shrink-0">
              <Music size={14} />
            </div>
            <div className="min-w-0">
              <span className="font-serif italic text-base text-nous-text font-medium block">
                Lyria · Sonic Direction
              </span>
              <span className="font-mono text-[9.5px] tabular-nums text-nous-subtle block truncate">
                {modeSummaryLabel}
              </span>
            </div>
          </div>

          <span className="text-nous-subtle hover:text-nous-text p-1 shrink-0">
            {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </span>
        </button>
      )}

      {expanded && (
        <div className="space-y-3.5 pt-2.5 border-t border-nous-border/70 animate-in fade-in duration-150">
          {/* 4-Mode Selector: Unique to Query / Atelier Default / Custom Score / Omit */}
          <div className="space-y-1.5">
            <span className="block font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">
              Composition Approach
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl bg-nous-surface border border-nous-border">
              {(
                [
                  { id: 'query_curated', label: 'Unique to Query' },
                  { id: 'inherited', label: 'Atelier Default' },
                  { id: 'overridden', label: 'Custom Score' },
                  { id: 'omitted', label: 'Omit' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  data-testid={`sonic-mode-${m.id}`}
                  aria-pressed={colophonMode === m.id}
                  onClick={() => handleModeChange(m.id)}
                  className={`px-2 py-1.5 rounded-lg font-mono text-[10px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    colophonMode === m.id
                      ? 'bg-nous-text text-nous-base font-semibold'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {colophonMode !== 'omitted' && (
            <>
              {/* Upfront Pre-Composition Notes / Directives — available in all active modes */}
              <div className="space-y-1.5">
                <label
                  htmlFor="sonic-precomposition-notes"
                  className="block font-mono text-[9.5px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 font-semibold"
                >
                  Pre-Composition Directives / Notes (Optional)
                </label>
                <textarea
                  id="sonic-precomposition-notes"
                  data-testid="sonic-precomposition-notes"
                  rows={2}
                  value={preCompositionNotes}
                  onChange={(e) => handleNotesChange(e.target.value)}
                  placeholder="Optional notes before zine formulation (e.g. 'sparse bowed cello, damp rain room tone, no drums, unhurried twilight pacing')..."
                  className="w-full rounded-xl bg-nous-surface border border-[#109E6C]/35 p-3 font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
                <p className="font-sans text-[11px] text-nous-subtle leading-relaxed">
                  {colophonMode === 'query_curated'
                    ? 'Lyria will curate a unique composition derived directly from your Studio query—unconstrained by a fixed preset—incorporating any notes here upfront.'
                    : 'Notes refine the selected Sonic Colophon before the edition soundtrack is formulated, reducing unnecessary Lyria regenerations.'}
                </p>
              </div>

              {/* Optional Presets & Custom Register (when not strictly query-curated, or as quick starting points) */}
              {colophonMode !== 'query_curated' && (
                <>
                  <div className="space-y-1.5">
                    <span className="font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle block">
                      Sonic Colophon Register (Optional Presets)
                    </span>
                    <div className="grid sm:grid-cols-3 gap-1.5">
                      {SONIC_COLOPHON_PRESETS.map((preset) => {
                        const active = selectedPresetId === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            data-testid={`sonic-preset-${preset.code}`}
                            onClick={() => handleSelectPreset(preset.id)}
                            className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                              active
                                ? 'border-[#109E6C] bg-[#109E6C]/10'
                                : 'border-nous-border bg-nous-surface hover:border-nous-text/40'
                            }`}
                          >
                            <div className="font-mono text-[9px] tabular-nums text-[#0D7A53] font-semibold">
                              {preset.code} · {preset.bpm} BPM
                            </div>
                            <div className="font-serif italic text-sm text-nous-text truncate">
                              {preset.title}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="sonic-colophon-prompt"
                      className="block font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle"
                    >
                      {colophonMode === 'overridden'
                        ? 'Custom Score Breakdown'
                        : 'Atelier Default Score Breakdown'}
                    </label>
                    <textarea
                      id="sonic-colophon-prompt"
                      rows={2}
                      value={activePromptInput}
                      onChange={(e) => setActivePromptInput(e.target.value)}
                      placeholder="Describe sonic texture, instruments, and tempo..."
                      className="w-full rounded-xl bg-nous-surface border border-nous-border p-3 font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                    />
                  </div>
                </>
              )}

              {!compact &&
                colophonMode !== 'query_curated' &&
                signature.tasteDerivedSuggestions &&
                signature.tasteDerivedSuggestions.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle block">
                      Taste Profile Suggestions
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {signature.tasteDerivedSuggestions.map((sug, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setActivePromptInput(sug)}
                          className="px-2.5 py-1 rounded-lg border border-nous-border bg-nous-surface hover:border-[#109E6C] font-sans text-[11px] text-nous-text transition-colors cursor-pointer text-left"
                        >
                          {sug}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

              {/* Custom MP3 Dropzone — replaces Lyria jingle and plays on the monograph audio bar */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDraggingAudio(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDraggingAudio(false);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDraggingAudio(false);
                  const dropped = extractAudioFileFromDataTransfer(e.dataTransfer);
                  if (dropped) {
                    void handleAttachAudioFile(dropped);
                  } else if (e.dataTransfer.files?.length) {
                    setNoticeTone('error');
                    setGenerationNotice('Drop an MP3 or audio file (.mp3, .wav, .m4a, .ogg).');
                  }
                }}
                className={`rounded-xl border border-dashed p-3 transition-colors space-y-2 ${
                  isDraggingAudio
                    ? 'border-[#109E6C] bg-[#109E6C]/10'
                    : 'border-nous-border bg-nous-surface/80'
                }`}
              >
                <input
                  ref={mp3InputRef}
                  type="file"
                  accept="audio/*,.mp3,.wav,.m4a,.ogg,.aac"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleAttachAudioFile(file);
                    e.target.value = '';
                  }}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono text-[9.5px] uppercase tracking-wider text-nous-text font-semibold block">
                      {attachedSourceType === 'uploaded_mp3' && attachedTrackTitle
                        ? `Custom MP3 Active · ${attachedTrackTitle}`
                        : attachedAudioUrl
                        ? `Lyria Jingle Ready · ${currentSpec?.title || 'Score'}`
                        : 'Drop MP3 to Replace Lyria Jingle'}
                    </span>
                    <span className="font-sans text-[11px] text-nous-subtle block">
                      {isDraggingAudio
                        ? 'Release to attach track to this monograph'
                        : 'Attached to this issue & shareable with the zine (.mp3, .wav, .m4a)'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isUploadingMp3}
                      onClick={() => mp3InputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg border border-nous-border bg-nous-base hover:border-[#109E6C] font-mono text-[10px] uppercase tracking-wider text-nous-text flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {isUploadingMp3 ? (
                        <RefreshCw size={11} className="animate-spin" />
                      ) : (
                        <Upload size={11} />
                      )}
                      <span>{attachedAudioUrl ? 'Replace MP3' : 'Upload MP3'}</span>
                    </button>
                    {attachedAudioUrl && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleShareAttachedAudio()}
                          title="Copy shareable audio link"
                          className="p-1.5 rounded-lg border border-nous-border text-nous-subtle hover:text-[#109E6C] hover:border-[#109E6C] transition-colors cursor-pointer"
                        >
                          <Share2 size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDownloadAttachedAudio()}
                          title="Download audio file"
                          className="p-1.5 rounded-lg border border-nous-border text-nous-subtle hover:text-nous-text hover:border-nous-text/50 transition-colors cursor-pointer"
                        >
                          <Download size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={handleClearAttachedAudio}
                          title="Remove custom track"
                          className="p-1.5 rounded-lg border border-nous-border text-nous-subtle hover:text-red-600 hover:border-red-300 transition-colors cursor-pointer"
                        >
                          <Trash2 size={12} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {attachedPlaybackUrl && (
                  <audio
                    src={attachedPlaybackUrl}
                    controls
                    preload="metadata"
                    className="w-full h-8"
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <label className="flex items-center gap-1.5 font-mono text-[10px] text-nous-subtle cursor-pointer">
                  <input
                    type="checkbox"
                    checked={signature.sharingPermissions.allowRefraction}
                    onChange={(e) => {
                      const next = {
                        ...signature,
                        sharingPermissions: {
                          ...signature.sharingPermissions,
                          allowRefraction: e.target.checked,
                        },
                      };
                      saveSonicSignature(next);
                      setSignature(next);
                    }}
                    className="accent-[#109E6C]"
                  />
                  <span>Allow recipient refraction</span>
                </label>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="save-sonic-colophon-btn"
                    onClick={handleSaveSignature}
                    className="px-3.5 py-1.5 rounded-xl bg-nous-text text-nous-base font-mono text-[10px] font-semibold uppercase tracking-wider transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Save Direction
                  </button>
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={handleGenerateAudio}
                    className="px-3.5 py-1.5 rounded-xl border border-nous-border bg-nous-surface hover:border-[#109E6C] font-mono text-[10px] uppercase tracking-wider text-nous-text transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {isGenerating ? (
                      <RefreshCw size={12} className="animate-spin" />
                    ) : (
                      <Sparkles size={12} />
                    )}
                    <span>Preview Soundtrack (Optional)</span>
                  </button>
                </div>
              </div>
            </>
          )}

          {generationNotice && (
            <div
              role={noticeTone === 'success' ? 'status' : 'alert'}
              className={`p-2.5 rounded-xl border font-mono text-xs flex flex-wrap items-center justify-between gap-2 ${
                noticeTone === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-500/10 border-amber-500/35 text-amber-800 dark:text-amber-300'
              }`}
            >
              <span>{generationNotice}</span>
              {noticeTone === 'auth' && userCtx && (
                <button
                  type="button"
                  disabled={isSigningIn}
                  onClick={handleSignInAndGenerateAudio}
                  className="px-3 py-1 rounded-full bg-nous-text text-nous-base font-mono text-[10px] uppercase tracking-wider hover:opacity-90 disabled:opacity-50 cursor-pointer shrink-0"
                >
                  {isSigningIn ? 'Signing In…' : 'Sign in with Google'}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
