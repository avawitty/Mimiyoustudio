import React from 'react';
import { ArrowRight, Check, ExternalLink, FileText, Key, Loader2, Radio, ShieldCheck } from 'lucide-react';
import { EDITORIAL_PAYMENT_COMMENTARY } from '../data/patronageData';

interface SovereignBenefitsDisplayProps {
  onUpgradeClick?: () => void;
  onExplainKeyClick?: () => void;
  onOpenBillingPortal?: () => void;
  isOpeningPortal?: boolean;
  hasBillingProfile?: boolean;
  isSovereignActive?: boolean;
  activeTierLabel?: string;
}

export const SovereignBenefitsDisplay: React.FC<SovereignBenefitsDisplayProps> = ({
  onUpgradeClick,
  onExplainKeyClick,
  onOpenBillingPortal,
  isOpeningPortal = false,
  hasBillingProfile = false,
  isSovereignActive = false,
  activeTierLabel,
}) => {
  const benefits = [
    {
      title: 'Autonomous Deep Research & Max',
      description:
        'Run multi-step live web investigations with cited provenance and collaborative planning in Atelier ($14/mo), or unlock Deep Research Max in Proscenium Patron ($38/mo).',
      icon: <ShieldCheck size={16} className="text-[#109E6C]" />,
    },
    {
      title: 'Foundry Editable Layers & Cutouts',
      description:
        'Generate layered vector SVG plates with live layer toggling, inline copy editing, and transparent PNG cutouts in Atelier — plus Raster Layer Decomposition in Patron.',
      icon: <FileText size={16} className="text-[#109E6C]" />,
    },
    {
      title: 'Highlighted Proscenium & The Edit',
      description:
        'Stage flagship issues on The Proscenium — via recurring Patronage ($38/mo) or a $29 Single-Issue Spotlight pass — and syndicate annotated Edit object embeds.',
      icon: <Radio size={16} className="text-[#109E6C]" />,
    },
    {
      title: 'Account-Bound Mimi Keys & BYOK Freedom',
      description:
        'Issue SHA-256 provenance keys (?mimi_ref=...) for your monographs, or connect your own Gemini API key in the BYOK Vault anytime for self-funded compute.',
      icon: <Key size={16} className="text-[#109E6C]" />,
    },
  ];

  return (
    <div className="space-y-6 pb-6 border-b border-nous-border/70">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tracking-wider text-nous-subtle">
            <span>Patronage, Circulation &amp; Provenance</span>
            {activeTierLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-nous-text font-medium">{activeTierLabel}</span>
              </>
            )}
            {isSovereignActive && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#0D7A53] dark:text-emerald-400 font-medium">
                  Mimi Key Active
                </span>
              </>
            )}
          </div>
          <h3
            style={{ textWrap: 'balance' }}
            className="font-serif italic text-2xl sm:text-3xl text-nous-text leading-snug"
          >
            The Corps, Atelier Membership, Proscenium Editions &amp; Mimi Keys
          </h3>
          <p className="font-sans text-xs text-nous-subtle leading-relaxed">
            {EDITORIAL_PAYMENT_COMMENTARY.comparisonSummary}
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
          {hasBillingProfile && onOpenBillingPortal && (
            <button
              type="button"
              disabled={isOpeningPortal}
              onClick={onOpenBillingPortal}
              className="px-4 py-2.5 rounded-xl border border-nous-border/80 hover:border-nous-text text-nous-text font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isOpeningPortal ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <ExternalLink size={14} />
              )}
              <span>Billing Portal</span>
            </button>
          )}
          {onExplainKeyClick && (
            <button
              type="button"
              onClick={onExplainKeyClick}
              className="px-4 py-2.5 rounded-xl border border-nous-border/80 hover:border-nous-text text-nous-text font-sans text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Mimi Key &amp; Identity
            </button>
          )}
          {onUpgradeClick && (
            <button
              type="button"
              onClick={onUpgradeClick}
              className="px-4 py-2.5 rounded-xl bg-nous-text text-nous-base hover:opacity-90 font-sans text-xs font-medium transition-opacity inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>View Membership &amp; Proscenium</span>
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-6 pt-5 border-t border-nous-border/60">
        {benefits.map((b, idx) => (
          <div key={idx} className="flex items-start gap-3.5">
            <div className="w-9 h-9 rounded-xl bg-nous-base border border-nous-border/80 flex items-center justify-center shrink-0 mt-0.5">
              {b.icon}
            </div>
            <div className="space-y-1">
              <h4 className="font-serif italic text-xl text-nous-text flex items-center gap-2">
                <span>{b.title}</span>
                <Check size={14} className="text-[#109E6C] shrink-0" />
              </h4>
              <p className="font-sans text-xs text-nous-subtle leading-relaxed">{b.description}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
