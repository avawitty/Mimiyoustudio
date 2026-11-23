import React, { useEffect, useState } from 'react';
import { Music, Sparkles, ChevronDown, ChevronUp, RefreshCw, X } from 'lucide-react';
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

interface SonicSignatureTailorControlProps {
  userId: string;
  zineId?: string;
  imageBase64?: string;
  onAudioGenerated?: (audioUrl: string) => void;
  onChangeSonicSpec?: (spec: SonicColophonSpec | null) => void;
  compact?: boolean;
  embedded?: boolean;
  onClose?: () => void;
}

export const SonicSignatureTailorControl: React.FC<SonicSignatureTailorControlProps> = ({
  userId,
  zineId,
  imageBase64,
  onAudioGenerated,
  onChangeSonicSpec,
  compact = false,
  embedded = false,
  onClose,
}) => {
  const targetKey = zineId || 'studio_draft';
  const [isOpen, setIsOpen] = useState(embedded);
  const [signature, setSignature] = useState<SonicSignatureConfig>(() => loadSonicSignature(userId));
  const [colophonMode, setColophonMode] = useState<SonicColophonMode>('inherited');
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(
    SONIC_COLOPHON_PRESETS[0].id
  );
  const [activePromptInput, setActivePromptInput] = useState('');
  const userCtx = useOptionalUser();
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [generationNotice, setGenerationNotice] = useState<string | null>(null);
  const [noticeTone, setNoticeTone] = useState<'success' | 'error' | 'auth'>('success');

  useEffect(() => {
    const sig = loadSonicSignature(userId);
    setSignature(sig);
    const storedMode = sig.perZineModes?.[targetKey] || 'inherited';
    setColophonMode(storedMode);
    const overridePrompt =
      (storedMode === 'overridden' && sig.perZineOverrides?.[targetKey]) || sig.defaultStylePrompt;
    setActivePromptInput(overridePrompt);
    setSelectedPresetId(sig.defaultPresetId || SONIC_COLOPHON_PRESETS[0].id);
    const resolved = resolveEditionSonicColophon({
      userId,
      zineId: targetKey,
      modeOverride: storedMode,
    });
    onChangeSonicSpec?.(resolved);
  }, [userId, targetKey]);

  const currentSpec = resolveEditionSonicColophon({
    userId,
    zineId: targetKey,
    modeOverride: colophonMode,
    customPrompt: activePromptInput,
    presetId: selectedPresetId,
  });

  const handleModeChange = (nextMode: SonicColophonMode) => {
    setColophonMode(nextMode);
    const nextSpec = saveEditionSonicPreference({
      userId,
      zineId: targetKey,
      mode: nextMode,
      stylePrompt: nextMode === 'omitted' ? undefined : activePromptInput,
      presetId: selectedPresetId,
    });
    setSignature(loadSonicSignature(userId));
    onChangeSonicSpec?.(nextSpec);
  };

  const handleSelectPreset = (presetId: string) => {
    const preset = SONIC_COLOPHON_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const effectiveMode: SonicColophonMode =
      colophonMode === 'omitted' ? 'overridden' : colophonMode;
    setColophonMode(effectiveMode);
    setSelectedPresetId(preset.id);
    setActivePromptInput(preset.stylePrompt);
    const nextSpec = saveEditionSonicPreference({
      userId,
      zineId: targetKey,
      mode: effectiveMode,
      stylePrompt: preset.stylePrompt,
      presetId: preset.id,
      title: preset.title,
    });
    setSignature(loadSonicSignature(userId));
    onChangeSonicSpec?.(nextSpec);
  };

  const handleSaveSignature = () => {
    const effectiveMode: SonicColophonMode =
      colophonMode === 'omitted' ? 'overridden' : colophonMode;
    setColophonMode(effectiveMode);
    const nextSpec = saveEditionSonicPreference({
      userId,
      zineId: targetKey,
      mode: effectiveMode,
      stylePrompt: activePromptInput,
      presetId: selectedPresetId,
    });
    setSignature(loadSonicSignature(userId));
    onChangeSonicSpec?.(nextSpec);
    setNoticeTone('success');
    setGenerationNotice(
      nextSpec
        ? `Sonic Colophon saved (${nextSpec.registrationCode} · ${nextSpec.title}). No audio generation required.`
        : 'Sonic Colophon omitted for this issue.'
    );
    setTimeout(() => setGenerationNotice(null), 3000);
  };

  const handleGenerateAudio = async () => {
    setIsGenerating(true);
    setGenerationNotice(null);
    setNoticeTone('success');
    try {
      const res = await generateZineSoundtrack({
        userId,
        zineId: targetKey,
        customPrompt: activePromptInput,
        imageBase64,
      });
      const effectiveMode: SonicColophonMode =
        colophonMode === 'omitted' ? 'overridden' : colophonMode;
      setColophonMode(effectiveMode);
      const nextSpec = saveEditionSonicPreference({
        userId,
        zineId: targetKey,
        mode: effectiveMode,
        stylePrompt: activePromptInput,
        presetId: selectedPresetId,
        audioAssetUrl: res.audioDataUrl,
      });
      onChangeSonicSpec?.(nextSpec);
      if (onAudioGenerated) {
        onAudioGenerated(res.audioDataUrl);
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
              Tailor Sound · Sonic Colophon
            </span>
            <span className="font-mono text-[10px] tabular-nums text-nous-subtle block truncate mt-0.5">
              {colophonMode === 'omitted'
                ? 'Omitted for this edition'
                : `${currentSpec?.registrationCode || 'SC-0001'} · ${currentSpec?.title || 'Tape & Travertine'} · ${colophonMode === 'overridden' ? 'Issue Override' : 'Atelier Default'}`}
            </span>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Sonic Colophon panel"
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
                Tailor Sound · Sonic Colophon
              </span>
              <span className="font-mono text-[9.5px] tabular-nums text-nous-subtle block truncate">
                {colophonMode === 'omitted'
                  ? 'Omitted for this edition'
                  : `${currentSpec?.registrationCode || 'SC-0001'} · ${currentSpec?.title || 'Tape & Travertine'} · ${colophonMode === 'overridden' ? 'Issue Override' : 'Atelier Default'}`}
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
          {/* 3-Mode Selector: Inherit Default / Override for Issue / Omit */}
          <div className="space-y-1.5">
            <span className="block font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">
              Edition Colophon Mode
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-nous-surface border border-nous-border">
              {(
                [
                  { id: 'inherited', label: 'Inherit Default' },
                  { id: 'overridden', label: 'Override Issue' },
                  { id: 'omitted', label: 'Omit' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  data-testid={`sonic-mode-${m.id}`}
                  aria-pressed={colophonMode === m.id}
                  onClick={() => handleModeChange(m.id)}
                  className={`px-2.5 py-1.5 rounded-lg font-mono text-[10px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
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
              {/* Curated Sonic Colophon Presets */}
              <div className="space-y-1.5">
                <span className="font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle block">
                  Sonic Colophon Register (Metadata Only — Audio Optional)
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
                    ? 'Issue Sonic Direction'
                    : 'Default Atelier Sonic Direction'}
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

              {!compact &&
                signature.tasteDerivedSuggestions &&
                signature.tasteDerivedSuggestions.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle block">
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
                    Save Colophon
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
                    <span>Generate Soundtrack (Optional)</span>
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
