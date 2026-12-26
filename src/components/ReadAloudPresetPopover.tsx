import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Braces,
  Check,
  ChevronDown,
  Download,
  Heart,
  Link2,
  Maximize2,
  Palette,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import {
  ACOUSTIC_EQ_CURVES,
  AUDIO_AESTHETIC_PRESETS,
  buildAudioConfigExportJson,
  buildCustomAestheticCssVars,
  buildCustomPresetMeta,
  computeHarmonicEqMultipliers,
  DEFAULT_ACOUSTIC_EQ,
  DEFAULT_CUSTOM_AUDIO_PALETTE,
  filterAestheticPresets,
  hexToRgba,
  isAcousticEqFlat,
  isValidHexColor,
  normalizeAcousticEq,
  normalizeCustomPalette,
  resolveAestheticPreset,
  sortPresetsByFavorites,
  type AcousticHarmonicEq,
  type AudioAestheticPresetId,
  type CustomAudioPalette,
  type VisualizerMode,
  type VisualizerMotionMode,
} from '../utils/audioAesthetics';
import { useSpectrumTestSignal } from '../utils/audioReactivity';

type PresetPopoverTab = 'presets' | 'builder' | 'motion';

const TAB_ORDER: readonly PresetPopoverTab[] = ['presets', 'builder', 'motion'];

const INLINE_BUILDER_SEEDS: ReadonlyArray<CustomAudioPalette> = [
  { name: 'Jade · Saffron', primary: '#0D7A53', highlight: '#6EE7B7', accent: '#F59E0B' },
  { name: 'Obsidian · Pearl', primary: '#57534E', highlight: '#E7E5E4', accent: '#FAFAF9' },
  { name: 'Plum · Blush', primary: '#7C3A5E', highlight: '#E598B4', accent: '#FBCFE8' },
  { name: 'Indigo · Brass', primary: '#2563EB', highlight: '#93C5FD', accent: '#F59E0B' },
  { name: 'Terracotta · Mist', primary: '#B4533C', highlight: '#FDBA74', accent: '#E2E8F0' },
];

const MINI_PREVIEW_BARS = [40, 74, 52, 92, 62, 80, 44];

const SPECTRUM_TEST_BARS: ReadonlyArray<{
  dur: string;
  delay: string;
  tintDelay: string;
  peak: string;
  mid: string;
  high: string;
  rest: string;
}> = [
  { dur: '0.82s', delay: '0.00s', tintDelay: '0.00s', peak: '0.68', mid: '0.32', high: '0.56', rest: '0.34' },
  { dur: '0.66s', delay: '0.14s', tintDelay: '-0.38s', peak: '0.96', mid: '0.44', high: '0.82', rest: '0.62' },
  { dur: '0.78s', delay: '0.06s', tintDelay: '-0.76s', peak: '0.82', mid: '0.50', high: '0.94', rest: '0.48' },
  { dur: '0.62s', delay: '0.22s', tintDelay: '-1.14s', peak: '1.00', mid: '0.38', high: '0.78', rest: '0.80' },
  { dur: '0.86s', delay: '0.10s', tintDelay: '-1.52s', peak: '0.88', mid: '0.54', high: '0.72', rest: '0.56' },
  { dur: '0.70s', delay: '0.28s', tintDelay: '-1.90s', peak: '0.92', mid: '0.40', high: '0.86', rest: '0.68' },
  { dur: '0.84s', delay: '0.18s', tintDelay: '-2.28s', peak: '0.64', mid: '0.30', high: '0.52', rest: '0.38' },
];

interface CompactColorRowProps {
  id: string;
  label: string;
  value: string;
  tabIndex: number;
  onChange: (hex: string) => void;
}

const CompactColorRow: React.FC<CompactColorRowProps> = ({
  id,
  label,
  value,
  tabIndex,
  onChange,
}) => {
  const [text, setText] = useState(value);

  useEffect(() => {
    setText(value);
  }, [value]);

  const handleText = (raw: string) => {
    const clean = raw.startsWith('#') ? raw : `#${raw}`;
    setText(clean.slice(0, 7).toUpperCase());
    if (isValidHexColor(clean)) {
      onChange(clean.toUpperCase());
    }
  };

  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5">
      <label
        htmlFor={id}
        className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-white/80"
      >
        {label}
      </label>
      <div className="flex items-center gap-1.5 shrink-0">
        <label className="relative w-6 h-6 rounded-full border border-white/25 overflow-hidden cursor-pointer shrink-0">
          <span
            aria-hidden="true"
            className="block w-full h-full"
            style={{ backgroundColor: value }}
          />
          <input
            id={id}
            type="color"
            tabIndex={tabIndex}
            value={value}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            aria-label={`${label} color picker`}
            className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
          />
        </label>
        <input
          type="text"
          tabIndex={tabIndex}
          value={text}
          maxLength={7}
          spellCheck={false}
          aria-label={`${label} hex value`}
          onChange={(e) => handleText(e.target.value)}
          onBlur={() => {
            if (!isValidHexColor(text)) setText(value);
          }}
          className="w-[64px] h-6 rounded-md border border-white/15 bg-black/35 px-1.5 font-mono text-[9.5px] uppercase tracking-[0.05em] text-white/90 focus:outline-none focus:border-white/40"
        />
      </div>
    </div>
  );
};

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
  /** Optional saved custom palette & apply handler for the inline Color Builder tab. */
  customPalette?: CustomAudioPalette;
  onApplyCustomPalette?: (palette: CustomAudioPalette) => void;
  /** Optional callback to open the full Custom Color Palette Builder modal. */
  onOpenCustomPalette?: () => void;
  /** Enables the animated Presets | Builder | Motion tabbed layout with crossfade & height morph. */
  enableTabs?: boolean;
  /** Optional current visualizer mode included in exported JSON configuration. */
  visualizerMode?: VisualizerMode;
  /** Shows the action bar to copy, preview, or download the active palette & waveform config as JSON. */
  showExportJson?: boolean;
  /** Enables a live keyword search input inside the preset selector dropdown. */
  enablePresetSearch?: boolean;
  /** Optional list of pinned favorite preset IDs & toggle handler to pin favorites to top. */
  favoritePresets?: readonly AudioAestheticPresetId[];
  onToggleFavoritePreset?: (id: AudioAestheticPresetId) => void;
  /** Enables a live audio spectrum test trigger & preview stage inside the popover. */
  enableSpectrumTest?: boolean;
  /** Shows a helper subtitle & tooltip below each preset card detailing acoustic & visual mood character. */
  showPresetMoodNotes?: boolean;
  /** Optional callback so clicking the mini preview toggles between waveform bars and rings. */
  onToggleVisualizerMode?: () => void;
  /** Optional 3-band acoustic frequency EQ settings & change handler for waveform harmonics. */
  harmonicEq?: AcousticHarmonicEq;
  onChangeHarmonicEq?: (eq: AcousticHarmonicEq) => void;
  /** Optional alignment when rendered inside a centered dock pill vs left-anchored pill. */
  align?: 'left' | 'center';
  /** Optional trigger button surface theme when mounted inside a light/white toolbar. */
  triggerSurface?: 'dark' | 'light';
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
  customPalette,
  onApplyCustomPalette,
  onOpenCustomPalette,
  enableTabs = false,
  visualizerMode = 'waveform',
  showExportJson = false,
  enablePresetSearch = false,
  favoritePresets,
  onToggleFavoritePreset,
  enableSpectrumTest = false,
  showPresetMoodNotes = false,
  onToggleVisualizerMode,
  harmonicEq,
  onChangeHarmonicEq,
  align = 'left',
  triggerSurface = 'dark',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const tabRefs = useRef<Record<PresetPopoverTab, HTMLButtonElement | null>>({
    presets: null,
    builder: null,
    motion: null,
  });
  const panelRefs = useRef<Record<PresetPopoverTab, HTMLDivElement | null>>({
    presets: null,
    builder: null,
    motion: null,
  });

  const [activeTab, setActiveTab] = useState<PresetPopoverTab>('presets');
  const [viewportHeight, setViewportHeight] = useState<number | null>(null);
  const [presetQuery, setPresetQuery] = useState('');
  const [copiedJson, setCopiedJson] = useState(false);
  const [showJsonPreview, setShowJsonPreview] = useState(false);
  const [isTestingSpectrum, setIsTestingSpectrum] = useState(false);
  const [isTestMuted, setIsTestMuted] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const testTimerRef = useRef<number | null>(null);
  const [builderDraft, setBuilderDraft] = useState<CustomAudioPalette>(() =>
    normalizeCustomPalette(customPalette)
  );

  const safeHarmonicEq = useMemo(
    () => normalizeAcousticEq(harmonicEq),
    [harmonicEq?.low, harmonicEq?.mid, harmonicEq?.high]
  );
  const eqBandMultipliers = useMemo(
    () => computeHarmonicEqMultipliers(safeHarmonicEq),
    [safeHarmonicEq]
  );
  const eqIsFlat = isAcousticEqFlat(safeHarmonicEq);

  const { spectrum: testSpectrum, isUsingWebAudio } = useSpectrumTestSignal(
    enableSpectrumTest && isOpen && isTestingSpectrum,
    motionMode,
    isTestMuted,
    harmonicEq ? safeHarmonicEq : undefined
  );

  useEffect(() => {
    if (isOpen) {
      const next = normalizeCustomPalette(customPalette);
      setBuilderDraft((prev) =>
        prev.name === next.name &&
        prev.primary === next.primary &&
        prev.highlight === next.highlight &&
        prev.accent === next.accent
          ? prev
          : next
      );
    } else {
      setShowJsonPreview((prev) => (prev ? false : prev));
      setPresetQuery((prev) => (prev ? '' : prev));
      setIsTestingSpectrum((prev) => (prev ? false : prev));
    }
  }, [isOpen, customPalette]);

  useEffect(() => {
    if (!isTestingSpectrum) {
      if (testTimerRef.current !== null) {
        window.clearTimeout(testTimerRef.current);
        testTimerRef.current = null;
      }
      return;
    }
    testTimerRef.current = window.setTimeout(() => {
      setIsTestingSpectrum(false);
      testTimerRef.current = null;
    }, 8000);
    return () => {
      if (testTimerRef.current !== null) {
        window.clearTimeout(testTimerRef.current);
        testTimerRef.current = null;
      }
    };
  }, [isTestingSpectrum]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (testTimerRef.current !== null) {
        window.clearTimeout(testTimerRef.current);
      }
    };
  }, []);

  const activeAesthetic = resolveAestheticPreset(aestheticPreset, customPalette);
  const favoriteSet = useMemo(() => new Set(favoritePresets || []), [favoritePresets]);
  const presetList = useMemo(() => {
    const includeCustom =
      Boolean(customPalette) &&
      Boolean(onOpenCustomPalette || onApplyCustomPalette) &&
      (aestheticPreset === 'custom' || favoriteSet.has('custom'));
    if (includeCustom && customPalette) {
      return [...AUDIO_AESTHETIC_PRESETS, buildCustomPresetMeta(customPalette)];
    }
    return [...AUDIO_AESTHETIC_PRESETS];
  }, [aestheticPreset, customPalette, favoriteSet, onApplyCustomPalette, onOpenCustomPalette]);

  const builderPreviewVars = useMemo(
    () => buildCustomAestheticCssVars(builderDraft) as React.CSSProperties,
    [builderDraft]
  );

  const exportJsonString = useMemo(
    () =>
      buildAudioConfigExportJson({
        aestheticPreset,
        visualizerMode,
        motionMode,
        linkVoiceToAesthetic,
        customPalette: aestheticPreset === 'custom' ? builderDraft : customPalette,
        ...(harmonicEq ? { harmonicEq: safeHarmonicEq } : {}),
      }),
    [
      aestheticPreset,
      builderDraft,
      customPalette,
      harmonicEq,
      linkVoiceToAesthetic,
      motionMode,
      safeHarmonicEq,
      visualizerMode,
    ]
  );

  const handleCopyExportJson = async () => {
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(exportJsonString);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = exportJsonString;
        ta.setAttribute('readonly', 'true');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        copied = false;
      }
    }
    if (copied) {
      setCopiedJson(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedJson(false), 1800);
    } else {
      setShowJsonPreview(true);
    }
  };

  const handleDownloadExportJson = () => {
    try {
      const slug = activeAesthetic.id.replace(/[^a-z0-9_-]/gi, '-').toLowerCase();
      const blob = new Blob([exportJsonString], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mimi-audio-${slug}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setShowJsonPreview(true);
    }
  };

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

  // Measure the active tab panel for smooth height morphing between tabs
  useLayoutEffect(() => {
    if (!isOpen || !enableTabs) {
      setViewportHeight(null);
      return;
    }
    const panelEl = panelRefs.current[activeTab];
    if (!panelEl) return;

    const measure = () => {
      const next = Math.ceil(panelEl.scrollHeight);
      if (next > 0) {
        setViewportHeight((prev) => (prev === next ? prev : next));
      }
    };
    measure();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(panelEl);
    return () => observer.disconnect();
  }, [
    isOpen,
    enableTabs,
    activeTab,
    presetList.length,
    presetQuery,
    motionMode,
    linkVoiceToAesthetic,
    Boolean(onChangeHarmonicEq),
  ]);

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const currentIndex = TAB_ORDER.indexOf(activeTab);
    const delta = e.key === 'ArrowRight' ? 1 : -1;
    const nextTab = TAB_ORDER[(currentIndex + delta + TAB_ORDER.length) % TAB_ORDER.length];
    setActiveTab(nextTab);
    tabRefs.current[nextTab]?.focus();
  };

  const handleApplyInlineBuilder = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeCustomPalette(builderDraft);
    if (onApplyCustomPalette) {
      onApplyCustomPalette(normalized);
    }
    setActiveTab('presets');
  };

  const filteredPresets = useMemo(() => {
    const base = enablePresetSearch ? filterAestheticPresets(presetList, presetQuery) : presetList;
    return onToggleFavoritePreset
      ? sortPresetsByFavorites(base, favoritePresets || [])
      : base;
  }, [enablePresetSearch, favoritePresets, onToggleFavoritePreset, presetList, presetQuery]);

  const renderPresetList = (itemTabIndex: number) => (
    <div className="space-y-1.5">
      {enablePresetSearch && (
        <div className="relative px-0.5 pt-0.5">
          <Search
            size={11}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-[calc(50%+1px)] -translate-y-1/2 text-white/45"
          />
          <input
            type="search"
            tabIndex={itemTabIndex}
            data-testid="audio-aesthetic-search-input"
            value={presetQuery}
            onChange={(e) => setPresetQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                e.stopPropagation();
              } else if (e.key === 'Escape' && presetQuery) {
                e.stopPropagation();
                setPresetQuery('');
              }
            }}
            aria-label="Filter aesthetic presets by keyword"
            placeholder="Filter presets, moods, origins…"
            className="w-full h-8 rounded-xl border border-white/12 bg-white/[0.05] pl-7 pr-7 text-[11px] text-white placeholder:text-white/38 focus:outline-none focus:border-white/35 focus:bg-white/[0.08] transition-colors [&::-webkit-search-cancel-button]:hidden"
          />
          {presetQuery && (
            <button
              type="button"
              tabIndex={itemTabIndex}
              data-testid="audio-aesthetic-search-clear"
              aria-label="Clear preset search"
              onClick={() => setPresetQuery('')}
              className="absolute right-2 top-[calc(50%+1px)] -translate-y-1/2 w-5 h-5 rounded-full inline-flex items-center justify-center text-white/55 hover:text-white hover:bg-white/12 transition-colors cursor-pointer"
            >
              <X size={10} aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {filteredPresets.length > 0 ? (
        <div
          role="listbox"
          aria-label="Audio aesthetic style presets"
          className="space-y-0.5"
        >
          {filteredPresets.map((preset, idx) => {
            const isSelected = preset.id === aestheticPreset;
            const isFavorite = favoriteSet.has(preset.id);
            const paletteGlowStyle = preset.paletteHexes
              ? ({
                  '--swatch-glow-a': hexToRgba(preset.paletteHexes[0], 0.58),
                  '--swatch-glow-b': hexToRgba(preset.paletteHexes[2], 0.36),
                } as React.CSSProperties)
              : undefined;
            return (
              <div
                key={preset.id}
                style={{ '--item-delay': `${40 + idx * 28}ms` } as React.CSSProperties}
                className={`group read-aloud-preset-item relative w-full rounded-xl flex items-start transition-colors border ${
                  isSelected
                    ? 'bg-white/12 border-white/20 text-white'
                    : isFavorite
                    ? 'bg-white/[0.04] border-white/12 hover:bg-white/8 text-white/90 hover:text-white'
                    : 'bg-transparent border-transparent hover:bg-white/8 text-white/85 hover:text-white'
                }`}
              >
                <button
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  tabIndex={itemTabIndex}
                  data-testid={`audio-aesthetic-option-${preset.id}`}
                  title={
                    showPresetMoodNotes
                      ? `${preset.label} — Acoustic: ${preset.acousticCharacter}. Visual: ${preset.visualCharacter}.`
                      : `${preset.label} — ${preset.mood} (${preset.originBadges.join(' · ')})`
                  }
                  onClick={() => onSelectAesthetic(preset.id)}
                  className={`flex-1 min-w-0 px-2.5 py-2 text-left flex items-start gap-2.5 cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/45 ${
                    onToggleFavoritePreset ? 'pr-1.5' : ''
                  }`}
                >
                  <span
                    aria-hidden="true"
                    data-testid={`audio-aesthetic-palette-${preset.id}`}
                    style={paletteGlowStyle}
                    className="mt-1 inline-flex items-center shrink-0 -space-x-1.5 transition-[gap,margin] duration-200"
                  >
                    {preset.paletteSwatches.map((swatch, dotIdx) => (
                      <span
                        key={`${preset.id}-${dotIdx}`}
                        style={preset.paletteHexes ? { backgroundColor: swatch } : undefined}
                        className={`w-3 h-3 rounded-full ring-1 ring-[#141413] shadow-[0_1px_3px_rgba(0,0,0,0.45)] transition-transform duration-200 ${
                          preset.paletteHexes ? '' : swatch
                        } ${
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
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] leading-snug truncate">
                        {preset.label}
                      </span>
                      {onToggleFavoritePreset && isFavorite && (
                        <span
                          data-testid={`audio-aesthetic-pinned-tag-${preset.id}`}
                          className="shrink-0 font-mono text-[7px] uppercase tracking-[0.1em] text-rose-200/90 bg-rose-400/15 border border-rose-300/25 rounded px-1 py-[1px] leading-none"
                        >
                          Pinned
                        </span>
                      )}
                    </div>
                    <div className="text-[10.5px] leading-snug text-white/55">{preset.mood}</div>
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
                    {showPresetMoodNotes && (
                      <p
                        data-testid={`audio-aesthetic-character-${preset.id}`}
                        className="mt-1.5 pt-1 border-t border-white/[0.07] text-[9px] leading-[1.35] text-white/48 group-hover:text-white/62 transition-colors"
                      >
                        <span className="font-mono uppercase tracking-[0.08em] text-white/60">
                          Acoustic:
                        </span>{' '}
                        {preset.acousticCharacter}
                        <span aria-hidden="true" className="mx-1 text-white/25">
                          ·
                        </span>
                        <span className="font-mono uppercase tracking-[0.08em] text-white/60">
                          Visual:
                        </span>{' '}
                        {preset.visualCharacter}
                      </p>
                    )}
                  </div>
                  {isSelected && (
                    <Check size={12} aria-hidden="true" className="mt-1 text-white/85 shrink-0" />
                  )}
                </button>

                {onToggleFavoritePreset && (
                  <button
                    type="button"
                    tabIndex={itemTabIndex}
                    data-testid={`audio-aesthetic-favorite-${preset.id}`}
                    aria-pressed={isFavorite}
                    aria-label={
                      isFavorite
                        ? `Unpin ${preset.label} from favorites`
                        : `Pin ${preset.label} to top of presets`
                    }
                    title={isFavorite ? 'Unpin favorite' : 'Pin favorite to top'}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavoritePreset(preset.id);
                    }}
                    className={`mt-1.5 mr-1.5 w-6 h-6 shrink-0 rounded-full inline-flex items-center justify-center transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300/60 ${
                      isFavorite
                        ? 'text-rose-300 bg-rose-400/15 hover:bg-rose-400/25 opacity-100'
                        : 'text-white/40 hover:text-rose-200 hover:bg-white/10 opacity-65 group-hover:opacity-100'
                    }`}
                  >
                    <Heart
                      size={11}
                      aria-hidden="true"
                      className={isFavorite ? 'fill-current scale-105' : ''}
                    />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div
          data-testid="audio-aesthetic-search-empty"
          className="rounded-xl border border-dashed border-white/15 bg-white/[0.03] px-3 py-4 text-center space-y-2"
        >
          <p className="text-[11px] text-white/60">
            No presets match <span className="text-white/90">&ldquo;{presetQuery.trim()}&rdquo;</span>
          </p>
          <button
            type="button"
            tabIndex={itemTabIndex}
            onClick={() => setPresetQuery('')}
            className="h-6 px-2.5 rounded-full border border-white/15 bg-white/6 hover:bg-white/14 font-mono text-[8px] uppercase tracking-[0.1em] text-white/85 transition-colors cursor-pointer"
          >
            Clear search
          </button>
        </div>
      )}
    </div>
  );

  const activeTabIndex = TAB_ORDER.indexOf(activeTab);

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
        className={`h-9 shrink-0 rounded-full inline-flex items-center gap-1.5 px-2.5 border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${
          triggerSurface === 'light'
            ? `focus-visible:ring-[#109E6C] focus-visible:ring-offset-1 focus-visible:ring-offset-white ${
                isOpen
                  ? 'border-[#141413]/25 bg-[#141413]/[0.09] text-[#141413]'
                  : 'border-[#141413]/12 bg-[#141413]/[0.04] hover:bg-[#141413]/[0.09] text-[#141413]/85'
              }`
            : `focus-visible:ring-white/45 focus-visible:ring-offset-1 focus-visible:ring-offset-[#141413] ${
                isOpen
                  ? 'border-white/35 bg-white/18 text-white'
                  : 'border-white/15 bg-white/8 hover:bg-white/15 text-white/90'
              }`
        }`}
      >
        <span
          aria-hidden="true"
          className={`w-2.5 h-2.5 rounded-full shrink-0 ring-1 ${
            triggerSurface === 'light' ? 'ring-[#141413]/15' : 'ring-white/25'
          } ${activeAesthetic.swatchClass}`}
          style={
            activeAesthetic.paletteHexes
              ? {
                  backgroundImage: `linear-gradient(to top right, ${activeAesthetic.paletteHexes[0]}, ${activeAesthetic.paletteHexes[2]})`,
                }
              : undefined
          }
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
          className={`${
            triggerSurface === 'light' ? 'text-[#141413]/55' : 'text-white/65'
          } shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          data-testid="audio-aesthetic-preset-menu"
          className={`read-aloud-preset-popover absolute bottom-full mb-2.5 z-40 rounded-2xl bg-[#141413]/96 dark:bg-zinc-900/96 text-[#F9F8F6] backdrop-blur-xl border border-white/15 shadow-2xl p-1.5 space-y-1.5 ${
            enableTabs
              ? 'w-[min(308px,calc(100vw-2rem))] max-h-[calc(100vh-5.5rem)] overflow-y-auto'
              : 'w-[min(284px,calc(100vw-2rem))]'
          } ${align === 'center' ? 'left-1/2 -translate-x-1/2' : 'left-0'}`}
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

          {enableTabs ? (
            <>
              {/* 3-Tab Segmented Control with Gliding Pill Indicator */}
              <div
                role="tablist"
                aria-label="Aesthetic popover sections"
                data-testid="audio-aesthetic-tablist"
                onKeyDown={handleTabKeyDown}
                className="relative grid grid-cols-3 p-0.5 rounded-xl bg-white/[0.06] border border-white/10"
              >
                <span
                  aria-hidden="true"
                  style={{
                    transform: `translateX(${activeTabIndex * 100}%)`,
                  }}
                  className="read-aloud-tab-indicator pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc((100%-4px)/3)] rounded-[9px] bg-white/14 border border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]"
                />
                <span
                  aria-hidden="true"
                  data-testid="audio-aesthetic-tab-underline"
                  style={{
                    transform: `translateX(${activeTabIndex * 100}%)`,
                  }}
                  className="read-aloud-tab-underline pointer-events-none absolute bottom-0 left-0.5 w-[calc((100%-4px)/3)] h-[2px] flex justify-center z-20"
                >
                  <span className="read-aloud-tab-underline-bar w-3/4 h-full rounded-full" />
                </span>
                {(
                  [
                    { id: 'presets', label: 'Presets', Icon: Sparkles },
                    { id: 'builder', label: 'Builder', Icon: Palette },
                    { id: 'motion', label: 'Motion', Icon: SlidersHorizontal },
                  ] as const
                ).map(({ id, label, Icon }) => {
                  const selected = activeTab === id;
                  return (
                    <button
                      key={id}
                      ref={(el) => {
                        tabRefs.current[id] = el;
                      }}
                      type="button"
                      role="tab"
                      id={`audio-aesthetic-tab-${id}`}
                      data-testid={`audio-aesthetic-tab-${id}`}
                      aria-selected={selected}
                      aria-controls={`audio-aesthetic-panel-${id}`}
                      tabIndex={selected ? 0 : -1}
                      onClick={() => setActiveTab(id)}
                      className={`relative z-10 h-7 rounded-[9px] inline-flex items-center justify-center gap-1 font-mono text-[8.25px] uppercase tracking-[0.1em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/45 ${
                        selected ? 'text-white' : 'text-white/55 hover:text-white/85'
                      }`}
                    >
                      <Icon size={10} aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Height-Morphing Crossfade Panel Viewport */}
              <div
                style={{
                  height: viewportHeight !== null ? `${viewportHeight}px` : undefined,
                }}
                className="read-aloud-tab-viewport rounded-xl"
              >
                {/* Panel 1: Preset Selector */}
                <div
                  ref={(el) => {
                    panelRefs.current.presets = el;
                  }}
                  role="tabpanel"
                  id="audio-aesthetic-panel-presets"
                  data-testid="audio-aesthetic-panel-presets"
                  aria-labelledby="audio-aesthetic-tab-presets"
                  aria-hidden={activeTab !== 'presets'}
                  data-active={activeTab === 'presets' ? 'true' : 'false'}
                  className="read-aloud-tab-panel space-y-1.5"
                >
                  {renderPresetList(activeTab === 'presets' ? 0 : -1)}

                  {(onOpenCustomPalette || onApplyCustomPalette) && (
                    <div className="px-0.5 pt-0.5">
                      <button
                        type="button"
                        tabIndex={activeTab === 'presets' ? 0 : -1}
                        data-testid="audio-aesthetic-custom-builder-btn"
                        onClick={() => {
                          setActiveTab('builder');
                          tabRefs.current.builder?.focus();
                        }}
                        className="w-full h-8 px-2.5 rounded-xl border border-dashed border-white/20 bg-white/[0.04] hover:bg-white/10 hover:border-white/35 text-white/85 hover:text-white inline-flex items-center justify-center gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.12em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/45"
                      >
                        <Palette size={11} aria-hidden="true" />
                        <span>
                          {aestheticPreset === 'custom'
                            ? 'Edit Custom Palette'
                            : 'Custom Palette Builder'}
                        </span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Panel 2: Inline Color Builder */}
                <div
                  ref={(el) => {
                    panelRefs.current.builder = el;
                  }}
                  role="tabpanel"
                  id="audio-aesthetic-panel-builder"
                  data-testid="audio-aesthetic-panel-builder"
                  aria-labelledby="audio-aesthetic-tab-builder"
                  aria-hidden={activeTab !== 'builder'}
                  data-active={activeTab === 'builder' ? 'true' : 'false'}
                  className="read-aloud-tab-panel"
                  style={builderPreviewVars}
                >
                  <form onSubmit={handleApplyInlineBuilder} className="space-y-2 p-0.5">
                    {/* Live Mini Waveform & Swatch Banner */}
                    <div
                      className="rounded-xl border border-white/12 bg-black/35 px-2.5 py-2 flex items-center justify-between gap-2"
                      style={{
                        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 0 20px var(--ae-glow-primary)',
                      }}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="inline-flex items-center -space-x-1.5 shrink-0">
                          <span
                            aria-hidden="true"
                            className="w-3.5 h-3.5 rounded-full ring-1 ring-[#141413]"
                            style={{ backgroundColor: builderDraft.primary }}
                          />
                          <span
                            aria-hidden="true"
                            className="w-3.5 h-3.5 rounded-full ring-1 ring-[#141413]"
                            style={{ backgroundColor: builderDraft.highlight }}
                          />
                          <span
                            aria-hidden="true"
                            className="w-3.5 h-3.5 rounded-full ring-1 ring-[#141413]"
                            style={{ backgroundColor: builderDraft.accent }}
                          />
                        </span>
                        <span className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-white/90 truncate">
                          {builderDraft.name.trim() || DEFAULT_CUSTOM_AUDIO_PALETTE.name}
                        </span>
                      </div>
                      <div
                        aria-hidden="true"
                        className="h-6 px-2 rounded-full border inline-flex items-center gap-[2.5px] shrink-0"
                        style={{
                          backgroundColor: 'var(--ae-capsule-bg-a)',
                          borderColor: 'var(--ae-capsule-border-a)',
                        }}
                      >
                        {MINI_PREVIEW_BARS.map((pct, i) => (
                          <span
                            key={i}
                            className="w-[2px] rounded-full"
                            style={{
                              height: `${Math.round((pct / 100) * 14)}px`,
                              backgroundImage: 'var(--ae-bar-grad)',
                            }}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Name Input */}
                    <input
                      type="text"
                      tabIndex={activeTab === 'builder' ? 0 : -1}
                      maxLength={28}
                      value={builderDraft.name}
                      onChange={(e) =>
                        setBuilderDraft((prev) => ({ ...prev, name: e.target.value }))
                      }
                      aria-label="Custom palette name"
                      placeholder="Palette name (e.g. Midnight Jade)"
                      className="w-full h-8 rounded-lg border border-white/15 bg-white/[0.05] px-2.5 text-[11px] text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
                    />

                    {/* Primary, Highlight & Accent Color Rows */}
                    <div className="space-y-1.5">
                      <CompactColorRow
                        id="popover-palette-primary"
                        label="Primary"
                        value={builderDraft.primary}
                        tabIndex={activeTab === 'builder' ? 0 : -1}
                        onChange={(primary) =>
                          setBuilderDraft((prev) => ({ ...prev, primary }))
                        }
                      />
                      <CompactColorRow
                        id="popover-palette-highlight"
                        label="Highlight"
                        value={builderDraft.highlight}
                        tabIndex={activeTab === 'builder' ? 0 : -1}
                        onChange={(highlight) =>
                          setBuilderDraft((prev) => ({ ...prev, highlight }))
                        }
                      />
                      <CompactColorRow
                        id="popover-palette-accent"
                        label="Accent"
                        value={builderDraft.accent}
                        tabIndex={activeTab === 'builder' ? 0 : -1}
                        onChange={(accent) =>
                          setBuilderDraft((prev) => ({ ...prev, accent }))
                        }
                      />
                    </div>

                    {/* Quick Starter Seeds */}
                    <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                      {INLINE_BUILDER_SEEDS.map((seed) => (
                        <button
                          key={seed.name}
                          type="button"
                          tabIndex={activeTab === 'builder' ? 0 : -1}
                          title={`Load ${seed.name} seed`}
                          onClick={() => setBuilderDraft({ ...seed })}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border border-white/12 bg-white/[0.04] hover:bg-white/12 hover:border-white/25 text-[7.5px] font-mono uppercase tracking-[0.08em] text-white/75 hover:text-white transition-colors cursor-pointer"
                        >
                          <span
                            aria-hidden="true"
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{
                              backgroundImage: `linear-gradient(to top right, ${seed.primary}, ${seed.accent})`,
                            }}
                          />
                          <span>{seed.name.split(' · ')[0]}</span>
                        </button>
                      ))}
                    </div>

                    {/* Actions */}
                    <div className="pt-1.5 border-t border-white/10 flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          tabIndex={activeTab === 'builder' ? 0 : -1}
                          onClick={() => setBuilderDraft({ ...DEFAULT_CUSTOM_AUDIO_PALETTE })}
                          title="Reset draft colors"
                          className="h-7 px-2 rounded-full border border-white/12 bg-white/[0.04] hover:bg-white/12 text-white/70 hover:text-white font-mono text-[8px] uppercase tracking-[0.1em] inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <RotateCcw size={9} aria-hidden="true" />
                          <span>Reset</span>
                        </button>
                        {onOpenCustomPalette && (
                          <button
                            type="button"
                            tabIndex={activeTab === 'builder' ? 0 : -1}
                            data-testid="audio-aesthetic-builder-expand-btn"
                            onClick={onOpenCustomPalette}
                            title="Open full palette builder modal"
                            aria-label="Open full palette builder modal"
                            className="h-7 w-7 rounded-full border border-white/12 bg-white/[0.04] hover:bg-white/12 text-white/70 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Maximize2 size={10} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                      <button
                        type="submit"
                        tabIndex={activeTab === 'builder' ? 0 : -1}
                        data-testid="audio-aesthetic-inline-apply-btn"
                        className="h-7 px-3 rounded-full border border-white/25 text-white font-mono text-[8.5px] uppercase tracking-[0.12em] transition-opacity hover:opacity-90 cursor-pointer"
                        style={{ backgroundColor: builderDraft.primary }}
                      >
                        Apply
                      </button>
                    </div>
                  </form>
                </div>

                {/* Panel 3: Motion & Voice Pairing */}
                <div
                  ref={(el) => {
                    panelRefs.current.motion = el;
                  }}
                  role="tabpanel"
                  id="audio-aesthetic-panel-motion"
                  data-testid="audio-aesthetic-panel-motion"
                  aria-labelledby="audio-aesthetic-tab-motion"
                  aria-hidden={activeTab !== 'motion'}
                  data-active={activeTab === 'motion' ? 'true' : 'false'}
                  className="read-aloud-tab-panel space-y-2 p-0.5"
                >
                  {onChangeHarmonicEq && (
                    <div
                      data-testid="audio-harmonic-eq-panel"
                      className="rounded-xl border border-white/12 bg-white/[0.04] p-2.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-white/90">
                            Acoustic Frequency EQ
                          </div>
                          <p className="mt-0.5 text-[10px] leading-snug text-white/50">
                            Shape active waveform harmonics across low, mid &amp; air bands.
                          </p>
                        </div>
                        <button
                          type="button"
                          tabIndex={activeTab === 'motion' ? 0 : -1}
                          data-testid="audio-harmonic-eq-reset"
                          disabled={eqIsFlat}
                          onClick={() => onChangeHarmonicEq({ ...DEFAULT_ACOUSTIC_EQ })}
                          title="Reset frequency EQ to flat (0 dB)"
                          className="shrink-0 h-5 px-2 rounded-full border border-white/14 bg-white/[0.05] hover:bg-white/14 text-white/75 hover:text-white font-mono text-[7.5px] uppercase tracking-[0.1em] transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-default"
                        >
                          Flat
                        </button>
                      </div>

                      {/* Quick Harmonic Curve Presets */}
                      <div className="grid grid-cols-4 gap-1">
                        {ACOUSTIC_EQ_CURVES.map((curve) => {
                          const isCurrent =
                            safeHarmonicEq.low === curve.eq.low &&
                            safeHarmonicEq.mid === curve.eq.mid &&
                            safeHarmonicEq.high === curve.eq.high;
                          return (
                            <button
                              key={curve.id}
                              type="button"
                              tabIndex={activeTab === 'motion' ? 0 : -1}
                              data-testid={`audio-eq-curve-${curve.id}`}
                              aria-pressed={isCurrent}
                              onClick={() => onChangeHarmonicEq({ ...curve.eq })}
                              className={`h-6 rounded-lg border font-mono text-[7.5px] uppercase tracking-[0.1em] transition-colors cursor-pointer ${
                                isCurrent
                                  ? 'border-white/35 bg-white/18 text-white'
                                  : 'border-white/10 bg-white/[0.04] text-white/60 hover:bg-white/10 hover:text-white/90'
                              }`}
                            >
                              {curve.label}
                            </button>
                          );
                        })}
                      </div>

                      {/* 3-Band Frequency Sliders */}
                      <div className="space-y-1.5 pt-0.5">
                        {(
                          [
                            { key: 'low', label: 'Low', freq: '120Hz', hint: 'Warmth' },
                            { key: 'mid', label: 'Mid', freq: '1kHz', hint: 'Presence' },
                            { key: 'high', label: 'High', freq: '4kHz', hint: 'Air' },
                          ] as const
                        ).map(({ key, label, freq, hint }) => {
                          const val = safeHarmonicEq[key];
                          const formatted = `${val > 0 ? '+' : ''}${val} dB`;
                          return (
                            <div key={key} className="space-y-0.5">
                              <div className="flex items-center justify-between gap-2">
                                <label
                                  htmlFor={`audio-eq-slider-${key}`}
                                  className="font-mono text-[8px] uppercase tracking-[0.1em] text-white/75"
                                >
                                  {label}{' '}
                                  <span className="text-white/40">
                                    · {freq} · {hint}
                                  </span>
                                </label>
                                <span
                                  data-testid={`audio-eq-value-${key}`}
                                  className={`font-mono text-[8.5px] tabular-nums tracking-[0.06em] ${
                                    val === 0 ? 'text-white/45' : 'text-white/95'
                                  }`}
                                >
                                  {formatted}
                                </span>
                              </div>
                              <div className="relative flex items-center">
                                <span
                                  aria-hidden="true"
                                  className="pointer-events-none absolute left-1/2 -translate-x-1/2 w-[1px] h-2.5 bg-white/25"
                                />
                                <input
                                  id={`audio-eq-slider-${key}`}
                                  type="range"
                                  min={-12}
                                  max={12}
                                  step={1}
                                  tabIndex={activeTab === 'motion' ? 0 : -1}
                                  data-testid={`audio-eq-slider-${key}`}
                                  aria-label={`${label} frequency (${freq}) harmonic EQ gain in decibels`}
                                  aria-valuetext={formatted}
                                  value={val}
                                  onChange={(e) =>
                                    onChangeHarmonicEq({
                                      ...safeHarmonicEq,
                                      [key]: Number(e.target.value),
                                    })
                                  }
                                  className="read-aloud-eq-slider w-full cursor-pointer"
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="rounded-xl border border-white/12 bg-white/[0.04] p-2.5 space-y-2">
                    <div>
                      <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-white/90">
                        Visualizer Reactivity
                      </div>
                      <p className="mt-0.5 text-[10.5px] leading-snug text-white/55">
                        {motionMode === 'live'
                          ? 'Follows real spoken audio frequencies in real time.'
                          : 'Calm ambient breathing motion independent of audio level.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      tabIndex={activeTab === 'motion' ? 0 : -1}
                      data-testid="audio-motion-mode-toggle"
                      aria-pressed={motionMode === 'live'}
                      onClick={() =>
                        onChangeMotionMode(motionMode === 'live' ? 'ambient' : 'live')
                      }
                      className={`w-full h-8 px-2.5 rounded-lg border font-mono text-[8.5px] uppercase tracking-[0.12em] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        motionMode === 'live'
                          ? 'border-white/30 bg-white/16 text-white'
                          : 'border-white/12 bg-white/[0.05] text-white/75 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {motionMode === 'live' ? (
                        <Activity size={11} aria-hidden="true" />
                      ) : (
                        <Waves size={11} aria-hidden="true" />
                      )}
                      <span>
                        {motionMode === 'live' ? 'Live Audio Spectrum' : 'Ambient CSS Motion'}
                      </span>
                    </button>
                  </div>

                  <div className="rounded-xl border border-white/12 bg-white/[0.04] p-2.5 space-y-2">
                    <div>
                      <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-white/90">
                        Voice ↔ Aesthetic Pairing
                      </div>
                      <p className="mt-0.5 text-[10.5px] leading-snug text-white/55">
                        {linkVoiceToAesthetic
                          ? 'Switching voices automatically applies their matching style.'
                          : 'Keep voice selection and visual color preset independent.'}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1 text-[8px] font-mono uppercase tracking-[0.08em] text-white/55">
                      <span className="px-1.5 py-0.5 rounded-md bg-white/[0.06] border border-white/10">
                        Mimi → Emerald
                      </span>
                      <span className="px-1.5 py-0.5 rounded-md bg-white/[0.06] border border-white/10">
                        Muse → Noir
                      </span>
                      <span className="px-1.5 py-0.5 rounded-md bg-white/[0.06] border border-white/10">
                        Nocturne → Velvet
                      </span>
                    </div>
                    <button
                      type="button"
                      tabIndex={activeTab === 'motion' ? 0 : -1}
                      data-testid="audio-voice-link-toggle"
                      aria-pressed={linkVoiceToAesthetic}
                      onClick={onToggleLinkVoice}
                      className={`w-full h-8 px-2.5 rounded-lg border font-mono text-[8.5px] uppercase tracking-[0.12em] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        linkVoiceToAesthetic
                          ? 'border-emerald-300/40 bg-emerald-500/20 text-emerald-100'
                          : 'border-white/12 bg-white/[0.05] text-white/75 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Link2 size={11} aria-hidden="true" />
                      <span>{linkVoiceToAesthetic ? 'Paired with Voice' : 'Link Voice'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              {renderPresetList(0)}

              {onOpenCustomPalette && (
                <div className="px-1 pt-0.5">
                  <button
                    type="button"
                    data-testid="audio-aesthetic-custom-builder-btn"
                    onClick={onOpenCustomPalette}
                    className="w-full h-8 px-2.5 rounded-xl border border-dashed border-white/20 bg-white/[0.04] hover:bg-white/10 hover:border-white/35 text-white/85 hover:text-white inline-flex items-center justify-center gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.12em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/45"
                  >
                    <Palette size={11} aria-hidden="true" />
                    <span>
                      {aestheticPreset === 'custom'
                        ? 'Edit Custom Palette'
                        : 'Custom Palette Builder'}
                    </span>
                  </button>
                </div>
              )}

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
            </>
          )}

          {enableSpectrumTest && (
            <div
              data-testid="audio-spectrum-test-stage"
              data-running={isTestingSpectrum ? 'true' : 'false'}
              data-reactivity={
                isTestingSpectrum && testSpectrum.isLiveActive ? 'live' : 'ambient'
              }
              style={activeTab === 'builder' ? builderPreviewVars : undefined}
              className="read-aloud-test-stage pt-1.5 border-t border-white/10 px-0.5"
            >
              <div className="read-aloud-test-shell flex items-center gap-1.5 rounded-xl border border-white/12 bg-black/35 px-2 py-1.5 transition-colors">
                <button
                  type="button"
                  data-testid="audio-spectrum-test-preview"
                  aria-label={
                    visualizerMode === 'waveform'
                      ? 'Switch preview visualizer to circular frequency rings'
                      : 'Switch preview visualizer to waveform bars'
                  }
                  title={
                    onToggleVisualizerMode
                      ? visualizerMode === 'waveform'
                        ? 'Click to preview circular frequency rings'
                        : 'Click to preview waveform bars'
                      : undefined
                  }
                  disabled={!onToggleVisualizerMode}
                  onClick={() => onToggleVisualizerMode?.()}
                  className={`h-7 shrink-0 rounded-lg border border-white/10 bg-white/[0.04] inline-flex items-center justify-center transition-colors ${
                    visualizerMode === 'rings' ? 'w-8' : 'px-2 gap-[2.5px]'
                  } ${onToggleVisualizerMode ? 'hover:bg-white/10 hover:border-white/25 cursor-pointer' : 'cursor-default'}`}
                >
                  {visualizerMode === 'waveform' ? (
                    SPECTRUM_TEST_BARS.map((bar, idx) => {
                      const isLiveSample = isTestingSpectrum && testSpectrum.isLiveActive;
                      const liveScale = isLiveSample
                        ? testSpectrum.bands[idx] ?? 0.35
                        : undefined;
                      const eqAdjustedRest = Math.min(
                        1,
                        Math.max(0.2, Number(bar.rest) * (eqBandMultipliers[idx] ?? 1))
                      ).toFixed(3);
                      return (
                        <span
                          key={idx}
                          aria-hidden="true"
                          style={
                            {
                              '--wave-dur': bar.dur,
                              '--wave-delay': bar.delay,
                              '--wave-tint-delay': bar.tintDelay,
                              '--wave-peak': bar.peak,
                              '--wave-mid': bar.mid,
                              '--wave-high': bar.high,
                              '--wave-static': eqAdjustedRest,
                              ...(liveScale !== undefined
                                ? { '--live-scale': liveScale.toFixed(3) }
                                : {}),
                            } as React.CSSProperties
                          }
                          className={`block w-[2px] h-4 rounded-full ${
                            isTestingSpectrum
                              ? isLiveSample
                                ? 'read-aloud-wave-bar read-aloud-wave-bar--live'
                                : 'read-aloud-wave-bar'
                              : 'read-aloud-test-bar-idle'
                          }`}
                        />
                      );
                    })
                  ) : (
                    <span
                      aria-hidden="true"
                      className="relative w-5 h-5 flex items-center justify-center"
                    >
                      <span
                        style={{ '--ring-delay': '0s' } as React.CSSProperties}
                        className={`read-aloud-reticle-outer absolute inset-0 rounded-full border ${
                          isTestingSpectrum
                            ? 'read-aloud-reticle-ring'
                            : 'opacity-45'
                        }`}
                      />
                      <span
                        style={{ '--ring-delay': '0.35s' } as React.CSSProperties}
                        className={`read-aloud-reticle-inner absolute inset-[4px] rounded-full border ${
                          isTestingSpectrum
                            ? 'read-aloud-reticle-ring'
                            : 'opacity-45'
                        }`}
                      />
                      <span
                        style={
                          isTestingSpectrum && testSpectrum.isLiveActive
                            ? ({
                                transform: `scale(${(
                                  0.88 +
                                  testSpectrum.energy * 0.72
                                ).toFixed(2)})`,
                              } as React.CSSProperties)
                            : undefined
                        }
                        className="read-aloud-reticle-core w-1.5 h-1.5 rounded-full transition-transform duration-100"
                      />
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  data-testid="audio-spectrum-test-trigger"
                  aria-pressed={isTestingSpectrum}
                  onClick={() => setIsTestingSpectrum((prev) => !prev)}
                  title={
                    isTestingSpectrum
                      ? 'Stop live audio spectrum test'
                      : `Run a live ${motionMode} ${visualizerMode} preview`
                  }
                  className={`flex-1 min-w-0 h-7 px-2 rounded-full border font-mono text-[8px] uppercase tracking-[0.11em] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/45 ${
                    isTestingSpectrum
                      ? 'border-white/35 bg-white/18 text-white'
                      : 'border-white/14 bg-white/[0.06] hover:bg-white/14 text-white/85 hover:text-white'
                  }`}
                >
                  {isTestingSpectrum ? (
                    <>
                      <Square size={8.5} className="fill-current shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {isUsingWebAudio && testSpectrum.isLiveActive
                          ? 'Stop Live'
                          : 'Stop Test'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Play size={9.5} className="fill-current shrink-0" aria-hidden="true" />
                      <span className="truncate">Test Spectrum</span>
                    </>
                  )}
                </button>

                {enableTabs && onChangeHarmonicEq && (
                  <button
                    type="button"
                    data-testid="audio-eq-quick-btn"
                    aria-pressed={activeTab === 'motion'}
                    aria-label="Open Acoustic Frequency EQ sliders"
                    title={
                      eqIsFlat
                        ? 'Fine-tune Acoustic Frequency EQ harmonics'
                        : `Acoustic EQ active (${safeHarmonicEq.low >= 0 ? '+' : ''}${safeHarmonicEq.low} / ${safeHarmonicEq.mid >= 0 ? '+' : ''}${safeHarmonicEq.mid} / ${safeHarmonicEq.high >= 0 ? '+' : ''}${safeHarmonicEq.high} dB)`
                    }
                    onClick={() => {
                      setActiveTab('motion');
                      tabRefs.current.motion?.focus();
                    }}
                    className={`h-7 px-2 shrink-0 rounded-full border font-mono text-[7.5px] uppercase tracking-[0.1em] inline-flex items-center gap-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/45 ${
                      !eqIsFlat
                        ? 'border-emerald-300/40 bg-emerald-500/20 text-emerald-100'
                        : activeTab === 'motion'
                        ? 'border-white/30 bg-white/16 text-white'
                        : 'border-white/12 bg-white/[0.04] hover:bg-white/12 text-white/70 hover:text-white'
                    }`}
                  >
                    <SlidersHorizontal size={9.5} aria-hidden="true" />
                    <span>EQ</span>
                  </button>
                )}

                <button
                  type="button"
                  data-testid="audio-spectrum-test-mute"
                  aria-pressed={isTestMuted}
                  aria-label={isTestMuted ? 'Unmute test tone' : 'Mute test tone'}
                  title={
                    isTestMuted
                      ? 'Silent visual FFT preview (click to unmute tone)'
                      : 'Gentle harmonic tone enabled (click to mute)'
                  }
                  onClick={() => setIsTestMuted((prev) => !prev)}
                  className={`h-7 w-7 shrink-0 rounded-full border inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/45 ${
                    isTestMuted
                      ? 'border-amber-300/35 bg-amber-400/15 text-amber-100'
                      : 'border-white/12 bg-white/[0.04] hover:bg-white/12 text-white/70 hover:text-white'
                  }`}
                >
                  {isTestMuted ? (
                    <VolumeX size={10.5} aria-hidden="true" />
                  ) : (
                    <Volume2 size={10.5} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          )}

          {showExportJson && (
            <div className="pt-1.5 border-t border-white/10 space-y-1.5 px-0.5">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  data-testid="audio-aesthetic-export-json-btn"
                  onClick={() => void handleCopyExportJson()}
                  title="Copy active palette & waveform configuration as JSON snippet"
                  className={`flex-1 h-7 px-2.5 rounded-full border font-mono text-[8px] uppercase tracking-[0.11em] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/45 ${
                    copiedJson
                      ? 'border-emerald-300/45 bg-emerald-500/20 text-emerald-100'
                      : 'border-white/15 bg-white/[0.06] hover:bg-white/14 text-white/85 hover:text-white'
                  }`}
                >
                  {copiedJson ? (
                    <>
                      <Check size={10} aria-hidden="true" />
                      <span>Copied JSON</span>
                    </>
                  ) : (
                    <>
                      <Braces size={10} aria-hidden="true" />
                      <span>Export JSON</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  data-testid="audio-aesthetic-json-preview-toggle"
                  aria-expanded={showJsonPreview}
                  onClick={() => setShowJsonPreview((prev) => !prev)}
                  title={showJsonPreview ? 'Hide JSON snippet preview' : 'Preview JSON snippet'}
                  aria-label={showJsonPreview ? 'Hide JSON snippet preview' : 'Preview JSON snippet'}
                  className={`h-7 px-2 rounded-full border font-mono text-[7.5px] uppercase tracking-[0.1em] transition-colors cursor-pointer ${
                    showJsonPreview
                      ? 'border-white/30 bg-white/16 text-white'
                      : 'border-white/12 bg-white/[0.04] hover:bg-white/12 text-white/65 hover:text-white'
                  }`}
                >
                  {showJsonPreview ? 'Hide' : 'View'}
                </button>
                <button
                  type="button"
                  data-testid="audio-aesthetic-download-json-btn"
                  onClick={handleDownloadExportJson}
                  title="Download active configuration as .json file"
                  aria-label="Download active configuration as JSON file"
                  className="h-7 w-7 shrink-0 rounded-full border border-white/12 bg-white/[0.04] hover:bg-white/12 text-white/75 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Download size={10} aria-hidden="true" />
                </button>
              </div>
              {showJsonPreview && (
                <pre
                  data-testid="audio-aesthetic-json-preview"
                  className="max-h-32 overflow-auto rounded-xl border border-white/12 bg-black/50 p-2 font-mono text-[9px] leading-relaxed text-emerald-100/90 select-all"
                >
                  {exportJsonString}
                </pre>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
