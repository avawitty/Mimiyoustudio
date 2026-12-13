import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronDown, Layers, Minus, Plus, RotateCcw } from 'lucide-react';
import {
  DEFAULT_TITLE_SHADOW_BLUR,
  DEFAULT_TITLE_SHADOW_INTENSITY,
  TITLE_SHADOW_BLUR_MAX,
  TITLE_SHADOW_BLUR_MIN,
  TITLE_SHADOW_INTENSITY_MAX,
  TITLE_SHADOW_INTENSITY_MIN,
  buildTitleTextShadowCss,
  formatTitleShadowElevationLabel,
  normalizeTitleShadowBlur,
  normalizeTitleShadowIntensity,
} from '../utils/editorialPresentation';
import { triggerEditorialHaptic } from '../utils/editorialHaptics';

export interface ZineTitleShadowControlProps {
  intensity: number;
  blur: number;
  onChange: (next: { intensity: number; blur: number }) => void;
  titleColor?: string;
  /** Visual surface harmony: 'paper' for PublishedZineReader, 'workspace' for Studio AnalysisDisplay */
  variant?: 'paper' | 'workspace';
  align?: 'left' | 'right';
  hapticsEnabled?: boolean;
  className?: string;
}

const SHADOW_QUICK_STOPS: ReadonlyArray<{
  id: string;
  label: string;
  intensity: number;
  blur: number;
}> = [
  { id: 'off', label: 'Off', intensity: 0, blur: DEFAULT_TITLE_SHADOW_BLUR },
  { id: 'crisp', label: 'Crisp', intensity: 35, blur: 2 },
  { id: 'soft', label: 'Soft', intensity: 50, blur: 8 },
  { id: 'deep', label: 'Deep', intensity: 80, blur: 16 },
];

export const ZineTitleShadowControl: React.FC<ZineTitleShadowControlProps> = ({
  intensity,
  blur,
  onChange,
  titleColor,
  variant = 'paper',
  align = 'right',
  hapticsEnabled = true,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const lastHapticAtRef = useRef<number>(0);
  const prefersReducedMotion = Boolean(useReducedMotion());
  const intensityId = useId();
  const blurId = useId();

  const safeIntensity = normalizeTitleShadowIntensity(intensity);
  const safeBlur = normalizeTitleShadowBlur(blur);
  const isActive = safeIntensity > 0;
  const elevationLabel = formatTitleShadowElevationLabel(safeIntensity);
  const previewShadow = buildTitleTextShadowCss(safeIntensity, safeBlur);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const fireThrottledTick = () => {
    const now = Date.now();
    if (now - lastHapticAtRef.current >= 32) {
      lastHapticAtRef.current = now;
      triggerEditorialHaptic('margin_tick', { enabled: hapticsEnabled });
    }
  };

  const handleIntensityChange = (nextVal: number) => {
    const clamped = normalizeTitleShadowIntensity(nextVal);
    fireThrottledTick();
    onChange({ intensity: clamped, blur: safeBlur });
  };

  const handleResetIntensity = () => {
    if (safeIntensity === DEFAULT_TITLE_SHADOW_INTENSITY) return;
    triggerEditorialHaptic('ui_detent', { enabled: hapticsEnabled });
    onChange({ intensity: DEFAULT_TITLE_SHADOW_INTENSITY, blur: safeBlur });
  };

  const handleBlurChange = (nextVal: number) => {
    const clampedBlur = normalizeTitleShadowBlur(nextVal);
    // If the user adjusts blur while intensity is 0, lift intensity gently so the blur is immediately visible
    const nextIntensity = safeIntensity === 0 ? 35 : safeIntensity;
    fireThrottledTick();
    onChange({ intensity: nextIntensity, blur: clampedBlur });
  };

  const handleReset = () => {
    if (
      safeIntensity === DEFAULT_TITLE_SHADOW_INTENSITY &&
      safeBlur === DEFAULT_TITLE_SHADOW_BLUR
    ) {
      return;
    }
    triggerEditorialHaptic('ui_detent', { enabled: hapticsEnabled });
    onChange({
      intensity: DEFAULT_TITLE_SHADOW_INTENSITY,
      blur: DEFAULT_TITLE_SHADOW_BLUR,
    });
  };

  const isPaper = variant === 'paper';

  const groupContainerClasses = isPaper
    ? 'border-[#D8D3CA] bg-white text-[#141413] hover:border-[#141413]'
    : 'rounded-md border-nous-border bg-white/80 dark:bg-zinc-900/70 text-nous-text hover:border-[#141413] dark:hover:border-zinc-400';

  const dividerClass = isPaper ? 'border-[#D8D3CA]' : 'border-nous-border';

  const triggerActiveClasses = isPaper
    ? isOpen
      ? 'bg-[#141413] text-white'
      : isActive
      ? 'bg-[#FAF8F5] text-[#0D7A53] hover:bg-[#F3EFE9]'
      : 'text-[#524E48] hover:text-[#141413] hover:bg-[#FAF8F5]'
    : isOpen
    ? 'bg-[#141413] text-[#FAF8F5] dark:bg-[#F4F0E8] dark:text-[#141413]'
    : isActive
    ? 'text-[#0D7A53] dark:text-emerald-400 hover:bg-black/5 dark:hover:bg-white/5'
    : 'text-nous-subtle hover:text-nous-text hover:bg-black/5 dark:hover:bg-white/5';

  const panelClasses = isPaper
    ? 'bg-white border-[#D8D3CA] text-[#141413] shadow-lg'
    : 'bg-[#FAF8F5] dark:bg-zinc-900 border-nous-border text-nous-text shadow-lg';

  const headerBorderClass = isPaper ? 'border-[#E5E0D8]' : 'border-nous-border/70';
  const subtleTextClass = isPaper ? 'text-[#6E6A63]' : 'text-nous-subtle';
  const sliderAccentClasses = isPaper
    ? 'accent-[#0D7A53]'
    : 'accent-[#141413] dark:accent-[#F4F0E8]';

  return (
    <div
      ref={containerRef}
      data-testid="zine-title-shadow-control"
      data-shadow-intensity={safeIntensity}
      data-shadow-blur={safeBlur}
      data-shadow-elevation={elevationLabel.toLowerCase()}
      className={`relative inline-flex items-stretch border transition-colors duration-150 whitespace-nowrap shrink-0 ${groupContainerClasses} ${className}`}
    >
      {/* Inline Drop-Shadow Intensity Slider for instant typographic elevation tuning */}
      <div
        title={`Drop-shadow intensity: ${safeIntensity}% (${elevationLabel}) — drag to adjust elevation, click readout to reset`}
        className="inline-flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 py-1 sm:py-1.5 whitespace-nowrap shrink-0"
      >
        <span
          aria-hidden="true"
          className={`inline-flex items-center gap-0.5 font-mono text-[9px] uppercase tracking-[0.14em] select-none ${subtleTextClass}`}
        >
          <Layers className="w-2.5 h-2.5 shrink-0" />
          Shd
        </span>
        <input
          type="range"
          data-testid="zine-title-drop-shadow-slider"
          aria-label="Zine title drop-shadow intensity"
          aria-valuemin={TITLE_SHADOW_INTENSITY_MIN}
          aria-valuemax={TITLE_SHADOW_INTENSITY_MAX}
          aria-valuenow={safeIntensity}
          aria-valuetext={`${safeIntensity}% ${elevationLabel}`}
          min={TITLE_SHADOW_INTENSITY_MIN}
          max={TITLE_SHADOW_INTENSITY_MAX}
          step={1}
          value={safeIntensity}
          onChange={(e) => handleIntensityChange(Number(e.target.value))}
          className={`w-14 sm:w-20 h-1 cursor-pointer ${sliderAccentClasses}`}
        />
        <button
          type="button"
          data-testid="zine-title-drop-shadow-readout"
          onDoubleClick={handleResetIntensity}
          onClick={handleResetIntensity}
          disabled={!isActive}
          title={
            isActive
              ? `Drop-shadow ${safeIntensity}% (${elevationLabel}) — click to reset to 0%`
              : 'Drop-shadow 0% (Flat)'
          }
          className={`font-mono text-[9px] sm:text-[9.5px] font-semibold tabular-nums tracking-wider select-none min-w-[2.1rem] text-right transition-opacity ${
            !isActive
              ? 'opacity-80 cursor-default'
              : 'text-[#0D7A53] dark:text-emerald-400 hover:opacity-75 cursor-pointer'
          }`}
        >
          {safeIntensity}%
        </button>
      </div>

      {/* Attached Popover Trigger for Blur Radius & Quick Depth Stops */}
      <button
        ref={triggerRef}
        type="button"
        data-testid="zine-title-shadow-trigger"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label={
          isActive
            ? `Title drop-shadow blur and presets: ${safeIntensity}% ${elevationLabel}, ${safeBlur}px blur`
            : `Title drop-shadow blur and presets: ${safeBlur}px blur`
        }
        title={`Blur radius (${safeBlur}px) & elevation presets — click to fine-tune`}
        onClick={() => {
          triggerEditorialHaptic('ui_detent', { enabled: hapticsEnabled });
          setIsOpen((prev) => !prev);
        }}
        className={`px-1.5 sm:px-2 py-1 sm:py-1.5 border-l ${dividerClass} inline-flex items-center gap-1 transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
          isPaper ? '' : 'rounded-r-[5px]'
        } ${triggerActiveClasses}`}
      >
        <span className="font-mono text-[9px] uppercase tracking-wider font-semibold tabular-nums">
          {safeBlur}px
        </span>
        <ChevronDown
          size={10}
          aria-hidden="true"
          className={`shrink-0 opacity-75 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            role="dialog"
            aria-label="Zine title text shadow controls"
            data-testid="zine-title-shadow-menu"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -3, scale: 0.98 }}
            transition={{ duration: prefersReducedMotion ? 0.1 : 0.16, ease: [0.16, 1, 0.3, 1] }}
            className={`absolute top-full mt-1.5 w-68 border z-50 overflow-hidden text-left ${
              align === 'left' ? 'left-0' : 'right-0'
            } ${isPaper ? '' : 'rounded-xl'} ${panelClasses}`}
          >
            {/* Header */}
            <div
              className={`px-3.5 py-2 border-b ${headerBorderClass} flex items-center justify-between gap-2`}
            >
              <span
                className={`font-mono text-[9px] uppercase tracking-[0.2em] ${subtleTextClass}`}
              >
                Elevation &amp; Depth
              </span>
              <button
                type="button"
                data-testid="zine-title-shadow-reset"
                disabled={
                  safeIntensity === DEFAULT_TITLE_SHADOW_INTENSITY &&
                  safeBlur === DEFAULT_TITLE_SHADOW_BLUR
                }
                onClick={handleReset}
                className={`font-mono text-[9px] uppercase tracking-wider inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-default ${
                  isPaper
                    ? 'text-[#524E48] hover:text-[#141413]'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                <RotateCcw size={9} aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>

            <div className="p-3.5 space-y-3.5">
              {/* Live Specimen Preview */}
              <div
                className={`px-3 py-2 border flex items-center justify-between gap-2 ${
                  isPaper
                    ? 'border-[#E5E0D8] bg-[#FAF8F5]'
                    : 'rounded-lg border-nous-border bg-white/60 dark:bg-zinc-950/60'
                }`}
              >
                <span
                  data-testid="zine-title-shadow-preview"
                  style={{
                    ...(titleColor ? { color: titleColor } : {}),
                    ...(previewShadow ? { textShadow: previewShadow } : {}),
                  }}
                  className="font-serif italic text-lg leading-none select-none truncate"
                >
                  Monograph Title
                </span>
                <span
                  className={`font-mono text-[9px] tabular-nums uppercase tracking-wider shrink-0 ${subtleTextClass}`}
                >
                  {isActive ? `${elevationLabel} · ${safeIntensity}%` : 'Flat'}
                </span>
              </div>

              {/* Intensity Slider */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={intensityId}
                    className={`font-mono text-[9.5px] uppercase tracking-[0.16em] ${subtleTextClass}`}
                  >
                    Drop-Shadow Intensity
                  </label>
                  <span
                    data-testid="zine-title-shadow-intensity-value"
                    className="font-mono text-[10px] font-semibold tabular-nums"
                  >
                    {safeIntensity}% · {elevationLabel}
                  </span>
                </div>
                <input
                  id={intensityId}
                  type="range"
                  data-testid="zine-title-shadow-intensity-slider"
                  aria-label="Title text shadow intensity"
                  aria-valuemin={TITLE_SHADOW_INTENSITY_MIN}
                  aria-valuemax={TITLE_SHADOW_INTENSITY_MAX}
                  aria-valuenow={safeIntensity}
                  aria-valuetext={`${safeIntensity} percent (${elevationLabel})`}
                  min={TITLE_SHADOW_INTENSITY_MIN}
                  max={TITLE_SHADOW_INTENSITY_MAX}
                  step={1}
                  value={safeIntensity}
                  onChange={(e) => handleIntensityChange(Number(e.target.value))}
                  className={`w-full h-1.5 cursor-pointer ${sliderAccentClasses}`}
                />
              </div>

              {/* Blur Adjustment Control */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={blurId}
                    className={`font-mono text-[9.5px] uppercase tracking-[0.16em] ${subtleTextClass}`}
                  >
                    Blur Radius
                  </label>
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      data-testid="zine-title-shadow-blur-dec"
                      aria-label="Decrease shadow blur by 1px"
                      disabled={safeBlur <= TITLE_SHADOW_BLUR_MIN}
                      onClick={() => handleBlurChange(safeBlur - 1)}
                      className={`w-5 h-5 border inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-default ${
                        isPaper
                          ? 'border-[#D8D3CA] hover:border-[#141413]'
                          : 'rounded border-nous-border hover:border-nous-text/60'
                      }`}
                    >
                      <Minus size={10} aria-hidden="true" />
                    </button>
                    <span
                      data-testid="zine-title-shadow-blur-value"
                      className="font-mono text-[10px] font-semibold tabular-nums min-w-[2.5rem] text-center"
                    >
                      {safeBlur}px
                    </span>
                    <button
                      type="button"
                      data-testid="zine-title-shadow-blur-inc"
                      aria-label="Increase shadow blur by 1px"
                      disabled={safeBlur >= TITLE_SHADOW_BLUR_MAX}
                      onClick={() => handleBlurChange(safeBlur + 1)}
                      className={`w-5 h-5 border inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-default ${
                        isPaper
                          ? 'border-[#D8D3CA] hover:border-[#141413]'
                          : 'rounded border-nous-border hover:border-nous-text/60'
                      }`}
                    >
                      <Plus size={10} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <input
                  id={blurId}
                  type="range"
                  data-testid="zine-title-shadow-blur-slider"
                  aria-label="Title text shadow blur radius"
                  aria-valuemin={TITLE_SHADOW_BLUR_MIN}
                  aria-valuemax={TITLE_SHADOW_BLUR_MAX}
                  aria-valuenow={safeBlur}
                  aria-valuetext={`${safeBlur} pixels`}
                  min={TITLE_SHADOW_BLUR_MIN}
                  max={TITLE_SHADOW_BLUR_MAX}
                  step={1}
                  value={safeBlur}
                  onChange={(e) => handleBlurChange(Number(e.target.value))}
                  className={`w-full h-1.5 cursor-pointer ${sliderAccentClasses}`}
                />
              </div>

              {/* Quick Depth Stops */}
              <div className={`pt-2 border-t ${headerBorderClass}`}>
                <div
                  role="group"
                  aria-label="Quick shadow presets"
                  className={`grid grid-cols-4 border divide-x ${
                    isPaper
                      ? 'border-[#D8D3CA] divide-[#D8D3CA]'
                      : 'rounded-md border-nous-border divide-nous-border overflow-hidden'
                  }`}
                >
                  {SHADOW_QUICK_STOPS.map((stop) => {
                    const isStopSelected =
                      stop.intensity === 0
                        ? safeIntensity === 0
                        : safeIntensity === stop.intensity && safeBlur === stop.blur;
                    return (
                      <button
                        key={stop.id}
                        type="button"
                        data-testid={`zine-title-shadow-stop-${stop.id}`}
                        aria-pressed={isStopSelected}
                        onClick={() => {
                          triggerEditorialHaptic('preset_select', { enabled: hapticsEnabled });
                          onChange({ intensity: stop.intensity, blur: stop.blur });
                        }}
                        className={`py-1.5 font-mono text-[9px] uppercase tracking-wider transition-colors cursor-pointer ${
                          isStopSelected
                            ? isPaper
                              ? 'bg-[#141413] text-white font-semibold'
                              : 'bg-[#141413] text-[#FAF8F5] dark:bg-[#F4F0E8] dark:text-[#141413] font-semibold'
                            : isPaper
                            ? 'text-[#524E48] hover:text-[#141413] hover:bg-[#FAF8F5]'
                            : 'text-nous-subtle hover:text-nous-text hover:bg-black/5 dark:hover:bg-white/5'
                        }`}
                      >
                        {stop.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
