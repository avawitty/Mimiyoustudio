import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, Code2, Copy, Sparkles } from 'lucide-react';
import type { StyleDNA, TailorCalibrationInput } from '../../types';
import {
  compileHouseStyleLanes,
  POINT_OF_VIEW_OPTIONS,
} from '../../utils/tailorHouseStyle';
import { TailorLiveSpreadPreview } from './TailorLiveSpreadPreview';

type PromptLaneTab = 'full' | 'writing' | 'image' | 'layout';

interface TailorPreviewApplyStepProps {
  calibration: TailorCalibrationInput;
  compiledDna: StyleDNA;
  manifestationUrl?: string;
  referencePreviewUrl?: string;
  isGeneratingMood?: boolean;
  onGenerateMoodRender?: () => void;
  onBack: () => void;
  onOpenFineTune: () => void;
  onUseInStudio: () => void;
}

export const TailorPreviewApplyStep: React.FC<TailorPreviewApplyStepProps> = ({
  calibration,
  compiledDna,
  manifestationUrl,
  referencePreviewUrl,
  isGeneratingMood,
  onGenerateMoodRender,
  onBack,
  onOpenFineTune,
  onUseInStudio,
}) => {
  const [showPrompt, setShowPrompt] = useState(false);
  const [laneTab, setLaneTab] = useState<PromptLaneTab>('full');
  const [copied, setCopied] = useState(false);

  const lanes = useMemo(() => compileHouseStyleLanes(calibration), [calibration]);
  const povOption =
    POINT_OF_VIEW_OPTIONS.find(
      (p) => p.id === (calibration.editorialStyle?.pointOfView || 'editorial-we')
    ) || POINT_OF_VIEW_OPTIONS[0];

  const activePromptText =
    laneTab === 'writing'
      ? lanes.writingPass
      : laneTab === 'image'
      ? lanes.imagePass
      : laneTab === 'layout'
      ? lanes.layoutPass
      : lanes.fullPrompt;

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(activePromptText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <section
      data-testid="tailor-preview-apply-step"
      className="space-y-6 rounded-2xl border border-nous-border bg-nous-base p-5 sm:p-7 text-nous-text"
    >
      <div className="space-y-1.5 border-b border-nous-border pb-5">
        <h2
          className="text-2xl sm:text-3xl font-normal leading-tight text-nous-text"
          style={{
            fontFamily: '"Cormorant Garamond", "IM Fell English", Georgia, serif',
            textWrap: 'balance',
          }}
        >
          Preview your house style
        </h2>
        <p className="text-xs sm:text-sm text-nous-subtle leading-relaxed max-w-xl">
          React to a concrete sample spread before sending this lens to Studio. You can always override it inside any issue brief.
        </p>
      </div>

      {/* Concrete sample spread */}
      <TailorLiveSpreadPreview
        calibration={calibration}
        compiledDna={compiledDna}
        manifestationUrl={manifestationUrl}
        referencePreviewUrl={referencePreviewUrl}
        isGeneratingMood={isGeneratingMood}
        onGenerateMoodRender={onGenerateMoodRender}
        showMoodAction
        showSpecsFooter
      />

      {/* Short live sample caption/paragraph reflecting Voice choice */}
      <div className="space-y-1.5 border-t border-nous-border pt-4">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-nous-subtle">
          <span>Sample caption</span>
          <span aria-hidden="true">·</span>
          <span>{povOption.label}</span>
          {calibration.editorialStyle?.proseSample?.trim() && (
            <>
              <span aria-hidden="true">·</span>
              <span>Cadence sample attached for writing passes only</span>
            </>
          )}
        </div>
        <p className="max-w-prose font-serif italic text-base leading-relaxed text-nous-text">
          {calibration.editorialStyle?.proseSample?.trim() || povOption.sampleLine}
        </p>
      </div>

      {/* Primary Action + Secondary View Prompt Disclosure */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-nous-border pt-5">
        <div className="flex flex-wrap items-center gap-2">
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
            onClick={onOpenFineTune}
            className="inline-flex min-h-[38px] items-center rounded-lg border border-nous-border bg-nous-base px-3.5 py-2 text-xs font-medium text-nous-subtle transition-colors hover:text-nous-text cursor-pointer whitespace-nowrap"
          >
            Fine-tune
          </button>

          <button
            type="button"
            aria-expanded={showPrompt}
            data-testid="tailor-view-prompt-btn"
            onClick={() => setShowPrompt((prev) => !prev)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-nous-subtle transition-colors hover:text-nous-text cursor-pointer whitespace-nowrap"
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>{showPrompt ? 'Hide prompt' : 'View prompt'}</span>
          </button>
        </div>

        <button
          type="button"
          data-testid="tailor-use-in-studio-btn"
          onClick={onUseInStudio}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#0D7A53] px-5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#0A6343] dark:bg-[#109E6C] dark:hover:bg-[#0D7A53] cursor-pointer whitespace-nowrap"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Use in Studio</span>
        </button>
      </div>

      {/* Collapsible Selective Prompt Inspector */}
      {showPrompt && (
        <div
          data-testid="tailor-view-prompt-panel"
          className="space-y-3 border-t border-nous-border pt-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="tablist"
              aria-label="Prompt lane"
              className="inline-flex rounded-lg bg-nous-surface p-0.5"
            >
              {(
                [
                  { id: 'full', label: 'All' },
                  { id: 'writing', label: 'Writing' },
                  { id: 'image', label: 'Image' },
                  { id: 'layout', label: 'Layout' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={laneTab === tab.id}
                  onClick={() => setLaneTab(tab.id)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    laneTab === tab.id
                      ? 'bg-nous-base text-nous-text shadow-xs'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleCopyPrompt}
              className="inline-flex items-center gap-1.5 text-xs text-nous-subtle hover:text-nous-text cursor-pointer whitespace-nowrap"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-[#0D7A53]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          <pre className="whitespace-pre-wrap rounded-xl bg-nous-surface p-4 font-sans text-xs leading-relaxed text-nous-text">
            {activePromptText}
          </pre>
        </div>
      )}
    </section>
  );
};

export default TailorPreviewApplyStep;
