import React from 'react';
import { AlertTriangle, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import type { BrandHouseGovernanceManifest, InheritedEnclosureAttribution } from '../types';
import {
  auditBrandEnclosureCompliance,
  IMPRINT_TYPE_LABELS,
  PERMISSION_TIER_LABELS,
  SPONSORSHIP_STATUS_LABELS,
} from '../utils/brandEnclosureGovernance';

interface BrandHouseGovernancePanelProps {
  governance: BrandHouseGovernanceManifest;
  inheritedAttribution?: InheritedEnclosureAttribution | null;
  outboundUrls?: string[];
  compact?: boolean;
}

/**
 * Museum-editorial Brand House Governance & Asset Permission Matrix ledger.
 * Zero static pills, hairline structural dividers, tabular indices, and explicit
 * icon + text compliance signaling.
 */
export const BrandHouseGovernancePanel: React.FC<BrandHouseGovernancePanelProps> = ({
  governance,
  inheritedAttribution = null,
  outboundUrls = [],
  compact = false,
}) => {
  const audit = auditBrandEnclosureCompliance({
    governance,
    inheritedAttribution,
    targetVisibility: 'public',
    outboundUrls,
  });

  const statusTone =
    audit.overallStatus === 'blocked'
      ? 'text-red-700'
      : audit.overallStatus === 'advisory'
      ? 'text-amber-800'
      : 'text-[#0D7A53]';

  const statusText =
    audit.overallStatus === 'blocked'
      ? 'Action Required Before External Release'
      : audit.overallStatus === 'advisory'
      ? 'Advisory Governance Notice'
      : 'Governance & Disclosure Verified';

  return (
    <div
      data-testid="brand-house-governance-panel"
      className={`border border-[#D8D3CA] bg-[#FAF8F5] text-[#141413] ${
        compact ? 'p-4 space-y-4' : 'p-5 sm:p-6 space-y-6'
      }`}
    >
      {/* Top Disclosure Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-[#E5E0D8] pb-4">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] tracking-[0.16em] text-[#524E48]">
            <span className="font-semibold text-[#141413]">
              {SPONSORSHIP_STATUS_LABELS[governance.sponsorshipStatus]}
            </span>
            <span aria-hidden="true">·</span>
            <span>{IMPRINT_TYPE_LABELS[governance.imprintType]}</span>
            {governance.campaignWindow && (
              <>
                <span aria-hidden="true">·</span>
                <span>{governance.campaignWindow}</span>
              </>
            )}
          </div>
          <p className="font-sans text-xs text-[#3E3B36] leading-relaxed max-w-2xl">
            {governance.disclosureStatement}
          </p>
        </div>

        <div className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold shrink-0 ${statusTone}`}>
          {audit.overallStatus === 'verified' ? (
            <ShieldCheck size={14} aria-hidden="true" />
          ) : (
            <AlertTriangle size={14} aria-hidden="true" />
          )}
          <span data-testid="brand-governance-audit-status">{statusText}</span>
        </div>
      </div>

      {/* Granular 6-Class Asset Permission Matrix */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] tracking-[0.16em] text-[#6E6A63]">
          <span>Asset Permission Matrix</span>
          <span className="tabular-nums">
            {governance.assetPermissions.length} Governed Asset Classes
          </span>
        </div>

        <div className="overflow-x-auto border border-[#E5E0D8] bg-white">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E5E0D8] font-mono text-[9.5px] tracking-[0.14em] text-[#6E6A63] bg-[#FAF8F5]">
                <th className="py-2.5 px-3 font-medium">Asset Class</th>
                <th className="py-2.5 px-3 font-medium">Permission Tier</th>
                <th className="py-2.5 px-3 font-medium">Attribution</th>
                <th className="py-2.5 px-3 font-medium">Commercial Reuse</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE6] text-xs font-sans">
              {governance.assetPermissions.map((rule, idx) => (
                <tr key={rule.assetClass} data-testid={`governance-row-${rule.assetClass}`}>
                  <td className="py-2.5 px-3 align-top">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-[10px] tabular-nums text-[#6E6A63]">
                        0{idx + 1}
                      </span>
                      <div>
                        <div className="font-medium text-[#141413]">{rule.label}</div>
                        {!compact && rule.notes && (
                          <div className="text-[11px] text-[#6E6A63] leading-snug mt-0.5">
                            {rule.notes}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 px-3 align-top font-mono text-[10.5px] text-[#141413] whitespace-nowrap">
                    {rule.tier === 'view_only' ? (
                      <span className="inline-flex items-center gap-1 text-[#524E48]">
                        <Lock size={11} aria-hidden="true" />
                        <span>{PERMISSION_TIER_LABELS[rule.tier]}</span>
                      </span>
                    ) : (
                      <span className="text-[#0D7A53] font-semibold">
                        {PERMISSION_TIER_LABELS[rule.tier]}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 align-top font-mono text-[10.5px] text-[#524E48] whitespace-nowrap">
                    {rule.attributionRequired ? 'Required' : 'Optional'}
                  </td>
                  <td className="py-2.5 px-3 align-top font-mono text-[10.5px] text-[#524E48] whitespace-nowrap">
                    {rule.commercialReuseAllowed ? 'Licensed' : 'Not Permitted'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Derivative, Outbound & Compliance Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
        <div className="space-y-1.5">
          <div className="font-mono text-[9.5px] tracking-[0.16em] text-[#6E6A63]">
            Derivative &amp; Outbound Policy
          </div>
          <ul className="space-y-1 text-xs font-sans text-[#3E3B36] leading-relaxed">
            <li>
              <strong className="font-medium text-[#141413]">Derivatives:</strong>{' '}
              {governance.derivativePolicy.allowPublicDerivatives
                ? 'Public reinterpretations allowed with intact source colophon credit.'
                : 'Restricted to private Studio drafts (public derivative publishing disabled).'}
            </li>
            <li>
              <strong className="font-medium text-[#141413]">Sponsorship Carryover:</strong>{' '}
              {governance.derivativePolicy.requireSponsorshipCarryover
                ? 'Sponsored provenance carries into attributed reinterpretations.'
                : 'Independent attribution only.'}
            </li>
            <li>
              <strong className="font-medium text-[#141413]">Verified Outbound Links:</strong>{' '}
              {governance.outboundPolicy.verifiedDomains.length > 0
                ? governance.outboundPolicy.verifiedDomains.join(', ')
                : 'Native Mimi chambers preferred · No external merchant allowlist set.'}
            </li>
          </ul>
        </div>

        <div className="space-y-1.5 md:border-l md:border-[#E5E0D8] md:pl-4">
          <div className="font-mono text-[9.5px] tracking-[0.16em] text-[#6E6A63]">
            Provenance &amp; Privacy Checks
          </div>
          <ul className="space-y-1.5 text-xs font-sans">
            {audit.checks.map((chk) => (
              <li key={chk.id} className="flex items-start gap-2">
                {chk.status === 'pass' ? (
                  <CheckCircle2
                    size={13}
                    className="text-[#0D7A53] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertTriangle
                    size={13}
                    className={
                      chk.status === 'blocked'
                        ? 'text-red-700 shrink-0 mt-0.5'
                        : 'text-amber-700 shrink-0 mt-0.5'
                    }
                    aria-hidden="true"
                  />
                )}
                <div className="min-w-0">
                  <span className="font-medium text-[#141413]">{chk.label}: </span>
                  <span className="text-[#524E48]">{chk.detail}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
