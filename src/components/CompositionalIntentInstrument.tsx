import React, { useId, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { AlertTriangle, ChevronDown, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import type {
  CompositionalAxisInfluence,
  CompositionalEpistemicPosture,
  CompositionalGatewayPacket,
  CompositionalIntentInput,
  CompositionalStructureFreedom,
  CompositionalStructuralLogic,
} from '../types';
import {
  AXIS_INFLUENCE_OPTIONS,
  COMPOSITIONAL_INTENT_UI_COPY,
  createDefaultCompositionalIntent,
  EPISTEMIC_POSTURE_OPTIONS,
  formatCompositionalIntentShortSummary,
  isCompositionalIntentAdaptiveEmpty,
  normalizeCompositionalIntent,
  STRUCTURE_FREEDOM_OPTIONS,
  STRUCTURAL_LOGIC_OPTIONS,
  SUGGESTED_INTENT_DESCRIPTORS,
} from '../utils/compositionalIntentCompiler';
import { FastStudioTextarea, FastStudioTextInput } from './FastBufferedInputs';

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

  return (
    <section
      data-testid="studio-compositional-intent-panel"
      aria-label="Compositional Intent — Intent & Form"
      className="mt-2 rounded-2xl border border-nous-border bg-[#FAF8F5]/95 dark:bg-stone-900/85 p-3.5 sm:p-4 space-y-3 animate-in fade-in duration-150"
    >
      {/* Compact Single-Line Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-2 min-w-0">
          <label
            htmlFor={textareaId}
            className="font-serif italic text-base text-nous-text font-medium cursor-pointer shrink-0"
          >
            {COMPOSITIONAL_INTENT_UI_COPY.heading}
          </label>
          <span
            data-testid="studio-intent-status-readout"
            className="font-mono text-[10px] text-nous-subtle truncate"
          >
            {gatewayPacket.isAdaptive ? 'Query-led · Adaptive' : formatCompositionalIntentShortSummary(normalized)}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!isEmpty && (
            <button
              type="button"
              data-testid="studio-intent-reset-btn"
              onClick={handleResetAdaptive}
              className="h-7 px-2 rounded-lg text-nous-subtle hover:text-nous-text hover:bg-black/5 dark:hover:bg-white/5 font-mono text-[10px] inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw size={10} aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Intent & Form"
            className="h-7 w-7 rounded-lg flex items-center justify-center text-nous-subtle hover:text-nous-text hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Direction Write-In */}
      <FastStudioTextarea
        id={textareaId}
        data-testid="studio-intent-verbatim-input"
        rows={2}
        debounceMs={140}
        value={normalized.verbatimDirective}
        onCommit={(nextVal) =>
          onChange({
            ...normalized,
            verbatimDirective: nextVal,
            migratedFromLegacyMode: null,
          })
        }
        placeholder="Optional — describe the form, narrative style, or pacing you want for this issue…"
        className="w-full rounded-xl border border-nous-border bg-white dark:bg-[#141312] px-3 py-2 font-sans text-xs sm:text-sm text-nous-text placeholder:text-nous-subtle/60 focus:outline-none focus:border-[#109E6C] resize-y leading-relaxed"
      />

      {/* Compact Composable Approach Chips */}
      <div
        role="group"
        aria-label="Intent Approaches"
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
              className={`h-7 px-2.5 rounded-lg border font-sans text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C] ${
                active
                  ? 'bg-[#141413] text-white border-[#141413] dark:bg-stone-100 dark:text-stone-950 dark:border-stone-100'
                  : 'bg-white dark:bg-stone-950/60 border-nous-border text-nous-text hover:border-[#109E6C] hover:text-[#0D7A53] dark:hover:text-emerald-300'
              }`}
            >
              {desc.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Consolidated Structure & Axis Controls */}
      <div
        data-testid="studio-intent-freedom-axis-controls"
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-2 border-t border-nous-border/60"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-[10px] text-nous-subtle mr-0.5">Structure</span>
          <div
            role="group"
            aria-label="Act and Plate Structure Freedom"
            className="inline-flex items-center rounded-lg border border-nous-border bg-white dark:bg-stone-950/60 p-0.5"
          >
            {STRUCTURE_FREEDOM_OPTIONS.map((opt) => {
              const active = (normalized.structureFreedom || 'query_led') === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`studio-intent-freedom-${opt.id}`}
                  aria-pressed={active}
                  title={opt.description}
                  onClick={() =>
                    onChange({
                      ...normalized,
                      structureFreedom: opt.id as CompositionalStructureFreedom,
                      migratedFromLegacyMode: null,
                    })
                  }
                  className={`h-6 px-2 rounded-md font-mono text-[10px] transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#109E6C] text-white font-semibold'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {opt.id === 'balanced' ? 'Balanced' : opt.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-[10px] text-nous-subtle mr-0.5">Axis</span>
          <div
            role="group"
            aria-label="Axis and Tailor Influence"
            className="inline-flex items-center rounded-lg border border-nous-border bg-white dark:bg-stone-950/60 p-0.5"
          >
            {AXIS_INFLUENCE_OPTIONS.map((opt) => {
              const active = (normalized.axisInfluence || 'whisper') === opt.id;
              const compactLabel =
                opt.id === 'off'
                  ? 'Off'
                  : opt.id === 'whisper'
                  ? 'Subtle'
                  : opt.id === 'balanced'
                  ? 'Balanced'
                  : 'Anchored';
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`studio-intent-axis-${opt.id}`}
                  aria-pressed={active}
                  title={opt.description}
                  onClick={() =>
                    onChange({
                      ...normalized,
                      axisInfluence: opt.id as CompositionalAxisInfluence,
                      migratedFromLegacyMode: null,
                    })
                  }
                  className={`h-6 px-2 rounded-md font-mono text-[10px] transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#141413] text-white dark:bg-stone-100 dark:text-stone-950 font-semibold'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {compactLabel}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          data-testid="studio-intent-advanced-toggle"
          aria-expanded={isAdvancedOpen}
          onClick={() => setIsAdvancedOpen((prev) => !prev)}
          className="h-7 inline-flex items-center gap-1 font-mono text-[10px] text-nous-subtle hover:text-nous-text transition-colors cursor-pointer whitespace-nowrap ml-auto"
        >
          <span>{hasAdvancedOverrides ? 'Fine-tune · Active' : 'Fine-tune'}</span>
          <ChevronDown
            size={11}
            aria-hidden="true"
            className={`transition-transform duration-150 ${isAdvancedOpen ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {/* Directive Conflict Surfacing (Only when a real conflict exists) */}
      {gatewayPacket.conflicts.length > 0 && (
        <div
          role="status"
          data-testid="studio-intent-conflict-banner"
          className="rounded-xl border border-amber-500/45 bg-amber-500/10 px-3 py-2 space-y-1 text-xs font-sans text-amber-950 dark:text-amber-200"
        >
          {gatewayPacket.conflicts.map((conflict) => (
            <div key={conflict.id} className="flex items-start gap-2">
              <AlertTriangle size={13} className="shrink-0 mt-0.5 text-amber-700 dark:text-amber-300" aria-hidden="true" />
              <div className="min-w-0">
                <span className="font-semibold">{conflict.title}: </span>
                <span>{conflict.summary}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Compact Collapsible Fine-Tune Row */}
      {isAdvancedOpen && (
        <div
          data-testid="studio-intent-advanced-controls"
          className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-nous-border/60"
        >
          <div className="relative">
            <label htmlFor={postureSelectId} className="sr-only">
              Fact vs. Fiction Posture
            </label>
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
              className="w-full h-8 px-2.5 pr-7 rounded-lg border border-nous-border bg-white dark:bg-[#141312] font-sans text-xs text-nous-text appearance-none cursor-pointer focus:outline-none focus:border-[#109E6C]"
            >
              {EPISTEMIC_POSTURE_OPTIONS.map((opt) => (
                <option
                  key={opt.id}
                  value={opt.id}
                  className="bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100"
                >
                  {opt.id === 'adaptive' ? 'Posture: Adaptive' : opt.shortLabel}
                </option>
              ))}
            </select>
            <ChevronDown
              size={11}
              aria-hidden="true"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-nous-subtle pointer-events-none"
            />
          </div>

          <div className="relative">
            <label htmlFor={structureSelectId} className="sr-only">
              Progression Arc
            </label>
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
              className="w-full h-8 px-2.5 pr-7 rounded-lg border border-nous-border bg-white dark:bg-[#141312] font-sans text-xs text-nous-text appearance-none cursor-pointer focus:outline-none focus:border-[#109E6C]"
            >
              {STRUCTURAL_LOGIC_OPTIONS.map((opt) => (
                <option
                  key={opt.id}
                  value={opt.id}
                  className="bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100"
                >
                  {opt.id === 'adaptive' ? 'Arc: Adaptive' : opt.shortLabel}
                </option>
              ))}
            </select>
            <ChevronDown
              size={11}
              aria-hidden="true"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-nous-subtle pointer-events-none"
            />
          </div>

          <div>
            <label htmlFor={constraintsInputId} className="sr-only">
              Explicit Rules
            </label>
            <FastStudioTextInput
              id={constraintsInputId}
              type="text"
              data-testid="studio-intent-constraints-input"
              debounceMs={140}
              value={normalized.explicitConstraints || ''}
              onCommit={(nextVal) =>
                onChange({
                  ...normalized,
                  explicitConstraints: nextVal,
                  migratedFromLegacyMode: null,
                })
              }
              placeholder="Extra rules (optional)…"
              className="w-full h-8 px-2.5 rounded-lg border border-nous-border bg-white dark:bg-[#141312] font-sans text-xs text-nous-text placeholder:text-nous-subtle/60 focus:outline-none focus:border-[#109E6C]"
            />
          </div>
        </div>
      )}
    </section>
  );
};
