import { mimiIcons } from '../constants/mimiIcons';
import { CompositionMode } from '../types';
import {
  Plus,
  Mic,
  BrainCircuit,
  Sliders,
  Layers,
  Anchor,
  Globe,
  FileText,
  CornerDownLeft,
  Loader2,
  Sparkles,
} from 'lucide-react';

interface StudioCommandBarProps {
  onOpenMediaUpload: () => void;
  onOpenVoiceRecorder: () => void;
  compositionMode: CompositionMode;
  onChangeCompositionMode: (mode: CompositionMode) => void;
  onOpenTreatments: () => void;
  onOpenContinuum: () => void;
  onOpenAnchors: () => void;
  useSearchGrounding: boolean;
  onToggleSearchGrounding: () => void;
  onOpenReceipt: () => void;
  onBind: () => void;
  isThinking: boolean;
  mediaCount: number;
  activeAnchorsCount: number;
  linkedContinuumCount: number;
  activeTreatmentCount: number;
}

export const StudioCommandBar: React.FC<StudioCommandBarProps> = ({
  onOpenMediaUpload,
  onOpenVoiceRecorder,
  compositionMode,
  onChangeCompositionMode,
  onOpenTreatments,
  onOpenContinuum,
  onOpenAnchors,
  useSearchGrounding,
  onToggleSearchGrounding,
  onOpenReceipt,
  onBind,
  isThinking,
  mediaCount,
  activeAnchorsCount,
  linkedContinuumCount,
  activeTreatmentCount,
}) => {
  const cycleCompositionMode = () => {
    if (compositionMode === 'standard') onChangeCompositionMode('deep');
    else if (compositionMode === 'deep') onChangeCompositionMode('lite');
    else onChangeCompositionMode('standard');
  };

  return (
    <div className="fixed bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-40 max-w-[95vw] pointer-events-none">
      <div className="pointer-events-auto flex items-center gap-2 sm:gap-2.5">
        {/* Compact Instrument Dock (12-14px container, 6-8px controls, fine rules) */}
        <div
          style={{
            backgroundColor: 'var(--color-surface)',
            borderColor: 'var(--color-border)',
            color: 'var(--color-foreground)',
          }}
          className="px-3 sm:px-4 py-1.5 rounded-full bg-nous-surface border border-nous-border shadow-2xl flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar max-w-[calc(90vw-60px)] sm:max-w-fit transition-colors"
        >
          {/* 1. Media Accession (⊕ Button) */}
          <button
            type="button"
            onClick={onOpenMediaUpload}
            aria-label="Add Media Accessions (Images, Video, Audio)"
            title="⊕ Add Media Accessions"
            className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-nous-border bg-nous-panel text-nous-text flex items-center justify-center hover:border-nous-text transition-all shrink-0 group focus-visible:ring-2 focus-visible:ring-[var(--color-focus)]"
          >
            <Plus size={14} className="stroke-[1.8] group-hover:scale-110 transition-transform text-nous-text" />
            {mediaCount > 0 && (
              <span
                style={{
                  backgroundColor: 'var(--color-accent)',
                  color: 'var(--color-on-accent)',
                }}
                className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full font-mono text-[8px] font-bold flex items-center justify-center shadow-xs"
              >
                {mediaCount}
              </span>
            )}
          </button>

          {/* 2. Voice Recorder (Mic Button) */}
          <button
            type="button"
            onClick={onOpenVoiceRecorder}
            aria-label="Record Spoken Voice Memo"
            title="Record Spoken Voice Memo (Scribe)"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-nous-border bg-nous-panel text-nous-text flex items-center justify-center hover:border-nous-text transition-all shrink-0 group focus-visible:ring-2 focus-visible:ring-[var(--color-focus)]"
          >
            <Mic size={14} className="stroke-[1.8] text-nous-text group-hover:scale-110 transition-transform" />
          </button>

          {/* Fine 1px Rule Divider */}
          <span aria-hidden="true" className="h-4 w-px bg-nous-border/80 shrink-0" />

          {/* 3. Deep Think / Composition Depth Toggle */}
          <button
            type="button"
            onClick={cycleCompositionMode}
            aria-label={`Depth Mode: ${compositionMode.toUpperCase()}`}
            title={`∴ Depth Mode: ${compositionMode.toUpperCase()} (Click to cycle)`}
            style={
              compositionMode === 'deep'
                ? {
                    backgroundColor: 'var(--color-selection)',
                    color: 'var(--color-foreground)',
                    borderColor: 'var(--color-accent)',
                  }
                : undefined
            }
            className={`h-8 sm:h-9 px-3 rounded-full font-mono text-[9px] font-bold uppercase tracking-wider flex items-center gap-1 transition-all shrink-0 border focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] ${
              compositionMode === 'deep'
                ? 'shadow-2xs'
                : compositionMode === 'lite'
                ? 'bg-nous-panel text-nous-subtle border-nous-border'
                : 'bg-nous-panel border-nous-border text-nous-text'
            }`}
          >
            <span className="font-serif text-[11px]">∴</span>
            <span className="hidden xs:inline">{compositionMode === 'deep' ? 'DEEP' : compositionMode.toUpperCase()}</span>
          </button>

          {/* 4. Visual Treatments (◇ Darkroom Shaders) */}
          <button
            type="button"
            onClick={onOpenTreatments}
            aria-label="Darkroom Visual Treatments"
            title="◇ Darkroom Visual Treatments"
            style={
              activeTreatmentCount > 0
                ? {
                    backgroundColor: 'var(--color-accent)',
                    color: 'var(--color-on-accent)',
                    borderColor: 'var(--color-accent)',
                  }
                : undefined
            }
            className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full border flex items-center justify-center transition-all shrink-0 relative focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] ${
              activeTreatmentCount > 0
                ? 'shadow-2xs'
                : 'border-nous-border bg-nous-panel text-nous-text hover:border-nous-text'
            }`}
          >
            <Sliders size={13} className="stroke-[1.8]" />
            {activeTreatmentCount > 0 && (
              <span
                style={{ backgroundColor: 'var(--color-accent)' }}
                className="absolute -top-1 -right-1 w-2 h-2 rounded-full border border-[var(--color-surface)]"
              />
            )}
          </button>

          {/* 5. Continuum Lineage (▤ Link Previous Zine Issues) */}
          <button
            type="button"
            onClick={onOpenContinuum}
            aria-label="Link Continuum Lineage"
            title="▤ Link Continuum Lineage"
            style={
              linkedContinuumCount > 0
                ? {
                    backgroundColor: 'var(--color-selection)',
                    color: 'var(--color-foreground)',
                    borderColor: 'var(--color-accent)',
                  }
                : undefined
            }
            className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full border flex items-center justify-center transition-all shrink-0 relative focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] ${
              linkedContinuumCount > 0
                ? 'shadow-2xs'
                : 'border-nous-border bg-nous-panel text-nous-text hover:border-nous-text'
            }`}
          >
            <Layers size={13} className="stroke-[1.8]" />
            {linkedContinuumCount > 0 && (
              <span
                style={{
                  backgroundColor: 'var(--color-accent)',
                  color: 'var(--color-on-accent)',
                }}
                className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full font-mono text-[8px] font-bold flex items-center justify-center"
              >
                {linkedContinuumCount}
              </span>
            )}
          </button>

          {/* 6. Semantic Anchors (⌁ Anchors) */}
          <button
            type="button"
            onClick={onOpenAnchors}
            aria-label="Manage Anchors"
            title={`⌁ Semantic Anchors (${activeAnchorsCount} Active)`}
            style={
              activeAnchorsCount > 0
                ? {
                    backgroundColor: 'var(--color-selection)',
                    color: 'var(--color-foreground)',
                    borderColor: 'var(--color-accent)',
                  }
                : undefined
            }
            className={`h-8 sm:h-9 px-3 rounded-full border font-mono text-[9px] font-bold uppercase tracking-wider flex items-center gap-1 transition-all shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] ${
              activeAnchorsCount > 0
                ? 'shadow-2xs'
                : 'border-nous-border bg-nous-panel text-nous-text hover:border-nous-text'
            }`}
          >
            <Anchor size={12} className="stroke-[1.8]" />
            <span>({activeAnchorsCount})</span>
          </button>

          {/* 7. Search Grounding */}
          <button
            type="button"
            onClick={onToggleSearchGrounding}
            aria-label="Toggle Google Search Grounding"
            title={`Grounding: ${useSearchGrounding ? 'ON' : 'OFF'}`}
            style={
              useSearchGrounding
                ? {
                    backgroundColor: 'var(--color-selection)',
                    color: 'var(--color-foreground)',
                    borderColor: 'var(--color-accent)',
                  }
                : undefined
            }
            className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full border flex items-center justify-center transition-all shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] ${
              useSearchGrounding
                ? 'shadow-2xs'
                : 'border-nous-border bg-nous-panel text-nous-subtle hover:border-nous-text'
            }`}
          >
            <Globe size={13} className="stroke-[1.8]" />
          </button>

          {/* 8. Pre-Flight Brief */}
          <button
            type="button"
            onClick={onOpenReceipt}
            aria-label="Inspect Pre-Flight Brief"
            title="∴ Inspect Pre-Flight Brief"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-nous-border bg-nous-panel text-nous-text flex items-center justify-center hover:border-nous-text transition-all shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--color-focus)]"
          >
            <FileText size={13} className="stroke-[1.8]" />
          </button>
        </div>

        {/* Action Button: Submit ~> */}
        <button
          type="button"
          onClick={onOpenReceipt}
          disabled={isThinking}
          aria-label="Submit issue"
          style={{
            backgroundColor: 'var(--color-accent)',
            color: 'var(--color-on-accent)',
            borderColor: 'var(--color-border)',
          }}
          className="px-4 py-2.5 rounded-full flex items-center gap-2 font-sans text-xs font-semibold uppercase tracking-[0.18em] shadow-2xl transition-all hover:scale-105 shrink-0 border active:scale-95 cursor-pointer"
        >
          {isThinking ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <Sparkles size={14} />
          )}
          <span>Submit ~&gt;</span>
        </button>
      </div>
    </div>
  );
};
