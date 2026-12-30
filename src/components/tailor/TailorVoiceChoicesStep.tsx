import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Plus, SlidersHorizontal, X } from 'lucide-react';
import type { TailorCalibrationInput, TailorEditorialHouseStyle } from '../../types';
import {
  FLEXIBILITY_OPTIONS,
  POINT_OF_VIEW_OPTIONS,
} from '../../utils/tailorHouseStyle';

interface TailorVoiceChoicesStepProps {
  calibration: TailorCalibrationInput;
  onUpdateEditorialStyle: (patch: Partial<TailorEditorialHouseStyle>) => void;
  onOpenFineTune: () => void;
  onOpenLegacyInquiry: () => void;
  onBack: () => void;
  onContinue: () => void;
}

export const TailorVoiceChoicesStep: React.FC<TailorVoiceChoicesStepProps> = ({
  calibration,
  onUpdateEditorialStyle,
  onOpenFineTune,
  onOpenLegacyInquiry,
  onBack,
  onContinue,
}) => {
  const [newAvoidItem, setNewAvoidItem] = useState('');
  const style = calibration.editorialStyle || {};
  const activePov = style.pointOfView || 'editorial-we';
  const activeFlex = style.flexibility || 'balanced';
  const usuallyAvoid = style.usuallyAvoid || [];

  const handleAddAvoid = () => {
    const trimmed = newAvoidItem.trim();
    if (!trimmed) return;
    if (usuallyAvoid.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
      setNewAvoidItem('');
      return;
    }
    onUpdateEditorialStyle({ usuallyAvoid: [...usuallyAvoid, trimmed] });
    setNewAvoidItem('');
  };

  return (
    <section
      data-testid="tailor-voice-choices-step"
      className="space-y-7 rounded-2xl border border-nous-border bg-nous-base p-5 sm:p-7 text-nous-text"
    >
      <div className="space-y-1.5 border-b border-nous-border pb-5">
        <h2
          className="text-2xl sm:text-3xl font-normal leading-tight text-nous-text"
          style={{
            fontFamily: '"Cormorant Garamond", "IM Fell English", Georgia, serif',
            textWrap: 'balance',
          }}
        >
          Choices images can’t make for you
        </h2>
        <p className="text-xs sm:text-sm text-nous-subtle leading-relaxed max-w-xl">
          Three quick defaults so your house style feels unmistakably yours. Individual issue briefs always win when they differ.
        </p>
      </div>

      {/* 1. Voice / Point of View */}
      <div className="space-y-3">
        <div className="space-y-0.5">
          <h3 className="text-sm font-semibold text-nous-text">Voice &amp; point of view</h3>
          <p className="text-xs text-nous-subtle">How essays and captions speak to the reader.</p>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {POINT_OF_VIEW_OPTIONS.map((opt) => {
            const active = activePov === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => onUpdateEditorialStyle({ pointOfView: opt.id })}
                className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer space-y-1 ${
                  active
                    ? 'border-[#0D7A53] bg-[#E6F7F0]/55 dark:bg-emerald-950/35'
                    : 'border-nous-border bg-nous-base hover:bg-nous-surface'
                }`}
              >
                <span className="block text-xs font-semibold text-nous-text">{opt.label}</span>
                <span className="block font-serif italic text-xs leading-snug text-nous-subtle">
                  “{opt.sampleLine}”
                </span>
              </button>
            );
          })}
        </div>

        <div className="space-y-1.5 pt-1">
          <label
            htmlFor="tailor-step3-prose-sample"
            className="block text-xs text-nous-subtle"
          >
            Short prose sample (optional — guides writing only, never image prompts)
          </label>
          <textarea
            id="tailor-step3-prose-sample"
            rows={2}
            value={style.proseSample || ''}
            onChange={(e) => onUpdateEditorialStyle({ proseSample: e.target.value })}
            placeholder="Paste 1–2 sentences whose rhythm and diction you like…"
            className="w-full rounded-lg border border-nous-border bg-nous-base px-3.5 py-2 text-sm leading-relaxed text-nous-text outline-none transition-colors focus:border-[#0D7A53]"
          />
        </div>
      </div>

      {/* 2. Turnoffs ("Usually avoid") */}
      <div className="space-y-3 border-t border-nous-border pt-6">
        <div className="space-y-0.5">
          <h3 className="text-sm font-semibold text-nous-text">Usually avoid</h3>
          <p className="text-xs text-nous-subtle">
            Soft preferences that yield whenever an issue brief calls for something different.
          </p>
        </div>

        {usuallyAvoid.length > 0 && (
          <ul className="divide-y divide-nous-border border-y border-nous-border">
            {usuallyAvoid.map((item, idx) => (
              <li
                key={`${item}-${idx}`}
                className="flex items-center justify-between gap-3 py-2 text-xs text-nous-text"
              >
                <span>{item}</span>
                <button
                  type="button"
                  aria-label={`Remove ${item}`}
                  onClick={() =>
                    onUpdateEditorialStyle({
                      usuallyAvoid: usuallyAvoid.filter((_, i) => i !== idx),
                    })
                  }
                  className="p-1 text-nous-subtle transition-colors hover:text-[#9B2C2C] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="flex gap-2">
          <input
            type="text"
            value={newAvoidItem}
            onChange={(e) => setNewAvoidItem(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddAvoid();
              }
            }}
            placeholder="e.g. corporate stock illustrations, breathless hype…"
            aria-label="Add usually avoid preference"
            className="min-w-0 flex-1 rounded-lg border border-nous-border bg-nous-base px-3 py-2 text-xs text-nous-text outline-none focus:border-[#0D7A53]"
          />
          <button
            type="button"
            onClick={handleAddAvoid}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-nous-border bg-nous-surface px-3.5 py-1.5 text-xs font-medium text-nous-text transition-colors hover:border-nous-text cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add</span>
          </button>
        </div>
      </div>

      {/* 3. Flexibility */}
      <div className="space-y-3 border-t border-nous-border pt-6">
        <div className="space-y-0.5">
          <h3 className="text-sm font-semibold text-nous-text">Flexibility</h3>
          <p className="text-xs text-nous-subtle">How freely an issue brief should bend your house style.</p>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {FLEXIBILITY_OPTIONS.map((opt) => {
            const active = activeFlex === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => onUpdateEditorialStyle({ flexibility: opt.id })}
                className={`rounded-xl border p-3 text-left transition-colors cursor-pointer space-y-1 ${
                  active
                    ? 'border-[#0D7A53] bg-[#E6F7F0]/55 dark:bg-emerald-950/35'
                    : 'border-nous-border bg-nous-base hover:bg-nous-surface'
                }`}
              >
                <span className="block text-xs font-semibold text-nous-text">{opt.label}</span>
                <span className="block text-[11px] leading-snug text-nous-subtle">
                  {opt.description}
                </span>
              </button>
            );
          })}
        </div>

        <input
          type="text"
          value={style.flexibilityNotes || ''}
          onChange={(e) => onUpdateEditorialStyle({ flexibilityNotes: e.target.value })}
          placeholder="Optional note on what should bend freely (e.g. bright color for summer issues)"
          aria-label="Flexibility note"
          className="w-full rounded-lg border border-nous-border bg-nous-base px-3 py-2 text-xs text-nous-text outline-none focus:border-[#0D7A53]"
        />
      </div>

      {/* Secondary links to Fine-tune and full legacy 10-question inquiry */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-nous-border pt-4 text-xs text-nous-subtle">
        <button
          type="button"
          onClick={onOpenFineTune}
          className="inline-flex items-center gap-1.5 hover:text-nous-text transition-colors cursor-pointer whitespace-nowrap"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>Adjust optics, paper &amp; layout in Fine-tune</span>
        </button>
        <button
          type="button"
          onClick={onOpenLegacyInquiry}
          className="underline underline-offset-4 hover:text-nous-text transition-colors cursor-pointer whitespace-nowrap"
        >
          Open full 10-question inquiry
        </button>
      </div>

      {/* Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-nous-border pt-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-nous-border bg-nous-base px-3.5 py-2 text-xs font-medium text-nous-text transition-colors hover:bg-nous-surface cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back</span>
        </button>

        <button
          type="button"
          data-testid="tailor-voice-choices-next-btn"
          onClick={onContinue}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0D7A53] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#0A6343] dark:bg-[#109E6C] dark:hover:bg-[#0D7A53] cursor-pointer whitespace-nowrap"
        >
          <span>Preview &amp; apply</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </section>
  );
};

export default TailorVoiceChoicesStep;
