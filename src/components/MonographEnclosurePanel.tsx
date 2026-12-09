import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  GitFork,
  Layers,
  Lock,
  ShieldCheck,
  Sliders,
  Sparkles,
} from 'lucide-react';
import type {
  EditorialEmblemSpec,
  MonographEnclosureManifest,
  TreatmentRecipe,
} from '../types';
import { resolveReaderFourActions } from '../utils/monographEnclosure';
import {
  resolveEnclosureGovernance,
  SPONSORSHIP_STATUS_LABELS,
} from '../utils/brandEnclosureGovernance';
import { EditorialEmblemMark } from './TreatmentEmblemSystem';
import { BrandHouseGovernancePanel } from './BrandHouseGovernancePanel';

interface MonographEnclosurePanelProps {
  enclosure: MonographEnclosureManifest;
  emblem?: EditorialEmblemSpec;
  recipes?: TreatmentRecipe[];
  isSavedToPocket: boolean;
  isInstrumentsAcquired: boolean;
  onCollectEdition: () => void | Promise<void>;
  onAcquireInstruments: () => void | Promise<void>;
  onReinterpret: () => void;
  onForkEdition: () => void;
  onInspectTreatment?: () => void;
  onJumpToCasting?: () => void;
  onOpenFoundry?: () => void;
}

const FOUNDRY_PRESET_LABELS: Record<string, string> = {
  foundry_bifocal_ivory: 'Bifocal Ivory Editorial (#FAF8F5)',
  foundry_bifocal_obsidian: 'Bifocal Obsidian Dossier (#0F1011 · #B79CED)',
};

export const MonographEnclosurePanel: React.FC<MonographEnclosurePanelProps> = ({
  enclosure,
  emblem,
  recipes = [],
  isSavedToPocket,
  isInstrumentsAcquired,
  onCollectEdition,
  onAcquireInstruments,
  onReinterpret,
  onForkEdition,
  onInspectTreatment,
  onJumpToCasting,
  onOpenFoundry,
}) => {
  const [isAcquiring, setIsAcquiring] = useState(false);
  const [isGovernanceOpen, setIsGovernanceOpen] = useState(false);

  const resolvedGovernance = useMemo(
    () =>
      resolveEnclosureGovernance({
        explicitGovernance: enclosure.brandGovernance,
        enclosure,
      }),
    [enclosure]
  );

  const actions = resolveReaderFourActions({
    enclosure,
    isSavedToPocket,
    isInstrumentsAcquired,
  });

  const handleAcquire = async () => {
    setIsAcquiring(true);
    try {
      await onAcquireInstruments();
    } finally {
      setIsAcquiring(false);
    }
  };

  const permissionItems = [
    { num: '01', label: 'Viewable', active: enclosure.permissions.viewable },
    { num: '02', label: 'Collectible', active: enclosure.permissions.collectible },
    { num: '03', label: 'Composable', active: enclosure.permissions.composable },
    { num: '04', label: 'Forkable', active: enclosure.permissions.forkable },
  ];

  const foundryLabels = (enclosure.foundryPresetIds || []).map(
    (id) => FOUNDRY_PRESET_LABELS[id] || id
  );

  return (
    <section
      id="monograph-enclosure-manifest"
      data-testid="monograph-enclosure-panel"
      aria-labelledby="monograph-enclosure-heading"
      className="no-print border border-[#D8D3CA] bg-white px-6 sm:px-8 py-7 sm:py-8 space-y-6"
    >
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E5E0D8] pb-5">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[10px] uppercase tracking-[0.2em] text-[#6E6A63] tabular-nums">
            <span className="text-[#0D7A53] font-semibold">
              Monograph Enclosure · V{enclosure.version}
            </span>
            <span aria-hidden="true">·</span>
            <span>{enclosure.imprintName}</span>
          </div>
          <h3
            id="monograph-enclosure-heading"
            className="font-serif italic text-2xl sm:text-3xl text-[#141413] leading-tight"
          >
            {enclosure.title}
          </h3>
          <p className="font-mono text-[10px] text-[#6E6A63] break-all">
            {enclosure.urn}
          </p>
        </div>

        {/* Unboxed Four-Tier Rights Strip */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] uppercase tracking-[0.16em] tabular-nums shrink-0">
          {permissionItems.map((perm, idx) => (
            <React.Fragment key={perm.label}>
              {idx > 0 && (
                <span aria-hidden="true" className="text-[#D8D3CA]">
                  ·
                </span>
              )}
              <span
                className={
                  perm.active ? 'text-[#141413] font-semibold' : 'text-[#9B958C]'
                }
              >
                {perm.num} {perm.label}
                {!perm.active ? ' (Locked)' : ''}
              </span>
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Three-Column Enclosure Inventory (Hairline Divided, Unboxed) */}
      <div className="grid md:grid-cols-3 gap-6 border-b border-[#E5E0D8] pb-6 text-left">
        {/* Column 1: Darkroom Treatments */}
        <div className="space-y-2.5">
          <div className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E6A63]">
            01 · Darkroom Treatments ({enclosure.treatmentRecipeIds.length})
          </div>
          {recipes.length > 0 ? (
            <ul className="space-y-2">
              {recipes.map((recipe) => {
                const matchesEmblem = emblem && emblem.recipeId === recipe.id;
                return (
                  <li
                    key={recipe.id}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {matchesEmblem && (
                        <EditorialEmblemMark
                          symbolKind={emblem.symbolKind}
                          symbolKey={emblem.symbolKey}
                          brandAssetUrl={emblem.brandAssetUrl}
                          accentHex={emblem.accentHex}
                          size={22}
                          label={`${recipe.name} emblem`}
                        />
                      )}
                      <div className="min-w-0">
                        <div className="font-serif italic text-base text-[#141413] truncate">
                          {recipe.name}
                        </div>
                        <div className="font-mono text-[9.5px] text-[#6E6A63] tabular-nums">
                          {recipe.catalogueCode} · V{recipe.version}
                        </div>
                      </div>
                    </div>
                    {matchesEmblem && onInspectTreatment && (
                      <button
                        type="button"
                        onClick={onInspectTreatment}
                        className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#0D7A53] hover:text-[#141413] cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Dossier →
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="font-sans text-xs text-[#6E6A63]">
              {enclosure.treatmentRecipeIds.length > 0
                ? enclosure.treatmentRecipeIds.join(', ')
                : 'No optical recipes attached.'}
            </p>
          )}
        </div>

        {/* Column 2: Wardrobe & Casting Scenes */}
        <div className="space-y-2.5 md:border-l md:border-[#E5E0D8] md:pl-6">
          <div className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E6A63]">
            02 · Wardrobe &amp; Casting ({(enclosure.castingSceneIds || []).length})
          </div>
          {(enclosure.wardrobeCues || []).length > 0 ? (
            <ul className="space-y-1.5">
              {(enclosure.wardrobeCues || []).map((cue) => (
                <li key={cue.id} className="text-xs leading-relaxed">
                  <span className="font-medium text-[#141413] block">{cue.label}</span>
                  {cue.materialNote && (
                    <span className="text-[#6E6A63]">{cue.materialNote}</span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="font-sans text-xs text-[#6E6A63]">
              Standard editorial subject styling.
            </p>
          )}
          {(enclosure.castingSceneIds || []).length > 0 && onJumpToCasting && (
            <button
              type="button"
              onClick={onJumpToCasting}
              className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#0D7A53] hover:text-[#141413] font-semibold cursor-pointer inline-flex items-center gap-1 pt-0.5"
            >
              <span>Inspect Casting Plate →</span>
            </button>
          )}
        </div>

        {/* Column 3: Foundry Grammar & Semiotics */}
        <div className="space-y-2.5 md:border-l md:border-[#E5E0D8] md:pl-6">
          <div className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E6A63]">
            03 · Foundry &amp; Semiotics
          </div>
          {foundryLabels.length > 0 ? (
            <ul className="space-y-1 font-sans text-xs text-[#141413]">
              {foundryLabels.map((lbl) => (
                <li key={lbl} className="flex items-center gap-1.5">
                  <Layers size={11} className="text-[#6E6A63] shrink-0" />
                  <span>{lbl}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="font-sans text-xs text-[#6E6A63]">Default monograph plate grammar.</p>
          )}
          <div className="font-mono text-[10px] text-[#6E6A63] tabular-nums pt-0.5">
            {String(enclosure.semioticTouchpointCount || 0).padStart(2, '0')} Semiotic slips bound
          </div>
          {foundryLabels.length > 0 && onOpenFoundry && (
            <button
              type="button"
              onClick={onOpenFoundry}
              className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#0D7A53] hover:text-[#141413] font-semibold cursor-pointer inline-flex items-center gap-1"
            >
              <span>Open in Foundry →</span>
            </button>
          )}
        </div>
      </div>

      {/* Distinct Four-Action Vocabulary Bar */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E6A63]">
          <span>Four Sovereign Reader Actions</span>
          <span>Original house edition is never mutated</span>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {actions.map((action) => {
            const isCollect = action.kind === 'collect';
            const isAcquire = action.kind === 'acquire_instruments';
            const isReinterpret = action.kind === 'reinterpret';
            const isFork = action.kind === 'fork_edition';

            const handleClick = () => {
              if (!action.enabled) return;
              if (isCollect) onCollectEdition();
              else if (isAcquire) handleAcquire();
              else if (isReinterpret) onReinterpret();
              else if (isFork) onForkEdition();
            };

            const buttonLabel =
              isAcquire && isAcquiring
                ? 'Acquiring…'
                : action.isCompleted && action.completedLabel
                ? action.completedLabel
                : action.label;

            const icon = isCollect ? (
              action.isCompleted ? <Check size={12} /> : <Bookmark size={12} />
            ) : isAcquire ? (
              action.isCompleted ? <Check size={12} /> : <Download size={12} />
            ) : isReinterpret ? (
              <Sparkles size={12} />
            ) : action.enabled ? (
              <GitFork size={12} />
            ) : (
              <Lock size={12} />
            );

            const btnStyle = !action.enabled
              ? 'border border-[#E5E0D8] bg-[#FAF8F5] text-[#9B958C] cursor-not-allowed'
              : action.isCompleted
              ? 'border border-[#0D7A53] bg-[#0D7A53] text-white cursor-pointer'
              : isReinterpret
              ? 'bg-[#109E6C] hover:bg-[#0D7A53] text-white cursor-pointer'
              : isAcquire
              ? 'bg-[#141413] hover:bg-black text-white cursor-pointer'
              : 'border border-[#D8D3CA] bg-white hover:border-[#141413] text-[#141413] cursor-pointer';

            return (
              <div
                key={action.kind}
                className="flex flex-col justify-between gap-2.5 border border-[#E5E0D8] bg-[#FAF8F5]/60 p-3.5"
              >
                <div className="space-y-1">
                  <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#6E6A63] flex items-center gap-1.5">
                    <Sliders size={10} className="text-[#0D7A53]" />
                    <span>
                      {isCollect
                        ? '01 · Collect'
                        : isAcquire
                        ? '02 · Instruments'
                        : isReinterpret
                        ? '03 · Reinterpret'
                        : '04 · Structural Fork'}
                    </span>
                  </div>
                  <p className="font-sans text-[11.5px] text-[#524E48] leading-snug">
                    {action.enabled ? action.summary : action.disabledReason || action.summary}
                  </p>
                </div>

                <button
                  type="button"
                  data-testid={`enclosure-action-${action.kind}`}
                  disabled={!action.enabled || (isAcquire && isAcquiring)}
                  onClick={handleClick}
                  className={`w-full px-3 py-2 font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${btnStyle}`}
                >
                  {icon}
                  <span>{buttonLabel}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Expandable Brand House Governance & Asset Permission Matrix */}
      {isGovernanceOpen && (
        <BrandHouseGovernancePanel governance={resolvedGovernance} compact />
      )}

      {/* Immutable Attribution & Governance Toggle Line */}
      <div className="pt-3 border-t border-[#E5E0D8] flex flex-wrap items-center justify-between gap-3 font-mono text-[10px] text-[#6E6A63] leading-relaxed">
        <span>{enclosure.attributionNote}</span>
        <button
          type="button"
          data-testid="enclosure-governance-toggle-btn"
          onClick={() => setIsGovernanceOpen((prev) => !prev)}
          aria-expanded={isGovernanceOpen}
          className="inline-flex items-center gap-1.5 text-[#141413] hover:text-[#0D7A53] font-semibold tracking-[0.1em] cursor-pointer whitespace-nowrap shrink-0"
        >
          <ShieldCheck size={12} className="text-[#0D7A53]" aria-hidden="true" />
          <span>
            {isGovernanceOpen
              ? 'Hide Rights & Disclosure Matrix'
              : `${SPONSORSHIP_STATUS_LABELS[resolvedGovernance.sponsorshipStatus]} · Rights Matrix`}
          </span>
          {isGovernanceOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        </button>
      </div>
    </section>
  );
};
