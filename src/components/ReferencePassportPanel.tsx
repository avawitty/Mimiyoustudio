import React, { useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Eye,
  FileJson,
  Info,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ProviderTranslationStatus,
  ReferencePassport,
} from '../utils/assetTranslation';

interface ReferencePassportPanelProps {
  passport: ReferencePassport;
  mediaUrl?: string;
  compact?: boolean;
  onClose?: () => void;
}

const STATUS_BADGE_MAP: Record<
  ProviderTranslationStatus,
  { label: string; className: string }
> = {
  native_visual_input: {
    label: 'Native Visual Input (inlineData)',
    className:
      'bg-[#E6F7F0] text-[#0D7A53] border-[#109E6C]/40 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  direct_reproduction_no_ai: {
    label: 'Direct Reproduction · No AI',
    className:
      'bg-sky-50 text-sky-800 border-sky-300/60 dark:bg-sky-950/50 dark:text-sky-300',
  },
  text_only_interpretation: {
    label: 'Conceptual Interpretation · Text Only',
    className:
      'bg-amber-50 text-amber-800 border-amber-300/60 dark:bg-amber-950/50 dark:text-amber-300',
  },
  fallback_text_only_disclosed: {
    label: 'Disclosed Text-Only Fallback',
    className:
      'bg-amber-50 text-amber-900 border-amber-400/70 dark:bg-amber-950/60 dark:text-amber-200',
  },
  blocked_unauthorized: {
    label: 'Blocked · Unauthorized',
    className:
      'bg-rose-50 text-rose-800 border-rose-300/70 dark:bg-rose-950/60 dark:text-rose-200',
  },
  blocked_unavailable: {
    label: 'Blocked · Media Unavailable',
    className:
      'bg-rose-50 text-rose-800 border-rose-300/70 dark:bg-rose-950/60 dark:text-rose-200',
  },
  unsupported_by_provider: {
    label: 'Unsupported by Provider',
    className:
      'bg-rose-50 text-rose-800 border-rose-300/70 dark:bg-rose-950/60 dark:text-rose-200',
  },
};

export const ReferencePassportPanel: React.FC<ReferencePassportPanelProps> = ({
  passport,
  mediaUrl,
  compact = false,
  onClose,
}) => {
  const [viewMode, setViewMode] = useState<'human' | 'json' | 'jsonld'>('human');
  const [copiedMode, setCopiedMode] = useState<'json' | 'jsonld' | null>(null);

  const badge = STATUS_BADGE_MAP[passport.providerTranslation.status];
  const isBlocked =
    passport.providerTranslation.status === 'blocked_unauthorized' ||
    passport.providerTranslation.status === 'blocked_unavailable' ||
    passport.providerTranslation.status === 'unsupported_by_provider';

  const handleCopy = async (mode: 'json' | 'jsonld') => {
    const payload =
      mode === 'json'
        ? JSON.stringify(passport.canonicalJson, null, 2)
        : JSON.stringify(passport.jsonLd, null, 2);
    try {
      await navigator.clipboard?.writeText(payload);
      setCopiedMode(mode);
      window.setTimeout(() => setCopiedMode(null), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <div
      data-testid="reference-passport-panel"
      className={`rounded-2xl border border-nous-border bg-nous-surface text-nous-text shadow-sm space-y-4 ${
        compact ? 'p-3.5' : 'p-5'
      }`}
    >
      {/* Passport Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-nous-border pb-3">
        <div className="flex items-start gap-3 min-w-0">
          {mediaUrl && !/^data:image\/svg\+xml/i.test(mediaUrl) ? (
            <img
              src={mediaUrl}
              alt={passport.source.title}
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-xl object-cover border border-nous-border shrink-0 bg-nous-panel"
            />
          ) : null}
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400">
                Reference Passport
              </span>
              <span className="text-nous-subtle font-mono text-[10px]">·</span>
              <span className="font-mono text-[10px] text-nous-subtle">
                {passport.source.collectionLabel}
              </span>
            </div>
            <h4 className="font-serif italic text-base sm:text-lg text-nous-text leading-snug truncate">
              {passport.source.title}
            </h4>
            <p className="font-mono text-[10px] text-nous-subtle break-all">
              @{passport.source.handle} · ID: {passport.source.canonicalObjectId} · Rev:{' '}
              {String(passport.source.revision)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Format Switcher: Human | Canonical JSON | JSON-LD */}
          <div
            role="tablist"
            aria-label="Reference Passport format"
            className="inline-flex items-center rounded-full border border-nous-border bg-nous-panel p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'human'}
              onClick={() => setViewMode('human')}
              className={`px-2.5 py-1 rounded-full font-mono text-[10px] flex items-center gap-1 transition-colors cursor-pointer ${
                viewMode === 'human'
                  ? 'bg-nous-text text-nous-base font-semibold'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              <Eye size={11} aria-hidden="true" />
              <span>Readable</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'json'}
              onClick={() => setViewMode('json')}
              className={`px-2.5 py-1 rounded-full font-mono text-[10px] flex items-center gap-1 transition-colors cursor-pointer ${
                viewMode === 'json'
                  ? 'bg-nous-text text-nous-base font-semibold'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              <FileJson size={11} aria-hidden="true" />
              <span>JSON</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'jsonld'}
              onClick={() => setViewMode('jsonld')}
              className={`px-2.5 py-1 rounded-full font-mono text-[10px] flex items-center gap-1 transition-colors cursor-pointer ${
                viewMode === 'jsonld'
                  ? 'bg-nous-text text-nous-base font-semibold'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              <Code2 size={11} aria-hidden="true" />
              <span>JSON-LD</span>
            </button>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Reference Passport"
              className="w-8 h-8 rounded-full border border-nous-border flex items-center justify-center text-nous-subtle hover:text-nous-text cursor-pointer"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Provider Translation Status Banner */}
      <div
        className={`rounded-xl border px-3.5 py-2.5 space-y-1.5 ${badge.className}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] flex items-center gap-1.5">
            {isBlocked ? (
              <ShieldAlert size={12} aria-hidden="true" />
            ) : (
              <ShieldCheck size={12} aria-hidden="true" />
            )}
            <span>{badge.label}</span>
          </span>
          <span className="font-mono text-[10px] opacity-85">
            Target: {passport.providerTranslation.modelTarget}
          </span>
        </div>
        <p className="font-sans text-xs leading-relaxed">
          {passport.providerTranslation.disclosureNote}
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[10px] opacity-85 pt-0.5">
          <span>
            Native Visual Input:{' '}
            {passport.providerTranslation.nativeVisualInputSupported ? 'Yes' : 'No'}
          </span>
          <span>Numeric Weighting: Not supported</span>
          <span>LoRA Subject Guarantee: Not supported</span>
        </div>
      </div>

      {viewMode === 'human' && (
        <div className="space-y-4">
          {/* Core Metadata Grid */}
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-nous-panel/70 border border-nous-border space-y-1">
              <dt className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                Category &amp; Conditioning Role
              </dt>
              <dd className="font-sans font-semibold text-nous-text">
                {passport.conditioning.intendedRoleLabel}{' '}
                <span className="font-mono text-[10px] font-normal text-nous-subtle">
                  ({passport.conditioning.referenceCategory} ·{' '}
                  {passport.conditioning.roleAssignmentOrigin})
                </span>
              </dd>
              <dd className="font-mono text-[10px] text-nous-subtle">
                Mode: {passport.conditioning.translationMode} ·{' '}
                {passport.conditioning.activeForGeneration
                  ? 'Active for generation'
                  : 'Attached only (inactive)'}
              </dd>
            </div>

            <div className="p-3 rounded-xl bg-nous-panel/70 border border-nous-border space-y-1">
              <dt className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                Destination &amp; Purpose
              </dt>
              <dd className="font-sans font-semibold text-nous-text">
                {passport.destination.targetType}
                {passport.destination.plateId ? ` · ${passport.destination.plateId}` : ''}
              </dd>
              <dd className="font-sans text-xs text-nous-subtle">
                {passport.destination.generationPurpose}
              </dd>
            </div>
          </dl>

          {/* Contributed Attributes */}
          <div className="p-3.5 rounded-xl bg-nous-panel/50 border border-nous-border space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle flex items-center gap-1.5">
                <Sparkles size={11} className="text-[#109E6C]" aria-hidden="true" />
                <span>Contributed Aesthetic &amp; Conceptual Attributes</span>
              </span>
              {passport.contributedAttributes.extractedIntelligenceDimensions.length > 0 && (
                <span className="font-mono text-[10px] text-nous-subtle">
                  {passport.contributedAttributes.extractedIntelligenceDimensions.join(' · ')}
                </span>
              )}
            </div>
            <p className="font-serif italic text-sm text-nous-text leading-relaxed">
              {passport.contributedAttributes.summary}
            </p>
            {passport.contributedAttributes.palette.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <span className="font-mono text-[10px] text-nous-subtle">Palette:</span>
                {passport.contributedAttributes.palette.map((hex) => (
                  <span
                    key={hex}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-nous-border bg-nous-surface font-mono text-[10px]"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-black/15"
                      style={{ backgroundColor: hex }}
                    />
                    <span>{hex}</span>
                  </span>
                ))}
              </div>
            )}
            {passport.contributedAttributes.visualDescriptors.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {passport.contributedAttributes.visualDescriptors
                  .slice(0, 8)
                  .map((desc, idx) => (
                    <span
                      key={`${desc}_${idx}`}
                      className="px-2 py-0.5 rounded-lg bg-nous-surface border border-nous-border font-sans text-[11px] text-nous-text"
                    >
                      {desc}
                    </span>
                  ))}
              </div>
            )}
          </div>

          {/* Preservation & Exclusion Directives */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl border border-[#109E6C]/30 bg-[#E6F7F0]/35 dark:bg-emerald-950/25 space-y-1.5">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 block">
                Preserve Directives
              </span>
              <ul className="space-y-1 text-xs font-sans text-nous-text">
                {passport.directives.preserve.map((item, idx) => (
                  <li key={`${item}_${idx}`} className="flex items-start gap-1.5">
                    <span className="text-[#109E6C] mt-0.5">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-3 rounded-xl border border-nous-border bg-nous-panel/50 space-y-1.5">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-nous-subtle block">
                Exclusion Directives
              </span>
              <div className="flex flex-wrap gap-1.5">
                {passport.directives.exclude.map((item, idx) => (
                  <span
                    key={`${item}_${idx}`}
                    className="px-2 py-0.5 rounded-md bg-nous-surface border border-nous-border font-mono text-[10px] text-nous-subtle"
                  >
                    exclude: {item}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Governance, Provenance & Permission State */}
          <div className="p-3.5 rounded-xl bg-nous-panel/70 border border-nous-border space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-nous-text font-semibold flex items-center gap-1.5">
                <Lock size={11} className="text-[#0D7A53]" aria-hidden="true" />
                <span>Provenance &amp; Permission State</span>
              </span>
              <span className="font-mono text-[10px] text-nous-subtle">
                Visibility: {passport.governance.visibility} · Ownership:{' '}
                {passport.source.ownership}
              </span>
            </div>
            <p className="font-sans text-xs text-nous-subtle leading-relaxed">
              {passport.governance.provenanceSummary}
            </p>
            <div className="flex flex-wrap gap-2 font-mono text-[10px]">
              <span className="px-2 py-0.5 rounded-md bg-nous-surface border border-nous-border">
                Reference: {passport.governance.allowReference ? 'Allowed' : 'Restricted'}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-nous-surface border border-nous-border">
                Generation: {passport.governance.allowGeneration ? 'Authorized' : 'Denied'}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-nous-surface border border-nous-border">
                Publication:{' '}
                {passport.governance.allowPublication
                  ? 'Authorized'
                  : 'Private (Stripped on Publish)'}
              </span>
            </div>
          </div>
        </div>
      )}

      {viewMode === 'json' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
              Canonical Reference Record (JSON)
            </span>
            <button
              type="button"
              onClick={() => void handleCopy('json')}
              className="px-2.5 py-1 rounded-full border border-nous-border bg-nous-panel font-mono text-[10px] text-nous-text hover:border-[#109E6C] flex items-center gap-1 cursor-pointer"
            >
              {copiedMode === 'json' ? <Check size={11} /> : <Copy size={11} />}
              <span>{copiedMode === 'json' ? 'Copied' : 'Copy JSON'}</span>
            </button>
          </div>
          <pre
            data-testid="reference-passport-json"
            className="p-3.5 rounded-xl bg-zinc-950 text-emerald-200 font-mono text-[11px] leading-relaxed overflow-x-auto max-h-72 border border-nous-border"
          >
            {JSON.stringify(passport.canonicalJson, null, 2)}
          </pre>
        </div>
      )}

      {viewMode === 'jsonld' && (
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-1.5 text-xs font-sans text-nous-subtle">
              <Info size={13} className="shrink-0 mt-0.5 text-[#0D7A53]" aria-hidden="true" />
              <span>
                Derived from the same validated canonical record. JSON-LD expresses semantic
                provenance and does not substitute for native provider visual image inputs.
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy('jsonld')}
              className="px-2.5 py-1 rounded-full border border-nous-border bg-nous-panel font-mono text-[10px] text-nous-text hover:border-[#109E6C] flex items-center gap-1 shrink-0 cursor-pointer"
            >
              {copiedMode === 'jsonld' ? <Check size={11} /> : <Copy size={11} />}
              <span>{copiedMode === 'jsonld' ? 'Copied' : 'Copy JSON-LD'}</span>
            </button>
          </div>
          <pre
            data-testid="reference-passport-jsonld"
            className="p-3.5 rounded-xl bg-zinc-950 text-sky-200 font-mono text-[11px] leading-relaxed overflow-x-auto max-h-72 border border-nous-border"
          >
            {JSON.stringify(passport.jsonLd, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
};
