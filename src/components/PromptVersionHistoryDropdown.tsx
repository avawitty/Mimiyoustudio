import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, History, RotateCcw, BookmarkPlus, Check } from 'lucide-react';
import { PlatePromptVersion } from '../types';
import {
  formatPromptVersionSource,
  formatPromptVersionTime,
} from '../utils/platePromptHistory';

interface PromptVersionHistoryDropdownProps {
  versions: PlatePromptVersion[];
  currentPrompt: string;
  onSelectVersion: (version: PlatePromptVersion, includeWriteUp: boolean) => void;
  onSnapshotCurrent?: () => void;
  align?: 'left' | 'right';
  testId?: string;
}

export const PromptVersionHistoryDropdown: React.FC<PromptVersionHistoryDropdownProps> = ({
  versions,
  currentPrompt,
  onSelectVersion,
  onSnapshotCurrent,
  align = 'right',
  testId = 'prompt-version-history-dropdown',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [justSnapshotted, setJustSnapshotted] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const normalizedCurrent = currentPrompt.trim();

  const handleSnapshot = () => {
    if (!onSnapshotCurrent) return;
    onSnapshotCurrent();
    setJustSnapshotted(true);
    window.setTimeout(() => setJustSnapshotted(false), 1600);
  };

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        data-testid={testId}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-[11px] font-sans font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          isOpen
            ? 'border-[#141413] bg-[#141413] text-white dark:border-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#141413]'
            : 'border-black/15 dark:border-white/15 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 hover:border-[#0D7A53]'
        }`}
        title="Browse and roll back previous prompt iterations for this plate"
      >
        <History size={12} />
        <span className="tabular-nums">History ({versions.length})</span>
        <ChevronDown
          size={12}
          className={`transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          data-testid={`${testId}-menu`}
          className={`absolute z-[90] mt-1.5 w-[320px] sm:w-[360px] max-w-[88vw] rounded-xl border border-black/15 dark:border-white/15 bg-[#FAF8F5] dark:bg-zinc-950 text-[#141413] dark:text-zinc-100 shadow-2xl overflow-hidden animate-in fade-in duration-150 ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-black/10 dark:border-white/10 bg-[#F4F0E8] dark:bg-zinc-900">
            <span className="text-[11px] font-sans font-semibold text-zinc-800 dark:text-zinc-100">
              Prompt Iterations
            </span>
            {onSnapshotCurrent && (
              <button
                type="button"
                data-testid={`${testId}-snapshot-btn`}
                onClick={handleSnapshot}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-black/15 dark:border-white/15 bg-white dark:bg-zinc-950 hover:border-[#0D7A53] text-[11px] font-sans font-medium text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {justSnapshotted ? (
                  <>
                    <Check size={11} className="text-[#0D7A53]" />
                    <span>Saved</span>
                  </>
                ) : (
                  <>
                    <BookmarkPlus size={11} />
                    <span>Save Snapshot</span>
                  </>
                )}
              </button>
            )}
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-black/10 dark:divide-white/10">
            {versions.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                No saved prompt versions yet. Edits and renders on this plate will appear here.
              </div>
            ) : (
              versions.map((version, idx) => {
                const versionNumber = versions.length - idx;
                const isActive = version.prompt.trim() === normalizedCurrent;
                const hasWriteUp = Boolean(
                  version.headline || version.subhead || version.bodyCopy
                );

                return (
                  <div
                    key={version.id}
                    data-testid={`${testId}-item-${versionNumber}`}
                    className={`px-3.5 py-3 space-y-2 transition-colors ${
                      isActive
                        ? 'bg-[#E6F7F0]/55 dark:bg-[#0D7A53]/15'
                        : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                      <div className="flex items-center gap-1.5 min-w-0 truncate">
                        <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">
                          v{versionNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{version.label || formatPromptVersionSource(version.source)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {formatPromptVersionTime(version.createdAt)}
                        </span>
                      </div>
                      {isActive && (
                        <span className="text-[11px] font-medium text-[#0D7A53] dark:text-emerald-400 shrink-0">
                          Current
                        </span>
                      )}
                    </div>

                    <p className="font-serif text-xs leading-relaxed text-zinc-800 dark:text-zinc-200 line-clamp-2">
                      {version.prompt}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectVersion(version, false);
                          setIsOpen(false);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-black/15 dark:border-white/15 bg-white dark:bg-zinc-900 hover:border-[#0D7A53] text-[11px] font-sans font-medium text-zinc-900 dark:text-zinc-100 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw size={11} />
                        <span>{isActive ? 'Re-apply Prompt' : 'Use Prompt'}</span>
                      </button>

                      {hasWriteUp && (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectVersion(version, true);
                            setIsOpen(false);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-sans font-medium text-[#0D7A53] dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
                        >
                          Restore Prompt &amp; Write-Up
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
