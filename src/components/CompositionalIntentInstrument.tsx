import React, { useId, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { AlertTriangle, ChevronDown, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import type {
  CompositionalEpistemicPosture,
  CompositionalGatewayPacket,
  CompositionalIntentInput,
  CompositionalStructuralLogic,
} from '../types';
import {
  COMPOSITIONAL_INTENT_UI_COPY,
  createDefaultCompositionalIntent,
  EPISTEMIC_POSTURE_OPTIONS,
  formatCompositionalIntentShortSummary,
  getDescriptorLabel,
  isCompositionalIntentAdaptiveEmpty,
  normalizeCompositionalIntent,
  STRUCTURAL_LOGIC_OPTIONS,
  SUGGESTED_INTENT_DESCRIPTORS,
} from '../utils/compositionalIntentCompiler';

export interface CompositionalIntentTriggerProps {
  value: CompositionalIntentInput;
  gatewayPacket: CompositionalGatewayPacket;
  isOpen: boolean;
  onToggle: () => void;
}

export const CompositionalIntentTrigger: React.FC<CompositionalIntentTriggerProps> = ({
  value,
  gatewayPacket,
  isOpen,
  onToggle,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const isEmpty = isCompositionalIntentAdaptiveEmpty(value);
  const summaryLabel = formatCompositionalIntentShortSummary(value);
  const conflictCount = gatewayPacket.conflicts.length;

  return (
    <motion.button
      type="button"
      data-testid="studio-compositional-intent-trigger"
      aria-expanded={isOpen}
      aria-pressed={isOpen || !isEmpty}
      whileHover={prefersReducedMotion ? undefined : { y: -1 }}
      whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
      transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
      onClick={onToggle}
      title={
        conflictCount > 0
          ? `Intent & Form (${summaryLabel}) — ${conflictCount} directive tension${
              conflictCount === 1 ? '' : 's'
            } to review`
          : isEmpty
          ? 'Intent & Form — Adaptive composition (click to articulate purpose, narrative logic, or combine approaches)'
          : `Intent & Form — ${summaryLabel}`
      }
      className={`h-[40px] sm:h-8 w-full sm:w-auto px-3 sm:px-3 rounded-xl sm:rounded-lg border font-mono text-[10px] font-medium tracking-wider inline-flex items-center justify-between sm:justify-start gap-1.5 transition-colors duration-150 cursor-pointer whitespace-nowrap min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C] ${
        conflictCount > 0
          ? 'border-amber-600/60 bg-amber-500/10 text-amber-900 dark:text-amber-200 font-semibold'
          : isOpen
          ? 'bg-[#141413] text-white border-[#141413] dark:bg-white dark:text-black dark:border-white font-semibold'
          : !isEmpty
          ? 'border-[#109E6C]/60 bg-[#E6F7F0]/60 dark:bg-emerald-950/35 text-[#0D7A53] dark:text-emerald-300 font-semibold hover:border-[#109E6C]'
          : 'border-nous-border/80 bg-[#FAF8F5] dark:bg-stone-900 text-nous-text hover:border-[#109E6C]'
      }`}
    >
      <span className="inline-flex items-center gap-1.5 min-w-0">
        {conflictCount > 0 ? (
          <AlertTriangle size={11} className="shrink-0" aria-hidden="true" />
        ) : (
          <SlidersHorizontal size={11} className="shrink-0 opacity-80" aria-hidden="true" />
        )}
        <span className="truncate">
          {isEmpty ? 'Intent & Form' : `Intent · ${summaryLabel}`}
        </span>
      </span>
      <ChevronDown
        size={11}
        aria-hidden="true"
        className={`shrink-0 opacity-70 transition-transform duration-150 ${
          isOpen ? 'rotate-180' : ''
        }`}
      />
    </motion.button>
  );
};

export interface CompositionalIntentPanelProps {
  value: CompositionalIntentInput;
  gatewayPacket: CompositionalGatewayPacket;
  onChange: (next: CompositionalIntentInput) => void;
  onClose: () => void;
}

export const CompositionalIntentPanel: React.FC<CompositionalIntentPanelProps> = ({
  value,
  gatewayPacket,
  onChange,
  onClose,
}) => {
  const normalized = normalizeCompositionalIntent(value);
  const hasAdvancedOverrides =
    (normalized.epistemicPosture && normalized.epistemicPosture !== 'adaptive') ||
    (normalized.structuralLogic && normalized.structuralLogic !== 'adaptive') ||
    Boolean(normalized.explicitConstraints && normalized.explicitConstraints.trim().length > 0);

  const [isAdvancedOpen, setIsAdvancedOpen] = useState<boolean>(hasAdvancedOverrides);
  const textareaId = useId();
  const postureSelectId = useId();
  const structureSelectId = useId();
  const constraintsInputId = useId();

  const isEmpty = isCompositionalIntentAdaptiveEmpty(normalized);

  const handleToggleDescriptor = (descriptorId: string) => {
    const exists = normalized.descriptors.includes(descriptorId);
    const nextDescriptors = exists
      ? normalized.descriptors.filter((d) => d !== descriptorId)
      : [...normalized.descriptors, descriptorId];
    onChange({
      ...normalized,
      descriptors: nextDescriptors,
      migratedFromLegacyMode: null,
    });
  };

  const handleResetAdaptive = () => {
    onChange(createDefaultCompositionalIntent());
  };

  const activeEpistemicOption =
    EPISTEMIC_POSTURE_OPTIONS.find((o) => o.id === (normalized.epistemicPosture || 'adaptive')) ||
    EPISTEMIC_POSTURE_OPTIONS[0];

  const activeStructureOption =
    STRUCTURAL_LOGIC_OPTIONS.find((o) => o.id === (normalized.structuralLogic || 'adaptive')) ||
    STRUCTURAL_LOGIC_OPTIONS[0];

  const activeApproachLabels = (
    gatewayPacket.explicitDescriptors.length > 0
      ? gatewayPacket.explicitDescriptors
      : gatewayPacket.inferredDescriptors
  ).map(getDescriptorLabel);

  return (
    <section
      data-testid="studio-compositional-intent-panel"
      aria-label="Compositional Intent — Intent & Form"
      className="mt-2.5 rounded-2xl border border-nous-border bg-[#FAF8F5]/95 dark:bg-stone-900/85 p-4 sm:p-5 space-y-4 animate-in fade-in duration-150"
    >
      {/* Header & Description */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <label
              htmlFor={textareaId}
              className="font-serif italic text-lg text-nous-text font-medium cursor-pointer"
            >
              {COMPOSITIONAL_INTENT_UI_COPY.heading}
            </label>
            <span
              data-testid="studio-intent-status-readout"
              className="font-mono text-[10px] text-nous-subtle"
            >
              {gatewayPacket.isAdaptive
                ? 'Adaptive specification · Original inquiry authoritative'
                : `Author-directed · ${formatCompositionalIntentShortSummary(normalized)}`}
            </span>
          </div>
          <p className="font-sans text-xs text-nous-subtle leading-relaxed max-w-3xl">
            {COMPOSITIONAL_INTENT_UI_COPY.description}{' '}
            <span className="text-nous-text/80">{COMPOSITIONAL_INTENT_UI_COPY.subDescription}</span>
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isEmpty && (
            <button
              type="button"
              data-testid="studio-intent-reset-btn"
              onClick={handleResetAdaptive}
              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text hover:border-[#109E6C] font-mono text-[10px] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw size={11} aria-hidden="true" />
              <span>Reset to Adaptive</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Intent & Form instrument"
            className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-nous-subtle hover:text-nous-text hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer shrink-0"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {/* Optional Verbatim Write-In Directive */}
      <div className="space-y-1.5">
        <textarea
          id={textareaId}
          data-testid="studio-intent-verbatim-input"
          rows={2}
          value={normalized.verbatimDirective}
          onChange={(e) =>
            onChange({
              ...normalized,
              verbatimDirective: e.target.value,
              migratedFromLegacyMode: null,
            })
          }
          placeholder="Optional — articulate purpose, narrative framing, or formal direction (e.g., Combine archival reporting with a speculative 2040 exhibition catalog; leave blank for adaptive composition)…"
          className="w-full rounded-xl border border-nous-border bg-white dark:bg-[#141312] px-3.5 py-2.5 font-sans text-xs sm:text-sm text-nous-text placeholder:text-nous-subtle/65 focus:outline-none focus:border-[#109E6C] resize-y leading-relaxed"
        />
      </div>

      {/* Non-Exclusive Composable Intent Tags */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] text-nous-subtle">
            Suggested approaches (combine freely or leave unselected for adaptive inference)
          </span>
          {normalized.descriptors.length > 0 && (
            <span className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300 tabular-nums shrink-0">
              {normalized.descriptors.length} active
            </span>
          )}
        </div>
        <div
          role="group"
          aria-label="Suggested Composable Intent Approaches"
          data-testid="studio-intent-descriptor-group"
          className="flex flex-wrap items-center gap-1.5"
        >
          {SUGGESTED_INTENT_DESCRIPTORS.map((desc) => {
            const active = normalized.descriptors.includes(desc.id);
            return (
              <button
                key={desc.id}
                type="button"
                data-testid={`studio-intent-tag-${desc.id}`}
                aria-pressed={active}
                title={desc.description}
                onClick={() => handleToggleDescriptor(desc.id)}
                className={`min-h-[34px] sm:min-h-[30px] px-3 py-1 rounded-lg border font-sans text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C] ${
                  active
                    ? 'bg-[#141413] text-white border-[#141413] dark:bg-stone-100 dark:text-stone-950 dark:border-stone-100'
                    : 'bg-white dark:bg-stone-950/60 border-nous-border text-nous-text hover:border-[#109E6C] hover:text-[#0D7A53] dark:hover:text-emerald-300'
                }`}
              >
                {desc.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Directive Conflict Surfacing (Never Silently Resolved) */}
      {gatewayPacket.conflicts.length > 0 && (
        <div
          role="status"
          data-testid="studio-intent-conflict-banner"
          className="rounded-xl border border-amber-500/45 bg-amber-500/10 p-3 space-y-1.5 text-xs font-sans text-amber-950 dark:text-amber-200"
        >
          {gatewayPacket.conflicts.map((conflict) => (
            <div key={conflict.id} className="flex items-start gap-2">
              <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-700 dark:text-amber-300" aria-hidden="true" />
              <div className="min-w-0">
                <span className="font-semibold">{conflict.title}: </span>
                <span>{conflict.summary}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Progressive Disclosure: Advanced Structural & Epistemic Controls */}
      <div className="pt-2.5 border-t border-nous-border/70 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            data-testid="studio-intent-advanced-toggle"
            aria-expanded={isAdvancedOpen}
            onClick={() => setIsAdvancedOpen((prev) => !prev)}
            className="min-h-[34px] inline-flex items-center gap-1.5 font-mono text-[10px] font-medium text-nous-text hover:text-[#0D7A53] dark:hover:text-emerald-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Structural &amp; Epistemic Controls</span>
            <ChevronDown
              size={12}
              aria-hidden="true"
              className={`transition-transform duration-150 ${isAdvancedOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {/* Quiet Unboxed Gateway Packet Specification Metadata */}
          <div
            data-testid="studio-gateway-packet-summary"
            className="font-mono text-[10px] text-nous-subtle min-w-0 truncate"
          >
            <span>{activeApproachLabels.join(' + ') || 'Adaptive'}</span>
            <span aria-hidden="true"> · </span>
            <span>
              {gatewayPacket.epistemicPosture.value.label} (
              {gatewayPacket.epistemicPosture.source === 'explicit_user' ? 'Explicit' : 'Inferred'})
            </span>
            <span aria-hidden="true"> · </span>
            <span>
              {gatewayPacket.structure.value.label} (
              {gatewayPacket.structure.source === 'explicit_user' ? 'Explicit' : 'Inferred'})
            </span>
          </div>
        </div>

        {isAdvancedOpen && (
          <div
            data-testid="studio-intent-advanced-controls"
            className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1"
          >
            {/* Epistemic Posture */}
            <div className="space-y-1">
              <label
                htmlFor={postureSelectId}
                className="block font-mono text-[10px] text-nous-subtle"
              >
                Epistemic Posture (Fact · Interpretation · Invention)
              </label>
              <div className="relative">
                <select
                  id={postureSelectId}
                  data-testid="studio-intent-epistemic-select"
                  value={normalized.epistemicPosture || 'adaptive'}
                  onChange={(e) =>
                    onChange({
                      ...normalized,
                      epistemicPosture: e.target.value as CompositionalEpistemicPosture,
                      migratedFromLegacyMode: null,
                    })
                  }
                  className="w-full h-9 px-3 pr-8 rounded-lg border border-nous-border bg-white dark:bg-[#141312] font-sans text-xs text-nous-text appearance-none cursor-pointer focus:outline-none focus:border-[#109E6C]"
                >
                  {EPISTEMIC_POSTURE_OPTIONS.map((opt) => (
                    <option
                      key={opt.id}
                      value={opt.id}
                      className="bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100"
                    >
                      {opt.label}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={12}
                  aria-hidden="true"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-nous-subtle pointer-events-none"
                />
              </div>
              <p className="font-sans text-[11px] text-nous-subtle leading-snug">
                {activeEpistemicOption.description}
              </p>
            </div>

            {/* Structural Logic */}
            <div className="space-y-1">
              <label
                htmlFor={structureSelectId}
                className="block font-mono text-[10px] text-nous-subtle"
              >
                Structural Logic &amp; Progression
              </label>
              <div className="relative">
                <select
                  id={structureSelectId}
                  data-testid="studio-intent-structure-select"
                  value={normalized.structuralLogic || 'adaptive'}
                  onChange={(e) =>
                    onChange({
                      ...normalized,
                      structuralLogic: e.target.value as CompositionalStructuralLogic,
                      migratedFromLegacyMode: null,
                    })
                  }
                  className="w-full h-9 px-3 pr-8 rounded-lg border border-nous-border bg-white dark:bg-[#141312] font-sans text-xs text-nous-text appearance-none cursor-pointer focus:outline-none focus:border-[#109E6C]"
                >
                  {STRUCTURAL_LOGIC_OPTIONS.map((opt) => (
                    <option
                      key={opt.id}
                      value={opt.id}
                      className="bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100"
                    >
                      {opt.label}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={12}
                  aria-hidden="true"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-nous-subtle pointer-events-none"
                />
              </div>
              <p className="font-sans text-[11px] text-nous-subtle leading-snug">
                {activeStructureOption.description}
              </p>
            </div>

            {/* Explicit User Constraints (Precedence over Inferred Preferences) */}
            <div className="sm:col-span-2 space-y-1">
              <label
                htmlFor={constraintsInputId}
                className="block font-mono text-[10px] text-nous-subtle"
              >
                Explicit Compositional Constraints (Takes precedence over inferred defaults)
              </label>
              <input
                id={constraintsInputId}
                type="text"
                data-testid="studio-intent-constraints-input"
                value={normalized.explicitConstraints || ''}
                onChange={(e) =>
                  onChange({
                    ...normalized,
                    explicitConstraints: e.target.value,
                    migratedFromLegacyMode: null,
                  })
                }
                placeholder="Optional — e.g., Keep historical dates strictly cited; confine fictional dialogue to the Screenwrite plate…"
                className="w-full h-9 px-3 rounded-lg border border-nous-border bg-white dark:bg-[#141312] font-sans text-xs text-nous-text placeholder:text-nous-subtle/65 focus:outline-none focus:border-[#109E6C]"
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
