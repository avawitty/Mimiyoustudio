import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, ChevronDown, Pipette, RotateCcw } from 'lucide-react';
import {
  ZINE_TITLE_COLOR_SWATCHES,
  normalizeTitleColor,
} from '../utils/editorialPresentation';
import { triggerEditorialHaptic } from '../utils/editorialHaptics';

export interface ZineTitleColorPickerProps {
  value?: string;
  onChange: (nextColor?: string) => void;
  /** Visual surface harmony: 'paper' for PublishedZineReader, 'workspace' for Studio AnalysisDisplay */
  variant?: 'paper' | 'workspace';
  align?: 'left' | 'right';
  hapticsEnabled?: boolean;
  className?: string;
}

export const ZineTitleColorPicker: React.FC<ZineTitleColorPickerProps> = ({
  value,
  onChange,
  variant = 'paper',
  align = 'right',
  hapticsEnabled = true,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [hexDraft, setHexDraft] = useState<string>(value || '#141413');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const prefersReducedMotion = Boolean(useReducedMotion());
  const nativeColorId = useId();
  const hexInputId = useId();

  const normalizedValue = normalizeTitleColor(value);
  const displayHex = normalizedValue || '#141413';
  const matchedSwatch = normalizedValue
    ? ZINE_TITLE_COLOR_SWATCHES.find((s) => s.hex.toUpperCase() === normalizedValue)
    : undefined;

  useEffect(() => {
    setHexDraft(normalizedValue || '#141413');
  }, [normalizedValue]);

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

  const handleSelectSwatch = (hex: string) => {
    const clean = normalizeTitleColor(hex);
    if (!clean) return;
    if (clean !== normalizedValue) {
      triggerEditorialHaptic('preset_select', { enabled: hapticsEnabled });
      onChange(clean);
    }
    setHexDraft(clean);
  };

  const handleHexInputChange = (raw: string) => {
    const cleaned = raw.startsWith('#') ? raw : `#${raw.replace(/^#+/, '')}`;
    const trimmed = cleaned.slice(0, 7);
    setHexDraft(trimmed);
    const valid = normalizeTitleColor(trimmed);
    if (valid && valid !== normalizedValue) {
      onChange(valid);
    }
  };

  const handleReset = () => {
    if (normalizedValue !== undefined) {
      triggerEditorialHaptic('ui_detent', { enabled: hapticsEnabled });
      onChange(undefined);
    }
    setHexDraft('#141413');
  };

  const isPaper = variant === 'paper';

  const triggerClasses = isPaper
    ? isOpen
      ? 'border-[#141413] bg-[#141413] text-white'
      : 'border-[#D8D3CA] bg-white text-[#141413] hover:border-[#141413]'
    : isOpen
    ? 'border-[#141413] bg-[#141413] text-[#FAF8F5] dark:border-[#F4F0E8] dark:bg-[#F4F0E8] dark:text-[#141413]'
    : 'border-nous-border bg-white/80 dark:bg-zinc-900/70 text-nous-text hover:border-[#141413] dark:hover:border-zinc-400';

  const panelClasses = isPaper
    ? 'bg-white border-[#D8D3CA] text-[#141413] shadow-lg'
    : 'bg-[#FAF8F5] dark:bg-zinc-900 border-nous-border text-nous-text shadow-lg';

  const headerBorderClass = isPaper ? 'border-[#E5E0D8]' : 'border-nous-border/70';
  const subtleTextClass = isPaper ? 'text-[#6E6A63]' : 'text-nous-subtle';
  const hexIsValid = Boolean(normalizeTitleColor(hexDraft));

  return (
    <div
      ref={containerRef}
      data-testid="zine-title-color-picker"
      data-title-color={normalizedValue || 'default'}
      className={`relative inline-flex shrink-0 ${className}`}
    >
      <button
        ref={triggerRef}
        type="button"
        data-testid="zine-title-color-trigger"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label={`Title text color: ${
          matchedSwatch ? matchedSwatch.label : normalizedValue || 'Default Ink'
        }`}
        title={`Title ink color: ${
          matchedSwatch
            ? `${matchedSwatch.label} (${matchedSwatch.hex})`
            : normalizedValue || 'Default Ink'
        } — click to pick a color`}
        onClick={() => {
          triggerEditorialHaptic('ui_detent', { enabled: hapticsEnabled });
          setIsOpen((prev) => !prev);
        }}
        className={`px-2 py-1 sm:py-1.5 border inline-flex items-center gap-1.5 transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
          isPaper ? '' : 'rounded-md'
        } ${triggerClasses}`}
      >
        <span
          aria-hidden="true"
          data-testid="zine-title-color-swatch-indicator"
          style={{ backgroundColor: displayHex }}
          className={`w-3 h-3 shrink-0 border ${
            isPaper ? 'border-black/25' : 'rounded-[3px] border-black/25 dark:border-white/30'
          }`}
        />
        <span className="font-mono text-[9px] sm:text-[9.5px] uppercase tracking-wider font-semibold hidden sm:inline">
          Ink
        </span>
        <ChevronDown
          size={11}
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
            aria-label="Zine title text color picker"
            data-testid="zine-title-color-menu"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -3, scale: 0.98 }}
            transition={{ duration: prefersReducedMotion ? 0.1 : 0.16, ease: [0.16, 1, 0.3, 1] }}
            className={`absolute top-full mt-1.5 w-64 border z-50 overflow-hidden text-left ${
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
                Title Ink Color
              </span>
              <span
                className={`font-mono text-[9.5px] tabular-nums font-semibold ${
                  normalizedValue ? '' : subtleTextClass
                }`}
              >
                {normalizedValue || 'DEFAULT'}
              </span>
            </div>

            {/* Curated Editorial Swatches */}
            <div className="p-3 space-y-3">
              <div
                role="radiogroup"
                aria-label="Curated ink swatches"
                className="grid grid-cols-3 gap-1.5"
              >
                {ZINE_TITLE_COLOR_SWATCHES.map((swatch) => {
                  const isSelected = normalizedValue === swatch.hex.toUpperCase();
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      data-testid={`zine-title-color-swatch-${swatch.id}`}
                      title={`${swatch.label} (${swatch.hex}) — ${swatch.note}`}
                      onClick={() => handleSelectSwatch(swatch.hex)}
                      className={`px-2 py-1.5 border flex items-center gap-1.5 transition-colors duration-150 cursor-pointer text-left min-w-0 ${
                        isPaper ? '' : 'rounded-md'
                      } ${
                        isSelected
                          ? 'border-[#0D7A53] bg-[#E6F7F0]/70 dark:bg-[#109E6C]/15'
                          : isPaper
                          ? 'border-[#E5E0D8] hover:border-[#141413] bg-[#FAF8F5]/60'
                          : 'border-nous-border hover:border-nous-text/50 bg-transparent'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        style={{ backgroundColor: swatch.hex }}
                        className={`w-3.5 h-3.5 shrink-0 border border-black/20 flex items-center justify-center ${
                          isPaper ? '' : 'rounded-[3px]'
                        }`}
                      >
                        {isSelected && (
                          <Check
                            size={9}
                            strokeWidth={3}
                            className={
                              swatch.hex.toUpperCase() === '#FAF8F5'
                                ? 'text-[#141413]'
                                : 'text-white'
                            }
                          />
                        )}
                      </span>
                      <span className="font-mono text-[8.5px] tracking-tight truncate">
                        {swatch.label.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Custom Spectrum & Hex Input */}
              <div className={`pt-2.5 border-t ${headerBorderClass} space-y-2`}>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={hexInputId}
                    className={`font-mono text-[9px] uppercase tracking-[0.16em] ${subtleTextClass} inline-flex items-center gap-1`}
                  >
                    <Pipette size={10} aria-hidden="true" />
                    <span>Custom Hex</span>
                  </label>
                  <button
                    type="button"
                    data-testid="zine-title-color-reset"
                    disabled={!normalizedValue}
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

                <div className="flex items-center gap-2">
                  <label
                    htmlFor={nativeColorId}
                    className={`relative w-8 h-8 border shrink-0 overflow-hidden cursor-pointer flex items-center justify-center ${
                      isPaper ? 'border-[#D8D3CA]' : 'rounded-md border-nous-border'
                    }`}
                    style={{ backgroundColor: displayHex }}
                    title="Open custom color spectrum"
                  >
                    <input
                      id={nativeColorId}
                      type="color"
                      data-testid="zine-title-color-native-input"
                      aria-label="Pick custom title text color"
                      value={displayHex}
                      onChange={(e) => handleSelectSwatch(e.target.value)}
                      className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                    />
                  </label>

                  <input
                    id={hexInputId}
                    type="text"
                    data-testid="zine-title-color-hex-input"
                    value={hexDraft}
                    onChange={(e) => handleHexInputChange(e.target.value)}
                    placeholder="#141413"
                    spellCheck={false}
                    aria-label="Custom hex color code"
                    aria-invalid={!hexIsValid}
                    className={`flex-1 min-w-0 px-2.5 py-1.5 border font-mono text-[11px] uppercase tracking-wider tabular-nums bg-transparent focus:outline-none ${
                      isPaper ? '' : 'rounded-md'
                    } ${
                      !hexIsValid
                        ? 'border-[#B91C1C] text-[#B91C1C]'
                        : isPaper
                        ? 'border-[#D8D3CA] focus:border-[#141413] text-[#141413]'
                        : 'border-nous-border focus:border-[#0D7A53] text-nous-text'
                    }`}
                  />
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
