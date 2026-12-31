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
 * Concise Tailor Axis 04 sub-section for baseline image subjects, framing, and motifs.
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
      className="pt-4 border-t border-nous-border/60 space-y-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-nous-subtle">
          Image Subjects
        </span>
        <span className="font-mono text-[10px] tabular-nums text-nous-subtle shrink-0">
          Up to {MAX_PRIMARY_SUBJECT_TYPES} ({normalized.primaryTypes.length}/{MAX_PRIMARY_SUBJECT_TYPES})
        </span>
      </div>

      {/* Compact single-row pill selector */}
      <div
        role="group"
        aria-label="Primary composition subject types"
        className="flex flex-wrap gap-1.5"
      >
        {COMPOSITION_SUBJECT_PRESETS.map((preset) => {
          const active = normalized.primaryTypes.includes(preset.id);
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={active}
              title={preset.summary}
              data-testid={`tailor-subject-preset-${preset.id}`}
              onClick={() => togglePrimaryType(preset.id)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'border-[#0D7A53] bg-[#0D7A53]/10 text-[#0D7A53] dark:text-emerald-300'
                  : 'border-nous-border/80 bg-nous-base/60 text-nous-subtle hover:text-nous-text hover:border-nous-text/40'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {/* Clean inline 3-column row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        <select
          aria-label="Framing baseline"
          data-testid="tailor-subject-framing-select"
          value={normalized.framingBias || 'mixed-cadence'}
          onChange={(e) =>
            onChange({
              ...normalized,
              framingBias: e.target.value,
            })
          }
          className="w-full h-9 px-3 rounded-lg border border-nous-border/80 bg-nous-base font-sans text-xs text-nous-text focus:outline-none focus:border-[#0D7A53]"
        >
          {COMPOSITION_FRAMING_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>

        <input
          type="text"
          aria-label="Recurring motifs"
          data-testid="tailor-subject-focus-input"
          value={normalized.subjectFocus || ''}
          onChange={(e) =>
            onChange({
              ...normalized,
              subjectFocus: e.target.value,
            })
          }
          placeholder="Recurring motifs (e.g. frosted glass, chairs)"
          className="w-full h-9 px-3 rounded-lg border border-nous-border/80 bg-nous-base font-sans text-xs text-nous-text placeholder:text-nous-subtle focus:outline-none focus:border-[#0D7A53]"
        />

        <input
          type="text"
          aria-label="Avoid in imagery"
          data-testid="tailor-subject-avoid-input"
          value={normalized.subjectAvoid || ''}
          onChange={(e) =>
            onChange({
              ...normalized,
              subjectAvoid: e.target.value,
            })
          }
          placeholder="Avoid (e.g. harsh flash, floating text)"
          className="w-full h-9 px-3 rounded-lg border border-nous-border/80 bg-nous-base font-sans text-xs text-nous-text placeholder:text-nous-subtle focus:outline-none focus:border-[#0D7A53]"
        />
      </div>

      {liveDirective && (
        <p
          data-testid="tailor-composition-subject-preview"
          className="font-serif italic text-xs text-nous-subtle leading-relaxed truncate"
          title={liveDirective}
        >
          {liveDirective}
        </p>
      )}
    </div>
  );
};
