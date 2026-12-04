import React, { useState, useEffect } from 'react';
import {
  TreatmentExecutionMode,
  TreatmentRecipe,
  TreatmentStudioScope,
} from '../types';
import {
  getAccountDefaultTreatmentId,
  getLocalTreatmentRecipes,
} from '../services/localArchive';
import {
  fetchCompleteTreatmentRecipes,
  saveAccountDefaultTreatment,
} from '../services/workspaceRecords';
import {
  CANONICAL_TREATMENT_SETS,
  TreatmentSetManifest,
} from '../utils/editorialIntelligence';
import { normalizeTreatmentCalibration } from '../utils/treatmentCompiler';
import { Layers, Check, X, Sliders, Star } from 'lucide-react';

interface VisualTreatmentsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeTreatmentId?: string | null;
  activeIntensity?: number;
  executionMode?: TreatmentExecutionMode;
  onChangeExecutionMode?: (mode: TreatmentExecutionMode) => void;
  applicationScope?: TreatmentStudioScope;
  onChangeApplicationScope?: (scope: TreatmentStudioScope) => void;
  selectedPlates?: number[];
  onToggleSelectedPlate?: (plateNum: number) => void;
  onSelectTreatment: (recipe: TreatmentRecipe | null, intensity?: number) => void;
  uid?: string;
}

export const VisualTreatmentsDrawer: React.FC<VisualTreatmentsDrawerProps> = ({
  isOpen,
  onClose,
  activeTreatmentId,
  activeIntensity = 75,
  executionMode = 'generate_then_treat',
  onChangeExecutionMode,
  applicationScope = 'all_visuals',
  onChangeApplicationScope,
  selectedPlates = [1, 2, 3, 4, 5],
  onToggleSelectedPlate,
  onSelectTreatment,
  uid = 'ghost_user',
}) => {
  const [recipes, setRecipes] = useState<(TreatmentSetManifest | TreatmentRecipe)[]>([]);
  const [intensity, setIntensity] = useState<number>(activeIntensity);
  const [accountDefaultId, setAccountDefaultId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const applyList = (list: TreatmentRecipe[]) => {
      const saved = list.filter((r) => r.status !== 'archived');
      const custom = saved.filter(
        (r) => !CANONICAL_TREATMENT_SETS.some((c) => c.id === r.id)
      );
      setRecipes([...custom, ...CANONICAL_TREATMENT_SETS]);
      setAccountDefaultId(getAccountDefaultTreatmentId(uid));
    };
    applyList(getLocalTreatmentRecipes(uid));
    setIntensity(activeIntensity);
    void fetchCompleteTreatmentRecipes(uid)
      .then((hydrated) => {
        if (!cancelled) applyList(hydrated);
      })
      .catch(() => {});
    const onChanged = (e: Event) => {
      const detail = (e as CustomEvent<{ uid?: string; recipes?: TreatmentRecipe[] }>).detail;
      if (!detail?.uid || detail.uid === uid) {
        applyList(detail?.recipes || getLocalTreatmentRecipes(uid));
      }
    };
    window.addEventListener('mimi:treatments-changed', onChanged);
    return () => {
      cancelled = true;
      window.removeEventListener('mimi:treatments-changed', onChanged);
    };
  }, [isOpen, uid, activeIntensity]);

  if (!isOpen) return null;

  const handleToggleAccountDefault = (recId: string) => {
    const nextDefault = accountDefaultId === recId ? null : recId;
    setAccountDefaultId(nextDefault);
    void saveAccountDefaultTreatment(uid, nextDefault);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="treatments-drawer-title"
      className="fixed inset-0 z-50 flex items-center justify-end bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-lg h-full bg-[#FAF8F5] text-[#141414] shadow-2xl border-l border-black/10 p-6 sm:p-8 flex flex-col justify-between animate-in slide-in-from-right duration-200 overflow-hidden">
        {/* Header */}
        <div className="space-y-4 border-b border-black/10 pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#141413] text-white font-mono text-[9px] uppercase tracking-[0.2em] font-semibold">
                <Layers size={11} className="text-[#109E6C]" />
                <span>TREATMENT CABINET</span>
              </span>
              <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">
                NANO BANANA EDITORIAL LOOK
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Treatments Drawer"
              className="w-8 h-8 rounded-full border border-black/10 flex items-center justify-center text-zinc-500 hover:text-black hover:border-black/30 transition-colors cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>

          <div>
            <h2
              id="treatments-drawer-title"
              className="font-serif italic text-2xl sm:text-3xl text-[#141413]"
            >
              Reusable Visual Treatment Sets
            </h2>
            <p className="text-xs font-sans text-zinc-600 pt-0.5">
              Bind one saved treatment across your Zine plates. Precedence: Image override &gt; Plate override &gt; Zine treatment &gt; Account default.
            </p>
          </div>

          {/* Treatment Intensity Slider */}
          <div className="p-3 rounded-2xl bg-white border border-black/10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Sliders size={13} className="text-[#0D7A53]" />
              <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-zinc-700 font-semibold">
                TREATMENT INTENSITY
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <input
                id="treatment-intensity-slider"
                aria-label="Treatment Intensity"
                type="range"
                min={15}
                max={100}
                value={intensity}
                onChange={(e) => {
                  const nextVal = Number(e.target.value);
                  setIntensity(nextVal);
                  if (activeTreatmentId) {
                    const current = recipes.find((r) => r.id === activeTreatmentId);
                    if (current) {
                      onSelectTreatment(current, nextVal);
                    }
                  }
                }}
                className="w-28 accent-[#109E6C] cursor-pointer h-1.5 bg-zinc-200 rounded-lg"
              />
              <span className="font-mono text-[10px] font-bold text-[#0D7A53] tabular-nums w-8 text-right">
                {intensity}%
              </span>
            </div>
          </div>

          {/* Studio Execution Behavior & Application Scope */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="p-2.5 rounded-xl bg-white border border-black/10 space-y-1.5">
              <span className="block font-mono text-[8.5px] uppercase tracking-[0.18em] text-zinc-500 font-semibold">
                EXECUTION PIPELINE
              </span>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  data-testid="drawer-exec-generate-then-treat"
                  onClick={() => onChangeExecutionMode?.('generate_then_treat')}
                  className={`px-2 py-1 rounded-lg font-mono text-[9px] uppercase tracking-wider border cursor-pointer transition-colors ${
                    executionMode === 'generate_then_treat'
                      ? 'bg-[#141413] text-white border-[#141413] font-bold'
                      : 'bg-[#FAF8F5] text-zinc-600 border-black/10 hover:border-black/30'
                  }`}
                >
                  Gen → Treat
                </button>
                <button
                  type="button"
                  data-testid="drawer-exec-art-direction"
                  onClick={() => onChangeExecutionMode?.('art_direction')}
                  className={`px-2 py-1 rounded-lg font-mono text-[9px] uppercase tracking-wider border cursor-pointer transition-colors ${
                    executionMode === 'art_direction'
                      ? 'bg-[#141413] text-white border-[#141413] font-bold'
                      : 'bg-[#FAF8F5] text-zinc-600 border-black/10 hover:border-black/30'
                  }`}
                >
                  Art Direction
                </button>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-white border border-black/10 space-y-1.5">
              <span className="block font-mono text-[8.5px] uppercase tracking-[0.18em] text-zinc-500 font-semibold">
                ZINE SCOPE
              </span>
              <select
                aria-label="Zine Treatment Scope"
                data-testid="drawer-scope-select"
                value={applicationScope}
                onChange={(e) =>
                  onChangeApplicationScope?.(e.target.value as TreatmentStudioScope)
                }
                className="w-full px-2 py-1 rounded-lg bg-[#FAF8F5] border border-black/10 font-mono text-[9.5px] uppercase tracking-wider text-zinc-800"
              >
                <option value="all_visuals">All Zine Visuals</option>
                <option value="new_generations_only">New Generations Only</option>
                <option value="selected_plates_only">Selected Plates Only</option>
              </select>
            </div>
          </div>

          {applicationScope === 'selected_plates_only' && (
            <div className="p-2.5 rounded-xl bg-white border border-black/10 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[8.5px] uppercase tracking-wider text-zinc-600">
                TARGET PLATES:
              </span>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((pNum) => {
                  const active = selectedPlates.includes(pNum);
                  return (
                    <button
                      key={pNum}
                      type="button"
                      onClick={() => onToggleSelectedPlate?.(pNum)}
                      className={`px-2 py-0.5 rounded-md font-mono text-[9px] border cursor-pointer ${
                        active
                          ? 'bg-[#0D7A53] text-white border-[#0D7A53] font-bold'
                          : 'bg-[#FAF8F5] text-zinc-600 border-black/15'
                      }`}
                    >
                      P0{pNum}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Recipes List */}
        <div className="flex-1 overflow-y-auto py-4 space-y-3 pr-1">
          {recipes.map((rec) => {
            const isSelected = activeTreatmentId === rec.id;
            const isDefault = accountDefaultId === rec.id;
            const manifest = rec as TreatmentSetManifest;
            const cal = normalizeTreatmentCalibration(rec.calibration || rec.parameters);
            const thumbUrl = rec.referenceThumbnailUrl || rec.previewUrl;
            const cardPalette = rec.palette || manifest.palette;

            return (
              <article
                key={rec.id}
                data-testid={`treatment-card-${rec.id}`}
                className={`w-full rounded-2xl border transition-all p-3.5 space-y-2.5 ${
                  isSelected
                    ? 'bg-[#E6F7F0] border-[#109E6C] shadow-sm'
                    : 'bg-white border-black/10 hover:border-black/25'
                }`}
              >
                <div className="flex items-start gap-3">
                  {thumbUrl ? (
                    <img
                      src={thumbUrl}
                      alt={rec.name}
                      className="w-12 h-12 rounded-xl object-cover border border-black/10 shrink-0 bg-zinc-900"
                    />
                  ) : (
                    <div
                      aria-hidden="true"
                      className="w-12 h-12 rounded-xl border border-black/10 shrink-0"
                      style={{
                        background:
                          cardPalette && cardPalette.length >= 2
                            ? `linear-gradient(135deg, ${cardPalette[0]} 0%, ${cardPalette[1]} 55%, ${cardPalette[2] || cardPalette[1]} 100%)`
                            : '#1C1917',
                      }}
                    />
                  )}

                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      const nextIntensity =
                        !isSelected &&
                        typeof manifest.defaultIntensity === 'number' &&
                        intensity === 75
                          ? manifest.defaultIntensity
                          : intensity;
                      setIntensity(nextIntensity);
                      onSelectTreatment(isSelected ? null : rec, nextIntensity);
                    }}
                    className="flex-1 text-left cursor-pointer space-y-1 min-w-0"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap font-mono text-[9.5px] tabular-nums text-zinc-500">
                          <span className="text-[#0D7A53] font-semibold">
                            {rec.catalogueCode || manifest.code || 'TN-001'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>v{rec.version || 1}</span>
                          {isDefault && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#141413] font-semibold">Account Default</span>
                            </>
                          )}
                        </div>
                        <h4 className="font-serif italic text-lg text-zinc-900 leading-snug truncate">
                          {manifest.shortTitle || rec.name}
                        </h4>
                      </div>

                      <div
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-[#109E6C] border-[#109E6C] text-white'
                            : 'border-black/20 text-transparent'
                        }`}
                      >
                        <Check size={12} />
                      </div>
                    </div>

                    <p className="font-serif italic text-xs text-zinc-600 leading-relaxed line-clamp-2">
                      {rec.editorialCommentary || rec.description}
                    </p>
                  </button>
                </div>

                {/* Calibration metrics & Account Default sibling action */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/5">
                  <div className="flex flex-wrap items-center gap-2 text-[8.5px] font-mono text-zinc-500">
                    <span>Grain {cal.grain}</span>
                    <span>·</span>
                    <span>Contrast {cal.contrast}</span>
                    <span>·</span>
                    <span>Temp {cal.temperature}</span>
                    {cardPalette && cardPalette.length > 0 && (
                      <span className="inline-flex items-center gap-1 ml-1">
                        {cardPalette.slice(0, 4).map((hex) => (
                          <span
                            key={hex}
                            title={hex}
                            className="w-2.5 h-2.5 rounded-full border border-black/15 inline-block"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    data-testid={`set-default-treatment-${rec.id}`}
                    onClick={() => handleToggleAccountDefault(rec.id)}
                    className={`px-2 py-0.5 rounded-md font-mono text-[8.5px] uppercase tracking-wider flex items-center gap-1 border cursor-pointer transition-colors ${
                      isDefault
                        ? 'bg-[#141413] text-white border-[#141413]'
                        : 'bg-[#FAF8F5] text-zinc-600 border-black/15 hover:border-black/40'
                    }`}
                  >
                    <Star size={9} className={isDefault ? 'fill-current' : ''} />
                    <span>{isDefault ? 'Default' : 'Set Default'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-black/10 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onSelectTreatment(null)}
            className="font-mono text-[10px] uppercase tracking-wider text-zinc-500 hover:text-black underline cursor-pointer"
          >
            Clear Active Treatment
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 rounded-full bg-[#141413] text-white font-sans text-[10px] font-semibold uppercase tracking-[0.18em] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
