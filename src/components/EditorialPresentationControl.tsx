import React, { useEffect, useState } from 'react';
import {
  BookmarkPlus,
  BookOpen,
  Check,
  Columns2,
  LayoutGrid,
  MoveHorizontal,
  MoveVertical,
  ScrollText,
  SlidersHorizontal,
  Star,
  Trash2,
  Type,
  Vibrate,
} from 'lucide-react';
import {
  applyCustomFontPairing,
  applyEditorialPreset,
  applyFontPairing,
  EDITORIAL_LAYOUT_PRESETS,
  EDITORIAL_MARGIN_PRESETS,
  EditorialCustomMargins,
  EditorialImageCadence,
  EditorialLayoutPresetId,
  EditorialMarginPreset,
  EditorialPresentation,
  EditorialReadingMode,
  EditorialSpacingMode,
  EditorialTypographyStyle,
  normalizeEditorialPresentation,
  OPTICAL_SCALE_PRESETS,
  ORDERED_EDITORIAL_PRESETS,
  ORDERED_MARGIN_PRESETS,
  resolveEditorialPresentationTokens,
  ZINE_EDITORIAL_FONT_FACES,
  ZINE_FONT_PAIRING_OPTIONS,
  ZineEditorialFontFaceId,
  ZineFontPairingId,
} from '../utils/editorialPresentation';
import {
  CustomEditorialPreset,
  MIMI_CUSTOM_EDITORIAL_PRESETS_UPDATED_EVENT,
  applyCustomEditorialPreset,
  deleteCustomEditorialPreset,
  detectActiveCustomEditorialPreset,
  getCustomPresetFaceSummary,
  loadCustomEditorialPresets,
  saveCustomEditorialPreset,
  suggestCustomPresetName,
  toggleFavoriteCustomEditorialPreset,
} from '../utils/customEditorialPresets';
import {
  saveEditorialHapticsPreference,
  triggerEditorialHaptic,
} from '../utils/editorialHaptics';

interface EditorialPresentationControlProps {
  value: EditorialPresentation;
  onChange: (next: EditorialPresentation) => void;
  source?: EditorialPresentation['source'];
  compact?: boolean;
  title?: string;
  subtitle?: string;
  showReadingMode?: boolean;
}

const PresetThumbnail: React.FC<{
  presetId: EditorialLayoutPresetId;
  active: boolean;
}> = ({ presetId, active }) => {
  const ink = active ? 'bg-nous-text' : 'bg-nous-subtle/60';
  const plate = active
    ? 'bg-[#109E6C]/25 border-[#109E6C]'
    : 'bg-nous-border/45 border-nous-border';

  if (presetId === 'asymmetric-monograph') {
    return (
      <div className="w-full h-14 bg-nous-base border border-nous-border p-1.5 grid grid-cols-12 gap-1.5">
        <div className={`col-span-7 border ${plate}`} />
        <div className="col-span-5 flex flex-col justify-between py-0.5">
          <div className={`h-1.5 w-5/6 ${ink}`} />
          <div className="space-y-1">
            <div className="h-1 w-full bg-nous-subtle/40" />
            <div className="h-1 w-4/5 bg-nous-subtle/40" />
            <div className="h-1 w-3/4 bg-nous-subtle/35" />
          </div>
        </div>
      </div>
    );
  }

  if (presetId === 'balanced-folio') {
    return (
      <div className="w-full h-14 bg-nous-base border border-nous-border p-1.5 grid grid-cols-12 gap-1.5">
        <div className={`col-span-6 border ${plate}`} />
        <div className="col-span-6 flex flex-col items-center justify-center gap-1">
          <div className={`h-1.5 w-4/5 ${ink}`} />
          <div className="h-1 w-full bg-nous-subtle/40" />
          <div className="h-1 w-5/6 bg-nous-subtle/35" />
        </div>
      </div>
    );
  }

  if (presetId === 'gallery-plate') {
    return (
      <div className="w-full h-14 bg-nous-base border border-nous-border p-1.5 flex flex-col gap-1">
        <div className={`flex-1 border ${plate}`} />
        <div className="flex items-center justify-between gap-2">
          <div className={`h-1.5 w-2/5 ${ink}`} />
          <div className="h-1 w-1/3 bg-nous-subtle/40" />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-14 bg-nous-base border border-nous-border p-1.5 grid grid-cols-12 gap-1.5">
      <div className="col-span-8 flex flex-col justify-between py-0.5">
        <div className={`h-1.5 w-3/4 ${ink}`} />
        <div className="grid grid-cols-2 gap-1">
          <div className="space-y-1">
            <div className="h-1 w-full bg-nous-subtle/40" />
            <div className="h-1 w-5/6 bg-nous-subtle/35" />
          </div>
          <div className="space-y-1">
            <div className="h-1 w-full bg-nous-subtle/40" />
            <div className="h-1 w-4/5 bg-nous-subtle/35" />
          </div>
        </div>
      </div>
      <div className={`col-span-4 border ${plate}`} />
    </div>
  );
};

export const EditorialPresentationControl: React.FC<EditorialPresentationControlProps> = ({
  value,
  onChange,
  source = 'studio-override',
  compact = false,
  title = 'Editorial Presentation',
  subtitle = 'Calibrate optical typography scale, custom plate margins, spacing, and reading mode without regenerating copy.',
  showReadingMode = true,
}) => {
  const presentation = normalizeEditorialPresentation(value);
  const tokens = resolveEditorialPresentationTokens(presentation);
  const plateOne = tokens.getPlateGridSpans(0);
  const hapticsOn = tokens.hapticsEnabled;

  const [savedPresets, setSavedPresets] = useState<CustomEditorialPreset[]>(() =>
    loadCustomEditorialPresets()
  );
  const [customPresetName, setCustomPresetName] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    const syncPresets = () => setSavedPresets(loadCustomEditorialPresets());
    window.addEventListener(MIMI_CUSTOM_EDITORIAL_PRESETS_UPDATED_EVENT, syncPresets);
    window.addEventListener('storage', syncPresets);
    return () => {
      window.removeEventListener(
        MIMI_CUSTOM_EDITORIAL_PRESETS_UPDATED_EVENT,
        syncPresets
      );
      window.removeEventListener('storage', syncPresets);
    };
  }, []);

  const activeCustomPreset = detectActiveCustomEditorialPreset(
    presentation,
    savedPresets
  );

  const updateField = <K extends keyof EditorialPresentation>(
    key: K,
    nextVal: EditorialPresentation[K],
    hapticCue: 'preset_select' | 'margin_tick' | 'ui_detent' | null = 'ui_detent'
  ) => {
    if (hapticCue) {
      triggerEditorialHaptic(hapticCue, { enabled: hapticsOn });
    }
    onChange(
      normalizeEditorialPresentation({
        ...presentation,
        [key]: nextVal,
        ...(key === 'typography'
          ? { fontPairing: undefined, customFontPairing: undefined }
          : {}),
        source,
        updatedAt: new Date().toISOString(),
      })
    );
  };

  const selectFontPairing = (pairingId: ZineFontPairingId) => {
    triggerEditorialHaptic('preset_select', { enabled: hapticsOn });
    onChange(
      normalizeEditorialPresentation({
        ...applyFontPairing(presentation, pairingId),
        source,
        updatedAt: new Date().toISOString(),
      })
    );
  };

  const updateCustomFontFace = (
    role: 'displayFaceId' | 'bodyFaceId' | 'metaFaceId',
    faceId: ZineEditorialFontFaceId
  ) => {
    triggerEditorialHaptic('preset_select', { enabled: hapticsOn });
    onChange(
      normalizeEditorialPresentation({
        ...applyCustomFontPairing(presentation, {
          displayFaceId:
            role === 'displayFaceId' ? faceId : tokens.fonts.displayFaceId,
          bodyFaceId: role === 'bodyFaceId' ? faceId : tokens.fonts.bodyFaceId,
          metaFaceId: role === 'metaFaceId' ? faceId : tokens.fonts.metaFaceId,
        }),
        source,
        updatedAt: new Date().toISOString(),
      })
    );
  };

  const handleSaveCustomPreset = (event?: React.FormEvent) => {
    if (event) event.preventDefault();
    const { preset, presets } = saveCustomEditorialPreset({
      name: customPresetName.trim() || suggestCustomPresetName(presentation),
      presentation,
      isFavorite: true,
    });
    setSavedPresets(presets);
    setCustomPresetName('');
    setSavedNotice(preset.name);
    triggerEditorialHaptic('preset_select', { enabled: hapticsOn });
    onChange(
      applyCustomEditorialPreset(presentation, preset, {
        source,
        preserveReadingMode: false,
      })
    );
    window.setTimeout(() => {
      setSavedNotice((prev) => (prev === preset.name ? null : prev));
    }, 2400);
  };

  const handleApplySavedCustomPreset = (preset: CustomEditorialPreset) => {
    triggerEditorialHaptic('preset_select', { enabled: hapticsOn });
    onChange(
      applyCustomEditorialPreset(presentation, preset, {
        source,
        preserveReadingMode: false,
      })
    );
  };

  const handleToggleFavoritePreset = (
    event: React.MouseEvent,
    presetId: string
  ) => {
    event.stopPropagation();
    triggerEditorialHaptic('margin_tick', { enabled: hapticsOn });
    setSavedPresets(toggleFavoriteCustomEditorialPreset(presetId));
  };

  const handleDeleteSavedPreset = (
    event: React.MouseEvent,
    presetId: string
  ) => {
    event.stopPropagation();
    triggerEditorialHaptic('margin_tick', { enabled: hapticsOn });
    setSavedPresets(deleteCustomEditorialPreset(presetId));
  };

  const applyMarginPreset = (presetId: Exclude<EditorialMarginPreset, 'custom'>) => {
    triggerEditorialHaptic('preset_select', { enabled: hapticsOn });
    onChange(
      normalizeEditorialPresentation({
        ...presentation,
        marginPreset: presetId,
        customMargins: { ...EDITORIAL_MARGIN_PRESETS[presetId].margins },
        source,
        updatedAt: new Date().toISOString(),
      })
    );
  };

  const updateCustomMarginField = <K extends keyof EditorialCustomMargins>(
    field: K,
    nextVal: number
  ) => {
    triggerEditorialHaptic('margin_tick', { enabled: hapticsOn });
    onChange(
      normalizeEditorialPresentation({
        ...presentation,
        marginPreset: 'custom',
        customMargins: {
          ...tokens.margins,
          [field]: nextVal,
        },
        source,
        updatedAt: new Date().toISOString(),
      })
    );
  };

  const handleToggleHaptics = () => {
    const next = !hapticsOn;
    saveEditorialHapticsPreference(next);
    if (next) {
      triggerEditorialHaptic('plate_settle', { enabled: true });
    }
    onChange(
      normalizeEditorialPresentation({
        ...presentation,
        hapticsEnabled: next,
        source,
        updatedAt: new Date().toISOString(),
      })
    );
  };

  return (
    <div
      data-testid="editorial-presentation-control"
      className={`rounded-xl border border-nous-border bg-nous-surface text-nous-text ${
        compact ? 'p-4 sm:p-5 space-y-5' : 'p-5 sm:p-6 space-y-5'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-nous-border/70 pb-3.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400">
            <LayoutGrid size={12} className="shrink-0" />
            <span className="truncate">{title}</span>
          </div>
          <p className="font-sans text-xs text-nous-subtle mt-1 max-w-xl leading-relaxed">
            {subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="editorial-haptics-toggle"
            onClick={handleToggleHaptics}
            aria-pressed={hapticsOn}
            title="Toggle subtle tactile haptics during page turns and margin adjustments"
            className={`px-2.5 py-1.5 border font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
              hapticsOn
                ? 'border-[#109E6C] bg-[#109E6C]/10 text-[#0D7A53] dark:text-emerald-300'
                : 'border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text'
            }`}
          >
            <Vibrate size={11} className="shrink-0" />
            <span>Haptics {hapticsOn ? 'On' : 'Off'}</span>
          </button>

          {showReadingMode && (
            <div
              role="group"
              aria-label="Reading Mode"
              className="inline-flex shrink-0 border border-nous-border bg-nous-base"
            >
              {(
                [
                  {
                    id: 'scroll' as EditorialReadingMode,
                    label: 'Scroll',
                    title: 'Continuous vertical editorial scroll across all plates',
                    Icon: ScrollText,
                  },
                  {
                    id: 'spread' as EditorialReadingMode,
                    label: 'Spread / Lightbox',
                    title: 'Single-plate exhibition lightbox viewer with Prev/Next spread navigation',
                    Icon: BookOpen,
                  },
                ] as const
              ).map(({ id, label, title: modeTitle, Icon }) => {
                const active = presentation.readingMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    title={modeTitle}
                    data-testid={`reading-mode-${id}`}
                    onClick={() => updateField('readingMode', id, 'preset_select')}
                    className={`px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-nous-text text-nous-base font-semibold'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    <Icon size={12} className="shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Visual Preset Cards — 2x2 in Tailor/Studio compact panels, 4-up in full-width reader drawer */}
      <div
        data-testid="editorial-preset-grid"
        className={
          compact
            ? 'grid grid-cols-1 sm:grid-cols-2 gap-3'
            : 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3'
        }
      >
        {ORDERED_EDITORIAL_PRESETS.map((preset) => {
          const active = presentation.preset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              data-testid={`layout-preset-${preset.id}`}
              onClick={() => {
                triggerEditorialHaptic('preset_select', { enabled: hapticsOn });
                onChange(
                  applyEditorialPreset(preset.id, {
                    source,
                    preserveReadingMode: presentation.readingMode,
                    preserveHapticsEnabled: hapticsOn,
                  })
                );
              }}
              className={`min-w-0 text-left p-3.5 border transition-colors cursor-pointer space-y-2.5 ${
                active
                  ? 'border-nous-text bg-nous-base ring-1 ring-[#109E6C]/35'
                  : 'border-nous-border bg-nous-base/65 hover:border-nous-subtle'
              }`}
            >
              <PresetThumbnail presetId={preset.id} active={active} />
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-serif italic text-[15px] text-nous-text leading-tight truncate">
                    {preset.name}
                  </span>
                  {active && (
                    <span className="font-mono text-[9px] uppercase tracking-widest text-[#0D7A53] dark:text-emerald-400 font-semibold shrink-0">
                      Active
                    </span>
                  )}
                </div>
                <p className="font-sans text-[11px] text-nous-subtle mt-1 leading-snug">
                  {preset.tagline}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Curated Editorial Font Pairing Selector */}
      <div
        data-testid="editorial-font-pairing-panel"
        className="pt-3.5 border-t border-nous-border/70 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle flex items-center gap-1.5">
            <Type size={11} className="shrink-0 text-[#0D7A53] dark:text-emerald-400" />
            <span>Editorial Font Pairing</span>
          </span>
          <span className="font-mono text-[10px] text-nous-text truncate">
            {tokens.fonts.pairing.label} · {tokens.fonts.pairing.pairSummary}
          </span>
        </div>

        <div
          role="radiogroup"
          aria-label="Editorial Font Pairings"
          className={
            compact
              ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5'
              : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5'
          }
        >
          {ZINE_FONT_PAIRING_OPTIONS.map((pairing) => {
            const active =
              !presentation.customFontPairing && tokens.fonts.pairingId === pairing.id;
            return (
              <button
                key={pairing.id}
                type="button"
                role="radio"
                aria-checked={active}
                data-testid={`editorial-font-pairing-${pairing.id}`}
                onClick={() => selectFontPairing(pairing.id)}
                className={`min-w-0 text-left p-3 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                  active
                    ? 'border-[#109E6C] bg-nous-base ring-1 ring-[#109E6C]/35'
                    : 'border-nous-border bg-nous-base/65 hover:border-nous-subtle'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-nous-text truncate">
                    {pairing.label}
                  </span>
                  <span
                    className={`font-mono text-[8.5px] uppercase tracking-wider shrink-0 ${
                      active
                        ? 'text-[#0D7A53] dark:text-emerald-400 font-semibold'
                        : 'text-nous-subtle'
                    }`}
                  >
                    {active ? 'Active' : pairing.categoryLabel}
                  </span>
                </div>

                <div
                  style={{ fontFamily: pairing.headingFont }}
                  className={`${pairing.headingClass} text-[15px] text-nous-text leading-tight truncate`}
                >
                  Silence Framed in Margin
                </div>
                <p
                  style={{ fontFamily: pairing.bodyFont }}
                  className={`${pairing.bodyClass} text-[11.5px] text-nous-subtle leading-snug truncate`}
                >
                  {pairing.displayName} + {pairing.bodyName}
                </p>
              </button>
            );
          })}
        </div>

        {/* Mix-and-Match Font Combination & Save Custom Editorial Preset */}
        <div
          data-testid="custom-editorial-preset-studio"
          className="rounded-xl border border-nous-border bg-nous-base p-3.5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
              Custom Combination &amp; Saved Presets
            </span>
            <span className="font-mono text-[9.5px] text-[#0D7A53] dark:text-emerald-400">
              {savedPresets.length === 0
                ? 'Mix faces & save your favorites'
                : `${savedPresets.length} saved preset${savedPresets.length === 1 ? '' : 's'}`}
            </span>
          </div>

          {/* Mix-and-Match Display / Body / Caption Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="block min-w-0 space-y-1">
              <span className="font-mono text-[9px] uppercase tracking-[0.15em] text-nous-subtle block truncate">
                Display Headline
              </span>
              <select
                aria-label="Custom Display Headline Font"
                data-testid="custom-mix-display-select"
                value={tokens.fonts.displayFaceId}
                onChange={(e) =>
                  updateCustomFontFace(
                    'displayFaceId',
                    e.target.value as ZineEditorialFontFaceId
                  )
                }
                className="w-full min-w-0 px-2.5 py-1.5 rounded-lg border border-nous-border bg-nous-surface/70 font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              >
                {ZINE_EDITORIAL_FONT_FACES.map((face) => (
                  <option key={face.id} value={face.id}>
                    {face.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block min-w-0 space-y-1">
              <span className="font-mono text-[9px] uppercase tracking-[0.15em] text-nous-subtle block truncate">
                Body Copy
              </span>
              <select
                aria-label="Custom Body Copy Font"
                data-testid="custom-mix-body-select"
                value={tokens.fonts.bodyFaceId}
                onChange={(e) =>
                  updateCustomFontFace(
                    'bodyFaceId',
                    e.target.value as ZineEditorialFontFaceId
                  )
                }
                className="w-full min-w-0 px-2.5 py-1.5 rounded-lg border border-nous-border bg-nous-surface/70 font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              >
                {ZINE_EDITORIAL_FONT_FACES.map((face) => (
                  <option key={face.id} value={face.id}>
                    {face.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block min-w-0 space-y-1">
              <span className="font-mono text-[9px] uppercase tracking-[0.15em] text-nous-subtle block truncate">
                Captions &amp; Meta
              </span>
              <select
                aria-label="Custom Captions and Meta Font"
                data-testid="custom-mix-meta-select"
                value={tokens.fonts.metaFaceId}
                onChange={(e) =>
                  updateCustomFontFace(
                    'metaFaceId',
                    e.target.value as ZineEditorialFontFaceId
                  )
                }
                className="w-full min-w-0 px-2.5 py-1.5 rounded-lg border border-nous-border bg-nous-surface/70 font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              >
                {ZINE_EDITORIAL_FONT_FACES.map((face) => (
                  <option key={face.id} value={face.id}>
                    {face.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Save Current Combination as Custom Editorial Preset */}
          <form
            onSubmit={handleSaveCustomPreset}
            data-testid="editorial-save-custom-preset-form"
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1"
          >
            <input
              type="text"
              value={customPresetName}
              onChange={(e) => setCustomPresetName(e.target.value)}
              placeholder={`Name preset (e.g. ${suggestCustomPresetName(presentation)})`}
              maxLength={64}
              aria-label="Name for custom editorial preset"
              data-testid="editorial-custom-preset-name-input"
              className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-nous-border bg-nous-surface/60 font-sans text-xs text-nous-text placeholder:text-nous-subtle/75 focus:outline-none focus:border-[#109E6C]"
            />
            <button
              type="submit"
              data-testid="editorial-save-custom-preset-btn"
              className="px-3.5 py-2 rounded-xl bg-[#0D7A53] hover:bg-[#0A6444] text-white font-mono text-[10px] uppercase tracking-[0.14em] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <BookmarkPlus size={12} className="shrink-0" />
              <span>Save Editorial Preset</span>
            </button>
          </form>

          {savedNotice && (
            <div
              role="status"
              data-testid="editorial-custom-preset-saved-notice"
              className="px-2.5 py-1.5 rounded-lg bg-[#109E6C]/12 border border-[#109E6C]/35 font-mono text-[9.5px] text-[#0D7A53] dark:text-emerald-300 flex items-center gap-1.5"
            >
              <Check size={11} className="shrink-0" />
              <span className="truncate">
                Saved “{savedNotice}” — available across Studio &amp; Reader
              </span>
            </div>
          )}

          {/* Saved Custom Editorial Presets Library */}
          {savedPresets.length > 0 && (
            <div
              data-testid="editorial-saved-custom-presets-grid"
              className={`pt-2 border-t border-nous-border/70 ${
                compact
                  ? 'grid grid-cols-1 sm:grid-cols-2 gap-2'
                  : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2'
              }`}
            >
              {savedPresets.map((preset) => {
                const isActive = activeCustomPreset?.id === preset.id;
                const summary = getCustomPresetFaceSummary(preset);
                const layoutShort =
                  EDITORIAL_LAYOUT_PRESETS[preset.presentation.preset]?.name ||
                  'Monograph';
                return (
                  <div
                    key={preset.id}
                    role="button"
                    tabIndex={0}
                    data-testid={`editorial-saved-preset-card-${preset.id}`}
                    onClick={() => handleApplySavedCustomPreset(preset)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleApplySavedCustomPreset(preset);
                      }
                    }}
                    className={`min-w-0 text-left p-2.5 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                      isActive
                        ? 'border-[#109E6C] bg-[#109E6C]/8 ring-1 ring-[#109E6C]/35'
                        : 'border-nous-border bg-nous-surface/50 hover:border-nous-subtle'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-nous-text truncate">
                        {preset.name}
                      </span>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          aria-label={
                            preset.isFavorite
                              ? `Remove ${preset.name} from favorites`
                              : `Favorite ${preset.name}`
                          }
                          data-testid={`editorial-saved-preset-fav-${preset.id}`}
                          onClick={(e) => handleToggleFavoritePreset(e, preset.id)}
                          className="p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          <Star
                            size={11}
                            className={
                              preset.isFavorite
                                ? 'fill-amber-500 text-amber-500'
                                : 'text-nous-subtle'
                            }
                          />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete saved preset ${preset.name}`}
                          data-testid={`editorial-saved-preset-delete-${preset.id}`}
                          onClick={(e) => handleDeleteSavedPreset(e, preset.id)}
                          className="p-1 rounded-md text-nous-subtle hover:text-red-600 dark:hover:text-red-400 hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </div>

                    <div
                      style={{ fontFamily: summary.displayFace.fontFamily }}
                      className={`${summary.displayFace.headingClass} text-[14px] text-nous-text leading-tight truncate`}
                    >
                      Silence Framed in Margin
                    </div>

                    <div className="flex items-center justify-between gap-2 font-mono text-[8.5px] text-nous-subtle">
                      <span className="truncate">{summary.pairSummary}</span>
                      <span className="shrink-0">
                        {layoutShort.split(' ')[0]} · {preset.presentation.opticalScale ?? 100}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Fine Editorial Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-3.5 border-t border-nous-border/70">
        <label className="block min-w-0 space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle block truncate">
            Typography
          </span>
          <select
            aria-label="Editorial Typography"
            value={presentation.typography}
            onChange={(e) =>
              updateField('typography', e.target.value as EditorialTypographyStyle, 'preset_select')
            }
            className="w-full min-w-0 px-3 py-2 border border-nous-border bg-nous-base font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
          >
            <option value="editorial-serif">Serif (Cormorant Garamond)</option>
            <option value="book-serif">Book Serif (Source Serif 4)</option>
            <option value="atelier-sans">Sans-Serif (Plus Jakarta Sans)</option>
            <option value="archival-mono">Monospace (JetBrains Mono)</option>
          </select>
        </label>

        <label className="block min-w-0 space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle block truncate">
            Paperspace & Spacing
          </span>
          <select
            aria-label="Editorial Spacing"
            value={presentation.spacing}
            onChange={(e) =>
              updateField('spacing', e.target.value as EditorialSpacingMode, 'preset_select')
            }
            className="w-full min-w-0 px-3 py-2 border border-nous-border bg-nous-base font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
          >
            <option value="generous">Generous (Archival Margins)</option>
            <option value="balanced">Balanced (Gallery Folio)</option>
            <option value="compact">Compact (Dossier Broadsheet)</option>
          </select>
        </label>

        <label className="block min-w-0 space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle block truncate">
            Image Cadence
          </span>
          <select
            aria-label="Editorial Image Cadence"
            value={presentation.imageCadence}
            onChange={(e) =>
              updateField('imageCadence', e.target.value as EditorialImageCadence, 'preset_select')
            }
            className="w-full min-w-0 px-3 py-2 border border-nous-border bg-nous-base font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
          >
            <option value="cinematic-alternating">Cinematic Alternating</option>
            <option value="paired-spread">Paired Exhibition Spread</option>
            <option value="plate-led">Plate-Led Full Sequence</option>
            <option value="essay-led">Essay-Led Margin Plates</option>
          </select>
        </label>
      </div>

      {/* Optical Typography Hierarchy Scaling & Custom Plate Margins */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-3.5 border-t border-nous-border/70">
        {/* Optical Scale Panel */}
        <div
          data-testid="editorial-optical-scale-panel"
          className="border border-nous-border bg-nous-base p-3.5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle flex items-center gap-1.5">
              <Type size={11} className="shrink-0 text-[#0D7A53] dark:text-emerald-400" />
              <span>Optical Typography Scale</span>
            </span>
            <span className="font-mono text-[10.5px] font-semibold text-nous-text tabular-nums">
              {tokens.optical.scalePct}% · {tokens.optical.bodyRem.toFixed(2)}rem
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {OPTICAL_SCALE_PRESETS.map((opt) => {
              const active = tokens.optical.scalePct === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  title={opt.note}
                  data-testid={`optical-scale-preset-${opt.value}`}
                  onClick={() => updateField('opticalScale', opt.value, 'preset_select')}
                  className={`px-2 py-1.5 border font-mono text-[9.5px] uppercase tracking-wider transition-colors cursor-pointer text-center tabular-nums ${
                    active
                      ? 'border-nous-text bg-nous-text text-nous-base font-semibold'
                      : 'border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text hover:border-nous-subtle'
                  }`}
                >
                  <div>{opt.label}</div>
                  <div className="text-[8.5px] opacity-80">{opt.value}%</div>
                </button>
              );
            })}
          </div>

          <div className="space-y-1">
            <input
              type="range"
              min={85}
              max={125}
              step={1}
              value={tokens.optical.scalePct}
              aria-label="Optical Typography Scale"
              onChange={(e) =>
                updateField('opticalScale', Number(e.target.value), 'margin_tick')
              }
              className="w-full accent-[#109E6C] cursor-pointer"
            />
            <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-widest text-nous-subtle tabular-nums">
              <span>85% Intimate</span>
              <span>
                Track {tokens.optical.plateHeadlineStyle.letterSpacing} · Lead{' '}
                {tokens.optical.bodyStyle.lineHeight}
              </span>
              <span>125% Large</span>
            </div>
          </div>

          {/* Live Optical Type Hierarchy Specimen */}
          <div
            data-testid="optical-specimen-preview"
            className="border-t border-nous-border/70 pt-2.5 space-y-1 overflow-hidden"
          >
            <div
              className="font-mono uppercase text-nous-subtle"
              style={tokens.optical.kickerStyle}
            >
              PLATE 01 · ARCHIVAL SPECIMEN
            </div>
            <div
              className={`${tokens.fonts.headingClass} text-nous-text truncate`}
              style={{
                fontFamily: tokens.fonts.heading,
                fontSize: `calc(1.18rem * ${tokens.optical.scaleFactor})`,
                lineHeight: tokens.optical.plateHeadlineStyle.lineHeight,
                letterSpacing: tokens.optical.plateHeadlineStyle.letterSpacing,
              }}
            >
              Silence Framed in Porcelain Margin
            </div>
            <p
              className={`${tokens.fonts.bodyClass} text-nous-subtle line-clamp-2`}
              style={{
                fontFamily: tokens.fonts.body,
                fontSize: `calc(0.84rem * ${tokens.optical.scaleFactor})`,
                lineHeight: tokens.optical.bodyStyle.lineHeight,
                letterSpacing: tokens.optical.bodyStyle.letterSpacing,
              }}
            >
              Optical tracking tightens across display scales while body measure and leading adapt cleanly.
            </p>
          </div>
        </div>

        {/* Custom Margins & Measure Panel */}
        <div
          data-testid="editorial-margins-panel"
          className="border border-nous-border bg-nous-base p-3.5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
              Custom Plate Margins & Measure
            </span>
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-400 tabular-nums">
              {tokens.margins.preset === 'custom' ? 'Custom' : tokens.margins.preset} ·{' '}
              {tokens.margins.inlinePx}×{tokens.margins.blockPx}px · {tokens.margins.measureCh}ch
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {ORDERED_MARGIN_PRESETS.map((mp) => {
              const active = tokens.margins.preset === mp.id;
              return (
                <button
                  key={mp.id}
                  type="button"
                  title={mp.tagline}
                  data-testid={`margin-preset-${mp.id}`}
                  onClick={() => applyMarginPreset(mp.id)}
                  className={`px-2 py-1.5 border font-mono text-[9.5px] uppercase tracking-wider transition-colors cursor-pointer text-center ${
                    active
                      ? 'border-nous-text bg-nous-text text-nous-base font-semibold'
                      : 'border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text hover:border-nous-subtle'
                  }`}
                >
                  <div>{mp.label}</div>
                  <div className="text-[8.5px] opacity-80 tabular-nums">
                    {mp.margins.inlinePx}px
                  </div>
                </button>
              );
            })}
          </div>

          <div className="space-y-2.5 pt-0.5">
            <div className="space-y-1">
              <div className="flex items-center justify-between font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle">
                <span className="flex items-center gap-1.5">
                  <MoveHorizontal size={10} className="shrink-0" />
                  <span>Horizontal Margin</span>
                </span>
                <span className="text-nous-text tabular-nums">{tokens.margins.inlinePx}px</span>
              </div>
              <input
                type="range"
                min={16}
                max={96}
                step={2}
                value={tokens.margins.inlinePx}
                aria-label="Custom Horizontal Plate Margin"
                onChange={(e) => updateCustomMarginField('inlinePx', Number(e.target.value))}
                className="w-full accent-nous-text cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle">
                <span className="flex items-center gap-1.5">
                  <MoveVertical size={10} className="shrink-0" />
                  <span>Vertical Margin</span>
                </span>
                <span className="text-nous-text tabular-nums">{tokens.margins.blockPx}px</span>
              </div>
              <input
                type="range"
                min={16}
                max={96}
                step={2}
                value={tokens.margins.blockPx}
                aria-label="Custom Vertical Plate Margin"
                onChange={(e) => updateCustomMarginField('blockPx', Number(e.target.value))}
                className="w-full accent-nous-text cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle">
                <span>Prose Line Measure</span>
                <span className="text-nous-text tabular-nums">
                  {tokens.margins.measureCh}ch ({tokens.margins.printMarginMm} print)
                </span>
              </div>
              <input
                type="range"
                min={46}
                max={80}
                step={2}
                value={tokens.margins.measureCh}
                aria-label="Reading Line Measure"
                onChange={(e) => updateCustomMarginField('measureCh', Number(e.target.value))}
                className="w-full accent-[#109E6C] cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="min-w-0 space-y-1.5">
          <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-nous-subtle">
            <span className="flex items-center gap-1.5 min-w-0 truncate">
              <Columns2 size={11} className="shrink-0" />
              <span className="truncate">Asymmetry ↔ Symmetry</span>
            </span>
            <span className="text-nous-text tabular-nums shrink-0 whitespace-nowrap">
              {presentation.symmetry}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={presentation.symmetry}
            aria-label="Editorial Symmetry"
            onChange={(e) => updateField('symmetry', Number(e.target.value), 'margin_tick')}
            className="w-full accent-nous-text cursor-pointer"
          />
        </div>

        <div className="min-w-0 space-y-1.5">
          <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-nous-subtle">
            <span className="flex items-center gap-1.5 min-w-0 truncate">
              <SlidersHorizontal size={11} className="shrink-0" />
              <span className="truncate">Image-to-Text Ratio</span>
            </span>
            <span className="text-nous-text tabular-nums shrink-0 whitespace-nowrap">
              {presentation.imageToTextRatio}% Plate
            </span>
          </div>
          <input
            type="range"
            min={25}
            max={80}
            value={presentation.imageToTextRatio}
            aria-label="Image to Text Ratio"
            onChange={(e) =>
              updateField('imageToTextRatio', Number(e.target.value), 'margin_tick')
            }
            className="w-full accent-[#109E6C] cursor-pointer"
          />
        </div>
      </div>

      {/* Live Zine Spread Blueprint — mirrors exact desktop zine grid translation */}
      <div
        data-testid="editorial-spread-blueprint"
        className="pt-3 border-t border-nous-border/70 space-y-2"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle">
          <span>Zine Spread Translation</span>
          <span className="text-nous-text tabular-nums">
            {plateOne.isFullPlate
              ? '12/12 Full Plate · Wall Copy Below'
              : `${plateOne.mediaSpan}/12 Plate · ${plateOne.proseSpan}/12 Essay · ${
                  plateOne.variant === 'essay-first'
                    ? 'Prose First'
                    : plateOne.variant === 'paired'
                    ? 'Paired Order'
                    : 'Alternating'
                }`}
            {' · '}
            {tokens.optical.scalePct}% Optical · {tokens.margins.inlinePx}px Margin
          </span>
        </div>

        <div className="border border-nous-border bg-nous-base p-2.5 space-y-2">
          <div
            className={`flex ${
              tokens.isCenteredMasthead ? 'justify-center' : 'justify-start'
            }`}
          >
            <span
              style={{ fontFamily: tokens.fonts.heading }}
              className="text-xs italic text-nous-text/80"
            >
              Issue Masthead · {tokens.fonts.label}
            </span>
          </div>

          {plateOne.isFullPlate ? (
            <div className="space-y-1.5">
              <div className="h-7 w-full bg-[#109E6C]/20 border border-[#109E6C]/50 flex items-center justify-center font-mono text-[9px] uppercase tracking-widest text-[#0D7A53] dark:text-emerald-300">
                Full-Width Plate (12 cols)
              </div>
              <div
                className={`h-3 bg-nous-border/55 ${
                  tokens.isCenteredMasthead ? 'w-3/5 mx-auto' : 'w-3/5'
                }`}
              />
            </div>
          ) : (
            <div className="grid grid-cols-12 gap-2 h-8">
              <div
                style={{ gridColumn: `span ${plateOne.mediaSpan} / span ${plateOne.mediaSpan}` }}
                className={`${
                  plateOne.mediaOrder === 2 ? 'order-2' : 'order-1'
                } bg-[#109E6C]/20 border border-[#109E6C]/50 flex items-center justify-center font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 truncate px-1`}
              >
                Plate ({plateOne.mediaSpan})
              </div>
              <div
                style={{ gridColumn: `span ${plateOne.proseSpan} / span ${plateOne.proseSpan}` }}
                className={`${
                  plateOne.proseOrder === 2 ? 'order-2' : 'order-1'
                } bg-nous-surface border border-nous-border flex items-center justify-center font-mono text-[9px] uppercase tracking-wider text-nous-subtle truncate px-1`}
              >
                Essay ({plateOne.proseSpan})
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

