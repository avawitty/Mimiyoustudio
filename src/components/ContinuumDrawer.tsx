import React, { useState, useEffect, useMemo } from 'react';
import {
  TreatmentDerivativeRecord,
  TreatmentRecipe,
  ZineMetadata,
} from '../types';
import {
  getLocalTreatmentDerivatives,
  getLocalTreatmentRecipes,
  getLocalZines,
} from '../services/localArchive';
import { GitBranch, Check, X, BookOpen, Layers } from 'lucide-react';

interface ContinuumDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  selectedZineIds: string[];
  onToggleZine: (id: string) => void;
  uid?: string;
}

export const ContinuumDrawer: React.FC<ContinuumDrawerProps> = ({
  isOpen,
  onClose,
  selectedZineIds,
  onToggleZine,
  uid = 'ghost_user',
}) => {
  const [activeTab, setActiveTab] = useState<'issues' | 'negatives'>('issues');
  const [zines, setZines] = useState<ZineMetadata[]>([]);
  const [recipes, setRecipes] = useState<TreatmentRecipe[]>([]);
  const [derivatives, setDerivatives] = useState<TreatmentDerivativeRecord[]>([]);

  useEffect(() => {
    if (isOpen) {
      setZines(getLocalZines(uid));
      setRecipes(getLocalTreatmentRecipes(uid));
      setDerivatives(getLocalTreatmentDerivatives(uid));
    }
  }, [isOpen, uid]);

  const negativeLineageGroups = useMemo(() => {
    const grouped = new Map<
      string,
      {
        catalogueCode: string;
        title: string;
        version: number;
        sourceImageLabel: string;
        sourceThumbnailUrl?: string;
        editInstructions?: string;
        derivatives: TreatmentDerivativeRecord[];
        influencedZines: ZineMetadata[];
      }
    >();

    for (const rec of recipes) {
      const code = rec.catalogueCode || 'TN-001';
      if (!grouped.has(code)) {
        grouped.set(code, {
          catalogueCode: code,
          title: rec.name,
          version: rec.version || 1,
          sourceImageLabel: rec.sourceImageLabel || rec.sourceImageId || 'Reference Specimen',
          sourceThumbnailUrl: rec.referenceThumbnailUrl || rec.previewUrl,
          editInstructions:
            rec.editInstructions ||
            rec.machineEditSpec?.positiveInstructions ||
            rec.editorialCommentary,
          derivatives: [],
          influencedZines: [],
        });
      }
    }

    for (const deriv of derivatives) {
      const code = deriv.catalogueCode || 'TN-001';
      const existing = grouped.get(code) || {
        catalogueCode: code,
        title: deriv.treatmentName || code,
        version: deriv.treatmentVersion || 1,
        sourceImageLabel: deriv.sourceImageLabel || deriv.sourceImageId,
        sourceThumbnailUrl: deriv.sourceImageUrl,
        editInstructions: deriv.compiledEditPrompt,
        derivatives: [],
        influencedZines: [],
      };
      existing.derivatives.push(deriv);
      grouped.set(code, existing);
    }

    for (const zine of zines) {
      const code =
        zine.content.treatmentNegative?.catalogueCode ||
        zine.content.activeTreatment?.catalogueCode;
      if (!code) continue;
      const existing = grouped.get(code);
      if (existing && !existing.influencedZines.some((z) => z.id === zine.id)) {
        existing.influencedZines.push(zine);
      }
    }

    return Array.from(grouped.values()).filter(
      (g) => g.derivatives.length > 0 || g.influencedZines.length > 0
    );
  }, [recipes, derivatives, zines]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="continuum-drawer-title"
      className="fixed inset-0 z-50 flex items-center justify-end bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-lg h-full bg-[#FAF8F5] text-[#141413] shadow-2xl border-l border-black/10 p-6 sm:p-8 flex flex-col justify-between animate-in slide-in-from-right duration-200 overflow-hidden">
        {/* Header */}
        <div className="space-y-4 border-b border-black/10 pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-mono text-[10px] tabular-nums text-zinc-600">
              <GitBranch size={13} className="text-[#109E6C]" />
              <span className="font-semibold text-[#141413]">Continuum Lineage</span>
              <span aria-hidden="true">·</span>
              <span>{selectedZineIds.length} linked</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Continuum Drawer"
              className="w-9 h-9 rounded-full border border-black/10 flex items-center justify-center text-zinc-500 hover:text-black hover:border-black/30 transition-colors cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>

          <div>
            <h2
              id="continuum-drawer-title"
              className="font-serif italic text-2xl sm:text-3xl text-[#141413]"
            >
              {activeTab === 'issues'
                ? 'Companion Issue Lineage'
                : 'Treatment Negative Lineage'}
            </h2>
            <p className="text-xs font-sans text-zinc-600 pt-0.5">
              {activeTab === 'issues'
                ? 'Select previous zine issues to carry their themes, tensions, and conclusions forward.'
                : 'Compare how one saved Treatment Negative (TN-XXX) transforms distinct target images and editions without mutating its source recipe.'}
            </p>
          </div>

          {/* 2-Tab Segmented Control */}
          <div
            role="tablist"
            aria-label="Continuum views"
            className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EFECE6] border border-black/10"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'issues'}
              data-testid="continuum-tab-issues"
              onClick={() => setActiveTab('issues')}
              className={`px-3 py-2 rounded-lg font-mono text-[10px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'issues'
                  ? 'bg-white text-[#141413] font-semibold shadow-xs'
                  : 'text-zinc-600 hover:text-[#141413]'
              }`}
            >
              01. Issue Lineage
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'negatives'}
              data-testid="continuum-tab-negatives"
              onClick={() => setActiveTab('negatives')}
              className={`px-3 py-2 rounded-lg font-mono text-[10px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'negatives'
                  ? 'bg-white text-[#141413] font-semibold shadow-xs'
                  : 'text-zinc-600 hover:text-[#141413]'
              }`}
            >
              02. Treatment Negatives
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto py-5 space-y-4 pr-1">
          {activeTab === 'issues' ? (
            zines.length === 0 ? (
              <div className="p-8 text-center space-y-2 border border-dashed border-black/15 rounded-2xl bg-white/40">
                <BookOpen size={24} className="mx-auto text-zinc-400" />
                <p className="font-serif italic text-sm text-zinc-600">
                  No earlier issues in the archive. Your first issue will inaugurate the continuum.
                </p>
              </div>
            ) : (
              zines.map((zine) => {
                const isSelected = selectedZineIds.includes(zine.id);
                const tnCode =
                  zine.content.treatmentNegative?.catalogueCode ||
                  zine.content.activeTreatment?.catalogueCode;
                return (
                  <button
                    key={zine.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onToggleZine(zine.id)}
                    className={`w-full text-left p-4 rounded-2xl border cursor-pointer transition-all space-y-2.5 ${
                      isSelected
                        ? 'bg-[#E6F7F0] border-[#109E6C] shadow-sm'
                        : 'bg-white border-black/10 hover:border-black/30'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 font-mono text-[9.5px] tabular-nums text-zinc-500 flex-wrap">
                          <span>{zine.tone}</span>
                          <span aria-hidden="true">·</span>
                          <span>Rev {zine.revisionNumber || 1}</span>
                          {tnCode && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#0D7A53] font-semibold">{tnCode}</span>
                            </>
                          )}
                        </div>
                        <h4 className="font-serif italic text-lg text-zinc-900 leading-snug truncate">
                          {zine.title}
                        </h4>
                      </div>

                      <div
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-[#109E6C] border-[#109E6C] text-white'
                            : 'border-black/20 text-transparent'
                        }`}
                      >
                        <Check size={11} />
                      </div>
                    </div>

                    <p className="font-serif italic text-xs text-zinc-600 line-clamp-2">
                      “{zine.content.oracular_mirror}”
                    </p>
                  </button>
                );
              })
            )
          ) : negativeLineageGroups.length === 0 ? (
            <div className="p-8 text-center space-y-2 border border-dashed border-black/15 rounded-2xl bg-white/40">
              <Layers size={24} className="mx-auto text-zinc-400" />
              <p className="font-serif italic text-sm text-zinc-600">
                Apply a Treatment Negative in the Darkroom to compare its derivatives side by side here.
              </p>
            </div>
          ) : (
            negativeLineageGroups.map((group) => (
              <section
                key={group.catalogueCode}
                data-testid={`continuum-negative-group-${group.catalogueCode}`}
                className="p-4 rounded-2xl bg-white border border-black/10 space-y-3.5"
              >
                <div className="space-y-1 border-b border-black/10 pb-2.5">
                  <div className="font-mono text-[10px] tabular-nums text-zinc-500 flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-[#0D7A53]">{group.catalogueCode}</span>
                    <span aria-hidden="true">·</span>
                    <span>v{group.version}</span>
                    <span aria-hidden="true">·</span>
                    <span>{group.derivatives.length} derivatives</span>
                  </div>
                  <h4 className="font-serif italic text-xl text-[#141413]">
                    {group.title}
                  </h4>
                  <p className="font-mono text-[9.5px] text-zinc-500 truncate">
                    Derived from: {group.sourceImageLabel}
                  </p>
                </div>

                {/* Side-by-Side Comparison of Distinct Target Derivatives */}
                <div className="grid grid-cols-2 gap-2.5">
                  {group.derivatives.slice(0, 4).map((deriv, idx) => (
                    <div
                      key={deriv.derivativeId}
                      data-testid={`continuum-derivative-${deriv.catalogueCode}-${idx}`}
                      className="space-y-1.5"
                    >
                      <div className="aspect-square rounded-xl overflow-hidden border border-black/10 bg-zinc-100">
                        <img
                          src={deriv.outputImageUrl}
                          alt={deriv.targetImageLabel || deriv.targetImageId}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="font-mono text-[9px] tabular-nums text-zinc-600 leading-tight">
                        <span className="block font-semibold text-[#141413] truncate">
                          {deriv.targetImageLabel || deriv.targetImageId}
                        </span>
                        <span>
                          {deriv.catalogueCode} · v{deriv.treatmentVersion} · {deriv.intensity}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {group.influencedZines.length > 0 && (
                  <div className="pt-2 border-t border-black/10 font-mono text-[9.5px] text-zinc-600">
                    Editions using {group.catalogueCode}:{' '}
                    {group.influencedZines.map((z) => z.title).join(' · ')}
                  </div>
                )}
              </section>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-black/10 flex items-center justify-between">
          <span className="font-mono text-[9.5px] tabular-nums text-zinc-500">
            {activeTab === 'issues'
              ? selectedZineIds.length > 0
                ? `${selectedZineIds.length} companion issues selected`
                : 'No lineage links active'
              : `${negativeLineageGroups.length} negative series tracked`}
          </span>

          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-full bg-[#141413] text-white font-sans text-[10px] font-semibold uppercase tracking-[0.18em] cursor-pointer whitespace-nowrap shrink-0"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
