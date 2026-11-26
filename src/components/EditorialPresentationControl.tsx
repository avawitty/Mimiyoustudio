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
  const ink = active ? 'bg-[#141413]' : 'bg-[#6E6A63]/60';
  const plate = active ? 'bg-[#109E6C]/25 border-[#109E6C]' : 'bg-[#EBE6DF] border-[#D8D3CA]';

  if (presetId === 'asymmetric-monograph') {
    return (
      <div className="w-full h-14 bg-[#FAF8F5] border border-[#D8D3CA] p-1.5 grid grid-cols-12 gap-1.5">
        <div className={`col-span-7 border ${plate}`} />
        <div className="col-span-5 flex flex-col justify-between py-0.5">
          <div className={`h-1.5 w-5/6 ${ink}`} />
          <div className="space-y-1">
            <div className="h-1 w-full bg-[#A8A29E]/60" />
            <div className="h-1 w-4/5 bg-[#A8A29E]/60" />
            <div className="h-1 w-3/4 bg-[#A8A29E]/50" />
          </div>
        </div>
      </div>
    );
  }

  if (presetId === 'balanced-folio') {
    return (
      <div className="w-full h-14 bg-[#FAF8F5] border border-[#D8D3CA] p-1.5 grid grid-cols-12 gap-1.5">
        <div className={`col-span-6 border ${plate}`} />
        <div className="col-span-6 flex flex-col items-center justify-center gap-1">
          <div className={`h-1.5 w-4/5 ${ink}`} />
          <div className="h-1 w-full bg-[#A8A29E]/60" />
          <div className="h-1 w-5/6 bg-[#A8A29E]/50" />
        </div>
      </div>
    );
  }

  if (presetId === 'gallery-plate') {
    return (
      <div className="w-full h-14 bg-[#FAF8F5] border border-[#D8D3CA] p-1.5 flex flex-col gap-1">
        <div className={`flex-1 border ${plate}`} />
        <div className="flex items-center justify-between gap-2">
          <div className={`h-1.5 w-2/5 ${ink}`} />
          <div className="h-1 w-1/3 bg-[#A8A29E]/60" />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-14 bg-[#FAF8F5] border border-[#D8D3CA] p-1.5 grid grid-cols-12 gap-1.5">
      <div className="col-span-8 flex flex-col justify-between py-0.5">
        <div className={`h-1.5 w-3/4 ${ink}`} />
        <div className="grid grid-cols-2 gap-1">
          <div className="space-y-1">
            <div className="h-1 w-full bg-[#A8A29E]/60" />
            <div className="h-1 w-5/6 bg-[#A8A29E]/50" />
          </div>
          <div className="space-y-1">
            <div className="h-1 w-full bg-[#A8A29E]/60" />
            <div className="h-1 w-4/5 bg-[#A8A29E]/50" />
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
      className={`border border-[#D8D3CA] bg-[#FDFBF7] text-[#1C1917] ${
        compact ? 'p-4 space-y-4' : 'p-5 sm:p-6 space-y-5'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5E0D8] pb-3">
        <div>
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53]">
            <LayoutGrid size={12} />
            <span>{title}</span>
          </div>
          <p className="font-sans text-xs text-[#6E6A63] mt-1 max-w-xl leading-relaxed">
            {subtitle}
          </p>
        </div>

        {showReadingMode && (
          <div
            role="group"
            aria-label="Reading Mode"
            className="inline-flex border border-[#D8D3CA] bg-[#FAF8F5]"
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
                  className={`px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#141413] text-[#FAF8F5] font-semibold'
                      : 'text-[#6E6A63] hover:text-[#141413]'
                  }`}
                >
                  <Icon size={12} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Visual Preset Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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
              className={`text-left p-3 border transition-colors cursor-pointer space-y-2.5 ${
                active
                  ? 'border-[#141413] bg-[#F4EEE6]/70'
                  : 'border-[#D8D3CA] bg-white hover:border-[#6E6A63]'
              }`}
            >
              <PresetThumbnail presetId={preset.id} active={active} />
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-serif italic text-base text-[#141413] leading-tight">
                    {preset.name}
                  </span>
                  {active && (
                    <span className="font-mono text-[9px] uppercase tracking-widest text-[#0D7A53] font-semibold">
                      Active
                    </span>
                  )}
                </div>
                <p className="font-sans text-[11px] text-[#6E6A63] mt-0.5 leading-snug">
                  {preset.tagline}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Fine Editorial Controls */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1 border-t border-[#E5E0D8]">
        <label className="block space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#6E6A63] block">
            Typography
          </span>
          <select
            aria-label="Editorial Typography"
            value={presentation.typography}
            onChange={(e) =>
              updateField('typography', e.target.value as EditorialTypographyStyle)
            }
            className="w-full px-3 py-2 border border-[#D8D3CA] bg-white font-sans text-xs text-[#1C1917] focus:outline-none focus:border-[#141413]"
          >
            <option value="editorial-serif">Editorial Serif (Cormorant)</option>
            <option value="book-serif">Archival Book Serif</option>
            <option value="atelier-sans">Atelier Serif + Sans</option>
            <option value="archival-mono">Indexical Monograph</option>
          </select>
        </label>

        <label className="block space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#6E6A63] block">
            Paperspace & Spacing
          </span>
          <select
            aria-label="Editorial Spacing"
            value={presentation.spacing}
            onChange={(e) => updateField('spacing', e.target.value as EditorialSpacingMode)}
            className="w-full px-3 py-2 border border-[#D8D3CA] bg-white font-sans text-xs text-[#1C1917] focus:outline-none focus:border-[#141413]"
          >
            <option value="generous">Generous (Archival Margins)</option>
            <option value="balanced">Balanced (Gallery Folio)</option>
            <option value="compact">Compact (Dossier Broadsheet)</option>
          </select>
        </label>

        <label className="block space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#6E6A63] block">
            Image Cadence
          </span>
          <select
            aria-label="Editorial Image Cadence"
            value={presentation.imageCadence}
            onChange={(e) =>
              updateField('imageCadence', e.target.value as EditorialImageCadence)
            }
            className="w-full px-3 py-2 border border-[#D8D3CA] bg-white font-sans text-xs text-[#1C1917] focus:outline-none focus:border-[#141413]"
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
        <div className="space-y-1.5">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-[#6E6A63]">
            <span className="flex items-center gap-1.5">
              <Columns2 size={11} />
              <span>Asymmetry ↔ Classical Symmetry</span>
            </span>
            <span className="text-[#1C1917] tabular-nums">{presentation.symmetry}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={presentation.symmetry}
            aria-label="Editorial Symmetry"
            onChange={(e) => updateField('symmetry', Number(e.target.value))}
            className="w-full accent-[#141413]"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-[#6E6A63]">
            <span className="flex items-center gap-1.5">
              <SlidersHorizontal size={11} />
              <span>Image-to-Text Ratio</span>
            </span>
            <span className="text-[#1C1917] tabular-nums">{presentation.imageToTextRatio}% Plate</span>
          </div>
          <input
            type="range"
            min={25}
            max={80}
            value={presentation.imageToTextRatio}
            aria-label="Image to Text Ratio"
            onChange={(e) => updateField('imageToTextRatio', Number(e.target.value))}
            className="w-full accent-[#109E6C]"
          />
        </div>
      </div>
    </div>
  );
};
