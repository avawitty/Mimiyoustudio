import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { BookmarkPlus, Check, ChevronDown, Star, Trash2 } from 'lucide-react';
import {
  EditorialPresentation,
  ZINE_FONT_PAIRING_OPTIONS,
  getFontPairingDefinition,
  resolveEditorialPresentationTokens,
  type ZineFontPairingId,
} from '../utils/editorialPresentation';
import {
  CustomEditorialPreset,
  MIMI_CUSTOM_EDITORIAL_PRESETS_UPDATED_EVENT,
  deleteCustomEditorialPreset,
  detectActiveCustomEditorialPreset,
  getCustomPresetFaceSummary,
  loadCustomEditorialPresets,
  saveCustomEditorialPreset,
  suggestCustomPresetName,
  toggleFavoriteCustomEditorialPreset,
} from '../utils/customEditorialPresets';
import { triggerEditorialHaptic } from '../utils/editorialHaptics';

export interface ZineFontPairingSelectorProps {
  value: ZineFontPairingId;
  onChange: (nextPairing: ZineFontPairingId) => void;
  /** Full active presentation used for custom-mix display and saving custom editorial presets */
  presentation?: EditorialPresentation;
  /** Called when the user selects one of their saved custom editorial presets */
  onApplyCustomPreset?: (preset: CustomEditorialPreset) => void;
  variant?: 'paper' | 'workspace';
  align?: 'left' | 'right';
  hapticsEnabled?: boolean;
  className?: string;
}

export const ZineFontPairingSelector: React.FC<ZineFontPairingSelectorProps> = ({
  value,
  onChange,
  presentation,
  onApplyCustomPreset,
  variant = 'paper',
  align = 'right',
  hapticsEnabled = true,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [savedPresets, setSavedPresets] = useState<CustomEditorialPreset[]>(() =>
    loadCustomEditorialPresets()
  );
  const [isSavingPreset, setIsSavingPreset] = useState(false);
  const [presetNameDraft, setPresetNameDraft] = useState('');
  const [justSavedLabel, setJustSavedLabel] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const prefersReducedMotion = useReducedMotion();
  const listboxId = useId();

  const resolvedTokens = presentation
    ? resolveEditorialPresentationTokens(presentation)
    : null;
  const currentOption = resolvedTokens
    ? resolvedTokens.fonts.pairing
    : getFontPairingDefinition(value);
  const activeCustomPreset = presentation
    ? detectActiveCustomEditorialPreset(presentation, savedPresets)
    : null;
  const hasCustomMix = Boolean(presentation?.customFontPairing);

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

  useEffect(() => {
    if (!open) {
      setIsSavingPreset(false);
      return;
    }
    setSavedPresets(loadCustomEditorialPresets());

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (isSavingPreset) {
          setIsSavingPreset(false);
          return;
        }
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, isSavingPreset]);

  useEffect(() => {
    if (!open || isSavingPreset) return;
    const activeIndex = ZINE_FONT_PAIRING_OPTIONS.findIndex(
      (opt) => opt.id === currentOption.id
    );
    const target = optionRefs.current[activeIndex >= 0 ? activeIndex : 0];
    if (target) {
      requestAnimationFrame(() => target.focus());
    }
  }, [open, isSavingPreset, currentOption.id]);

  useEffect(() => {
    if (isSavingPreset) {
      requestAnimationFrame(() => {
        nameInputRef.current?.focus();
        nameInputRef.current?.select();
      });
    }
  }, [isSavingPreset]);

  const handleSelect = (nextPairing: ZineFontPairingId) => {
    triggerEditorialHaptic('preset_select', { enabled: hapticsEnabled });
    onChange(nextPairing);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleApplySaved = (preset: CustomEditorialPreset) => {
    triggerEditorialHaptic('preset_select', { enabled: hapticsEnabled });
    if (onApplyCustomPreset) {
      onApplyCustomPreset(preset);
    } else if (preset.basePairingId) {
      onChange(preset.basePairingId);
    }
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleStartSavePreset = () => {
    if (!presentation) return;
    triggerEditorialHaptic('margin_tick', { enabled: hapticsEnabled });
    setPresetNameDraft(suggestCustomPresetName(presentation));
    setIsSavingPreset(true);
  };

  const handleCommitSavePreset = (event?: React.FormEvent) => {
    if (event) event.preventDefault();
    if (!presentation) return;
    const { preset, presets } = saveCustomEditorialPreset({
      name: presetNameDraft || suggestCustomPresetName(presentation),
      presentation,
      isFavorite: true,
    });
    setSavedPresets(presets);
    setIsSavingPreset(false);
    setJustSavedLabel(preset.name);
    triggerEditorialHaptic('preset_select', { enabled: hapticsEnabled });
    if (onApplyCustomPreset) {
      onApplyCustomPreset(preset);
    }
    window.setTimeout(() => {
      setJustSavedLabel((prev) => (prev === preset.name ? null : prev));
    }, 2200);
  };

  const handleToggleFavorite = (
    event: React.MouseEvent,
    presetId: string
  ) => {
    event.stopPropagation();
    triggerEditorialHaptic('margin_tick', { enabled: hapticsEnabled });
    setSavedPresets(toggleFavoriteCustomEditorialPreset(presetId));
  };

  const handleDeletePreset = (
    event: React.MouseEvent,
    presetId: string
  ) => {
    event.stopPropagation();
    triggerEditorialHaptic('margin_tick', { enabled: hapticsEnabled });
    setSavedPresets(deleteCustomEditorialPreset(presetId));
  };

  const handleOptionKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    const count = ZINE_FONT_PAIRING_OPTIONS.length;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      optionRefs.current[(index + 1) % count]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      optionRefs.current[(index - 1 + count) % count]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      optionRefs.current[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      optionRefs.current[count - 1]?.focus();
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleSelect(ZINE_FONT_PAIRING_OPTIONS[index].id);
    }
  };

  const isPaper = variant === 'paper';

  const triggerClasses = isPaper
    ? 'min-h-[38px] sm:min-h-0 px-2.5 py-1.5 rounded-xl border border-[#D8D3CA] bg-white hover:bg-[#FAF8F5] hover:border-[#141413] text-[#141413] font-mono text-[9.5px] sm:text-[10px] uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C]/60'
    : 'min-h-[38px] sm:min-h-0 px-2.5 py-1.5 rounded-xl border border-nous-border bg-white/85 dark:bg-zinc-900/75 hover:border-nous-text text-nous-text font-mono text-[9.5px] sm:text-[10px] uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C]/60';

  const menuClasses = isPaper
    ? 'bg-white border border-[#D8D3CA] text-[#141413] shadow-[0_18px_40px_rgba(20,20,19,0.16)]'
    : 'bg-white dark:bg-zinc-950 border border-nous-border text-nous-text shadow-[0_18px_40px_rgba(0,0,0,0.22)]';

  const triggerLabel = activeCustomPreset
    ? activeCustomPreset.name
    : currentOption.shortLabel;

  return (
    <div
      ref={containerRef}
      data-testid="zine-font-pairing-selector"
      data-font-pairing={currentOption.id}
      data-custom-preset={activeCustomPreset?.id || ''}
      className={`relative inline-block ${className}`}
    >
      <button
        ref={triggerRef}
        type="button"
        data-testid="zine-font-pairing-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={`Font pairing: ${currentOption.label} (${currentOption.pairSummary})`}
        title={`Editorial Font Pairing: ${currentOption.label} — ${currentOption.pairSummary}`}
        onClick={() => {
          triggerEditorialHaptic('margin_tick', { enabled: hapticsEnabled });
          setOpen((prev) => !prev);
        }}
        className={triggerClasses}
      >
        <span
          aria-hidden="true"
          style={{ fontFamily: currentOption.headingFont }}
          className={`${currentOption.headingClass} text-[13px] leading-none normal-case tracking-normal text-[#0D7A53] dark:text-emerald-400`}
        >
          Aa
        </span>
        {activeCustomPreset && (
          <Star
            size={10}
            aria-hidden="true"
            className="shrink-0 fill-[#0D7A53] text-[#0D7A53] dark:fill-emerald-400 dark:text-emerald-400"
          />
        )}
        <span className="font-semibold max-w-[110px] truncate">{triggerLabel}</span>
        <span
          className={`hidden xl:inline text-[9px] tracking-[0.1em] ${
            isPaper ? 'text-[#6E6A63]' : 'text-nous-subtle'
          }`}
        >
          · {currentOption.categoryLabel}
        </span>
        <ChevronDown
          size={11}
          aria-hidden="true"
          className={`shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            id={listboxId}
            role="listbox"
            aria-label="Editorial Font Pairing"
            data-testid="zine-font-pairing-menu"
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -4, scale: 0.98 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: prefersReducedMotion ? 0.01 : 0.14, ease: 'easeOut' }}
            className={`absolute top-full mt-2 z-50 w-[312px] sm:w-[360px] max-h-[74vh] overflow-y-auto rounded-2xl p-2.5 ${
              align === 'right' ? 'right-0' : 'left-0'
            } ${menuClasses}`}
          >
            <div
              className={`px-2 pt-1 pb-2 mb-2 border-b flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.18em] ${
                isPaper
                  ? 'border-[#ECE7DF] text-[#6E6A63]'
                  : 'border-nous-border/70 text-nous-subtle'
              }`}
            >
              <span>Editorial Font Pairing</span>
              {presentation ? (
                <button
                  type="button"
                  data-testid="zine-font-pairing-save-preset-trigger"
                  onClick={handleStartSavePreset}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[#109E6C]/40 bg-[#109E6C]/10 hover:bg-[#109E6C]/20 text-[#0D7A53] dark:text-emerald-300 font-semibold tracking-[0.12em] transition-colors cursor-pointer"
                >
                  <BookmarkPlus size={11} aria-hidden="true" />
                  <span>Save Preset</span>
                </button>
              ) : (
                <span className="text-[#0D7A53] dark:text-emerald-400">
                  Display + Body
                </span>
              )}
            </div>

            {/* Inline Save Current Combination as Custom Editorial Preset */}
            {isSavingPreset && presentation && (
              <form
                onSubmit={handleCommitSavePreset}
                data-testid="zine-font-pairing-save-form"
                className={`mb-2.5 p-2.5 rounded-xl border space-y-2 ${
                  isPaper
                    ? 'border-[#109E6C]/45 bg-[#FAF8F5]'
                    : 'border-[#109E6C]/45 bg-nous-surface/90'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
                    Save as Custom Preset
                  </span>
                  <span className="font-mono text-[8.5px] text-nous-subtle truncate">
                    {currentOption.pairSummary}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    ref={nameInputRef}
                    type="text"
                    value={presetNameDraft}
                    onChange={(e) => setPresetNameDraft(e.target.value)}
                    placeholder="Preset name…"
                    maxLength={64}
                    aria-label="Custom editorial preset name"
                    data-testid="zine-font-pairing-save-input"
                    className={`flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border text-xs font-sans focus:outline-none focus:border-[#109E6C] ${
                      isPaper
                        ? 'border-[#D8D3CA] bg-white text-[#141413]'
                        : 'border-nous-border bg-nous-base text-nous-text'
                    }`}
                  />
                  <button
                    type="submit"
                    data-testid="zine-font-pairing-save-submit"
                    className="px-2.5 py-1.5 rounded-lg bg-[#0D7A53] hover:bg-[#0A6444] text-white font-mono text-[9.5px] uppercase tracking-[0.12em] font-semibold transition-colors cursor-pointer shrink-0"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsSavingPreset(false)}
                    className={`px-2 py-1.5 rounded-lg border font-mono text-[9.5px] uppercase tracking-[0.1em] transition-colors cursor-pointer shrink-0 ${
                      isPaper
                        ? 'border-[#D8D3CA] text-[#6E6A63] hover:text-[#141413]'
                        : 'border-nous-border text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {justSavedLabel && (
              <div
                role="status"
                data-testid="zine-font-pairing-save-status"
                className="mb-2 px-2.5 py-1.5 rounded-xl bg-[#109E6C]/12 border border-[#109E6C]/35 font-mono text-[9.5px] text-[#0D7A53] dark:text-emerald-300 flex items-center gap-1.5"
              >
                <Check size={11} className="shrink-0" />
                <span className="truncate">Saved “{justSavedLabel}” to custom presets</span>
              </div>
            )}

            {/* Saved Custom Editorial Presets */}
            {savedPresets.length > 0 && (
              <div
                data-testid="zine-font-pairing-saved-section"
                className="mb-2.5 space-y-1.5"
              >
                <div
                  className={`px-1.5 font-mono text-[8.5px] uppercase tracking-[0.18em] flex items-center justify-between ${
                    isPaper ? 'text-[#6E6A63]' : 'text-nous-subtle'
                  }`}
                >
                  <span>Saved Presets ({savedPresets.length})</span>
                  <span>Custom Editorial</span>
                </div>
                {savedPresets.map((preset) => {
                  const selected = activeCustomPreset?.id === preset.id;
                  const summary = getCustomPresetFaceSummary(preset);
                  return (
                    <div
                      key={preset.id}
                      role="option"
                      aria-selected={selected}
                      tabIndex={0}
                      data-testid={`zine-custom-preset-option-${preset.id}`}
                      onClick={() => handleApplySaved(preset)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleApplySaved(preset);
                        }
                      }}
                      className={`w-full text-left px-3 py-2 rounded-xl border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C]/60 ${
                        selected
                          ? isPaper
                            ? 'border-[#109E6C]/65 bg-[#FAF8F5] text-[#141413]'
                            : 'border-[#109E6C]/65 bg-[#109E6C]/10 text-nous-text'
                          : isPaper
                          ? 'border-[#ECE7DF] bg-white hover:bg-[#FAF8F5] hover:border-[#CFC8BC] text-[#141413]'
                          : 'border-nous-border/60 bg-transparent hover:bg-nous-surface text-nous-text'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] truncate">
                            {preset.name}
                          </span>
                          {selected && (
                            <Check
                              size={12}
                              aria-hidden="true"
                              className="shrink-0 text-[#0D7A53] dark:text-emerald-400"
                            />
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label={
                              preset.isFavorite
                                ? `Unfavorite ${preset.name}`
                                : `Favorite ${preset.name}`
                            }
                            data-testid={`zine-custom-preset-fav-${preset.id}`}
                            onClick={(e) => handleToggleFavorite(e, preset.id)}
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
                            aria-label={`Delete preset ${preset.name}`}
                            data-testid={`zine-custom-preset-delete-${preset.id}`}
                            onClick={(e) => handleDeletePreset(e, preset.id)}
                            className="p-1 rounded-md text-nous-subtle hover:text-red-600 dark:hover:text-red-400 hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      </div>
                      <div
                        style={{ fontFamily: summary.displayFace.fontFamily }}
                        className={`${summary.displayFace.headingClass} text-[14px] leading-tight truncate ${
                          isPaper ? 'text-[#141413]' : 'text-nous-text'
                        }`}
                      >
                        The Quiet Architecture of Light
                      </div>
                      <div
                        style={{ fontFamily: summary.metaFace.fontFamily }}
                        className={`text-[9px] tracking-[0.05em] truncate mt-0.5 ${
                          isPaper ? 'text-[#7C776E]' : 'text-nous-subtle'
                        }`}
                      >
                        {summary.pairSummary} · {preset.presentation.opticalScale ?? 100}%
                      </div>
                    </div>
                  );
                })}
                <div
                  className={`pt-1.5 px-1.5 font-mono text-[8.5px] uppercase tracking-[0.18em] border-t ${
                    isPaper
                      ? 'border-[#ECE7DF] text-[#6E6A63]'
                      : 'border-nous-border/70 text-nous-subtle'
                  }`}
                >
                  Curated House Pairings
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              {ZINE_FONT_PAIRING_OPTIONS.map((option, index) => {
                const selected = !hasCustomMix && option.id === currentOption.id;
                return (
                  <button
                    key={option.id}
                    ref={(el) => {
                      optionRefs.current[index] = el;
                    }}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    data-testid={`zine-font-pairing-option-${option.id}`}
                    onClick={() => handleSelect(option.id)}
                    onKeyDown={(e) => handleOptionKeyDown(e, index)}
                    className={`w-full text-left px-3 py-2.5 rounded-xl border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C]/60 ${
                      selected
                        ? isPaper
                          ? 'border-[#109E6C]/60 bg-[#FAF8F5] text-[#141413]'
                          : 'border-[#109E6C]/60 bg-[#109E6C]/10 text-nous-text'
                        : isPaper
                        ? 'border-[#ECE7DF] bg-white hover:bg-[#FAF8F5] hover:border-[#CFC8BC] text-[#141413]'
                        : 'border-nous-border/60 bg-transparent hover:bg-nous-surface text-nous-text'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] truncate">
                          {option.label}
                        </span>
                        <span
                          className={`font-mono text-[8.5px] uppercase tracking-[0.12em] px-1.5 py-0.5 rounded-md shrink-0 ${
                            isPaper
                              ? 'bg-[#F3EFE8] text-[#5F5B54]'
                              : 'bg-nous-surface text-nous-subtle'
                          }`}
                        >
                          {option.categoryLabel}
                        </span>
                      </div>
                      {selected && (
                        <Check
                          size={13}
                          aria-hidden="true"
                          className="shrink-0 text-[#0D7A53] dark:text-emerald-400"
                        />
                      )}
                    </div>

                    {/* Live Dual-Face Editorial Specimen */}
                    <div
                      className={`rounded-lg px-2.5 py-2 space-y-1 border ${
                        isPaper
                          ? 'bg-white border-[#EFECE6]'
                          : 'bg-nous-base/80 border-nous-border/60'
                      }`}
                    >
                      <div
                        style={{ fontFamily: option.headingFont }}
                        className={`${option.headingClass} text-[15px] leading-tight truncate ${
                          isPaper ? 'text-[#141413]' : 'text-nous-text'
                        }`}
                      >
                        The Quiet Architecture of Light
                      </div>
                      <div
                        style={{ fontFamily: option.bodyFont }}
                        className={`${option.bodyClass} text-[11.5px] leading-snug truncate ${
                          isPaper ? 'text-[#524E48]' : 'text-nous-subtle'
                        }`}
                      >
                        Measured prose set for luminous editorial spreads.
                      </div>
                      <div
                        style={{ fontFamily: option.metaFont }}
                        className={`text-[9px] tracking-[0.06em] truncate pt-0.5 ${
                          isPaper ? 'text-[#7C776E]' : 'text-nous-subtle/85'
                        }`}
                      >
                        {option.displayName} · {option.bodyName}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
