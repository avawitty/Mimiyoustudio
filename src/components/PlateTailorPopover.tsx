import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import { PlatePromptVersion } from '../types';
import { PromptVersionHistoryDropdown } from './PromptVersionHistoryDropdown';

export interface PlateWriteUpDraft {
  headline?: string;
  subhead?: string;
  bodyCopy?: string;
  bodyCopyLabel?: string;
}

interface PlateTailorPopoverProps {
  isOpen: boolean;
  anchorEl: HTMLElement | null;
  plateTitle: string;
  plateTestKey: string;
  hasExistingImage: boolean;
  isRendering: boolean;
  activeRefCount: number;
  activeTreatmentName?: string | null;
  draftPrompt: string;
  onDraftPromptChange: (next: string) => void;
  writeUp?: PlateWriteUpDraft;
  canEditWriteUp: boolean;
  versions: PlatePromptVersion[];
  onSelectVersion: (version: PlatePromptVersion, includeWriteUp: boolean) => void;
  onSnapshotCurrent: () => void;
  onSaveDraft: (payload: {
    prompt: string;
    headline?: string;
    subhead?: string;
    bodyCopy?: string;
  }) => void;
  onRenderWithPrompt: (payload: {
    prompt: string;
    headline?: string;
    subhead?: string;
    bodyCopy?: string;
  }) => void;
  onOpenFullStudio?: () => void;
  onClose: () => void;
}

const QUICK_REFINEMENTS: { label: string; directive: string }[] = [
  { label: 'Natural Light', directive: 'soft diffused natural window light' },
  { label: '35mm Grain', directive: 'subtle analog 35mm film grain' },
  { label: 'Shallow Depth', directive: 'shallow depth of field, sharp subject focus' },
  { label: 'Wide Framing', directive: 'wide architectural editorial framing' },
];

export const PlateTailorPopover: React.FC<PlateTailorPopoverProps> = ({
  isOpen,
  anchorEl,
  plateTitle,
  plateTestKey,
  hasExistingImage,
  isRendering,
  activeRefCount,
  activeTreatmentName,
  draftPrompt,
  onDraftPromptChange,
  writeUp,
  canEditWriteUp,
  versions,
  onSelectVersion,
  onSnapshotCurrent,
  onSaveDraft,
  onRenderWithPrompt,
  onOpenFullStudio,
  onClose,
}) => {
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [activeTab, setActiveTab] = useState<'prompt' | 'writeup'>('prompt');
  const [headline, setHeadline] = useState(writeUp?.headline || '');
  const [subhead, setSubhead] = useState(writeUp?.subhead || '');
  const [bodyCopy, setBodyCopy] = useState(writeUp?.bodyCopy || '');
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    setHeadline(writeUp?.headline || '');
    setSubhead(writeUp?.subhead || '');
    setBodyCopy(writeUp?.bodyCopy || '');
  }, [writeUp?.headline, writeUp?.subhead, writeUp?.bodyCopy, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setActiveTab('prompt');
      setSavedFeedback(false);
    }
  }, [isOpen]);

  const computePosition = () => {
    if (typeof window === 'undefined') return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const popWidth = Math.min(460, vw - 24);
    const popHeight = popoverRef.current?.offsetHeight || 420;

    if (!anchorEl || vw < 640) {
      setPosition({
        top: Math.max(16, Math.round((vh - Math.min(popHeight, vh - 32)) / 2)),
        left: Math.max(12, Math.round((vw - popWidth) / 2)),
      });
      return;
    }

    const rect = anchorEl.getBoundingClientRect();
    let left = rect.right - popWidth;
    if (left < 16) left = Math.min(rect.left, vw - popWidth - 16);
    left = Math.max(16, Math.min(left, vw - popWidth - 16));

    // Prefer below trigger; flip above if tight on bottom
    let top = rect.bottom + 10;
    if (top + popHeight > vh - 16) {
      const aboveTop = rect.top - popHeight - 10;
      top = aboveTop >= 16 ? aboveTop : Math.max(16, vh - popHeight - 16);
    }

    setPosition({ top: Math.round(top), left: Math.round(left) });
  };

  useLayoutEffect(() => {
    if (!isOpen) return;
    computePosition();
    const handleReflow = () => computePosition();
    window.addEventListener('resize', handleReflow);
    window.addEventListener('scroll', handleReflow, true);
    return () => {
      window.removeEventListener('resize', handleReflow);
      window.removeEventListener('scroll', handleReflow, true);
    };
  }, [isOpen, anchorEl, activeTab]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        popoverRef.current &&
        !popoverRef.current.contains(target) &&
        (!anchorEl || !anchorEl.contains(target))
      ) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [isOpen, anchorEl, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleAppendDirective = (directive: string) => {
    const trimmed = draftPrompt.trim();
    if (!trimmed) {
      onDraftPromptChange(directive);
      return;
    }
    if (trimmed.toLowerCase().includes(directive.toLowerCase())) return;
    const separator = trimmed.endsWith('.') || trimmed.endsWith(',') ? ' ' : ', ';
    onDraftPromptChange(`${trimmed}${separator}${directive}`);
  };

  const handleSelectVersion = (version: PlatePromptVersion, includeWriteUp: boolean) => {
    if (includeWriteUp) {
      if (version.headline !== undefined) setHeadline(version.headline);
      if (version.subhead !== undefined) setSubhead(version.subhead);
      if (version.bodyCopy !== undefined) setBodyCopy(version.bodyCopy);
    }
    onSelectVersion(version, includeWriteUp);
  };

  const buildPayload = () => ({
    prompt: draftPrompt.trim(),
    ...(canEditWriteUp
      ? {
          headline: headline.trim(),
          subhead: subhead.trim(),
          bodyCopy: bodyCopy.trim(),
        }
      : {}),
  });

  const handleSave = () => {
    if (!draftPrompt.trim()) return;
    onSaveDraft(buildPayload());
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 1800);
  };

  const handleRender = () => {
    if (!draftPrompt.trim()) return;
    onRenderWithPrompt(buildPayload());
    onClose();
  };

  return createPortal(
    <div
      ref={popoverRef}
      role="dialog"
      aria-label={`Tailor ${plateTitle}`}
      data-testid={`plate-tailor-popover-${plateTestKey}`}
      style={{
        position: 'fixed',
        top: position?.top ?? 80,
        left: position?.left ?? 24,
        width: 'min(460px, calc(100vw - 24px))',
      }}
      className="no-print z-[70] rounded-2xl border border-black/15 dark:border-white/15 bg-[#FAF8F5] dark:bg-zinc-950 text-[#141413] dark:text-zinc-100 shadow-2xl overflow-visible animate-in fade-in zoom-in-95 duration-150"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 px-4 pt-3.5 pb-3 border-b border-black/10 dark:border-white/10">
        <div className="min-w-0 space-y-0.5">
          <h3 className="font-serif text-base font-medium text-[#141413] dark:text-zinc-50 truncate">
            {plateTitle}
          </h3>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-sans text-zinc-500 dark:text-zinc-400">
            <span>
              {activeRefCount > 0
                ? `${activeRefCount} Native Ref${activeRefCount === 1 ? '' : 's'}`
                : 'Text-Directed'}
            </span>
            {activeTreatmentName && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#0D7A53] dark:text-emerald-400 truncate max-w-[180px]">
                  {activeTreatmentName}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <PromptVersionHistoryDropdown
            versions={versions}
            currentPrompt={draftPrompt}
            onSelectVersion={handleSelectVersion}
            onSnapshotCurrent={onSnapshotCurrent}
            align="right"
            testId={`popover-prompt-history-${plateTestKey}`}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close plate tailor"
            className="w-7 h-7 rounded-md flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Segmented Tabs: Image Prompt vs Plate Write-Up */}
      {canEditWriteUp && (
        <div className="px-4 pt-3">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-black/[0.05] dark:bg-white/[0.06]">
            <button
              type="button"
              data-testid={`plate-tailor-tab-prompt-${plateTestKey}`}
              onClick={() => setActiveTab('prompt')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'prompt'
                  ? 'bg-white dark:bg-zinc-900 text-[#141413] dark:text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              <ImageIcon size={12} />
              <span>Image Prompt</span>
            </button>
            <button
              type="button"
              data-testid={`plate-tailor-tab-writeup-${plateTestKey}`}
              onClick={() => setActiveTab('writeup')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'writeup'
                  ? 'bg-white dark:bg-zinc-900 text-[#141413] dark:text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              <FileText size={12} />
              <span>Plate Write-Up</span>
            </button>
          </div>
        </div>
      )}

      {/* Body */}
      <div className="p-4 space-y-3 max-h-[54vh] overflow-y-auto">
        {activeTab === 'prompt' ? (
          <>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                <label
                  htmlFor={`plate-tailor-prompt-${plateTestKey}`}
                  className="font-sans font-medium text-zinc-800 dark:text-zinc-200"
                >
                  Pre-Render Image Prompt
                </label>
                <span className="font-mono text-[11px] tabular-nums">
                  {draftPrompt.trim().length} chars
                </span>
              </div>
              <textarea
                id={`plate-tailor-prompt-${plateTestKey}`}
                data-testid={`visualizer-prompt-textarea-${plateTestKey}`}
                rows={5}
                value={draftPrompt}
                onChange={(e) => onDraftPromptChange(e.target.value)}
                placeholder="Describe subject, composition, lighting, materials, and atmosphere..."
                className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-zinc-900 px-3 py-2.5 font-serif text-sm leading-relaxed text-[#141413] dark:text-zinc-100 focus:outline-none focus:border-[#0D7A53]"
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-[11px] font-sans text-zinc-500 dark:text-zinc-400">
                Quick refinements
              </span>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_REFINEMENTS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => handleAppendDirective(item.directive)}
                    className="px-2.5 py-1 rounded-md border border-black/12 dark:border-white/12 bg-white dark:bg-zinc-900 hover:border-[#0D7A53] text-[11px] font-sans text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    + {item.label}
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-3">
            <div className="space-y-1">
              <label
                htmlFor={`plate-tailor-headline-${plateTestKey}`}
                className="block text-xs font-sans font-medium text-zinc-800 dark:text-zinc-200"
              >
                Headline
              </label>
              <input
                id={`plate-tailor-headline-${plateTestKey}`}
                data-testid={`plate-tailor-headline-input-${plateTestKey}`}
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-zinc-900 px-3 py-2 font-serif text-sm text-[#141413] dark:text-zinc-100 focus:outline-none focus:border-[#0D7A53]"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor={`plate-tailor-subhead-${plateTestKey}`}
                className="block text-xs font-sans font-medium text-zinc-800 dark:text-zinc-200"
              >
                Subhead / Deck
              </label>
              <input
                id={`plate-tailor-subhead-${plateTestKey}`}
                data-testid={`plate-tailor-subhead-input-${plateTestKey}`}
                type="text"
                value={subhead}
                onChange={(e) => setSubhead(e.target.value)}
                placeholder="Optional subhead or epigraph..."
                className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-zinc-900 px-3 py-2 font-serif italic text-sm text-[#141413] dark:text-zinc-100 focus:outline-none focus:border-[#0D7A53]"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor={`plate-tailor-body-${plateTestKey}`}
                className="block text-xs font-sans font-medium text-zinc-800 dark:text-zinc-200"
              >
                {writeUp?.bodyCopyLabel || 'Plate Write-Up'}
              </label>
              <textarea
                id={`plate-tailor-body-${plateTestKey}`}
                data-testid={`plate-tailor-body-textarea-${plateTestKey}`}
                rows={5}
                value={bodyCopy}
                onChange={(e) => setBodyCopy(e.target.value)}
                placeholder="Refine the editorial narrative for this plate..."
                className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-zinc-900 px-3 py-2 font-serif text-sm leading-relaxed text-[#141413] dark:text-zinc-100 focus:outline-none focus:border-[#0D7A53]"
              />
            </div>
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-black/10 dark:border-white/10 bg-[#F4F0E8]/80 dark:bg-zinc-900/80 rounded-b-2xl">
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid={`visualizer-prompt-generate-btn-${plateTestKey}`}
            disabled={isRendering || !draftPrompt.trim()}
            onClick={handleRender}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#141413] dark:bg-[#FAF8F5] hover:bg-[#0D7A53] dark:hover:bg-[#34D399] text-white dark:text-[#141413] text-xs font-sans font-semibold transition-colors cursor-pointer disabled:opacity-45 whitespace-nowrap"
          >
            {isRendering ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
            <span>{hasExistingImage ? 'Re-render Plate' : 'Render Plate'}</span>
          </button>

          <button
            type="button"
            data-testid={`visualizer-prompt-save-btn-${plateTestKey}`}
            disabled={!draftPrompt.trim()}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-zinc-950 hover:border-[#0D7A53] text-xs font-sans font-medium text-zinc-900 dark:text-zinc-100 transition-colors cursor-pointer disabled:opacity-45 whitespace-nowrap"
          >
            {savedFeedback ? (
              <>
                <Check size={12} className="text-[#0D7A53]" />
                <span>Saved</span>
              </>
            ) : (
              <span>Save Draft</span>
            )}
          </button>
        </div>

        {onOpenFullStudio && (
          <button
            type="button"
            data-testid={`plate-tailor-open-full-studio-${plateTestKey}`}
            onClick={() => {
              onClose();
              onOpenFullStudio();
            }}
            className="inline-flex items-center gap-1 text-xs font-sans font-medium text-[#0D7A53] dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
          >
            <span>Full Studio</span>
            <ExternalLink size={11} />
          </button>
        )}
      </div>
    </div>,
    document.body
  );
};
