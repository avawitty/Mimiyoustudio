import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileJson,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { DossierJsonLdSource } from '../types';
import {
  buildSampleAccountJsonLdTemplate,
  parseDossierJsonLd,
} from '../utils/dossierIntelligence';

interface DossierJsonLdModalProps {
  isOpen: boolean;
  onClose: () => void;
  handleLabel: string;
  existingSources: DossierJsonLdSource[];
  exportedJsonLdText: string;
  onImportSources: (newSources: DossierJsonLdSource[]) => void;
  onRemoveSource: (sourceId: string) => void;
}

export const DossierJsonLdModal: React.FC<DossierJsonLdModalProps> = ({
  isOpen,
  onClose,
  handleLabel,
  existingSources,
  exportedJsonLdText,
  onImportSources,
  onRemoveSource,
}) => {
  const [mode, setMode] = useState<'import' | 'export'>('import');
  const [sourceLabel, setSourceLabel] = useState('');
  const [rawJsonInput, setRawJsonInput] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedExport, setCopiedExport] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const livePreview = useMemo(() => {
    if (!rawJsonInput.trim()) return null;
    return parseDossierJsonLd(rawJsonInput, sourceLabel || 'Pasted JSON-LD');
  }, [rawJsonInput, sourceLabel]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setErrorMessage(null);

    const parsedSources: DossierJsonLdSource[] = [];
    const errors: string[] = [];

    for (const file of files) {
      try {
        const text = await file.text();
        const res = parseDossierJsonLd(text, file.name);
        if (res.ok) {
          parsedSources.push(res.source);
        } else {
          errors.push(`${file.name}: ${res.error}`);
        }
      } catch {
        errors.push(`${file.name}: Unable to read file.`);
      }
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }

    if (parsedSources.length > 0) {
      onImportSources(parsedSources);
      if (errors.length === 0) {
        onClose();
      } else {
        setErrorMessage(errors.join(' '));
      }
    } else if (errors.length > 0) {
      setErrorMessage(errors.join(' '));
    }
  };

  const handleCommitPastedJsonLd = () => {
    setErrorMessage(null);
    const res = parseDossierJsonLd(rawJsonInput, sourceLabel || 'Account JSON-LD');
    if (!res.ok) {
      setErrorMessage(res.error);
      return;
    }
    onImportSources([res.source]);
    setRawJsonInput('');
    setSourceLabel('');
    onClose();
  };

  const handleLoadTemplate = () => {
    setErrorMessage(null);
    setSourceLabel(`${handleLabel}-dossier.jsonld`);
    setRawJsonInput(buildSampleAccountJsonLdTemplate(handleLabel));
  };

  const handleCopyExport = async () => {
    try {
      await navigator.clipboard.writeText(exportedJsonLdText);
      setCopiedExport(true);
      setTimeout(() => setCopiedExport(false), 2200);
    } catch {
      // Ignore clipboard failures in restricted frames
    }
  };

  const handleDownloadExport = () => {
    const blob = new Blob([exportedJsonLdText], {
      type: 'application/ld+json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mimi_account_dossier_${handleLabel.toLowerCase().replace(/[^a-z0-9_-]+/g, '-')}.jsonld`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  return (
    <div
      data-testid="dossier-jsonld-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Account Dossier JSON-LD Manager"
      className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] bg-nous-surface text-nous-text border border-nous-border rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-nous-border bg-nous-panel flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300 font-semibold">
              <FileJson size={13} />
              <span>Account Dossier JSON-LD</span>
              <span aria-hidden="true">·</span>
              <span className="text-nous-subtle tabular-nums">
                {existingSources.length} connected
              </span>
            </div>
            <h3 className="font-serif italic text-2xl text-nous-text leading-snug mt-0.5">
              Import or Export Semantic Graph
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close JSON-LD manager"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text transition-colors cursor-pointer shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="px-5 pt-4 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-nous-panel border border-nous-border">
            <button
              type="button"
              onClick={() => setMode('import')}
              className={`px-3 py-1.5 rounded-lg font-mono text-[10px] transition-colors cursor-pointer ${
                mode === 'import'
                  ? 'bg-[#109E6C] text-white font-semibold'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              Import JSON-LD
            </button>
            <button
              type="button"
              onClick={() => setMode('export')}
              className={`px-3 py-1.5 rounded-lg font-mono text-[10px] transition-colors cursor-pointer ${
                mode === 'export'
                  ? 'bg-[#109E6C] text-white font-semibold'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              Export Current Graph
            </button>
          </div>

          {mode === 'import' && (
            <button
              type="button"
              onClick={handleLoadTemplate}
              className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300 hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Sparkles size={11} />
              <span>Load Template</span>
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {mode === 'import' ? (
            <>
              {/* Multi-file Upload */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl border border-dashed border-nous-border bg-nous-panel/60">
                <div className="space-y-0.5">
                  <p className="text-xs font-medium text-nous-text">
                    Upload one or more <span className="font-mono">.jsonld</span> /{' '}
                    <span className="font-mono">.json</span> files
                  </p>
                  <p className="text-[11px] text-nous-subtle">
                    Automatically extracts Person info, idiomatic dialectical syntheses, insights, motifs, lineages, and boundaries.
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".jsonld,.json,application/ld+json,application/json"
                  multiple
                  onChange={(e) => void handleFileChange(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3.5 py-2 rounded-xl bg-nous-surface border border-nous-border hover:border-[#109E6C] font-mono text-[10px] font-semibold text-nous-text flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Upload size={12} className="text-[#109E6C]" />
                  <span>Choose Files</span>
                </button>
              </div>

              {/* Paste JSON-LD Area */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="dossier-jsonld-label"
                    className="font-mono text-[10px] text-nous-subtle"
                  >
                    Or paste JSON-LD directly
                  </label>
                  <input
                    id="dossier-jsonld-label"
                    type="text"
                    value={sourceLabel}
                    onChange={(e) => setSourceLabel(e.target.value)}
                    placeholder="Source label (e.g. identity-graph.jsonld)"
                    className="w-56 px-2.5 py-1 rounded-lg border border-nous-border bg-nous-base font-mono text-[10px] text-nous-text focus:outline-none focus:border-[#109E6C]"
                  />
                </div>
                <textarea
                  data-testid="dossier-jsonld-textarea"
                  value={rawJsonInput}
                  onChange={(e) => {
                    setRawJsonInput(e.target.value);
                    setErrorMessage(null);
                  }}
                  rows={8}
                  placeholder={'{\n  "@context": "https://schema.org",\n  "@graph": [ ... ]\n}'}
                  className="w-full p-3.5 rounded-2xl border border-nous-border bg-nous-base font-mono text-[11px] text-nous-text leading-relaxed focus:outline-none focus:border-[#109E6C]"
                />
              </div>

              {/* Live Parse Verification Bar */}
              {livePreview && (
                <div
                  className={`px-3.5 py-2.5 rounded-xl border font-mono text-[10px] flex items-center gap-2 ${
                    livePreview.ok
                      ? 'border-[#109E6C]/40 bg-[#109E6C]/10 text-[#0D7A53] dark:text-emerald-300'
                      : 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300'
                  }`}
                >
                  {livePreview.ok ? (
                    <>
                      <Check size={13} className="shrink-0" />
                      <span>
                        Valid JSON-LD · {livePreview.source.nodeCount} nodes ·{' '}
                        {livePreview.source.extractedSummary}
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertCircle size={13} className="shrink-0" />
                      <span>{livePreview.error}</span>
                    </>
                  )}
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 rounded-xl border border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300 font-mono text-[10px] flex items-center gap-2"
                >
                  <AlertCircle size={13} className="shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <button
                type="button"
                data-testid="dossier-jsonld-commit-btn"
                disabled={!rawJsonInput.trim() || (livePreview !== null && !livePreview.ok)}
                onClick={handleCommitPastedJsonLd}
                className="w-full py-3 px-4 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10.5px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-45"
              >
                <FileJson size={14} />
                <span>Merge JSON-LD into Account Dossier</span>
              </button>

              {/* Connected JSON-LD Sources List */}
              {existingSources.length > 0 && (
                <div className="pt-3 border-t border-nous-border space-y-2">
                  <span className="font-mono text-[10px] text-nous-subtle block">
                    Connected JSON-LD Sources ({existingSources.length})
                  </span>
                  <div className="divide-y divide-nous-border/60 rounded-xl border border-nous-border bg-nous-panel/50 px-3">
                    {existingSources.map((src) => (
                      <div key={src.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-nous-text truncate">
                            {src.label}
                          </div>
                          <div className="font-mono text-[10px] text-nous-subtle truncate">
                            {src.nodeCount} nodes · {src.extractedSummary}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveSource(src.id)}
                          aria-label={`Remove ${src.label}`}
                          className="p-1.5 rounded-lg text-nous-subtle hover:text-red-500 transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-nous-subtle">
                  Canonical Schema.org + Mimi JSON-LD representation of your reconciled Account Dossier.
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopyExport()}
                    className="px-3 py-1.5 rounded-lg border border-nous-border bg-nous-panel text-nous-text hover:border-[#109E6C] font-mono text-[10px] flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedExport ? <Check size={12} className="text-[#109E6C]" /> : <Copy size={12} />}
                    <span>{copiedExport ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadExport}
                    className="px-3 py-1.5 rounded-lg bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10px] font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download size={12} />
                    <span>Download .jsonld</span>
                  </button>
                </div>
              </div>
              <pre className="max-h-[46vh] overflow-auto p-4 rounded-2xl border border-nous-border bg-nous-base font-mono text-[10.5px] text-nous-text leading-relaxed">
                {exportedJsonLdText}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
