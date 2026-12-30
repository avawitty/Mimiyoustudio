import React, { useMemo, useState } from 'react';
import {
  Check,
  Columns2,
  Download,
  History,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type { StyleDNA, TailorCalibrationInput, TasteProfileVersion } from '../../types';
import { formatProofCode } from '../../utils/proofState';
import {
  TailorSpreadCompareView,
  summarizeProofMeta,
} from './TailorLiveSpreadPreview';

interface TailorHistoryDrawerProps {
  open: boolean;
  onClose: () => void;
  versions: TasteProfileVersion[];
  activeStudioProof: TasteProfileVersion | null;
  currentCalibration: TailorCalibrationInput;
  currentStyleDna: StyleDNA;
  currentManifestationUrl?: string;
  hasUnsavedDraftChanges: boolean;
  isSignedIn: boolean;
  initialCompareMode?: boolean;
  onLoadProofIntoDraft: (ver: TasteProfileVersion) => void;
  onExportProofJson: (ver: TasteProfileVersion) => void;
  onLoadAccountVersion: () => void;
  onDiscardDraftToActive: () => void;
  onResetToDefaults: () => void;
}

export const TailorHistoryDrawer: React.FC<TailorHistoryDrawerProps> = ({
  open,
  onClose,
  versions,
  activeStudioProof,
  currentCalibration,
  currentStyleDna,
  currentManifestationUrl,
  hasUnsavedDraftChanges,
  isSignedIn,
  initialCompareMode = false,
  onLoadProofIntoDraft,
  onExportProofJson,
  onLoadAccountVersion,
  onDiscardDraftToActive,
  onResetToDefaults,
}) => {
  const [compareLeftId, setCompareLeftId] = useState<string | null>(null);
  const [compareRightId, setCompareRightId] = useState<'current' | string>('current');
  const [isCompareOpen, setIsCompareOpen] = useState(initialCompareMode);
  const [confirmAction, setConfirmAction] = useState<'discard' | 'defaults' | null>(null);

  React.useEffect(() => {
    if (open) {
      setConfirmAction(null);
      if (initialCompareMode && versions.length > 0) {
        setIsCompareOpen(true);
        const defaultBaseline = activeStudioProof || versions[0];
        setCompareLeftId(defaultBaseline.id);
        setCompareRightId('current');
      } else if (!initialCompareMode) {
        setIsCompareOpen(false);
      }
    }
  }, [open, initialCompareMode, versions, activeStudioProof]);

  const leftProof = useMemo(() => {
    if (versions.length === 0) return null;
    return versions.find((v) => v.id === compareLeftId) || activeStudioProof || versions[0];
  }, [versions, compareLeftId, activeStudioProof]);

  const rightProof = useMemo(() => {
    if (compareRightId === 'current') return null;
    return versions.find((v) => v.id === compareRightId) || null;
  }, [versions, compareRightId]);

  if (!open) return null;

  const activeProofLabel = activeStudioProof
    ? activeStudioProof.proofCode || formatProofCode(activeStudioProof.versionNumber) || 'Active proof'
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tailor-history-drawer-title"
      data-testid="tailor-history-drawer"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex justify-end"
    >
      <div className="w-full max-w-3xl h-full bg-[#FAF8F5] dark:bg-[#121110] border-l border-nous-border shadow-2xl flex flex-col min-w-0">
        {/* Drawer Header */}
        <div className="px-5 sm:px-7 py-5 border-b border-nous-border flex items-center justify-between gap-4 shrink-0">
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
              <History size={12} aria-hidden="true" />
              <span>Proof Archive</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{versions.length} saved</span>
            </div>
            <h2
              id="tailor-history-drawer-title"
              className="font-serif italic text-2xl sm:text-3xl text-nous-text leading-tight"
            >
              History &amp; Spread Compare
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {versions.length > 0 && (
              <button
                type="button"
                data-testid="tailor-history-toggle-compare"
                onClick={() => {
                  if (!isCompareOpen && !compareLeftId) {
                    setCompareLeftId((activeStudioProof || versions[0]).id);
                    setCompareRightId('current');
                  }
                  setIsCompareOpen((prev) => !prev);
                }}
                className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border font-sans text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isCompareOpen
                    ? 'bg-[#141413] dark:bg-[#FAF8F5] text-white dark:text-[#141413] border-[#141413] dark:border-[#FAF8F5]'
                    : 'bg-nous-surface border-nous-border text-nous-text hover:border-[#0D7A53]'
                }`}
              >
                <Columns2 size={13} aria-hidden="true" />
                <span>{isCompareOpen ? 'Back to timeline' : 'Compare spreads'}</span>
              </button>
            )}

            <button
              type="button"
              aria-label="Close Proof Archive"
              onClick={onClose}
              className="min-h-[38px] min-w-[38px] rounded-lg border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text inline-flex items-center justify-center cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-6 space-y-6 min-w-0">
          {isCompareOpen && leftProof ? (
            <div className="space-y-5">
              {/* Two simple spread pickers — zero filter bars */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1.5 block">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-nous-subtle block">
                    Left spread
                  </span>
                  <select
                    value={leftProof.id}
                    onChange={(e) => setCompareLeftId(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-nous-border bg-nous-surface text-xs font-sans text-nous-text"
                  >
                    {versions.map((ver) => {
                      const code = ver.proofCode || formatProofCode(ver.versionNumber) || `Proof ${ver.versionNumber}`;
                      const isActive = activeStudioProof?.id === ver.id;
                      return (
                        <option key={ver.id} value={ver.id}>
                          {code} — {ver.label}
                          {isActive ? ' (Active in Studio)' : ''}
                        </option>
                      );
                    })}
                  </select>
                </label>

                <label className="space-y-1.5 block">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-nous-subtle block">
                    Right spread
                  </span>
                  <select
                    value={compareRightId}
                    onChange={(e) => setCompareRightId(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-nous-border bg-nous-surface text-xs font-sans text-nous-text"
                  >
                    <option value="current">
                      Current working draft {hasUnsavedDraftChanges ? '(edited)' : ''}
                    </option>
                    {versions.map((ver) => {
                      const code = ver.proofCode || formatProofCode(ver.versionNumber) || `Proof ${ver.versionNumber}`;
                      const isActive = activeStudioProof?.id === ver.id;
                      return (
                        <option key={ver.id} value={ver.id}>
                          {code} — {ver.label}
                          {isActive ? ' (Active in Studio)' : ''}
                        </option>
                      );
                    })}
                  </select>
                </label>
              </div>

              <TailorSpreadCompareView
                leftTitle={
                  leftProof.proofCode ||
                  formatProofCode(leftProof.versionNumber) ||
                  `Proof ${leftProof.versionNumber}`
                }
                leftSubtitle={new Date(leftProof.createdAt).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
                leftCalibration={leftProof.calibration}
                leftStyleDna={leftProof.styleDna}
                leftImageUrl={leftProof.manifestationImageUrl}
                rightTitle={
                  rightProof
                    ? rightProof.proofCode ||
                      formatProofCode(rightProof.versionNumber) ||
                      `Proof ${rightProof.versionNumber}`
                    : 'Current working draft'
                }
                rightSubtitle={
                  rightProof
                    ? new Date(rightProof.createdAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })
                    : hasUnsavedDraftChanges
                    ? 'Unsaved to Studio'
                    : 'Matches active proof'
                }
                rightCalibration={rightProof ? rightProof.calibration : currentCalibration}
                rightStyleDna={rightProof ? rightProof.styleDna : currentStyleDna}
                rightImageUrl={
                  rightProof ? rightProof.manifestationImageUrl : currentManifestationUrl
                }
              />
            </div>
          ) : versions.length === 0 ? (
            <div className="py-12 text-center space-y-2 border border-dashed border-nous-border rounded-2xl px-6">
              <p className="font-serif italic text-xl text-nous-text">
                No saved proofs yet.
              </p>
              <p className="font-sans text-xs text-nous-subtle max-w-sm mx-auto leading-relaxed">
                When you click Apply to Studio, Tailor snapshots your spread here so you can trace how your taste evolves and compare layouts side by side.
              </p>
            </div>
          ) : (
            <div className="space-y-3" data-testid="tailor-history-timeline">
              {versions.map((ver) => {
                const code =
                  ver.proofCode ||
                  formatProofCode(ver.versionNumber) ||
                  `Proof ${ver.versionNumber}`;
                const isActive = activeStudioProof?.id === ver.id;
                const meta = summarizeProofMeta(ver);
                const dateLabel = new Date(ver.createdAt).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                });

                return (
                  <div
                    key={ver.id}
                    className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
                      isActive
                        ? 'bg-white dark:bg-zinc-900 border-[#0D7A53]/50'
                        : 'bg-nous-surface/70 border-nous-border'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] uppercase tracking-[0.14em] tabular-nums">
                          <span className="font-semibold text-nous-text">{code}</span>
                          {isActive && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#0D7A53] dark:text-emerald-400 font-semibold inline-flex items-center gap-1">
                                <Check size={10} aria-hidden="true" />
                                Active in Studio
                              </span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="text-nous-subtle">{dateLabel}</span>
                        </div>

                        <p className="font-serif italic text-lg text-nous-text leading-snug break-words">
                          {ver.label}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-sans text-nous-subtle">
                          <span className="inline-flex items-center gap-1">
                            {meta.swatches.map((hex, i) => (
                              <span
                                key={`${hex}-${i}`}
                                className="w-3 h-3 rounded-full border border-black/15"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </span>
                          <span>{meta.fontName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{meta.spacing} space</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{meta.ratio}% image</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setCompareLeftId(ver.id);
                            setCompareRightId('current');
                            setIsCompareOpen(true);
                          }}
                          className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-nous-border bg-nous-base hover:border-[#0D7A53] text-xs font-sans text-nous-text cursor-pointer whitespace-nowrap"
                        >
                          <Columns2 size={12} aria-hidden="true" />
                          <span>Compare</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            onLoadProofIntoDraft(ver);
                            onClose();
                          }}
                          className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-nous-border bg-nous-base hover:border-nous-text text-xs font-sans text-nous-text cursor-pointer whitespace-nowrap"
                        >
                          <RotateCcw size={12} aria-hidden="true" />
                          <span>Load into draft</span>
                        </button>

                        <button
                          type="button"
                          aria-label={`Export ${code} JSON`}
                          onClick={() => onExportProofJson(ver)}
                          className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text cursor-pointer"
                        >
                          <Download size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Drawer Footer: Account Version Recovery & Confirmed Reset */}
        <div className="px-5 sm:px-7 py-4 border-t border-nous-border bg-nous-surface/60 space-y-3 shrink-0">
          {confirmAction ? (
            <div
              data-testid="tailor-reset-confirmation"
              className="rounded-xl border border-amber-500/40 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 space-y-3"
            >
              <p className="font-sans text-xs text-nous-text leading-relaxed">
                {confirmAction === 'discard' && activeProofLabel
                  ? `Discard draft changes and return to the active proof (${activeProofLabel})? Studio will continue using ${activeProofLabel}.`
                  : 'Discard draft changes and return to studio defaults? Your saved proofs in History remain untouched.'}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="tailor-confirm-reset-btn"
                  onClick={() => {
                    if (confirmAction === 'discard' && activeStudioProof) {
                      onDiscardDraftToActive();
                    } else {
                      onResetToDefaults();
                    }
                    setConfirmAction(null);
                    onClose();
                  }}
                  className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#141413] dark:bg-[#FAF8F5] text-white dark:text-[#141413] font-sans text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  {confirmAction === 'discard' ? 'Discard draft changes' : 'Reset to defaults'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction(null)}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-nous-border bg-nous-base text-xs font-sans text-nous-subtle hover:text-nous-text cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {activeStudioProof && hasUnsavedDraftChanges && (
                  <button
                    type="button"
                    data-testid="tailor-history-discard-draft-btn"
                    onClick={() => setConfirmAction('discard')}
                    className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-nous-border bg-nous-base hover:border-nous-text text-xs font-sans text-nous-text cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw size={12} aria-hidden="true" />
                    <span>Return to active proof</span>
                  </button>
                )}

                <button
                  type="button"
                  data-testid="tailor-history-reset-defaults-btn"
                  onClick={() => setConfirmAction('defaults')}
                  className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-nous-border bg-nous-base hover:border-red-500/60 hover:text-red-700 dark:hover:text-red-400 text-xs font-sans text-nous-subtle cursor-pointer whitespace-nowrap"
                >
                  <Trash2 size={12} aria-hidden="true" />
                  <span>Reset to defaults</span>
                </button>
              </div>

              {isSignedIn && (
                <button
                  type="button"
                  data-testid="tailor-history-load-account-btn"
                  onClick={() => {
                    onLoadAccountVersion();
                    onClose();
                  }}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-sans text-nous-subtle hover:text-nous-text underline underline-offset-2 cursor-pointer whitespace-nowrap"
                >
                  Load account version
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
