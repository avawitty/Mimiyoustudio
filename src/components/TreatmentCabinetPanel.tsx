import React, { useState } from 'react';
import { TreatmentRecipe } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import {
  duplicateTreatmentRecipe,
  renameTreatmentRecipe,
  archiveTreatmentRecipe,
  normalizeTreatmentCalibration,
} from '../utils/treatmentCompiler';
import {
  Archive,
  Check,
  Copy,
  Edit3,
  History,
  Layers,
  Pencil,
  RotateCcw,
  Search,
  Star,
  Sparkles,
} from 'lucide-react';

interface TreatmentCabinetPanelProps {
  uid: string;
  recipes: TreatmentRecipe[];
  accountDefaultId: string | null;
  onApplyToBatch: (recipe: TreatmentRecipe) => void;
  onEditNewRevision: (recipe: TreatmentRecipe) => void;
  onUseInStudio?: (recipe: TreatmentRecipe) => void;
  onUpdateRecipes: (nextRecipes: TreatmentRecipe[]) => void;
  onToggleAccountDefault: (recipeId: string | null) => void;
}

export const TreatmentCabinetPanel: React.FC<TreatmentCabinetPanelProps> = ({
  uid,
  recipes,
  accountDefaultId,
  onApplyToBatch,
  onEditNewRevision,
  onUseInStudio,
  onUpdateRecipes,
  onToggleAccountDefault,
}) => {
  const { currentPalette } = useTheme();
  const [filterView, setFilterView] = useState<'active' | 'archived'>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  const visibleRecipes = recipes.filter((r) => {
    const isArchived = r.status === 'archived';
    if (filterView === 'active' && isArchived) return false;
    if (filterView === 'archived' && !isArchived) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      r.name.toLowerCase().includes(q) ||
      (r.editorialCommentary || r.description || '').toLowerCase().includes(q)
    );
  });

  const handleConfirmRename = (recipe: TreatmentRecipe) => {
    const clean = renameDraft.trim();
    if (!clean) {
      setRenamingId(null);
      return;
    }
    const renamed = renameTreatmentRecipe(recipe, clean);
    onUpdateRecipes(recipes.map((r) => (r.id === recipe.id ? renamed : r)));
    setRenamingId(null);
  };

  const handleDuplicate = (recipe: TreatmentRecipe) => {
    const copy = duplicateTreatmentRecipe(recipe, uid);
    onUpdateRecipes([copy, ...recipes]);
  };

  const handleToggleArchive = (recipe: TreatmentRecipe) => {
    const isCurrentlyArchived = recipe.status === 'archived';
    const next = archiveTreatmentRecipe(recipe, !isCurrentlyArchived);
    if (!isCurrentlyArchived && accountDefaultId === recipe.id) {
      onToggleAccountDefault(null);
    }
    onUpdateRecipes(recipes.map((r) => (r.id === recipe.id ? next : r)));
  };

  return (
    <div className="space-y-6">
      {/* Cabinet Header & Filters */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-nous-border pb-5">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#0D7A53] font-semibold">
            TREATMENT CABINET · VERSIONED PRESETS
          </span>
          <h2 className="font-serif italic text-3xl text-nous-text mt-1">
            Saved Visual Treatment Library
          </h2>
          <p className="font-serif italic text-sm text-nous-subtle">
            Each preset preserves its editorial commentary, calibrated targets, and immutable revision history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-nous-subtle" />
            <input
              type="text"
              aria-label="Search treatments"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search treatments..."
              className="pl-8 pr-3 py-2 rounded-xl bg-nous-surface border border-nous-border font-mono text-xs text-nous-text focus:outline-none focus:border-nous-text"
            />
          </div>

          <div className="inline-flex rounded-xl border border-nous-border bg-nous-surface p-1">
            <button
              type="button"
              onClick={() => setFilterView('active')}
              className={`px-3 py-1.5 rounded-lg font-mono text-[10px] uppercase tracking-wider cursor-pointer whitespace-nowrap ${
                filterView === 'active'
                  ? 'bg-nous-text text-nous-base font-semibold'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              Active ({recipes.filter((r) => r.status !== 'archived').length})
            </button>
            <button
              type="button"
              onClick={() => setFilterView('archived')}
              className={`px-3 py-1.5 rounded-lg font-mono text-[10px] uppercase tracking-wider cursor-pointer whitespace-nowrap ${
                filterView === 'archived'
                  ? 'bg-nous-text text-nous-base font-semibold'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              Archived ({recipes.filter((r) => r.status === 'archived').length})
            </button>
          </div>
        </div>
      </div>

      {/* Cards Grid */}
      {visibleRecipes.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-nous-border bg-nous-surface p-12 text-center space-y-2">
          <p className="font-serif italic text-xl text-nous-text">
            {filterView === 'archived'
              ? 'No archived treatments yet.'
              : 'No treatments match your filter.'}
          </p>
          <p className="font-mono text-[10px] uppercase tracking-widest text-nous-subtle">
            EXTRACT A REFERENCE IN TAB 01 TO POPULATE YOUR CABINET
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-6">
          {visibleRecipes.map((recipe) => {
            const cal = recipe.calibration
              ? normalizeTreatmentCalibration(recipe.calibration)
              : normalizeTreatmentCalibration(recipe.parameters);
            const isDefault = accountDefaultId === recipe.id || Boolean(recipe.isAccountDefault);
            const revCount = recipe.revisions?.length || 1;
            const isRenaming = renamingId === recipe.id;
            const showHistory = expandedHistoryId === recipe.id;
            const isArchived = recipe.status === 'archived';

            return (
              <article
                key={recipe.id}
                data-testid={`cabinet-card-${recipe.id}`}
                className="rounded-3xl border border-nous-border bg-nous-surface p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-xs"
              >
                <div className="space-y-4">
                  {/* Top Row: Thumbnail + Title + Version + Account Default */}
                  <div className="flex items-start gap-4">
                    <div className="w-20 h-20 rounded-2xl overflow-hidden border border-nous-border bg-nous-base shrink-0">
                      <img
                        src={
                          recipe.referenceThumbnailUrl ||
                          recipe.previewUrl ||
                          '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg'
                        }
                        alt={`${recipe.name} reference thumbnail`}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] tabular-nums text-nous-subtle">
                        <span className="font-semibold text-[#0D7A53]">
                          {recipe.catalogueCode || 'TN-001'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-nous-text font-semibold">
                          v{recipe.version || 1}
                        </span>
                        {recipe.mode && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="capitalize">{recipe.mode}</span>
                          </>
                        )}
                        {isDefault && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#0D7A53] font-semibold">Account Default</span>
                          </>
                        )}
                      </div>
                      {(recipe.sourceImageLabel || recipe.sourceImageId) && (
                        <div className="font-mono text-[9.5px] tabular-nums text-nous-subtle truncate">
                          Source: {recipe.sourceImageLabel || recipe.sourceImageId}
                        </div>
                      )}

                      {isRenaming ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            aria-label={`New name for ${recipe.name}`}
                            value={renameDraft}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleConfirmRename(recipe);
                              if (e.key === 'Escape') setRenamingId(null);
                            }}
                            className="flex-1 min-w-0 rounded-lg bg-nous-base border border-nous-text px-2.5 py-1 font-serif text-base text-nous-text"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => handleConfirmRename(recipe)}
                            aria-label="Confirm rename"
                            className="px-2.5 py-1 rounded-lg bg-[#0D7A53] text-white font-mono text-[10px] uppercase cursor-pointer whitespace-nowrap"
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <h3 className="font-serif italic text-2xl text-nous-text leading-tight truncate">
                          {recipe.name}
                        </h3>
                      )}

                      {/* Palette swatches */}
                      {recipe.palette && recipe.palette.length > 0 && (
                        <div className="flex items-center gap-1.5 pt-0.5">
                          {recipe.palette.slice(0, 5).map((hex, i) => (
                            <span
                              key={`${hex}_${i}`}
                              title={hex}
                              className="w-3.5 h-3.5 rounded-full border border-nous-border inline-block"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Commentary excerpt */}
                  <p className="font-serif italic text-sm text-nous-subtle leading-relaxed line-clamp-3">
                    {recipe.editorialCommentary || recipe.description}
                  </p>

                  {/* Calibration summary */}
                  <div className="grid grid-cols-3 gap-2 p-3 rounded-2xl bg-nous-base/60 border border-nous-border font-mono text-[9.5px] text-nous-subtle">
                    <div>
                      Grain: <strong className="text-nous-text">{cal.grain}</strong>
                    </div>
                    <div>
                      Contrast: <strong className="text-nous-text">{cal.contrast}</strong>
                    </div>
                    <div>
                      Bright: <strong className="text-nous-text">{cal.brightness}</strong>
                    </div>
                    <div>
                      Sat: <strong className="text-nous-text">{cal.saturation}</strong>
                    </div>
                    <div>
                      Temp: <strong className="text-nous-text">{cal.temperature}</strong>
                    </div>
                    <div>
                      Highlight: <strong className="text-nous-text">{cal.highlightSoftness}</strong>
                    </div>
                  </div>

                  {/* Revision history disclosure */}
                  <div className="border-t border-nous-border pt-2">
                    <button
                      type="button"
                      aria-expanded={showHistory}
                      onClick={() => setExpandedHistoryId(showHistory ? null : recipe.id)}
                      className="font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle hover:text-nous-text flex items-center gap-1.5 cursor-pointer"
                    >
                      <History size={12} />
                      <span>
                        Revision History ({revCount} {revCount === 1 ? 'version' : 'versions'})
                      </span>
                    </button>

                    {showHistory && (
                      <div className="mt-2 space-y-1.5 pl-3 border-l border-nous-border">
                        {(recipe.revisions && recipe.revisions.length > 0
                          ? recipe.revisions
                          : [
                              {
                                version: recipe.version || 1,
                                createdAt: recipe.updatedAt || recipe.createdAt,
                                note: 'Baseline version',
                                title: recipe.name,
                              },
                            ]
                        ).map((rev) => (
                          <div
                            key={`rev_${rev.version}`}
                            className="font-mono text-[10px] text-nous-subtle flex items-center justify-between gap-2"
                          >
                            <span>
                              <strong className="text-nous-text">v{rev.version}</strong> · {rev.note || rev.title}
                            </span>
                            <span className="text-[9px] tabular-nums">
                              {new Date(rev.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Action Bar */}
                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-nous-border">
                  {!isArchived && (
                    <button
                      type="button"
                      onClick={() => onApplyToBatch(recipe)}
                      aria-label={`Apply ${recipe.name} to Batch`}
                      className="px-3.5 py-2 rounded-xl text-white font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                      style={{ backgroundColor: currentPalette.accent }}
                    >
                      <Layers size={12} />
                      <span>Apply</span>
                    </button>
                  )}

                  {!isArchived && onUseInStudio && (
                    <button
                      type="button"
                      onClick={() => onUseInStudio(recipe)}
                      aria-label={`Use ${recipe.name} in Studio`}
                      className="px-3 py-2 rounded-xl bg-nous-text text-nous-base font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Sparkles size={12} />
                      <span>Use in Studio</span>
                    </button>
                  )}

                  {!isArchived && (
                    <button
                      type="button"
                      onClick={() => onEditNewRevision(recipe)}
                      aria-label={`Edit ${recipe.name} as new revision`}
                      className="px-3 py-2 rounded-xl border border-nous-border bg-nous-base font-mono text-[10px] uppercase tracking-wider text-nous-text hover:border-nous-text flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Edit3 size={11} />
                      <span>Edit</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDuplicate(recipe)}
                    aria-label={`Duplicate ${recipe.name}`}
                    className="px-3 py-2 rounded-xl border border-nous-border bg-nous-base font-mono text-[10px] uppercase tracking-wider text-nous-text hover:border-nous-text flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Copy size={11} />
                    <span>Duplicate</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRenamingId(recipe.id);
                      setRenameDraft(recipe.name);
                    }}
                    aria-label={`Rename ${recipe.name}`}
                    className="px-3 py-2 rounded-xl border border-nous-border bg-nous-base font-mono text-[10px] uppercase tracking-wider text-nous-text hover:border-nous-text flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Pencil size={11} />
                    <span>Rename</span>
                  </button>

                  {!isArchived && (
                    <button
                      type="button"
                      onClick={() => onToggleAccountDefault(isDefault ? null : recipe.id)}
                      aria-pressed={isDefault}
                      aria-label={
                        isDefault
                          ? `Remove ${recipe.name} as account default`
                          : `Set ${recipe.name} as account default`
                      }
                      className={`px-3 py-2 rounded-xl border font-mono text-[10px] uppercase tracking-wider flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
                        isDefault
                          ? 'bg-[#0D7A53]/15 border-[#0D7A53] text-[#0D7A53] font-semibold'
                          : 'border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      {isDefault ? <Check size={11} /> : <Star size={11} />}
                      <span>{isDefault ? 'Default' : 'Set Default'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleToggleArchive(recipe)}
                    aria-label={
                      isArchived ? `Restore ${recipe.name}` : `Archive ${recipe.name}`
                    }
                    className="px-3 py-2 rounded-xl border border-nous-border bg-nous-base font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-nous-text flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {isArchived ? <RotateCcw size={11} /> : <Archive size={11} />}
                    <span>{isArchived ? 'Restore' : 'Archive'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
