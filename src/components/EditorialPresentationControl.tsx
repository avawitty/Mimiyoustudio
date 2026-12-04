import React from 'react';
import { BookOpen, Columns2, LayoutGrid, SlidersHorizontal, ScrollText } from 'lucide-react';
import {
  applyEditorialPreset,
  EditorialImageCadence,
  EditorialLayoutPresetId,
  EditorialPresentation,
  EditorialReadingMode,
  EditorialSpacingMode,
  EditorialTypographyStyle,
  normalizeEditorialPresentation,
  ORDERED_EDITORIAL_PRESETS,
  resolveEditorialPresentationTokens,
} from '../utils/editorialPresentation';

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
  subtitle = 'Restyle layout, typography, spacing, and reading mode without regenerating approved copy.',
  showReadingMode = true,
}) => {
  const presentation = normalizeEditorialPresentation(value);
  const tokens = resolveEditorialPresentationTokens(presentation);
  const plateOne = tokens.getPlateGridSpans(0);

  const updateField = <K extends keyof EditorialPresentation>(
    key: K,
    nextVal: EditorialPresentation[K]
  ) => {
    onChange(
      normalizeEditorialPresentation({
        ...presentation,
        [key]: nextVal,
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
                  onClick={() => updateField('readingMode', id)}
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
              onClick={() =>
                onChange(
                  applyEditorialPreset(preset.id, {
                    source,
                    preserveReadingMode: presentation.readingMode,
                  })
                )
              }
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
              updateField('typography', e.target.value as EditorialTypographyStyle)
            }
            className="w-full min-w-0 px-3 py-2 border border-nous-border bg-nous-base font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
          >
            <option value="editorial-serif">Editorial Serif (Cormorant)</option>
            <option value="book-serif">Archival Book Serif (Lora)</option>
            <option value="atelier-sans">Atelier Serif + Sans</option>
            <option value="archival-mono">Indexical Monograph</option>
          </select>
        </label>

        <label className="block min-w-0 space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle block truncate">
            Paperspace & Spacing
          </span>
          <select
            aria-label="Editorial Spacing"
            value={presentation.spacing}
            onChange={(e) => updateField('spacing', e.target.value as EditorialSpacingMode)}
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
              updateField('imageCadence', e.target.value as EditorialImageCadence)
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
            onChange={(e) => updateField('symmetry', Number(e.target.value))}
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
            onChange={(e) => updateField('imageToTextRatio', Number(e.target.value))}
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
            {tokens.isCenteredMasthead ? 'Centered Masthead' : 'Offset Masthead'}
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

