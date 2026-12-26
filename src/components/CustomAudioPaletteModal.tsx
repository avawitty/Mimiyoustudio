import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Palette, RotateCcw, X } from 'lucide-react';
import {
  buildCustomAestheticCssVars,
  DEFAULT_CUSTOM_AUDIO_PALETTE,
  isValidHexColor,
  normalizeCustomPalette,
  type CustomAudioPalette,
} from '../utils/audioAesthetics';

interface CustomAudioPaletteModalProps {
  isOpen: boolean;
  initialPalette: CustomAudioPalette;
  onApply: (palette: CustomAudioPalette) => void;
  onClose: () => void;
}

const STARTER_SEEDS: ReadonlyArray<CustomAudioPalette> = [
  {
    name: 'Jade · Saffron',
    primary: '#0D7A53',
    highlight: '#6EE7B7',
    accent: '#F59E0B',
  },
  {
    name: 'Obsidian · Pearl',
    primary: '#57534E',
    highlight: '#E7E5E4',
    accent: '#FAFAF9',
  },
  {
    name: 'Plum · Blush',
    primary: '#7C3A5E',
    highlight: '#E598B4',
    accent: '#FBCFE8',
  },
  {
    name: 'Indigo · Brass',
    primary: '#2563EB',
    highlight: '#93C5FD',
    accent: '#F59E0B',
  },
  {
    name: 'Terracotta · Mist',
    primary: '#B4533C',
    highlight: '#FDBA74',
    accent: '#E2E8F0',
  },
];

const PREVIEW_BAR_HEIGHTS = [38, 72, 54, 92, 64, 80, 44];

interface ColorFieldProps {
  id: string;
  label: string;
  hint: string;
  value: string;
  onChange: (hex: string) => void;
}

const ColorField: React.FC<ColorFieldProps> = ({ id, label, hint, value, onChange }) => {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  const handleTextChange = (raw: string) => {
    const cleaned = raw.startsWith('#') ? raw : `#${raw}`;
    setDraft(cleaned.slice(0, 7).toUpperCase());
    if (isValidHexColor(cleaned)) {
      onChange(cleaned.toUpperCase());
    }
  };

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
      <div className="min-w-0">
        <label htmlFor={id} className="block font-mono text-[9.5px] uppercase tracking-[0.12em] text-white/90">
          {label}
        </label>
        <p className="text-[10.5px] text-white/50 truncate">{hint}</p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <label className="relative w-8 h-8 rounded-full border border-white/20 overflow-hidden cursor-pointer shadow-inner shrink-0">
          <span
            aria-hidden="true"
            className="block w-full h-full"
            style={{ backgroundColor: value }}
          />
          <input
            id={id}
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            aria-label={`${label} color picker`}
            className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
          />
        </label>
        <input
          type="text"
          value={draft}
          onChange={(e) => handleTextChange(e.target.value)}
          onBlur={() => {
            if (!isValidHexColor(draft)) setDraft(value);
          }}
          spellCheck={false}
          maxLength={7}
          aria-label={`${label} hex value`}
          className="w-[74px] h-8 rounded-lg border border-white/15 bg-black/35 px-2 font-mono text-[11px] uppercase tracking-[0.06em] text-white/90 focus:outline-none focus:border-white/40"
        />
      </div>
    </div>
  );
};

export const CustomAudioPaletteModal: React.FC<CustomAudioPaletteModalProps> = ({
  isOpen,
  initialPalette,
  onApply,
  onClose,
}) => {
  const [draft, setDraft] = useState<CustomAudioPalette>(() =>
    normalizeCustomPalette(initialPalette)
  );
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const next = normalizeCustomPalette(initialPalette);
    setDraft((prev) =>
      prev.name === next.name &&
      prev.primary === next.primary &&
      prev.highlight === next.highlight &&
      prev.accent === next.accent
        ? prev
        : next
    );
    const timer = window.setTimeout(() => {
      nameInputRef.current?.focus();
    }, 40);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, initialPalette, onClose]);

  const previewCssVars = useMemo(
    () => buildCustomAestheticCssVars(draft) as React.CSSProperties,
    [draft]
  );

  if (!isOpen || typeof document === 'undefined') return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onApply(normalizeCustomPalette(draft));
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="custom-palette-modal-title"
        data-testid="custom-palette-builder-modal"
        className="read-aloud-preset-popover w-full max-w-[388px] rounded-2xl border border-white/15 bg-[#141413]/96 text-[#F9F8F6] backdrop-blur-xl shadow-[0_24px_64px_rgba(0,0,0,0.62)] overflow-hidden"
        style={previewCssVars}
      >
        <form onSubmit={handleSubmit}>
          {/* Header */}
          <div className="px-4 py-3.5 flex items-center justify-between gap-3 border-b border-white/10">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-full border border-white/15 bg-white/8 inline-flex items-center justify-center shrink-0">
                <Palette size={14} className="text-white/90" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2
                  id="custom-palette-modal-title"
                  className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-white"
                >
                  Custom Palette Builder
                </h2>
                <p className="text-[11px] text-white/55 truncate">
                  Tailor the floating audio pill colors
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close custom palette builder"
              className="w-8 h-8 rounded-full border border-white/10 bg-white/5 hover:bg-white/15 text-white/75 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>

          <div className="p-4 space-y-4">
            {/* Live Pill & Waveform Preview */}
            <div
              className="relative rounded-xl border border-white/12 bg-black/35 px-3.5 py-3 flex items-center justify-between gap-3 overflow-hidden"
              style={{
                boxShadow: `inset 0 1px 0 rgba(255,255,255,0.08), 0 0 28px var(--ae-glow-primary)`,
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="relative inline-flex items-center -space-x-1.5 shrink-0">
                  <span
                    aria-hidden="true"
                    className="w-4 h-4 rounded-full ring-1 ring-[#141413]"
                    style={{ backgroundColor: draft.primary }}
                  />
                  <span
                    aria-hidden="true"
                    className="w-4 h-4 rounded-full ring-1 ring-[#141413]"
                    style={{ backgroundColor: draft.highlight }}
                  />
                  <span
                    aria-hidden="true"
                    className="w-4 h-4 rounded-full ring-1 ring-[#141413]"
                    style={{ backgroundColor: draft.accent }}
                  />
                </span>
                <div className="min-w-0">
                  <div className="font-mono text-[9.5px] uppercase tracking-[0.11em] text-white truncate">
                    {draft.name.trim() || DEFAULT_CUSTOM_AUDIO_PALETTE.name}
                  </div>
                  <div className="text-[10px] text-white/50">Live preview</div>
                </div>
              </div>

              <div
                aria-hidden="true"
                className="h-8 px-2.5 rounded-full border inline-flex items-center gap-[3px] shrink-0"
                style={{
                  backgroundColor: 'var(--ae-capsule-bg-a)',
                  borderColor: 'var(--ae-capsule-border-a)',
                }}
              >
                {PREVIEW_BAR_HEIGHTS.map((pct, i) => (
                  <span
                    key={i}
                    className="w-[2.5px] rounded-full"
                    style={{
                      height: `${Math.round((pct / 100) * 18)}px`,
                      backgroundImage: 'var(--ae-bar-grad)',
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Palette Name */}
            <div className="space-y-1.5">
              <label
                htmlFor="custom-palette-name"
                className="block font-mono text-[9px] uppercase tracking-[0.14em] text-white/60"
              >
                Palette Name
              </label>
              <input
                ref={nameInputRef}
                id="custom-palette-name"
                data-testid="custom-palette-name-input"
                type="text"
                maxLength={28}
                value={draft.name}
                onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="e.g. Midnight Jade"
                className="w-full h-9 rounded-xl border border-white/15 bg-white/[0.05] px-3 text-[12px] text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
              />
            </div>

            {/* Color Pickers */}
            <div className="space-y-2">
              <ColorField
                id="custom-palette-primary"
                label="Primary"
                hint="Base tint & active play button"
                value={draft.primary}
                onChange={(primary) => setDraft((prev) => ({ ...prev, primary }))}
              />
              <ColorField
                id="custom-palette-highlight"
                label="Highlight"
                hint="Midtone spectrum & primary ring"
                value={draft.highlight}
                onChange={(highlight) => setDraft((prev) => ({ ...prev, highlight }))}
              />
              <ColorField
                id="custom-palette-accent"
                label="Accent"
                hint="Warm peak & ambient hover glow"
                value={draft.accent}
                onChange={(accent) => setDraft((prev) => ({ ...prev, accent }))}
              />
            </div>

            {/* Quick Seed Chips */}
            <div className="space-y-1.5">
              <span className="block font-mono text-[8.5px] uppercase tracking-[0.14em] text-white/50">
                Quick Starting Points
              </span>
              <div className="flex flex-wrap gap-1.5">
                {STARTER_SEEDS.map((seed) => (
                  <button
                    key={seed.name}
                    type="button"
                    onClick={() => setDraft({ ...seed })}
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full border border-white/12 bg-white/[0.04] hover:bg-white/12 hover:border-white/25 transition-colors cursor-pointer"
                  >
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{
                        backgroundImage: `linear-gradient(to top right, ${seed.primary}, ${seed.highlight}, ${seed.accent})`,
                      }}
                    />
                    <span className="font-mono text-[8.5px] uppercase tracking-[0.08em] text-white/80">
                      {seed.name.split(' · ')[0]}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="px-4 py-3 border-t border-white/10 flex items-center justify-between gap-2 bg-black/20">
            <button
              type="button"
              onClick={() => setDraft({ ...DEFAULT_CUSTOM_AUDIO_PALETTE })}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full border border-white/12 bg-white/[0.04] hover:bg-white/12 text-white/70 hover:text-white font-mono text-[9px] uppercase tracking-[0.1em] transition-colors cursor-pointer"
            >
              <RotateCcw size={10} aria-hidden="true" />
              <span>Reset</span>
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-8 px-3 rounded-full border border-white/15 bg-white/5 hover:bg-white/12 text-white/80 hover:text-white font-mono text-[9px] uppercase tracking-[0.1em] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="custom-palette-apply-btn"
                className="h-8 px-3.5 rounded-full border border-white/25 text-white font-mono text-[9px] uppercase tracking-[0.12em] shadow-sm transition-opacity hover:opacity-92 cursor-pointer"
                style={{
                  backgroundColor: draft.primary,
                }}
              >
                Apply Palette
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
