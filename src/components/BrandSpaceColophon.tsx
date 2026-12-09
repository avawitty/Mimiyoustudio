import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Copy, X } from 'lucide-react';
import type { BrandSpaceColophonSpec } from '../types';
import {
  BRAND_SPACE_ENCLOSURE_MODULES,
  buildBrandSpaceCommissionBrief,
  DEFAULT_HOUSE_PRESS_COLOPHON,
} from '../utils/monographEnclosure';
import { EditorialEmblemMark } from './TreatmentEmblemSystem';

interface BrandSpaceColophonProps {
  spec?: BrandSpaceColophonSpec | null;
  onOpenSuite?: () => void;
}

/**
 * Magazine-grade House Press / Brand Space Colophon section.
 * Subtly introduces Mimi's participatory Brand Enclosure format at the base of
 * house and published monographs without disrupting editorial restraint.
 */
export const BrandSpaceColophonSection: React.FC<BrandSpaceColophonProps> = ({
  spec,
  onOpenSuite,
}) => {
  const effectiveSpec = spec || DEFAULT_HOUSE_PRESS_COLOPHON;
  const [isShowcaseOpen, setIsShowcaseOpen] = useState(false);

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
              <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#6E6A63]">
                {effectiveSpec.imprintName}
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

        {/* Provenance & Sponsorship Disclosure Line */}
        <div className="pt-4 border-t border-[#E5E0D8] flex flex-wrap items-center justify-between gap-2 font-mono text-[9.5px] tracking-[0.14em] text-[#6E6A63]">
          <span>{effectiveSpec.disclosureNote}</span>
          <span className="uppercase text-[#141413]">Mimi House Press · Brand Space</span>
        </div>
      </section>

      <BrandSpaceShowcaseDrawer
        isOpen={isShowcaseOpen}
        onClose={() => setIsShowcaseOpen(false)}
      />
    </>
  );
};

/**
 * In-app House Press & Brand Space Showcase + Interactive Commission Brief Drawer.
 */
export const BrandSpaceShowcaseDrawer: React.FC<{
  isOpen: boolean;
  onClose: () => void;
}> = ({ isOpen, onClose }) => {
  const [houseName, setHouseName] = useState('');
  const [seasonOrRelease, setSeasonOrRelease] = useState('');
  const [selectedModules, setSelectedModules] = useState<string[]>([
    'Signature Monograph',
    'Darkroom Treatment Pack',
    'Doll Passport Casting Scenes',
  ]);
  const [permissionPosture, setPermissionPosture] = useState<
    'viewable_collectible' | 'full_composable' | 'private_preview'
  >('full_composable');
  const [notes, setNotes] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const briefText = useMemo(
    () =>
      buildBrandSpaceCommissionBrief({
        houseName,
        seasonOrRelease,
        modules: selectedModules,
        permissionPosture,
        notes,
      }),
    [houseName, seasonOrRelease, selectedModules, permissionPosture, notes]
  );

  if (!isOpen) return null;

  const toggleModule = (title: string) => {
    setSelectedModules((prev) =>
      prev.includes(title) ? prev.filter((item) => item !== title) : [...prev, title]
    );
  };

  const handleCopyBrief = async () => {
    try {
      await navigator.clipboard.writeText(briefText);
    } catch {
      // Clipboard may be unavailable in restricted contexts; still confirm generated brief
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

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
        className="w-full max-w-2xl bg-[#FAF8F5] text-[#141413] h-full overflow-y-auto border-l border-[#D8D3CA] p-6 sm:p-8 space-y-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#D8D3CA] pb-5">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 border border-[#D8D3CA] bg-white flex items-center justify-center shrink-0">
              <EditorialEmblemMark
                symbolKey="house_press_aperture"
                accentHex="#0D7A53"
                size={30}
                label="Mimi House Press Emblem"
              />
            </div>
            <div className="space-y-1">
              <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#0D7A53] font-semibold">
                MIMI HOUSE PRESS · BRAND SPACE ARCHITECTURE
              </div>
              <h2
                id="brand-space-drawer-title"
                className="font-serif italic text-3xl text-[#141413] leading-tight"
              >
                Participatory Editorial Enclosures
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Brand Space Showcase"
            className="p-2 border border-[#D8D3CA] bg-white hover:border-[#141413] text-[#141413] cursor-pointer shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* 7-Part Blueprint */}
        <div className="space-y-3">
          <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#6E6A63]">
            Seven-Part Enclosure Blueprint (Select Modules for Your Brief)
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
                  <div className="flex items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.18em]">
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

        {/* Interactive Commission Brief Builder */}
        <div className="border border-[#D8D3CA] bg-white p-5 space-y-4">
          <div className="border-b border-[#E5E0D8] pb-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#141413] font-semibold">
              Commission Brief Builder
            </div>
            <p className="font-sans text-xs text-[#524E48] mt-1">
              Configure a Brand Space or artist-house enclosure outline with explicit rights and provenance boundaries.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#6E6A63] block">
                House / Studio Name
              </span>
              <input
                type="text"
                data-testid="brand-space-house-input"
                value={houseName}
                onChange={(e) => setHouseName(e.target.value)}
                placeholder="e.g. Atelier Solstice"
                className="w-full px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] text-xs font-sans text-[#141413] focus:outline-none focus:border-[#109E6C]"
              />
            </label>

            <label className="space-y-1 block">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#6E6A63] block">
                Season / Release Window
              </span>
              <input
                type="text"
                data-testid="brand-space-season-input"
                value={seasonOrRelease}
                onChange={(e) => setSeasonOrRelease(e.target.value)}
                placeholder="e.g. Autumn / Winter 2026"
                className="w-full px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] text-xs font-sans text-[#141413] focus:outline-none focus:border-[#109E6C]"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#6E6A63] block">
              Asset Governance Posture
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
                      opt.key as 'viewable_collectible' | 'full_composable' | 'private_preview'
                    )
                  }
                  className={`px-3 py-2 border font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer ${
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

          <label className="space-y-1 block">
            <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#6E6A63] block">
              Curatorial Notes (Optional)
            </span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Signature house emblem, archival lookbook references, or casting concepts..."
              className="w-full px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] text-xs font-sans text-[#141413] focus:outline-none focus:border-[#109E6C]"
            />
          </label>

          {/* Live Formatted Brief Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#6E6A63]">
                Structured Brief Preview
              </span>
              <button
                type="button"
                data-testid="brand-space-copy-brief-btn"
                onClick={() => void handleCopyBrief()}
                className="px-3.5 py-1.5 bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10px] font-semibold uppercase tracking-[0.16em] flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
                <span>{copied ? 'Brief Copied' : 'Copy Commission Brief'}</span>
              </button>
            </div>
            <pre
              data-testid="brand-space-brief-preview"
              className="p-3.5 border border-[#E5E0D8] bg-[#FAF8F5] font-mono text-[11px] text-[#262523] whitespace-pre-wrap leading-relaxed"
            >
              {briefText}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
