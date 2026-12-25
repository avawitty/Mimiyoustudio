import React, { useEffect, useRef } from 'react';
import { Activity, Check, ChevronDown, Link2, RotateCcw, Waves } from 'lucide-react';
import {
  AUDIO_AESTHETIC_PRESETS,
  resolveAestheticPreset,
  type AudioAestheticPresetId,
  type VisualizerMotionMode,
} from '../utils/audioAesthetics';

interface ReadAloudPresetPopoverProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
  aestheticPreset: AudioAestheticPresetId;
  onSelectAesthetic: (id: AudioAestheticPresetId) => void;
  motionMode: VisualizerMotionMode;
  onChangeMotionMode: (mode: VisualizerMotionMode) => void;
  linkVoiceToAesthetic: boolean;
  onToggleLinkVoice: () => void;
  /** Optional alignment when rendered inside a centered dock pill vs left-anchored pill. */
  align?: 'left' | 'center';
}

export const ReadAloudPresetPopover: React.FC<ReadAloudPresetPopoverProps> = ({
  isOpen,
  onToggleOpen,
  onClose,
  aestheticPreset,
  onSelectAesthetic,
  motionMode,
  onChangeMotionMode,
  linkVoiceToAesthetic,
  onToggleLinkVoice,
  align = 'left',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const activeAesthetic = resolveAestheticPreset(aestheticPreset);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handlePointerOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handlePointerOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen, onClose]);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        id="audio-aesthetic-preset-select"
        data-testid="audio-aesthetic-preset-select"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={`Audio aesthetic style: ${activeAesthetic.label}`}
        title={`${activeAesthetic.label} — ${activeAesthetic.mood}`}
        onClick={onToggleOpen}
        className={`h-9 shrink-0 rounded-full inline-flex items-center gap-1.5 px-2.5 border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/45 focus-visible:ring-offset-1 focus-visible:ring-offset-[#141413] ${
          isOpen
            ? 'border-white/35 bg-white/18 text-white'
            : 'border-white/15 bg-white/8 hover:bg-white/15 text-white/90'
        }`}
      >
        <span
          aria-hidden="true"
          className={`w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-white/25 ${activeAesthetic.swatchClass}`}
        />
        <span
          aria-hidden="true"
          className="hidden sm:inline font-mono text-[9px] uppercase tracking-[0.1em] whitespace-nowrap"
        >
          {activeAesthetic.shortLabel}
        </span>
        <ChevronDown
          size={11}
          aria-hidden="true"
          className={`text-white/65 shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          data-testid="audio-aesthetic-preset-menu"
          className={`read-aloud-preset-popover absolute bottom-full mb-2.5 z-40 w-[min(284px,calc(100vw-2rem))] rounded-2xl bg-[#141413]/96 dark:bg-zinc-900/96 text-[#F9F8F6] backdrop-blur-xl border border-white/15 shadow-2xl p-1.5 space-y-1.5 ${
            align === 'center' ? 'left-1/2 -translate-x-1/2' : 'left-0'
          }`}
        >
          <div className="px-2 pt-1 pb-1.5 flex items-center justify-between gap-2 border-b border-white/10">
            <span className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-white/55">
              Audio Aesthetic Style
            </span>
            <button
              type="button"
              data-testid="audio-aesthetic-reset-btn"
              disabled={aestheticPreset === 'emerald_amber'}
              onClick={() => onSelectAesthetic('emerald_amber')}
              title={
                aestheticPreset === 'emerald_amber'
                  ? 'Already using default Emerald · Amber style'
                  : 'Reset to default Emerald · Amber style'
              }
              aria-label="Reset aesthetic style to default Emerald and Amber"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-white/15 bg-white/6 hover:bg-emerald-500/20 hover:border-emerald-300/40 text-white/80 hover:text-emerald-100 font-mono text-[8px] uppercase tracking-[0.1em] transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70"
            >
              <RotateCcw size={9} aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>

          <div
            role="listbox"
            aria-label="Audio aesthetic style presets"
            className="space-y-0.5"
          >
            {AUDIO_AESTHETIC_PRESETS.map((preset, idx) => {
              const isSelected = preset.id === aestheticPreset;
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  data-testid={`audio-aesthetic-option-${preset.id}`}
                  title={`${preset.label} — ${preset.mood} (${preset.originBadges.join(' · ')})`}
                  style={{ '--item-delay': `${40 + idx * 28}ms` } as React.CSSProperties}
                  onClick={() => onSelectAesthetic(preset.id)}
                  className={`group read-aloud-preset-item w-full px-2.5 py-2 rounded-xl text-left flex items-start gap-2.5 transition-colors cursor-pointer border ${
                    isSelected
                      ? 'bg-white/12 border-white/20 text-white'
                      : 'bg-transparent border-transparent hover:bg-white/8 text-white/85 hover:text-white'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    data-testid={`audio-aesthetic-palette-${preset.id}`}
                    className="mt-1 inline-flex items-center shrink-0 -space-x-1.5 transition-[gap,margin] duration-200"
                  >
                    {preset.paletteSwatches.map((dotClass, dotIdx) => (
                      <span
                        key={dotClass}
                        className={`w-3 h-3 rounded-full ring-1 ring-[#141413] shadow-[0_1px_3px_rgba(0,0,0,0.45)] transition-transform duration-200 ${dotClass} ${
                          dotIdx === 0
                            ? 'group-hover:-translate-x-0.5 group-hover:scale-105'
                            : dotIdx === 1
                            ? 'group-hover:scale-110'
                            : 'group-hover:translate-x-0.5 group-hover:scale-105'
                        } ${isSelected ? 'ring-white/35' : ''}`}
                      />
                    ))}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-mono text-[9.5px] uppercase tracking-[0.1em] leading-snug">
                      {preset.label}
                    </div>
                    <div className="text-[10.5px] leading-snug text-white/55">
                      {preset.mood}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1">
                      {preset.originBadges.map((badge) => (
                        <span
                          key={badge}
                          data-testid={`audio-aesthetic-badge-${preset.id}`}
                          className={`inline-flex items-center px-1.5 py-[2px] rounded-[5px] border font-mono text-[7.5px] uppercase tracking-[0.11em] leading-none shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_2px_rgba(0,0,0,0.35)] ${preset.badgeClass}`}
                        >
                          {badge}
                        </span>
                      ))}
                    </div>
                  </div>
                  {isSelected && (
                    <Check size={12} aria-hidden="true" className="mt-1 text-white/85 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Reactivity & Voice-Pairing Controls */}
          <div className="pt-1.5 border-t border-white/10 px-1 flex items-center justify-between gap-1.5">
            <button
              type="button"
              data-testid="audio-motion-mode-toggle"
              aria-pressed={motionMode === 'live'}
              title={
                motionMode === 'live'
                  ? 'Live audio-reactive visualizer (falls back to ambient when needed). Click for ambient motion.'
                  : 'Calm ambient CSS motion. Click for live audio reactivity.'
              }
              onClick={() => onChangeMotionMode(motionMode === 'live' ? 'ambient' : 'live')}
              className={`h-7 px-2 rounded-full border font-mono text-[8px] uppercase tracking-[0.1em] inline-flex items-center gap-1 transition-colors cursor-pointer ${
                motionMode === 'live'
                  ? 'border-white/25 bg-white/14 text-white'
                  : 'border-white/10 bg-white/5 text-white/65 hover:text-white'
              }`}
            >
              {motionMode === 'live' ? (
                <Activity size={10} aria-hidden="true" />
              ) : (
                <Waves size={10} aria-hidden="true" />
              )}
              <span>{motionMode === 'live' ? 'Live' : 'Ambient'}</span>
            </button>

            <button
              type="button"
              data-testid="audio-voice-link-toggle"
              aria-pressed={linkVoiceToAesthetic}
              title={
                linkVoiceToAesthetic
                  ? 'Voice profile auto-pairs with its matching aesthetic style. Click to unlink.'
                  : 'Link voice profile changes to matching aesthetic presets'
              }
              onClick={onToggleLinkVoice}
              className={`h-7 px-2 rounded-full border font-mono text-[8px] uppercase tracking-[0.1em] inline-flex items-center gap-1 transition-colors cursor-pointer ${
                linkVoiceToAesthetic
                  ? 'border-emerald-300/40 bg-emerald-500/20 text-emerald-100'
                  : 'border-white/10 bg-white/5 text-white/65 hover:text-white'
              }`}
            >
              <Link2 size={10} aria-hidden="true" />
              <span>{linkVoiceToAesthetic ? 'Paired' : 'Link Voice'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
