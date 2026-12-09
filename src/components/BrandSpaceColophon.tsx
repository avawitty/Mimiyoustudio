import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  BrandHouseGovernanceManifest,
  BrandImprintType,
  BrandSpaceColophonSpec,
  CommercialSponsorshipStatus,
  GovernedAssetClassKey,
  GovernedAssetPermissionRule,
  GovernedAssetPermissionTier,
  MonographEnclosureHandoffPayload,
  MonographEnclosureManifest,
} from '../types';
import {
  BRAND_SPACE_ENCLOSURE_MODULES,
  DEFAULT_HOUSE_PRESS_COLOPHON,
} from '../utils/monographEnclosure';
import {
  buildBrandHouseEnclosurePackage,
  buildDefaultAssetPermissionMatrix,
  IMPRINT_TYPE_LABELS,
  PERMISSION_TIER_LABELS,
  resolveEnclosureGovernance,
  SPONSORSHIP_STATUS_LABELS,
} from '../utils/brandEnclosureGovernance';
import { EditorialEmblemMark } from './TreatmentEmblemSystem';
import { BrandHouseGovernancePanel } from './BrandHouseGovernancePanel';

interface BrandSpaceColophonProps {
  spec?: BrandSpaceColophonSpec | null;
  enclosure?: MonographEnclosureManifest | null;
  governance?: BrandHouseGovernanceManifest | null;
  onOpenSuite?: () => void;
  onStageBrandEnclosureInStudio?: (handoff: MonographEnclosureHandoffPayload) => void;
}

/**
 * Magazine-grade House Press / Brand Space Colophon section.
 * Introduces Mimi's participatory Brand Enclosure format, surfaces explicit commercial
 * sponsorship & asset governance, and opens the interactive Brand Space Configurator.
 */
export const BrandSpaceColophonSection: React.FC<BrandSpaceColophonProps> = ({
  spec,
  enclosure,
  governance,
  onOpenSuite,
  onStageBrandEnclosureInStudio,
}) => {
  const effectiveSpec = spec || DEFAULT_HOUSE_PRESS_COLOPHON;
  const resolvedGovernance = useMemo(
    () =>
      resolveEnclosureGovernance({
        explicitGovernance: governance,
        enclosure,
        colophon: effectiveSpec,
      }),
    [governance, enclosure, effectiveSpec]
  );

  const [isShowcaseOpen, setIsShowcaseOpen] = useState(false);
  const [isGovernanceExpanded, setIsGovernanceExpanded] = useState(false);

  return (
    <>
      <section
        data-testid="brand-space-colophon"
        aria-label="Mimi House Press and Brand Space Colophon"
        className="border border-[#D8D3CA] bg-white p-6 sm:p-8 space-y-6"
      >
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 border-b border-[#E5E0D8] pb-6">
          <div className="flex items-start gap-4 max-w-2xl">
            <div className="w-12 h-12 border border-[#E5E0D8] bg-[#FAF8F5] flex items-center justify-center shrink-0 mt-0.5">
              <EditorialEmblemMark
                symbolKind={effectiveSpec.emblemAssetUrl ? 'brand_asset' : 'geometric_seal'}
                symbolKey={effectiveSpec.emblemSymbolKey || 'house_press_aperture'}
                brandAssetUrl={effectiveSpec.emblemAssetUrl}
                accentHex="#0D7A53"
                size={30}
                label={effectiveSpec.imprintName}
              />
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] tracking-[0.18em] text-[#6E6A63]">
                <span>{effectiveSpec.imprintName}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#0D7A53] font-semibold">
                  {SPONSORSHIP_STATUS_LABELS[resolvedGovernance.sponsorshipStatus]}
                </span>
              </div>
              <h3 className="font-serif italic text-2xl sm:text-3xl text-[#141413] leading-tight [text-wrap:balance]">
                {effectiveSpec.headline}
              </h3>
              <p className="font-sans text-xs sm:text-sm text-[#524E48] leading-relaxed">
                {effectiveSpec.statement}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap md:flex-col items-stretch gap-2.5 shrink-0">
            <button
              type="button"
              data-testid="colophon-explore-brand-space-btn"
              onClick={() => setIsShowcaseOpen(true)}
              className="px-4 py-2.5 bg-[#141413] hover:bg-black text-white font-mono text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{effectiveSpec.primaryCtaLabel || 'Explore Brand Space'}</span>
              <ArrowRight size={12} />
            </button>

            {onOpenSuite && (
              <button
                type="button"
                data-testid="colophon-open-suite-btn"
                onClick={onOpenSuite}
                className="px-4 py-2 border border-[#D8D3CA] bg-[#FAF8F5] hover:border-[#141413] text-[#141413] font-mono text-[10px] uppercase tracking-[0.16em] transition-colors cursor-pointer whitespace-nowrap"
              >
                {effectiveSpec.suiteLabel || 'Open Field Guide'}
              </button>
            )}
          </div>
        </div>

        {/* Quiet Three-Column Asset Governance Ledger (Zero Pills) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {effectiveSpec.permissions.map((perm, idx) => (
            <div
              key={perm.tier}
              className={`space-y-1.5 ${
                idx > 0 ? 'md:border-l md:border-[#E5E0D8] md:pl-6' : ''
              }`}
            >
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] font-semibold tabular-nums">
                0{idx + 1} · {perm.label}
              </div>
              <p className="font-sans text-xs text-[#3E3B36] leading-relaxed">
                {perm.summary}
              </p>
            </div>
          ))}
        </div>

        {/* Collapsible Full Asset Permission Matrix & Disclosure Ledger */}
        {isGovernanceExpanded && (
          <BrandHouseGovernancePanel governance={resolvedGovernance} compact />
        )}

        {/* Provenance & Sponsorship Disclosure Line */}
        <div className="pt-4 border-t border-[#E5E0D8] flex flex-wrap items-center justify-between gap-3 font-mono text-[9.5px] tracking-[0.14em] text-[#6E6A63]">
          <span className="leading-relaxed">{resolvedGovernance.disclosureStatement}</span>
          <button
            type="button"
            data-testid="colophon-toggle-governance-matrix-btn"
            onClick={() => setIsGovernanceExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-[#141413] hover:text-[#0D7A53] font-semibold uppercase tracking-[0.14em] cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>{isGovernanceExpanded ? 'Hide Asset Rights Matrix' : 'Inspect Asset Rights Matrix'}</span>
            {isGovernanceExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>
        </div>
      </section>

      <BrandSpaceShowcaseDrawer
        isOpen={isShowcaseOpen}
        onClose={() => setIsShowcaseOpen(false)}
        initialGovernance={resolvedGovernance}
        onStageInStudio={onStageBrandEnclosureInStudio}
      />
    </>
  );
};

type DrawerTabKey = 'blueprint' | 'governance' | 'manifest';

/**
 * In-app House Press & Brand Space Showcase + Live Commercial Enclosure Configurator Drawer.
 * Produces real structured enclosure manifests (.json), formatted commission briefs, live
 * governance compliance audits, and one-click Studio draft staging.
 */
export const BrandSpaceShowcaseDrawer: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  initialGovernance?: BrandHouseGovernanceManifest | null;
  onStageInStudio?: (handoff: MonographEnclosureHandoffPayload) => void;
}> = ({ isOpen, onClose, initialGovernance, onStageInStudio }) => {
  const [activeTab, setActiveTab] = useState<DrawerTabKey>('blueprint');
  const [houseName, setHouseName] = useState('');
  const [seasonOrRelease, setSeasonOrRelease] = useState('Autumn / Winter 2026');
  const [imprintType, setImprintType] = useState<BrandImprintType>(
    initialGovernance?.imprintType || 'brand_partner'
  );
  const [sponsorshipStatus, setSponsorshipStatus] = useState<CommercialSponsorshipStatus>(
    initialGovernance?.sponsorshipStatus || 'sponsored_commission'
  );
  const [sponsorEntity, setSponsorEntity] = useState('');
  const [disclosureStatement, setDisclosureStatement] = useState('');
  const [verifiedDomainsText, setVerifiedDomainsText] = useState('');
  const [selectedModules, setSelectedModules] = useState<string[]>([
    'Signature Monograph',
    'Darkroom Treatment Pack',
    'Wardrobe Capsule',
    'Doll Passport Casting Scenes',
    'Foundry Plate Grammar',
    'Semiotic Touchpoints',
  ]);
  const [permissionPosture, setPermissionPosture] = useState<
    'viewable_collectible' | 'full_composable' | 'private_preview'
  >('full_composable');
  const [allowPublicDerivatives, setAllowPublicDerivatives] = useState<boolean>(true);
  const [assetPermissions, setAssetPermissions] = useState<GovernedAssetPermissionRule[]>(() =>
    buildDefaultAssetPermissionMatrix({
      collectible: true,
      composable: true,
      forkable: false,
    })
  );
  const [notes, setNotes] = useState('');
  const [previewMode, setPreviewMode] = useState<'brief' | 'json'>('brief');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const compiledPackage = useMemo(
    () =>
      buildBrandHouseEnclosurePackage({
        houseName,
        seasonOrRelease,
        imprintType,
        sponsorshipStatus,
        sponsorEntity,
        disclosureStatement,
        modules: selectedModules,
        permissionPosture,
        allowPublicDerivatives,
        verifiedDomainsText,
        assetPermissions,
        notes,
      }),
    [
      houseName,
      seasonOrRelease,
      imprintType,
      sponsorshipStatus,
      sponsorEntity,
      disclosureStatement,
      selectedModules,
      permissionPosture,
      allowPublicDerivatives,
      verifiedDomainsText,
      assetPermissions,
      notes,
    ]
  );

  if (!isOpen) return null;

  const toggleModule = (title: string) => {
    setSelectedModules((prev) =>
      prev.includes(title) ? prev.filter((item) => item !== title) : [...prev, title]
    );
  };

  const updateAssetRuleTier = (
    assetClass: GovernedAssetClassKey,
    tier: GovernedAssetPermissionTier
  ) => {
    setAssetPermissions((prev) =>
      prev.map((rule) =>
        rule.assetClass === assetClass ? { ...rule, tier } : rule
      )
    );
  };

  const handleCopyActiveOutput = async () => {
    const text =
      previewMode === 'json' ? compiledPackage.manifestJson : compiledPackage.briefText;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard may be unavailable in restricted frames
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  const handleDownloadManifestJson = () => {
    try {
      const blob = new Blob([compiledPackage.manifestJson], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${compiledPackage.manifest.id}-v${compiledPackage.manifest.version}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      // ignore download restriction in sandboxed contexts
    }
  };

  const handleStageTestInStudio = () => {
    try {
      sessionStorage.setItem(
        'mimi_pending_enclosure_handoff',
        JSON.stringify(compiledPackage.studioHandoff)
      );
      localStorage.setItem(
        'mimi_pending_studio_prompt',
        compiledPackage.studioHandoff.promptSeed
      );
    } catch {
      // ignore storage quota
    }
    if (onStageInStudio) {
      onStageInStudio(compiledPackage.studioHandoff);
      onClose();
      return;
    }
    window.dispatchEvent(
      new CustomEvent('mimi:bridge-to-studio', {
        detail: { prompt: compiledPackage.studioHandoff.promptSeed },
      })
    );
    if (window.location.pathname !== '/studio') {
      window.history.pushState({}, '', '/studio');
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
    onClose();
  };

  const { audit } = compiledPackage;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="brand-space-drawer-title"
      data-testid="brand-space-showcase-drawer"
      className="fixed inset-0 z-50 bg-[#141413]/50 backdrop-blur-[2px] flex justify-end"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-[#FAF8F5] text-[#141413] h-full overflow-y-auto border-l border-[#D8D3CA] p-5 sm:p-8 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#D8D3CA] pb-5">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-12 h-12 border border-[#D8D3CA] bg-white flex items-center justify-center shrink-0">
              <EditorialEmblemMark
                symbolKey="house_press_aperture"
                accentHex="#0D7A53"
                size={30}
                label="Mimi House Press Emblem"
              />
            </div>
            <div className="space-y-1 min-w-0">
              <div className="font-mono text-[10px] tracking-[0.18em] text-[#0D7A53] font-semibold">
                Mimi House Press · Brand Space Governance
              </div>
              <h2
                id="brand-space-drawer-title"
                className="font-serif italic text-2xl sm:text-3xl text-[#141413] leading-tight"
              >
                Commercial Brand House Enclosures
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Brand Space Showcase"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center border border-[#D8D3CA] bg-white hover:border-[#141413] text-[#141413] cursor-pointer shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Live Compliance Audit Bar */}
        <div
          data-testid="brand-space-live-audit-bar"
          className={`p-3.5 border flex flex-wrap items-center justify-between gap-2 text-xs font-sans ${
            audit.overallStatus === 'blocked'
              ? 'border-red-300 bg-red-50/70 text-red-900'
              : audit.overallStatus === 'advisory'
              ? 'border-amber-300 bg-amber-50/70 text-amber-900'
              : 'border-[#0D7A53]/30 bg-white text-[#141413]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {audit.overallStatus === 'verified' ? (
              <ShieldCheck size={15} className="text-[#0D7A53] shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle size={15} className="shrink-0" aria-hidden="true" />
            )}
            <span className="font-medium truncate">
              {audit.overallStatus === 'blocked'
                ? audit.blockers[0]
                : audit.overallStatus === 'advisory'
                ? audit.warnings[0]
                : `${audit.sponsorshipBadgeText} · Ready for Public Aperture & Studio staging`}
            </span>
          </div>
          <span className="font-mono text-[10px] tabular-nums text-[#524E48] shrink-0">
            {compiledPackage.manifest.urn}
          </span>
        </div>

        {/* Three Clean Segmented Workbench Tabs */}
        <div
          role="tablist"
          aria-label="Brand Space Configurator Sections"
          className="grid grid-cols-3 gap-1 p-1 bg-[#EFECE6] border border-[#D8D3CA]"
        >
          {(
            [
              { key: 'blueprint', label: '01 · House & Scope' },
              { key: 'governance', label: '02 · Rights Matrix' },
              { key: 'manifest', label: '03 · Brief & JSON' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.key}
              data-testid={`brand-space-tab-${tab.key}`}
              onClick={() => setActiveTab(tab.key)}
              className={`min-h-[38px] px-2.5 py-2 font-mono text-[10px] tracking-[0.12em] transition-colors cursor-pointer whitespace-nowrap truncate ${
                activeTab === tab.key
                  ? 'bg-white text-[#141413] font-semibold shadow-2xs'
                  : 'text-[#524E48] hover:text-[#141413]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: HOUSE IDENTITY, SPONSORSHIP DISCLOSURE & 7-PART BLUEPRINT */}
        {activeTab === 'blueprint' && (
          <div className="space-y-6">
            <div className="border border-[#D8D3CA] bg-white p-5 space-y-4">
              <div className="grid sm:grid-cols-2 gap-3.5">
                <label className="space-y-1 block">
                  <span className="font-mono text-[9.5px] tracking-[0.16em] text-[#6E6A63] block">
                    House / Imprint Name
                  </span>
                  <input
                    type="text"
                    data-testid="brand-space-house-input"
                    value={houseName}
                    onChange={(e) => setHouseName(e.target.value)}
                    placeholder="e.g. Atelier Solstice"
                    className="w-full h-10 px-3 border border-[#D8D3CA] bg-[#FAF8F5] text-xs font-sans text-[#141413] focus:outline-none focus:border-[#109E6C]"
                  />
                </label>

                <label className="space-y-1 block">
                  <span className="font-mono text-[9.5px] tracking-[0.16em] text-[#6E6A63] block">
                    Season / Release Window
                  </span>
                  <input
                    type="text"
                    data-testid="brand-space-season-input"
                    value={seasonOrRelease}
                    onChange={(e) => setSeasonOrRelease(e.target.value)}
                    placeholder="e.g. Autumn / Winter 2026"
                    className="w-full h-10 px-3 border border-[#D8D3CA] bg-[#FAF8F5] text-xs font-sans text-[#141413] focus:outline-none focus:border-[#109E6C]"
                  />
                </label>
              </div>

              <div className="grid sm:grid-cols-2 gap-3.5">
                <label className="space-y-1 block">
                  <span className="font-mono text-[9.5px] tracking-[0.16em] text-[#6E6A63] block">
                    Imprint Classification
                  </span>
                  <select
                    data-testid="brand-space-imprint-type-select"
                    value={imprintType}
                    onChange={(e) => setImprintType(e.target.value as BrandImprintType)}
                    className="w-full h-10 px-3 border border-[#D8D3CA] bg-[#FAF8F5] text-xs font-sans text-[#141413] focus:outline-none focus:border-[#109E6C]"
                  >
                    {(Object.keys(IMPRINT_TYPE_LABELS) as BrandImprintType[]).map((k) => (
                      <option key={k} value={k}>
                        {IMPRINT_TYPE_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 block">
                  <span className="font-mono text-[9.5px] tracking-[0.16em] text-[#6E6A63] block">
                    Commercial &amp; Sponsorship Posture
                  </span>
                  <select
                    data-testid="brand-space-sponsorship-select"
                    value={sponsorshipStatus}
                    onChange={(e) =>
                      setSponsorshipStatus(e.target.value as CommercialSponsorshipStatus)
                    }
                    className="w-full h-10 px-3 border border-[#D8D3CA] bg-[#FAF8F5] text-xs font-sans text-[#141413] focus:outline-none focus:border-[#109E6C]"
                  >
                    {(Object.keys(SPONSORSHIP_STATUS_LABELS) as CommercialSponsorshipStatus[]).map(
                      (k) => (
                        <option key={k} value={k}>
                          {SPONSORSHIP_STATUS_LABELS[k]}
                        </option>
                      )
                    )}
                  </select>
                </label>
              </div>

              {sponsorshipStatus === 'sponsored_commission' && (
                <label className="space-y-1 block">
                  <span className="font-mono text-[9.5px] tracking-[0.16em] text-[#6E6A63] block">
                    Commissioning Sponsor Entity (Required for Public Release)
                  </span>
                  <input
                    type="text"
                    data-testid="brand-space-sponsor-input"
                    value={sponsorEntity}
                    onChange={(e) => setSponsorEntity(e.target.value)}
                    placeholder="Defaults to House Name when entered above"
                    className="w-full h-10 px-3 border border-[#D8D3CA] bg-[#FAF8F5] text-xs font-sans text-[#141413] focus:outline-none focus:border-[#109E6C]"
                  />
                </label>
              )}

              <label className="space-y-1 block">
                <span className="font-mono text-[9.5px] tracking-[0.16em] text-[#6E6A63] block">
                  Public Disclosure Statement
                </span>
                <textarea
                  rows={2}
                  data-testid="brand-space-disclosure-input"
                  value={disclosureStatement}
                  onChange={(e) => setDisclosureStatement(e.target.value)}
                  placeholder="Optional custom sponsorship & provenance disclosure (auto-populated if left blank)…"
                  className="w-full px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] text-xs font-sans text-[#141413] focus:outline-none focus:border-[#109E6C]"
                />
              </label>

              <label className="space-y-1 block">
                <span className="font-mono text-[9.5px] tracking-[0.16em] text-[#6E6A63] block">
                  Verified Merchant / House Domains (Comma-Separated)
                </span>
                <input
                  type="text"
                  data-testid="brand-space-domains-input"
                  value={verifiedDomainsText}
                  onChange={(e) => setVerifiedDomainsText(e.target.value)}
                  placeholder="e.g. ateliersolstice.com, archive.ateliersolstice.com"
                  className="w-full h-10 px-3 border border-[#D8D3CA] bg-[#FAF8F5] text-xs font-sans text-[#141413] focus:outline-none focus:border-[#109E6C]"
                />
              </label>
            </div>

            {/* 7-Part Blueprint */}
            <div className="space-y-3">
              <div className="font-mono text-[10px] tracking-[0.16em] text-[#6E6A63]">
                Seven-Part Enclosure Modules ({selectedModules.length}/7 Selected)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {BRAND_SPACE_ENCLOSURE_MODULES.map((mod) => {
                  const checked = selectedModules.includes(mod.title);
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => toggleModule(mod.title)}
                      aria-pressed={checked}
                      className={`text-left p-3.5 border transition-colors cursor-pointer space-y-1 ${
                        checked
                          ? 'border-[#0D7A53] bg-white'
                          : 'border-[#E5E0D8] bg-[#FAF8F5] hover:border-[#141413]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-[9.5px] tracking-[0.14em]">
                        <span className={checked ? 'text-[#0D7A53] font-semibold' : 'text-[#6E6A63]'}>
                          {mod.code} · {mod.title}
                        </span>
                        {checked && <Check size={12} className="text-[#0D7A53] shrink-0" />}
                      </div>
                      <p className="font-sans text-xs text-[#524E48] leading-relaxed">
                        {mod.summary}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: INTERACTIVE ASSET PERMISSION MATRIX & DERIVATIVE GOVERNANCE */}
        {activeTab === 'governance' && (
          <div className="space-y-5">
            <div className="border border-[#D8D3CA] bg-white p-5 space-y-4">
              <div className="space-y-1.5">
                <span className="font-mono text-[9.5px] tracking-[0.16em] text-[#6E6A63] block">
                  Overall Enclosure Posture
                </span>
                <div className="grid sm:grid-cols-3 gap-2">
                  {[
                    { key: 'full_composable', label: 'Full Composable' },
                    { key: 'viewable_collectible', label: 'View + Collect' },
                    { key: 'private_preview', label: 'Curated Preview' },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() =>
                        setPermissionPosture(
                          opt.key as
                            | 'viewable_collectible'
                            | 'full_composable'
                            | 'private_preview'
                        )
                      }
                      className={`min-h-[40px] px-3 py-2 border font-mono text-[10px] tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                        permissionPosture === opt.key
                          ? 'bg-[#141413] text-white border-[#141413] font-semibold'
                          : 'bg-[#FAF8F5] text-[#524E48] border-[#D8D3CA] hover:border-[#141413]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-start gap-3 p-3 border border-[#E5E0D8] bg-[#FAF8F5] cursor-pointer">
                <input
                  type="checkbox"
                  data-testid="brand-space-allow-public-derivatives-checkbox"
                  checked={allowPublicDerivatives}
                  onChange={(e) => setAllowPublicDerivatives(e.target.checked)}
                  className="mt-0.5 accent-[#109E6C]"
                />
                <div className="space-y-0.5 text-xs font-sans">
                  <span className="font-medium text-[#141413] block">
                    Allow Attributed Public Reinterpretations
                  </span>
                  <span className="text-[#524E48] leading-snug block">
                    When unchecked, readers can still reinterpret this enclosure privately in Studio,
                    but Publish Lift blocks external Proscenium publication of derivative drafts.
                  </span>
                </div>
              </label>

              <div className="space-y-2.5">
                <div className="font-mono text-[9.5px] tracking-[0.16em] text-[#6E6A63]">
                  Per-Asset-Class Rights Matrix
                </div>
                <div className="divide-y divide-[#E5E0D8] border border-[#E5E0D8]">
                  {assetPermissions.map((rule, idx) => (
                    <div
                      key={rule.assetClass}
                      className="p-3 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <div className="font-sans text-xs font-medium text-[#141413]">
                          <span className="font-mono text-[10px] tabular-nums text-[#6E6A63] mr-2">
                            0{idx + 1}
                          </span>
                          {rule.label}
                        </div>
                        {rule.notes && (
                          <p className="font-sans text-[11px] text-[#6E6A63] mt-0.5">
                            {rule.notes}
                          </p>
                        )}
                      </div>
                      <select
                        aria-label={`Permission tier for ${rule.label}`}
                        data-testid={`brand-space-tier-${rule.assetClass}`}
                        value={rule.tier}
                        onChange={(e) =>
                          updateAssetRuleTier(
                            rule.assetClass,
                            e.target.value as GovernedAssetPermissionTier
                          )
                        }
                        className="h-9 px-2.5 border border-[#D8D3CA] bg-[#FAF8F5] font-mono text-[10.5px] text-[#141413] shrink-0 focus:outline-none focus:border-[#109E6C]"
                      >
                        {(Object.keys(PERMISSION_TIER_LABELS) as GovernedAssetPermissionTier[]).map(
                          (tierKey) => (
                            <option key={tierKey} value={tierKey}>
                              {PERMISSION_TIER_LABELS[tierKey]}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <BrandHouseGovernancePanel governance={compiledPackage.governance} compact />
          </div>
        )}

        {/* TAB 3: LIVE BRIEF, VERSIONED MANIFEST JSON & STUDIO TEST LAUNCH */}
        {activeTab === 'manifest' && (
          <div className="border border-[#D8D3CA] bg-white p-5 space-y-4">
            <label className="space-y-1 block">
              <span className="font-mono text-[9.5px] tracking-[0.16em] text-[#6E6A63] block">
                Curatorial &amp; Campaign Notes (Optional)
              </span>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Signature house emblem, archival lookbook references, or casting concepts..."
                className="w-full px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] text-xs font-sans text-[#141413] focus:outline-none focus:border-[#109E6C]"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex border border-[#D8D3CA] bg-[#FAF8F5] p-0.5">
                <button
                  type="button"
                  data-testid="brand-space-preview-brief-btn"
                  onClick={() => setPreviewMode('brief')}
                  className={`px-3 py-1.5 font-mono text-[10px] tracking-[0.12em] cursor-pointer ${
                    previewMode === 'brief'
                      ? 'bg-[#141413] text-white font-semibold'
                      : 'text-[#524E48] hover:text-[#141413]'
                  }`}
                >
                  Commission Brief
                </button>
                <button
                  type="button"
                  data-testid="brand-space-preview-json-btn"
                  onClick={() => setPreviewMode('json')}
                  className={`px-3 py-1.5 font-mono text-[10px] tracking-[0.12em] cursor-pointer ${
                    previewMode === 'json'
                      ? 'bg-[#141413] text-white font-semibold'
                      : 'text-[#524E48] hover:text-[#141413]'
                  }`}
                >
                  Manifest JSON
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="brand-space-copy-brief-btn"
                  onClick={() => void handleCopyActiveOutput()}
                  className="min-h-[36px] px-3 py-1.5 border border-[#D8D3CA] bg-white hover:border-[#141413] text-[#141413] font-mono text-[10px] font-semibold tracking-[0.12em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copied ? <Check size={12} /> : <Copy size={12} />}
                  <span>
                    {copied
                      ? 'Copied'
                      : previewMode === 'json'
                      ? 'Copy JSON'
                      : 'Copy Brief'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="brand-space-download-manifest-btn"
                  onClick={handleDownloadManifestJson}
                  className="min-h-[36px] px-3 py-1.5 border border-[#D8D3CA] bg-white hover:border-[#141413] text-[#141413] font-mono text-[10px] font-semibold tracking-[0.12em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download size={12} />
                  <span>Download .json</span>
                </button>
              </div>
            </div>

            <pre
              data-testid="brand-space-brief-preview"
              className="p-3.5 max-h-[300px] overflow-auto border border-[#E5E0D8] bg-[#FAF8F5] font-mono text-[11px] text-[#262523] whitespace-pre-wrap leading-relaxed"
            >
              {previewMode === 'json'
                ? compiledPackage.manifestJson
                : compiledPackage.briefText}
            </pre>
          </div>
        )}

        {/* Footer Action Rail */}
        <div className="pt-4 border-t border-[#D8D3CA] flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono text-[10px] text-[#6E6A63]">
            Immutable source attribution · Public Aperture privacy active
          </p>
          <button
            type="button"
            data-testid="brand-space-test-in-studio-btn"
            onClick={handleStageTestInStudio}
            className="min-h-[42px] px-4 py-2 bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Sparkles size={13} />
            <span>Test Enclosure in Studio</span>
          </button>
        </div>
      </div>
    </div>
  );
};
