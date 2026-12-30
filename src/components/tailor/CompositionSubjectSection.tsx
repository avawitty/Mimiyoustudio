import React, { useMemo } from 'react';
import type { TailorCompositionSubject } from '../../types';
import {
  compileCompositionSubjectDirective,
  COMPOSITION_FRAMING_OPTIONS,
  COMPOSITION_SUBJECT_PRESETS,
  MAX_PRIMARY_SUBJECT_TYPES,
  normalizeCompositionSubject,
} from '../../utils/preGenPromptAutocomplete';

interface CompositionSubjectSectionProps {
  value?: TailorCompositionSubject | null;
  onChange: (next: TailorCompositionSubject) => void;
}

/**
 * Tailor Axis 04 sub-section letting creators define baseline subject/type archetypes,
 * framing bias, recurring motifs, and image exclusions that steer image generations
 * and populate Studio's pre-generation prompt autocomplete & auto-fill.
 */
export const CompositionSubjectSection: React.FC<CompositionSubjectSectionProps> = ({
  value,
  onChange,
}) => {
  const normalized = useMemo(() => normalizeCompositionSubject(value), [value]);
  const liveDirective = useMemo(
    () => compileCompositionSubjectDirective(normalized),
    [normalized]
  );

  const togglePrimaryType = (presetId: string) => {
    const exists = normalized.primaryTypes.includes(presetId);
    let nextTypes: string[];
    if (exists) {
      nextTypes = normalized.primaryTypes.filter((id) => id !== presetId);
    } else if (normalized.primaryTypes.length < MAX_PRIMARY_SUBJECT_TYPES) {
      nextTypes = [...normalized.primaryTypes, presetId];
    } else {
      // Replace oldest selection so tapping always responds predictably
      nextTypes = [...normalized.primaryTypes.slice(1), presetId];
    }
    onChange({
      ...normalized,
      primaryTypes: nextTypes,
    });
  };

  return (
    <div
      data-testid="tailor-composition-subject-section"
      className="pt-5 mt-2 border-t border-nous-border/70 space-y-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="space-y-1 max-w-2xl">
          <h3 className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-nous-text">
            Composition Subject &amp; Image Thematics
          </h3>
          <p className="font-sans text-xs text-nous-subtle leading-relaxed">
            Guide the baseline subjects, visual types, and framing your Studio plates and Oracle
            Auto-Render default toward. Pick up to {MAX_PRIMARY_SUBJECT_TYPES} primary archetypes
            and optionally refine recurring motifs below.
          </p>
        </div>
        <span className="font-mono text-[10px] tabular-nums text-nous-subtle shrink-0">
          {normalized.primaryTypes.length} / {MAX_PRIMARY_SUBJECT_TYPES} selected
        </span>
      </div>

      {/* Primary Subject / Type Selector Grid */}
      <div
        role="group"
        aria-label="Primary composition subject types"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5"
      >
        {COMPOSITION_SUBJECT_PRESETS.map((preset) => {
          const active = normalized.primaryTypes.includes(preset.id);
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={active}
              data-testid={`tailor-subject-preset-${preset.id}`}
              onClick={() => togglePrimaryType(preset.id)}
              className={`text-left p-3 rounded-xl border transition-colors cursor-pointer space-y-1 min-h-[68px] ${
                active
                  ? 'border-[#0D7A53] bg-[#E6F7F0]/70 dark:bg-emerald-950/35 text-nous-text'
                  : 'border-nous-border/80 bg-nous-base/50 hover:border-nous-text/60 text-nous-text'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-sans text-xs font-medium leading-tight">
                  {preset.label}
                </span>
                {active && (
                  <span
                    className="font-mono text-[9.5px] font-semibold text-[#0D7A53] dark:text-emerald-400 shrink-0"
                    aria-hidden="true"
                  >
                    ON
                  </span>
                )}
              </div>
              <p className="font-sans text-[11px] text-nous-subtle leading-snug">
                {preset.summary}
              </p>
            </button>
          );
        })}
      </div>

      {/* Framing Bias + Recurring Motifs + Image Exclusions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <label className="space-y-1.5 block">
          <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
            Framing Baseline
          </span>
          <select
            data-testid="tailor-subject-framing-select"
            value={normalized.framingBias || 'mixed-cadence'}
            onChange={(e) =>
              onChange({
                ...normalized,
                framingBias: e.target.value,
              })
            }
            className="w-full h-10 px-3 rounded-xl border border-nous-border/80 bg-white dark:bg-[#141413] font-sans text-xs text-nous-text focus:outline-none focus:border-[#0D7A53]"
          >
            {COMPOSITION_FRAMING_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1.5 block">
          <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
            Recurring Motifs &amp; Subjects
          </span>
          <input
            type="text"
            data-testid="tailor-subject-focus-input"
            value={normalized.subjectFocus || ''}
            onChange={(e) =>
              onChange({
                ...normalized,
                subjectFocus: e.target.value,
              })
            }
            placeholder="e.g. frosted glass, handwritten margins, solitary chairs"
            className="w-full h-10 px-3 rounded-xl border border-nous-border/80 bg-white dark:bg-[#141413] font-sans text-xs text-nous-text placeholder:text-nous-subtle focus:outline-none focus:border-[#0D7A53]"
          />
        </label>

        <label className="space-y-1.5 block">
          <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
            Avoid in Imagery
          </span>
          <input
            type="text"
            data-testid="tailor-subject-avoid-input"
            value={normalized.subjectAvoid || ''}
            onChange={(e) =>
              onChange({
                ...normalized,
                subjectAvoid: e.target.value,
              })
            }
            placeholder="e.g. crowded backgrounds, floating text, harsh flash"
            className="w-full h-10 px-3 rounded-xl border border-nous-border/80 bg-white dark:bg-[#141413] font-sans text-xs text-nous-text placeholder:text-nous-subtle focus:outline-none focus:border-[#0D7A53]"
          />
        </label>
      </div>

      {/* Live Preview of Baseline Thematic Directive */}
      {liveDirective && (
        <div
          data-testid="tailor-composition-subject-preview"
          className="pt-3 border-t border-nous-border/50 flex flex-wrap items-baseline justify-between gap-2 text-xs"
        >
          <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400 shrink-0">
            Active Image Baseline
          </span>
          <p className="font-serif italic text-[13.5px] text-nous-text/90 flex-1 min-w-[200px]">
            {liveDirective}
          </p>
        </div>
      )}
    </div>
  );
};
