import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Sliders,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  EditorialEmblemSpec,
  EditorialEmblemSymbolKey,
  TreatmentRecipe,
} from '../types';

/**
 * Reusable geometric SVG emblem seals for Darkroom treatments, Mimi House Press,
 * and authorized partner brand assets. Crisp monochrome/ink geometry scalable from 20px–56px.
 */
export const EditorialEmblemMark: React.FC<{
  symbolKind?: 'geometric_seal' | 'brand_asset';
  symbolKey?: EditorialEmblemSymbolKey;
  brandAssetUrl?: string;
  accentHex?: string;
  size?: number;
  label?: string;
  className?: string;
}> = ({
  symbolKind = 'geometric_seal',
  symbolKey = 'house_press_aperture',
  brandAssetUrl,
  accentHex = '#141413',
  size = 32,
  label = 'Editorial emblem mark',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (symbolKind === 'brand_asset' && brandAssetUrl && !imgFailed) {
    return (
      <img
        src={brandAssetUrl}
        alt={label}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        style={{ width: size, height: size }}
        className={`object-contain shrink-0 ${className}`}
      />
    );
  }

  const strokeInk = '#141413';
  const accent = accentHex || '#0D7A53';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      role="img"
      aria-label={label}
      className={`shrink-0 ${className}`}
    >
      {symbolKey === 'biopraxis_origin' ? (
        <>
          {/* Concentric porcelain aperture with vertical seam axis & twin alignment ticks */}
          <circle cx="20" cy="20" r="17" stroke={strokeInk} strokeWidth="1.25" />
          <circle cx="20" cy="20" r="10.5" stroke={strokeInk} strokeWidth="1" strokeDasharray="2 2" />
          <line x1="20" y1="3" x2="20" y2="37" stroke={strokeInk} strokeWidth="1" />
          <line x1="6" y1="20" x2="11" y2="20" stroke={strokeInk} strokeWidth="1.2" />
          <line x1="29" y1="20" x2="34" y2="20" stroke={strokeInk} strokeWidth="1.2" />
          <circle cx="20" cy="20" r="3" fill={accent} />
        </>
      ) : symbolKey === 'haute_simulation' ? (
        <>
          {/* Interlocking architectural couture diamond prism */}
          <rect
            x="7"
            y="7"
            width="26"
            height="26"
            stroke={strokeInk}
            strokeWidth="1.15"
            transform="rotate(45 20 20)"
          />
          <polygon
            points="20,9 31,20 20,31 9,20"
            stroke={strokeInk}
            strokeWidth="1"
            fill="none"
          />
          <line x1="4" y1="20" x2="36" y2="20" stroke={strokeInk} strokeWidth="1" />
          <circle cx="20" cy="20" r="2.6" fill={strokeInk} />
          <circle cx="20" cy="9" r="1.4" fill={strokeInk} />
          <circle cx="20" cy="31" r="1.4" fill={strokeInk} />
        </>
      ) : symbolKey === 'biofragment_merge' ? (
        <>
          {/* Dual nested obsidian chamber seal with hairline diagonal fracture & lavender glint */}
          <rect x="4" y="4" width="32" height="32" stroke={strokeInk} strokeWidth="1.25" />
          <rect x="10.5" y="10.5" width="19" height="19" stroke={strokeInk} strokeWidth="1" />
          <line x1="6" y1="34" x2="34" y2="6" stroke={strokeInk} strokeWidth="1" />
          <rect x="16.5" y="16.5" width="7" height="7" fill={accent} stroke={strokeInk} strokeWidth="1" />
        </>
      ) : (
        <>
          {/* Mimi House Press octagonal aperture seal */}
          <polygon
            points="13,4 27,4 36,13 36,27 27,36 13,36 4,27 4,13"
            stroke={strokeInk}
            strokeWidth="1.25"
          />
          <circle cx="20" cy="20" r="9" stroke={strokeInk} strokeWidth="1" />
          <line x1="20" y1="7" x2="20" y2="12" stroke={strokeInk} strokeWidth="1.2" />
          <line x1="20" y1="28" x2="20" y2="33" stroke={strokeInk} strokeWidth="1.2" />
          <line x1="7" y1="20" x2="12" y2="20" stroke={strokeInk} strokeWidth="1.2" />
          <line x1="28" y1="20" x2="33" y2="20" stroke={strokeInk} strokeWidth="1.2" />
          <circle cx="20" cy="20" r="2.5" fill={accent} />
        </>
      )}
    </svg>
  );
};

/**
 * Clickable Threshold Treatment Emblem bar.
 * Displays the symbolic mark, recipe title, version code, optical register, and Applied/Recommended state.
 */
export const TreatmentEmblemTrigger: React.FC<{
  emblem: EditorialEmblemSpec;
  isCollected?: boolean;
  onOpenDossier: () => void;
}> = ({ emblem, isCollected = false, onOpenDossier }) => {
  const statusLabel =
    emblem.applicationState === 'applied' ? 'Applied to edition' : 'Recommended treatment';

  return (
    <button
      type="button"
      data-testid="threshold-treatment-emblem"
      onClick={onOpenDossier}
      aria-label={`Inspect Darkroom treatment ${emblem.title} (${emblem.code} V${emblem.version})`}
      className="group w-full text-left border border-[#D8D3CA] hover:border-[#141413] bg-white px-4 py-3.5 flex items-center justify-between gap-4 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#109E6C]"
    >
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="w-11 h-11 border border-[#E5E0D8] bg-[#FAF8F5] flex items-center justify-center shrink-0 group-hover:border-[#141413] transition-colors">
          <EditorialEmblemMark
            symbolKind={emblem.symbolKind}
            symbolKey={emblem.symbolKey}
            brandAssetUrl={emblem.brandAssetUrl}
            accentHex={emblem.accentHex}
            size={28}
            label={`${emblem.title} emblem`}
          />
        </div>
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#6E6A63] tabular-nums">
            <span className="text-[#141413] font-semibold">
              {emblem.code} · V{emblem.version}
            </span>
            <span aria-hidden="true">·</span>
            <span>{statusLabel}</span>
            {isCollected && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#0D7A53] font-semibold">Collected</span>
              </>
            )}
          </div>
          <div className="font-serif italic text-xl text-[#141413] leading-tight truncate">
            {emblem.title}
          </div>
          <div className="font-sans text-xs text-[#524E48] truncate">
            {emblem.opticalRegister}
          </div>
        </div>
      </div>

      <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D7A53] group-hover:text-[#141413] flex items-center gap-1 whitespace-nowrap">
        <span>Inspect</span>
        <ArrowRight size={12} />
      </span>
    </button>
  );
};

/**
 * Interactive Treatment Dossier modal/drawer triggered by clicking the Monograph Threshold emblem
 * or the reader toolbar's Instruments control.
 */
export const TreatmentDossierDrawer: React.FC<{
  isOpen: boolean;
  emblem: EditorialEmblemSpec;
  recipe?: TreatmentRecipe | null;
  isCollected: boolean;
  onClose: () => void;
  onCollectTreatment: () => Promise<void> | void;
  onApplyInStudio: () => void;
  onOpenDarkroom?: () => void;
}> = ({
  isOpen,
  emblem,
  recipe,
  isCollected,
  onClose,
  onCollectTreatment,
  onApplyInStudio,
  onOpenDarkroom,
}) => {
  const [inspectExpanded, setInspectExpanded] = useState(false);
  const [isCollecting, setIsCollecting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const cal = recipe?.calibration || recipe?.parameters;
  const constraints = recipe?.machineEditSpec?.preservationConstraints || [];

  const handleCollect = async () => {
    setIsCollecting(true);
    try {
      await onCollectTreatment();
    } finally {
      setIsCollecting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="treatment-dossier-title"
      data-testid="treatment-dossier-drawer"
      className="fixed inset-0 z-50 bg-[#141413]/45 backdrop-blur-[2px] flex justify-end"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#FAF8F5] text-[#141413] h-full overflow-y-auto border-l border-[#D8D3CA] p-6 sm:p-8 flex flex-col justify-between gap-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 border-b border-[#D8D3CA] pb-5">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 border border-[#D8D3CA] bg-white flex items-center justify-center shrink-0">
                <EditorialEmblemMark
                  symbolKind={emblem.symbolKind}
                  symbolKey={emblem.symbolKey}
                  brandAssetUrl={emblem.brandAssetUrl}
                  accentHex={emblem.accentHex}
                  size={36}
                  label={`${emblem.title} seal`}
                />
              </div>
              <div className="space-y-1 min-w-0">
                <div className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#6E6A63] tabular-nums whitespace-nowrap">
                  TREATMENT DOSSIER · {emblem.code} · V{emblem.version}
                </div>
                <h2
                  id="treatment-dossier-title"
                  className="font-serif italic text-3xl text-[#141413] leading-tight"
                >
                  {emblem.title}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Treatment Dossier"
              className="p-2 border border-[#D8D3CA] bg-white hover:border-[#141413] text-[#141413] transition-colors cursor-pointer shrink-0"
            >
              <X size={16} />
            </button>
          </div>

          {/* Provenance & Application State */}
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-b border-[#E5E0D8] pb-5 text-xs">
            <div>
              <dt className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E6A63]">
                Edition Status
              </dt>
              <dd className="font-sans text-[#141413] font-medium mt-1">
                {emblem.applicationState === 'applied'
                  ? 'Applied to this edition'
                  : 'Recommended companion treatment'}
              </dd>
            </div>
            <div>
              <dt className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E6A63]">
                Attribution
              </dt>
              <dd className="font-sans text-[#141413] mt-1">{emblem.attribution}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E6A63]">
                Optical &amp; Material Register
              </dt>
              <dd className="font-serif italic text-base text-[#141413] mt-1">
                {emblem.opticalRegister}
              </dd>
              <dd className="font-sans text-xs text-[#524E48] leading-relaxed mt-1">
                {recipe?.description || emblem.materialNote}
              </dd>
            </div>
          </dl>

          {/* Preservation Constraints */}
          {(constraints.length > 0 || emblem.preservationSummary) && (
            <div className="space-y-2.5 border-b border-[#E5E0D8] pb-5">
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#6E6A63]">
                Preservation &amp; Sovereignty Constraints
              </div>
              {constraints.length > 0 ? (
                <ul className="space-y-1.5 text-xs font-sans text-[#262523] leading-relaxed">
                  {constraints.map((rule, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono text-[10px] text-[#0D7A53] tabular-nums pt-0.5">
                        0{idx + 1}.
                      </span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="font-sans text-xs text-[#262523] leading-relaxed">
                  {emblem.preservationSummary}
                </p>
              )}
            </div>
          )}

          {/* Expandable Inspect Recipe Section */}
          <div className="border border-[#D8D3CA] bg-white">
            <button
              type="button"
              data-testid="dossier-inspect-recipe-toggle"
              aria-expanded={inspectExpanded}
              onClick={() => setInspectExpanded((prev) => !prev)}
              className="w-full px-4 py-3 flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#141413] hover:bg-[#FAF8F5] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Sliders size={12} className="text-[#0D7A53]" />
                <span>Inspect Recipe Parameters</span>
              </span>
              {inspectExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>

            {inspectExpanded && (
              <div
                data-testid="dossier-recipe-details"
                className="px-4 pb-4 pt-3 border-t border-[#E5E0D8] space-y-4 text-xs"
              >
                {cal && (
                  <div className="grid grid-cols-3 gap-3 font-mono tabular-nums">
                    <div>
                      <span className="text-[9px] uppercase tracking-wider text-[#6E6A63] block">
                        Grain
                      </span>
                      <span className="text-sm text-[#141413]">{cal.grain ?? 0}</span>
                    </div>
                    <div>
                      <span className="text-[9px] uppercase tracking-wider text-[#6E6A63] block">
                        Contrast
                      </span>
                      <span className="text-sm text-[#141413]">{cal.contrast ?? 50}</span>
                    </div>
                    <div>
                      <span className="text-[9px] uppercase tracking-wider text-[#6E6A63] block">
                        Softness
                      </span>
                      <span className="text-sm text-[#141413]">{cal.highlightSoftness ?? 50}</span>
                    </div>
                    <div>
                      <span className="text-[9px] uppercase tracking-wider text-[#6E6A63] block">
                        Glow
                      </span>
                      <span className="text-sm text-[#141413]">{cal.glow ?? 0}</span>
                    </div>
                    <div>
                      <span className="text-[9px] uppercase tracking-wider text-[#6E6A63] block">
                        Temp
                      </span>
                      <span className="text-sm text-[#141413]">{cal.temperature ?? 50}</span>
                    </div>
                    <div>
                      <span className="text-[9px] uppercase tracking-wider text-[#6E6A63] block">
                        Saturation
                      </span>
                      <span className="text-sm text-[#141413]">{cal.saturation ?? 50}</span>
                    </div>
                  </div>
                )}

                {recipe?.editInstructions && (
                  <div className="space-y-1">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#6E6A63] block">
                      Editable Art Direction
                    </span>
                    <p className="font-serif italic text-sm text-[#262523] leading-relaxed bg-[#FAF8F5] p-3 border border-[#E5E0D8]">
                      {recipe.editInstructions}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Actions Footer */}
        <div className="pt-5 border-t border-[#D8D3CA] space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              data-testid="dossier-collect-treatment-btn"
              disabled={isCollecting}
              onClick={() => void handleCollect()}
              className={`px-4 py-2.5 border font-mono text-[10px] font-semibold uppercase tracking-[0.16em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                isCollected
                  ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                  : 'border-[#0D7A53] bg-[#E6F7F0] text-[#0D7A53] hover:bg-[#0D7A53] hover:text-white'
              }`}
            >
              {isCollected ? <Check size={13} /> : <Bookmark size={13} />}
              <span>{isCollected ? 'Collected in Darkroom' : 'Collect Treatment'}</span>
            </button>

            <button
              type="button"
              data-testid="dossier-apply-studio-btn"
              onClick={() => {
                onClose();
                onApplyInStudio();
              }}
              className="px-4 py-2.5 bg-[#141413] hover:bg-black text-white font-mono text-[10px] font-semibold uppercase tracking-[0.16em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Sparkles size={13} />
              <span>Apply in Studio</span>
            </button>
          </div>

          {onOpenDarkroom && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenDarkroom();
              }}
              className="w-full px-4 py-2 border border-[#D8D3CA] bg-white hover:border-[#141413] text-[#524E48] hover:text-[#141413] font-mono text-[10px] uppercase tracking-[0.16em] transition-colors cursor-pointer"
            >
              Open Full Darkroom Cabinet
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
