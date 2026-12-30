import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Building2,
  Check,
  Code,
  Copy,
  Download,
  Layers,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import type { EpistemicStatus, TailorThreeRepresentations } from '../../utils/tailorInquiryEngine';

interface TailorCompiledDossierProps {
  compiled: TailorThreeRepresentations;
  includeBrandOverlay: boolean;
  onToggleBrandOverlay: (next: boolean) => void;
  includeBrandKitAssets: boolean;
  onToggleBrandKitAssets: (next: boolean) => void;
  includeCelestialSymbolic: boolean;
  onToggleCelestialSymbolic: (next: boolean) => void;
  onApproveSection: (fieldKey: string) => void;
  onSeparateBrandFromPersonalIntent: () => void;
  onApproveAndLockProof: () => void;
  onApplyToStudio: () => void;
  onOpenAdvancedCalibration: () => void;
  onOpenRefineTaste: () => void;
  studioStatusLine?: string;
  hasUnsavedDraftChanges?: boolean;
  onOpenCompare?: () => void;
  previousProofSummary?: {
    proofCode: string;
    label: string;
    changedFields: string[];
  } | null;
}

const EPISTEMIC_STYLES: Record<EpistemicStatus, { label: string; className: string }> = {
  observed: {
    label: 'Observed Evidence',
    className: 'text-zinc-700 dark:text-zinc-300 border-black/15 dark:border-white/15 bg-black/[0.04] dark:bg-white/[0.06]',
  },
  inferred: {
    label: 'Provisional · Inferred',
    className: 'text-amber-800 dark:text-amber-300 border-amber-500/35 bg-amber-50/80 dark:bg-amber-950/35',
  },
  approved: {
    label: 'Confirmed',
    className: 'text-[#0D7A53] dark:text-emerald-400 border-[#0D7A53]/35 bg-[#E6F7F0]/70 dark:bg-emerald-950/40',
  },
};

export const TailorCompiledDossier: React.FC<TailorCompiledDossierProps> = ({
  compiled,
  includeBrandOverlay,
  onToggleBrandOverlay,
  includeBrandKitAssets,
  onToggleBrandKitAssets,
  includeCelestialSymbolic,
  onToggleCelestialSymbolic,
  onApproveSection,
  onSeparateBrandFromPersonalIntent,
  onApproveAndLockProof,
  onApplyToStudio,
  onOpenAdvancedCalibration,
  onOpenRefineTaste,
  studioStatusLine,
  hasUnsavedDraftChanges = false,
  onOpenCompare,
  previousProofSummary,
}) => {
  const [view, setView] = useState<'dossier' | 'prompt' | 'canonical'>('dossier');
  const [copiedKey, setCopiedKey] = useState<'prompt' | 'json' | null>(null);

  const canonicalJson = JSON.stringify(compiled.canonicalProfile, null, 2);

  const handleCopy = async (text: string, key: 'prompt' | 'json') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Fallback ignored in restricted clipboard contexts
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([canonicalJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mimi-tailor-canonical-v2-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const { identityLayers } = compiled.dossier;

  return (
    <section
      data-testid="tailor-compiled-dossier"
      className="porcelain-card rounded-3xl border border-nous-border bg-[#FAF8F5] dark:bg-zinc-950 p-4 sm:p-8 space-y-6 min-w-0 max-w-full overflow-hidden"
    >
      {/* Header & Three Synchronized View Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-black/10 dark:border-white/10 pb-5 min-w-0">
        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em]">
            <span className="text-zinc-600 dark:text-zinc-400">
              {compiled.dossier.observedCount} Observed
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-amber-700 dark:text-amber-400">
              {compiled.dossier.inferredCount} Provisional
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-[#0D7A53] dark:text-emerald-400 font-semibold">
              {compiled.dossier.approvedCount} Approved
            </span>
          </div>
          <h2 className="font-serif italic text-[1.65rem] sm:text-3xl lg:text-4xl leading-[1.15] text-[#141413] dark:text-zinc-50 tracking-tight break-words [text-wrap:balance]">
            {compiled.dossier.title}
          </h2>
          <p className="font-sans text-[13px] sm:text-xs text-zinc-600 dark:text-zinc-400 max-w-2xl leading-relaxed break-words">
            {compiled.dossier.subtitle}
          </p>
        </div>

        <div className="flex w-full sm:w-auto sm:inline-flex p-1 rounded-lg bg-black/[0.05] dark:bg-white/[0.06] shrink-0 max-w-full overflow-x-auto no-scrollbar">
          {[
            { id: 'dossier' as const, label: 'Aesthetic Dossier', icon: BookOpen },
            { id: 'prompt' as const, label: 'Prompt Block', icon: Sparkles },
            { id: 'canonical' as const, label: 'Canonical V2', icon: Code },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = view === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`tailor-dossier-tab-${tab.id}`}
                onClick={() => setView(tab.id)}
                className={`flex-1 sm:flex-none justify-center min-h-[40px] sm:min-h-[34px] inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white dark:bg-zinc-900 text-[#141413] dark:text-white shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                <Icon size={12} className="shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Clear Active Studio vs Draft Status Line */}
      {studioStatusLine && (
        <div
          data-testid="tailor-review-status-line"
          className="rounded-xl border border-[#0D7A53]/25 bg-white dark:bg-zinc-900 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <p className="font-sans text-xs sm:text-[13px] text-[#141413] dark:text-zinc-100 leading-relaxed">
            {studioStatusLine}
          </p>
          {onOpenCompare && previousProofSummary && (
            <button
              type="button"
              onClick={onOpenCompare}
              className="text-xs font-sans font-medium text-[#0D7A53] dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              Compare spreads
            </button>
          )}
        </div>
      )}

      {/* Explicit Identity Separation Strip */}
      <div
        data-testid="tailor-identity-separation"
        className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900 p-3.5 sm:p-4 space-y-3 min-w-0 max-w-full overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-sans font-medium text-[#141413] dark:text-zinc-100">
            <ShieldCheck size={14} className="text-[#0D7A53] shrink-0" />
            <span>Identity Layer Separation</span>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            Never silently merged
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 min-w-0">
          <div className="min-w-0 min-h-[44px] rounded-lg border border-[#0D7A53]/35 bg-[#E6F7F0]/45 dark:bg-emerald-950/25 px-3 py-2">
            <span className="block text-[11px] font-sans font-semibold text-[#0D7A53] dark:text-emerald-300">
              Personal Tailor
            </span>
            <span className="block text-[10.5px] font-sans text-zinc-600 dark:text-zinc-400">
              Active default identity
            </span>
          </div>

          <button
            type="button"
            aria-pressed={includeBrandOverlay}
            onClick={() => onToggleBrandOverlay(!includeBrandOverlay)}
            className={`min-w-0 min-h-[44px] text-left rounded-lg border px-3 py-2 transition-colors cursor-pointer ${
              includeBrandOverlay
                ? 'border-[#141413] dark:border-[#FAF8F5] bg-[#141413]/5 dark:bg-white/10'
                : 'border-black/12 dark:border-white/12 bg-transparent hover:border-black/25'
            }`}
          >
            <span className="flex items-center justify-between gap-2 text-[11px] font-sans font-medium text-[#141413] dark:text-zinc-100 min-w-0">
              <span className="inline-flex items-center gap-1 truncate min-w-0">
                <Building2 size={11} className="shrink-0" />
                <span className="truncate">{identityLayers.brandName || 'Brand Likeness'}</span>
              </span>
              <span className="font-mono text-[9.5px] uppercase text-zinc-500 shrink-0">
                {includeBrandOverlay ? 'On' : 'Off'}
              </span>
            </span>
            <span className="block text-[10.5px] font-sans text-zinc-500 dark:text-zinc-400">
              Independent opt-in overlay
            </span>
          </button>

          <button
            type="button"
            disabled={!includeBrandOverlay}
            aria-pressed={includeBrandKitAssets}
            onClick={() => onToggleBrandKitAssets(!includeBrandKitAssets)}
            className={`min-w-0 min-h-[44px] text-left rounded-lg border px-3 py-2 transition-colors cursor-pointer disabled:opacity-45 ${
              includeBrandOverlay && includeBrandKitAssets
                ? 'border-[#141413] dark:border-[#FAF8F5] bg-[#141413]/5 dark:bg-white/10'
                : 'border-black/12 dark:border-white/12 bg-transparent'
            }`}
          >
            <span className="flex items-center justify-between gap-2 text-[11px] font-sans font-medium text-[#141413] dark:text-zinc-100">
              <span className="truncate">Exact Brand Assets</span>
              <span className="font-mono text-[9.5px] uppercase text-zinc-500 shrink-0">
                {includeBrandOverlay && includeBrandKitAssets ? 'On' : 'Off'}
              </span>
            </span>
            <span className="block text-[10.5px] font-sans text-zinc-500 dark:text-zinc-400">
              Swatches, logo &amp; typography
            </span>
          </button>

          <button
            type="button"
            disabled={!identityLayers.celestialEnabled}
            aria-pressed={includeCelestialSymbolic}
            onClick={() => onToggleCelestialSymbolic(!includeCelestialSymbolic)}
            className={`min-w-0 min-h-[44px] text-left rounded-lg border px-3 py-2 transition-colors cursor-pointer disabled:opacity-45 ${
              includeCelestialSymbolic
                ? 'border-indigo-500/50 bg-indigo-50/70 dark:bg-indigo-950/30'
                : 'border-black/12 dark:border-white/12 bg-transparent'
            }`}
          >
            <span className="flex items-center justify-between gap-2 text-[11px] font-sans font-medium text-[#141413] dark:text-zinc-100">
              <span className="truncate">Celestial Layer</span>
              <span className="font-mono text-[9.5px] uppercase text-zinc-500 shrink-0">
                {includeCelestialSymbolic ? 'On' : 'Off'}
              </span>
            </span>
            <span className="block text-[10.5px] font-sans text-zinc-500 dark:text-zinc-400 truncate">
              {identityLayers.celestialSummary || 'Not configured'}
            </span>
          </button>
        </div>

        {/* Proactive cleanup when house rules are embedded in personal intent */}
        {identityLayers.brandEmbeddedInIntentDetected && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-lg border border-amber-500/35 bg-amber-50/75 dark:bg-amber-950/25 px-3 py-2.5 text-xs min-w-0">
            <span className="flex items-start gap-1.5 text-amber-900 dark:text-amber-200 font-sans min-w-0 flex-1 leading-relaxed break-words">
              <AlertTriangle size={13} className="shrink-0 mt-0.5" />
              <span>
                An Apparatus Dossier block was detected inside Personal Editorial Intent. It is excluded from your personal prompt contract automatically.
              </span>
            </span>
            <button
              type="button"
              data-testid="tailor-separate-brand-intent-btn"
              onClick={onSeparateBrandFromPersonalIntent}
              className="w-full sm:w-auto min-h-[40px] sm:min-h-[30px] px-3 py-1.5 rounded bg-amber-900 dark:bg-amber-200 text-white dark:text-amber-950 text-[11px] font-sans font-medium cursor-pointer whitespace-nowrap shrink-0"
            >
              Clean Personal Intent
            </button>
          </div>
        )}
      </div>

      {/* Non-Destructive Comparison against Previous Anchored Proof */}
      {previousProofSummary && previousProofSummary.changedFields.length > 0 && (
        <div
          data-testid="tailor-dossier-proof-diff"
          className="rounded-xl border border-black/10 dark:border-white/10 bg-[#F4F0E8]/70 dark:bg-zinc-900/60 px-3.5 sm:px-4 py-3 text-xs min-w-0 max-w-full"
        >
          <div className="flex items-start gap-2 text-zinc-700 dark:text-zinc-300 font-sans min-w-0 leading-relaxed break-words">
            <Layers size={13} className="text-[#0D7A53] shrink-0 mt-0.5" />
            <span className="min-w-0 break-words">
              Comparing provisional working draft against{' '}
              <strong className="font-mono">{previousProofSummary.proofCode}</strong>:{' '}
              {previousProofSummary.changedFields.join(', ')}. Prior proof stays immutable.
            </span>
          </div>
        </div>
      )}

      {/* Synchronized View Body */}
      {view === 'dossier' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {compiled.dossier.sections.map((section) => {
            const style = EPISTEMIC_STYLES[section.epistemicStatus];
            return (
              <article
                key={section.id}
                data-testid={`tailor-dossier-section-${section.fieldKey}`}
                className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900 p-4 flex flex-col justify-between gap-3 min-w-0 overflow-hidden"
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-start justify-between gap-2 min-w-0">
                    <h3 className="font-serif text-lg text-[#141413] dark:text-zinc-100 leading-snug break-words">
                      {section.title}
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded border font-mono text-[9.5px] uppercase tracking-wider shrink-0 ${style.className}`}
                    >
                      {style.label}
                    </span>
                  </div>
                  <p className="font-serif text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed break-words">
                    {section.summary}
                  </p>
                  {section.items.length > 0 && (
                    <ul className="space-y-1 pt-1 min-w-0">
                      {section.items.slice(0, 5).map((item, idx) => (
                        <li
                          key={`${section.id}-${idx}`}
                          className="font-sans text-[11.5px] text-zinc-600 dark:text-zinc-400 leading-relaxed break-words"
                        >
                          · {item}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/8 dark:border-white/8 min-w-0">
                  <span className="font-mono text-[10px] text-zinc-400 min-w-0 flex-1 break-words">
                    {section.evidenceRefs.length > 0
                      ? `Source: ${section.evidenceRefs.join(', ')}`
                      : 'Source: calibration'}
                  </span>
                  {section.canApprove && (
                    <button
                      type="button"
                      data-testid={`tailor-dossier-approve-${section.fieldKey}`}
                      onClick={() => onApproveSection(section.fieldKey)}
                      className="min-h-[36px] sm:min-h-[30px] inline-flex items-center gap-1 px-3 py-1 rounded-md bg-[#141413] dark:bg-[#FAF8F5] text-white dark:text-[#141413] hover:bg-[#0D7A53] dark:hover:bg-emerald-400 font-sans text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Check size={11} />
                      <span>Approve</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {view === 'prompt' && (
        <div className="rounded-xl border border-black/12 dark:border-white/12 bg-white dark:bg-zinc-900 p-3.5 sm:p-5 space-y-3 min-w-0 max-w-full overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <span className="font-sans text-xs font-medium text-[#141413] dark:text-zinc-100 break-words">
              Condensed, model-agnostic expressive prompt block
            </span>
            <button
              type="button"
              data-testid="tailor-copy-prompt-block"
              onClick={() => void handleCopy(compiled.promptBlock, 'prompt')}
              className="min-h-[40px] sm:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-black/15 dark:border-white/15 bg-[#FAF8F5] dark:bg-zinc-950 text-xs font-sans hover:border-[#0D7A53] cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedKey === 'prompt' ? <Check size={12} className="text-[#0D7A53]" /> : <Copy size={12} />}
              <span>{copiedKey === 'prompt' ? 'Copied' : 'Copy Block'}</span>
            </button>
          </div>
          <pre
            data-testid="tailor-compiled-prompt-block"
            className="whitespace-pre-wrap break-all sm:break-words max-w-full font-mono text-[11.5px] sm:text-xs leading-relaxed text-[#141413] dark:text-zinc-200 bg-[#FAF8F5] dark:bg-zinc-950 rounded-lg border border-black/10 dark:border-white/10 p-3 sm:p-4 max-h-[420px] overflow-y-auto overflow-x-auto"
          >
            {compiled.promptBlock || 'No compiled directives yet. Complete the inquiry chapters or add calibration notes.'}
          </pre>
        </div>
      )}

      {view === 'canonical' && (
        <div className="rounded-xl border border-black/12 dark:border-white/12 bg-white dark:bg-zinc-900 p-3.5 sm:p-5 space-y-3 min-w-0 max-w-full overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0">
            <span className="font-sans text-xs font-medium text-[#141413] dark:text-zinc-100 break-words">
              Full Canonical V2 Profile (mimi.tailor.canonical.v2)
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopy(canonicalJson, 'json')}
                className="flex-1 sm:flex-none justify-center min-h-[40px] sm:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-black/15 dark:border-white/15 bg-[#FAF8F5] dark:bg-zinc-950 text-xs font-sans hover:border-[#0D7A53] cursor-pointer whitespace-nowrap"
              >
                {copiedKey === 'json' ? <Check size={12} className="text-[#0D7A53]" /> : <Copy size={12} />}
                <span>{copiedKey === 'json' ? 'Copied' : 'Copy JSON'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="flex-1 sm:flex-none justify-center min-h-[40px] sm:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-black/15 dark:border-white/15 bg-[#FAF8F5] dark:bg-zinc-950 text-xs font-sans hover:border-[#0D7A53] cursor-pointer whitespace-nowrap"
              >
                <Download size={12} />
                <span>Export V2</span>
              </button>
            </div>
          </div>
          <pre
            data-testid="tailor-canonical-json-preview"
            className="whitespace-pre-wrap break-all sm:break-words max-w-full font-mono text-[11px] leading-relaxed text-zinc-700 dark:text-zinc-300 bg-[#FAF8F5] dark:bg-zinc-950 rounded-lg border border-black/10 dark:border-white/10 p-3 sm:p-4 max-h-[420px] overflow-y-auto overflow-x-auto"
          >
            {canonicalJson}
          </pre>
        </div>
      )}

      {/* Footer Actions: Single Clear Apply to Studio CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-black/10 dark:border-white/10 min-w-0">
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            data-testid="tailor-dossier-apply-studio-btn"
            onClick={onApplyToStudio}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-[40px] justify-center px-5 py-2.5 rounded-lg bg-[#141413] dark:bg-[#FAF8F5] text-white dark:text-[#141413] font-sans text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
          >
            <Check size={13} className="shrink-0" />
            <span>{hasUnsavedDraftChanges ? 'Apply to Studio' : 'Apply to Studio'}</span>
            <ArrowRight size={13} className="shrink-0" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-center sm:justify-end gap-3 text-xs font-sans">
          <button
            type="button"
            onClick={onOpenRefineTaste}
            className="min-h-[36px] sm:min-h-0 text-[#0D7A53] dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
          >
            Refine taste
          </button>
          <span aria-hidden="true" className="text-zinc-300">
            ·
          </span>
          <button
            type="button"
            onClick={onOpenAdvancedCalibration}
            className="min-h-[36px] sm:min-h-0 inline-flex items-center gap-1 text-zinc-600 dark:text-zinc-400 hover:text-[#141413] dark:hover:text-zinc-100 cursor-pointer whitespace-nowrap"
          >
            <SlidersHorizontal size={12} className="shrink-0" />
            <span>Fine-tune</span>
          </button>
        </div>
      </div>
    </section>
  );
};
