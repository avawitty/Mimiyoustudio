import React from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  buildNarrativeVoicePreview,
  DEFAULT_NARRATIVE_VOICE_CALIBRATION,
  describeVoiceAxes,
  NARRATIVE_PERSPECTIVE_OPTIONS,
  NARRATIVE_VOICE_PRESETS,
  normalizeNarrativeVoice,
  type NarrativeVoiceCalibration,
  type NarrativeVoicePerspective,
  type NarrativeVoicePresetMeta,
} from '../utils/narrativeVoiceCalibrator';

interface NarrativeVoiceCalibratorProps {
  value?: NarrativeVoiceCalibration | null;
  activeToneTags?: string[];
  onChange: (next: NarrativeVoiceCalibration) => void;
}

const SLIDER_AXES: Array<{
  key: 'cadence' | 'stance' | 'lexicalDensity' | 'rhetoricalHeat';
  label: string;
  leftPole: string;
  rightPole: string;
}> = [
  {
    key: 'cadence',
    label: 'Syntax Cadence',
    leftPole: 'Sparse & Aphoristic',
    rightPole: 'Lush & Literary',
  },
  {
    key: 'stance',
    label: 'Critical Stance',
    leftPole: 'Warm & Devotional',
    rightPole: 'Cool & Clinical',
  },
  {
    key: 'lexicalDensity',
    label: 'Lexical Density',
    leftPole: 'Plainspoken',
    rightPole: 'Archival & Allusive',
  },
  {
    key: 'rhetoricalHeat',
    label: 'Rhetorical Heat',
    leftPole: 'Restrained',
    rightPole: 'Incisive & Polemic',
  },
];

export const NarrativeVoiceCalibrator: React.FC<NarrativeVoiceCalibratorProps> = ({
  value,
  activeToneTags = [],
  onChange,
}) => {
  const voice = normalizeNarrativeVoice(value);
  const axisReadout = describeVoiceAxes(voice);
  const livePreview = buildNarrativeVoicePreview(voice, activeToneTags);

  const handleSelectPreset = (preset: NarrativeVoicePresetMeta) => {
    onChange({
      ...preset.values,
      archetypePreset: preset.id,
    });
  };

  const handleSelectPerspective = (perspective: NarrativeVoicePerspective) => {
    onChange({
      ...voice,
      perspective,
      archetypePreset: 'custom',
    });
  };

  const handleAxisChange = (
    key: 'cadence' | 'stance' | 'lexicalDensity' | 'rhetoricalHeat',
    nextVal: number
  ) => {
    onChange({
      ...voice,
      [key]: nextVal,
      archetypePreset: 'custom',
    });
  };

  const handleReset = () => {
    onChange({ ...DEFAULT_NARRATIVE_VOICE_CALIBRATION });
  };

  return (
    <div
      data-testid="tailor-narrative-voice-calibrator"
      className="pt-4 mt-4 border-t border-nous-border/70 space-y-4"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
            <SlidersHorizontal size={11} aria-hidden="true" />
            <span>Narrative Voice Calibrator</span>
          </div>
          <p className="font-sans text-xs text-nous-subtle">
            Tune point of view, syntax rhythm, and rhetorical temperature alongside your tone tags.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-nous-border bg-white dark:bg-zinc-900 font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-nous-text hover:border-nous-text/50 transition-colors cursor-pointer"
        >
          <RotateCcw size={10} aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      {/* Archetype Quick-Presets */}
      <div className="space-y-1.5">
        <span className="block font-mono text-[9px] uppercase tracking-[0.18em] text-nous-subtle">
          Voice Archetype Presets
        </span>
        <div className="flex flex-wrap gap-1.5">
          {NARRATIVE_VOICE_PRESETS.map((preset) => {
            const isSelected = voice.archetypePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`voice-preset-${preset.id}`}
                aria-pressed={isSelected}
                title={preset.subtitle}
                onClick={() => handleSelectPreset(preset)}
                className={`px-3 py-1.5 rounded-lg border font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? 'bg-[#141413] text-white border-[#141413] dark:bg-white dark:text-[#141413] dark:border-white font-semibold'
                    : 'bg-[#FAF8F5] dark:bg-zinc-900 text-nous-subtle border-nous-border hover:border-nous-text/45 hover:text-nous-text'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Point of View / Perspective Selector */}
      <div className="space-y-1.5">
        <span className="block font-mono text-[9px] uppercase tracking-[0.18em] text-nous-subtle">
          Editorial Perspective
        </span>
        <div
          role="group"
          aria-label="Editorial perspective"
          className="grid grid-cols-2 gap-2"
        >
          {NARRATIVE_PERSPECTIVE_OPTIONS.map((opt) => {
            const active = voice.perspective === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`voice-perspective-${opt.id}`}
                aria-pressed={active}
                onClick={() => handleSelectPerspective(opt.id)}
                className={`px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer min-w-0 ${
                  active
                    ? 'border-[#109E6C] bg-[#E6F7F0]/80 dark:bg-emerald-950/50 text-[#0D7A53] dark:text-emerald-200'
                    : 'border-nous-border bg-white/80 dark:bg-zinc-900/70 text-nous-subtle hover:border-nous-text/40 hover:text-nous-text'
                }`}
              >
                <span className="block font-serif italic text-sm font-medium leading-tight">
                  {opt.pronoun}
                </span>
                <span className="block font-mono text-[9px] uppercase tracking-wider opacity-85 mt-0.5 leading-snug">
                  {opt.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4 Bipolar Calibration Sliders */}
      <div className="grid grid-cols-1 gap-2.5">
        {SLIDER_AXES.map((axis) => {
          const val = voice[axis.key];
          return (
            <div
              key={axis.key}
              className="p-3 rounded-xl border border-nous-border/75 bg-white/75 dark:bg-zinc-900/60 space-y-1.5 min-w-0"
            >
              <div className="flex items-baseline justify-between gap-2">
                <label
                  htmlFor={`narrative-voice-${axis.key}`}
                  className="font-mono text-[10px] uppercase tracking-[0.14em] text-nous-text font-semibold"
                >
                  {axis.label}
                </label>
                <span className="font-mono text-[10px] tabular-nums text-[#0D7A53] dark:text-emerald-400 font-semibold shrink-0">
                  {val}
                </span>
              </div>
              <input
                id={`narrative-voice-${axis.key}`}
                data-testid={`voice-slider-${axis.key}`}
                type="range"
                min={0}
                max={100}
                step={2}
                value={val}
                onChange={(e) => handleAxisChange(axis.key, Number(e.target.value))}
                className="w-full accent-[#109E6C] cursor-pointer h-1.5"
              />
              <div className="flex items-center justify-between gap-2 font-sans text-[11px] text-nous-subtle leading-tight">
                <span>{axis.leftPole}</span>
                <span className="text-right">{axis.rightPole}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Calibrated Voice Readout */}
      <div
        data-testid="tailor-narrative-voice-preview"
        className="p-3.5 rounded-2xl border border-nous-border bg-[#FAF8F5] dark:bg-zinc-900/80 space-y-1.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.18em] text-nous-subtle">
          <span className="text-[#0D7A53] dark:text-emerald-400 font-semibold">
            Live Calibrated Voice Sample
          </span>
          <span>
            {axisReadout.perspectiveLabel} · {axisReadout.stanceLabel}
          </span>
        </div>
        <p className="font-serif italic text-base text-nous-text leading-relaxed">
          “{livePreview}”
        </p>
      </div>
    </div>
  );
};
