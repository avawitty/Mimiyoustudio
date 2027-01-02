import React, { useMemo, useState } from 'react';
import {
  Archive,
  BookmarkPlus,
  Check,
  Copy,
  Download,
  Edit3,
  FileJson,
  Grid,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Sliders,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { TreatmentRecipe } from '../types';
import {
  archiveTreatmentRecipe,
  computeCalibrationCssPreview,
  duplicateTreatmentRecipe,
  renameTreatmentRecipe,
} from '../utils/treatmentCompiler';
import {
  OMNI_LOOP_SAMPLE,
  saveLookToPocket,
} from '../utils/darkroomOmniLoopSample';
import {
  downloadTreatmentJson,
  downloadTreatmentPackJson,
  parseTreatmentsFromJson,
  serializeTreatmentToJson,
} from '../utils/treatmentJson';

interface TreatmentCabinetPanelProps {
  uid: string;
  recipes: TreatmentRecipe[];
  selectedRecipeId: string | null;
  accountDefaultId: string | null;
  onSelectRecipe: (recipe: TreatmentRecipe) => void;
  onEditRecipe: (recipe: TreatmentRecipe) => void;
  onEditInCreator?: (recipe: TreatmentRecipe) => void;
  onUpdateRecipes: (nextRecipes: TreatmentRecipe[]) => void;
  onSetAccountDefault: (recipeId: string | null) => void;
  onOpenBatchWithRecipe?: (recipe: TreatmentRecipe) => void;
  onUseInStudio?: (recipe: TreatmentRecipe) => void;
  onStartNewLook?: () => void;
  onOpenOmniLoopSample?: () => void;
}

export const TreatmentCabinetPanel: React.FC<TreatmentCabinetPanelProps> = ({
  uid,
  recipes,
  selectedRecipeId,
  accountDefaultId,
  onSelectRecipe,
  onEditRecipe,
  onEditInCreator,
  onUpdateRecipes,
  onSetAccountDefault,
  onOpenBatchWithRecipe,
  onUseInStudio,
  onStartNewLook,
  onOpenOmniLoopSample,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [savingPocketId, setSavingPocketId] = useState<string | null>(null);
  const [savedPocketId, setSavedPocketId] = useState<string | null>(null);
  const [copiedJsonId, setCopiedJsonId] = useState<string | null>(null);
  const [jsonModalOpen, setJsonModalOpen] = useState(false);
  const [jsonDraft, setJsonDraft] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [jsonNotice, setJsonNotice] = useState<string | null>(null);
  const jsonFileInputRef = React.useRef<HTMLInputElement | null>(null);

  const archivedCount = useMemo(
    () => recipes.filter((r) => r.status === 'archived').length,
    [recipes]
  );

  const filteredRecipes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return recipes
      .filter((r) => (showArchived ? r.status === 'archived' : r.status !== 'archived'))
      .filter((r) => {
        if (!q) return true;
        return (
          r.name.toLowerCase().includes(q) ||
          (r.description || '').toLowerCase().includes(q) ||
          (r.editorialCommentary || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
  }, [recipes, searchQuery, showArchived]);

  const handleConfirmRename = (recipe: TreatmentRecipe) => {
    const trimmed = renameDraft.trim();
    if (!trimmed) {
      setRenamingId(null);
      return;
    }
    const updated = renameTreatmentRecipe(recipe, trimmed);
    onUpdateRecipes(recipes.map((r) => (r.id === recipe.id ? updated : r)));
    setRenamingId(null);
  };

  const handleDuplicate = (recipe: TreatmentRecipe) => {
    const copy = duplicateTreatmentRecipe(recipe, uid);
    onUpdateRecipes([copy, ...recipes]);
  };

  const handleToggleArchive = (recipe: TreatmentRecipe) => {
    const nextArchived = recipe.status !== 'archived';
    const updated = archiveTreatmentRecipe(recipe, nextArchived);
    onUpdateRecipes(recipes.map((r) => (r.id === recipe.id ? updated : r)));
    if (nextArchived && accountDefaultId === recipe.id) {
      onSetAccountDefault(null);
    }
  };

  const handleDelete = (recipe: TreatmentRecipe) => {
    onUpdateRecipes(recipes.filter((r) => r.id !== recipe.id));
    if (accountDefaultId === recipe.id) {
      onSetAccountDefault(null);
    }
  };

  const handleCopyJson = async (recipe: TreatmentRecipe) => {
    try {
      await navigator.clipboard.writeText(serializeTreatmentToJson(recipe));
      setCopiedJsonId(recipe.id);
      window.setTimeout(() => {
        setCopiedJsonId((curr) => (curr === recipe.id ? null : curr));
      }, 2000);
    } catch {
      downloadTreatmentJson(recipe);
    }
  };

  const handleImportJsonText = (text: string) => {
    setJsonError(null);
    try {
      const { recipes: imported, warnings } = parseTreatmentsFromJson(text, uid);
      onUpdateRecipes([...imported, ...recipes]);
      setJsonDraft('');
      setJsonModalOpen(false);
      const summary = `Imported ${imported.length} look${imported.length === 1 ? '' : 's'} from JSON${
        warnings.length ? ` (${warnings[0]})` : ''
      }.`;
      setJsonNotice(summary);
      window.setTimeout(() => setJsonNotice((curr) => (curr === summary ? null : curr)), 3500);
    } catch (err: any) {
      setJsonError(err?.message || 'Could not parse treatment JSON.');
    }
  };

  const handleSaveLookToPocket = async (recipe: TreatmentRecipe) => {
    setSavingPocketId(recipe.id);
    try {
      await saveLookToPocket({ uid, recipe });
      setSavedPocketId(recipe.id);
      window.setTimeout(() => {
        setSavedPocketId((curr) => (curr === recipe.id ? null : curr));
      }, 2600);
    } finally {
      setSavingPocketId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-nous-border pb-4">
        <div className="space-y-1">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
            Darkroom · Look Archive
          </p>
          <h2 className="font-serif italic text-2xl sm:text-3xl text-nous-text leading-tight">
            Cabinet
          </h2>
          <p className="text-sm font-sans text-nous-subtle">
            Saved looks and reference collections. Choose by eye to reopen on Develop, run a batch, or carry into Studio.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search
              size={13}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-nous-subtle"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Find a look…"
              className="pl-9 pr-3.5 py-2 min-h-[38px] w-48 sm:w-56 rounded-xl border border-nous-border bg-nous-surface text-xs font-sans text-nous-text placeholder:text-nous-subtle/75 focus:outline-none focus:border-[#0D7A53]"
            />
          </div>

          {archivedCount > 0 && (
            <button
              type="button"
              onClick={() => setShowArchived((v) => !v)}
              className={`px-3.5 py-2 min-h-[38px] rounded-xl border text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap ${
                showArchived
                  ? 'bg-nous-text text-nous-base border-nous-text'
                  : 'bg-nous-surface border-nous-border text-nous-subtle hover:border-[#0D7A53] hover:text-nous-text'
              }`}
            >
              {showArchived ? 'Active looks' : `Archived (${archivedCount})`}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setJsonError(null);
              setJsonModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl border border-nous-border bg-nous-surface text-xs font-sans font-medium text-nous-text hover:border-[#0D7A53] cursor-pointer whitespace-nowrap"
          >
            <FileJson size={13} />
            <span>Import JSON</span>
          </button>

          {filteredRecipes.length > 0 && (
            <button
              type="button"
              onClick={() => downloadTreatmentPackJson(filteredRecipes)}
              title="Export visible looks as a single JSON pack"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl border border-nous-border bg-nous-surface text-xs font-sans font-medium text-nous-subtle hover:border-[#0D7A53] hover:text-nous-text cursor-pointer whitespace-nowrap"
            >
              <Download size={13} />
              <span>Export pack</span>
            </button>
          )}

          {onStartNewLook && (
            <button
              type="button"
              onClick={onStartNewLook}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-xl bg-nous-text text-nous-base text-xs font-sans font-medium hover:opacity-90 cursor-pointer whitespace-nowrap shadow-xs"
            >
              <Plus size={13} />
              <span>New look</span>
            </button>
          )}
        </div>
      </div>

      {jsonNotice && (
        <div className="px-4 py-2.5 rounded-xl border border-[#0D7A53]/30 bg-[#0D7A53]/8 text-xs font-sans text-[#0D7A53] dark:text-emerald-300">
          {jsonNotice}
        </div>
      )}

      {/* Saved Looks Grid */}
      {filteredRecipes.length === 0 ? (
        <div className="paper-container paper-card rounded-3xl border border-dashed border-nous-border p-10 sm:p-12 text-center space-y-3.5 shadow-sm">
          <p className="font-serif italic text-2xl text-nous-text">
            {showArchived
              ? 'No archived looks'
              : searchQuery.trim()
              ? 'No looks match that search'
              : 'Your cabinet is empty'}
          </p>
          <p className="text-sm font-sans text-nous-subtle max-w-md mx-auto leading-relaxed">
            {showArchived
              ? 'Looks you archive from your bench will stay tucked away here.'
              : 'Drop a reference photo in Develop to extract and save your first look, or explore the Omni Loop sample collection below.'}
          </p>
          {!showArchived && onStartNewLook && (
            <button
              type="button"
              onClick={onStartNewLook}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-xl bg-nous-text text-nous-base text-xs font-sans font-medium hover:opacity-90 cursor-pointer mt-1"
            >
              <Plus size={13} />
              <span>Extract a look</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredRecipes.map((recipe) => {
            const isSelected = selectedRecipeId === recipe.id;
            const isDefault = accountDefaultId === recipe.id;
            const preview = computeCalibrationCssPreview(
              recipe.calibration || recipe.parameters,
              recipe.chromaticCalibration
            );
            const swatches =
              recipe.chromaticCalibration?.swatches?.map((s) => s.hex) ||
              recipe.palette ||
              [];
            const isRenaming = renamingId === recipe.id;

            return (
              <article
                key={recipe.id}
                className={`paper-card rounded-3xl border overflow-hidden flex flex-col justify-between transition-colors shadow-sm ${
                  isSelected
                    ? 'border-[#0D7A53] ring-1 ring-[#0D7A53]/25'
                    : 'border-nous-border/80'
                }`}
              >
                {/* Graded Visual Thumbnail (choose by eye) */}
                <div>
                  <div
                    onClick={() => {
                      onSelectRecipe(recipe);
                      onEditRecipe(recipe);
                    }}
                    className="relative aspect-[4/3] bg-nous-base/80 dark:bg-black/45 overflow-hidden cursor-pointer group"
                  >
                    {recipe.referenceThumbnailUrl ? (
                      <img
                        src={recipe.referenceThumbnailUrl}
                        alt={recipe.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        style={{ filter: preview.filter }}
                      />
                    ) : (
                      <div className="w-full h-full grid grid-cols-4">
                        {(swatches.length > 0
                          ? swatches.slice(0, 4)
                          : ['#1B1918', '#56504B', '#9D958B', '#E7E2D9']
                        ).map((hex, i) => (
                          <div key={`${hex}_${i}`} style={{ backgroundColor: hex }} />
                        ))}
                      </div>
                    )}

                    {/* Subtle version & default indicator */}
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-lg bg-black/65 text-white font-mono text-[10px] tabular-nums">
                        v{recipe.version || 1}
                      </span>
                      {isDefault && (
                        <span className="px-2 py-0.5 rounded-lg bg-[#0D7A53] text-white font-mono text-[10px] uppercase tracking-[0.1em]">
                          Default
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Palette Strip */}
                  {swatches.length > 0 && (
                    <div className="flex h-2 w-full">
                      {swatches.slice(0, 6).map((hex, i) => (
                        <div
                          key={`${recipe.id}_sw_${i}`}
                          className="flex-1"
                          style={{ backgroundColor: hex }}
                          title={hex}
                        />
                      ))}
                    </div>
                  )}

                  {/* Details */}
                  <div className="p-5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      {isRenaming ? (
                        <div className="flex items-center gap-1.5 flex-1">
                          <input
                            type="text"
                            autoFocus
                            value={renameDraft}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleConfirmRename(recipe);
                              if (e.key === 'Escape') setRenamingId(null);
                            }}
                            className="flex-1 px-2.5 py-1 rounded-xl border border-[#0D7A53] bg-nous-base text-sm font-serif italic text-nous-text focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleConfirmRename(recipe)}
                            className="p-1.5 rounded-lg bg-[#0D7A53] text-white cursor-pointer"
                            aria-label="Save name"
                          >
                            <Check size={12} />
                          </button>
                        </div>
                      ) : (
                        <h3 className="font-serif italic text-xl text-nous-text leading-snug">
                          {recipe.name}
                        </h3>
                      )}

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onSetAccountDefault(isDefault ? null : recipe.id)}
                          title={isDefault ? 'Remove as default look' : 'Set as default look'}
                          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                            isDefault
                              ? 'text-[#0D7A53] dark:text-emerald-400'
                              : 'text-nous-subtle hover:text-nous-text'
                          }`}
                        >
                          <Star size={13} fill={isDefault ? 'currentColor' : 'none'} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingId(recipe.id);
                            setRenameDraft(recipe.name);
                          }}
                          title="Rename look"
                          className="p-1.5 rounded-lg text-nous-subtle hover:text-nous-text cursor-pointer"
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadTreatmentJson(recipe)}
                          title="Download look JSON"
                          className="p-1.5 rounded-lg text-nous-subtle hover:text-nous-text cursor-pointer"
                        >
                          <FileJson size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyJson(recipe)}
                          title={copiedJsonId === recipe.id ? 'JSON copied' : 'Copy look JSON'}
                          className="p-1.5 rounded-lg text-nous-subtle hover:text-nous-text cursor-pointer"
                        >
                          {copiedJsonId === recipe.id ? (
                            <Check size={13} className="text-[#0D7A53]" />
                          ) : (
                            <Copy size={13} />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicate(recipe)}
                          title="Duplicate look"
                          className="p-1.5 rounded-lg text-nous-subtle hover:text-nous-text cursor-pointer"
                        >
                          <Plus size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleArchive(recipe)}
                          title={recipe.status === 'archived' ? 'Restore look' : 'Archive look'}
                          className="p-1.5 rounded-lg text-nous-subtle hover:text-nous-text cursor-pointer"
                        >
                          {recipe.status === 'archived' ? (
                            <RotateCcw size={13} />
                          ) : (
                            <Archive size={13} />
                          )}
                        </button>
                        {recipe.status === 'archived' && (
                          <button
                            type="button"
                            onClick={() => handleDelete(recipe)}
                            title="Delete permanently"
                            className="p-1.5 rounded-lg text-rose-500/75 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>

                    {(recipe.editorialCommentary || recipe.description) && (
                      <p className="text-xs font-sans leading-relaxed text-nous-subtle line-clamp-2">
                        {recipe.editorialCommentary || recipe.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* Explicit Treatment Actions */}
                <div className="px-5 py-3.5 border-t border-nous-border/80 bg-nous-base/55 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectRecipe(recipe);
                        onEditRecipe(recipe);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[36px] rounded-xl bg-nous-text text-nous-base text-xs font-sans font-medium hover:opacity-90 cursor-pointer whitespace-nowrap"
                    >
                      <Sliders size={12} />
                      <span>Open in Develop</span>
                    </button>

                    {onOpenBatchWithRecipe && (
                      <button
                        type="button"
                        onClick={() => onOpenBatchWithRecipe(recipe)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[36px] rounded-xl border border-nous-border bg-nous-surface text-xs font-sans font-medium text-nous-text hover:border-[#0D7A53] cursor-pointer whitespace-nowrap"
                      >
                        <Grid size={12} />
                        <span>Grade a batch</span>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-sans">
                    {onEditInCreator && (
                      <button
                        type="button"
                        onClick={() => onEditInCreator(recipe)}
                        className="text-nous-text font-medium hover:text-[#0D7A53] dark:hover:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Edit in Creator
                      </button>
                    )}
                    {onUseInStudio && (
                      <button
                        type="button"
                        onClick={() => onUseInStudio(recipe)}
                        className="text-[#0D7A53] dark:text-emerald-400 font-medium hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Use look in Studio
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={savingPocketId === recipe.id}
                      onClick={() => handleSaveLookToPocket(recipe)}
                      className="inline-flex items-center gap-1 text-nous-subtle hover:text-[#0D7A53] dark:hover:text-emerald-400 hover:underline cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      {savingPocketId === recipe.id ? (
                        <Loader2 size={11} className="animate-spin" />
                      ) : savedPocketId === recipe.id ? (
                        <Check size={11} className="text-[#0D7A53]" />
                      ) : (
                        <BookmarkPlus size={11} />
                      )}
                      <span>
                        {savedPocketId === recipe.id
                          ? 'Saved look to Pocket'
                          : 'Save look to Pocket'}
                      </span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Sample Collection Sleeve: Omni Loop · First Fitting */}
      {!showArchived && (
        <section className="pt-6 border-t border-nous-border space-y-3.5">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
            Sample collection
          </p>
          <div className="paper-container paper-card rounded-3xl border border-nous-border/80 overflow-hidden grid grid-cols-1 sm:grid-cols-12 shadow-md">
            <div className="sm:col-span-4 bg-nous-panel/60 border-b sm:border-b-0 sm:border-r border-nous-border/80 flex items-center justify-center p-5">
              <img
                src={OMNI_LOOP_SAMPLE.cabinetCollectionCover.url}
                alt={OMNI_LOOP_SAMPLE.cabinetCollectionCover.caption}
                referrerPolicy="no-referrer"
                className="w-full max-h-56 object-contain"
              />
            </div>
            <div className="sm:col-span-8 p-6 sm:p-7 flex flex-col justify-between gap-5">
              <div className="space-y-2.5">
                <h3 className="font-serif italic text-2xl sm:text-3xl text-nous-text leading-tight">
                  {OMNI_LOOP_SAMPLE.collectionTitle}
                </h3>
                <p className="text-sm font-sans text-nous-subtle max-w-xl leading-relaxed">
                  {OMNI_LOOP_SAMPLE.collectionSubtitle} Includes the violet cathedral reference look and three fitting frames ready for optical or AI grading.
                </p>
                <div className="flex items-center gap-2.5 pt-2">
                  {[
                    OMNI_LOOP_SAMPLE.cathedralReference,
                    OMNI_LOOP_SAMPLE.leadGown,
                    OMNI_LOOP_SAMPLE.batchFrame2ChromeChair,
                    OMNI_LOOP_SAMPLE.batchFrame3DollPortrait,
                  ].map((item) => (
                    <div
                      key={item.url}
                      className="w-11 h-14 rounded-xl overflow-hidden border border-nous-border/80 bg-nous-base dark:bg-black/45"
                    >
                      <img
                        src={item.url}
                        alt={item.caption}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {onOpenOmniLoopSample && (
                <div>
                  <button
                    type="button"
                    onClick={onOpenOmniLoopSample}
                    className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-xl border border-nous-border bg-nous-surface text-xs font-sans font-medium text-nous-text hover:border-[#0D7A53] hover:text-[#0D7A53] dark:hover:text-emerald-400 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Try an Omni Loop sample</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Import Treatment JSON Modal */}
      {jsonModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setJsonModalOpen(false)}
        >
          <input
            ref={jsonFileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              const text = await file.text();
              setJsonDraft(text);
              handleImportJsonText(text);
            }}
          />
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-nous-border bg-nous-surface shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
                  Darkroom · Portable Recipes
                </p>
                <h3 className="font-serif italic text-2xl text-nous-text">
                  Import Treatment JSON
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setJsonModalOpen(false)}
                className="p-1.5 rounded-lg text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <p className="text-xs font-sans text-nous-subtle leading-relaxed">
              Upload a <code className="font-mono">.json</code> file or paste a single treatment recipe, a pack, or a raw calibration JSON object. Existing looks are preserved—imports always create new entries.
            </p>

            <button
              type="button"
              onClick={() => jsonFileInputRef.current?.click()}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-dashed border-nous-border bg-nous-base/60 hover:border-[#0D7A53] text-xs font-sans font-medium text-nous-text cursor-pointer"
            >
              <Upload size={13} />
              <span>Choose JSON file</span>
            </button>

            <textarea
              value={jsonDraft}
              onChange={(e) => {
                setJsonDraft(e.target.value);
                setJsonError(null);
              }}
              rows={7}
              placeholder={'{\n  "name": "Silver Gelatin Dusk",\n  "calibration": { "grain": 32, "contrast": 62, "temperature": 44 }\n}'}
              className="w-full p-3 rounded-xl border border-nous-border bg-nous-base font-mono text-[11px] text-nous-text outline-none focus:border-[#0D7A53] resize-none"
            />

            {jsonError && (
              <p className="text-xs font-sans text-rose-600">{jsonError}</p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setJsonModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-nous-border text-xs font-sans text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleImportJsonText(jsonDraft)}
                className="px-4 py-2 rounded-xl bg-nous-text text-nous-base text-xs font-sans font-medium hover:opacity-90 cursor-pointer"
              >
                Import into Cabinet
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
