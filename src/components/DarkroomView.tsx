import React, { useEffect, useMemo, useState } from 'react';
import { Archive, Grid, Plus, Sliders, Wand2 } from 'lucide-react';
import { TreatmentRecipe } from '../types';
import { useUser } from '../contexts/UserContext';
import { ChamberInterior } from './ChamberInterior';
import {
  getAccountDefaultTreatmentId,
  getLocalTreatmentRecipes,
  saveLocalTreatmentRecipe,
  saveLocalTreatmentRecipes,
} from '../services/localArchive';
import {
  fetchCompleteTreatmentRecipes,
  saveAccountDefaultTreatment,
  saveCompleteTreatmentRecipe,
  saveCompleteTreatmentRecipes,
} from '../services/workspaceRecords';
import {
  isPocketHandoffValidForOwner,
  PocketObjectHandoff,
} from '../utils/interiorContinuity';
import {
  buildOmniLoopSampleDraftRecipe,
  createOmniLoopSampleBatchSeeds,
  DarkroomSampleBatchSeed,
  getLastActiveDarkroomTreatmentId,
  OMNI_LOOP_SAMPLE,
  setLastActiveDarkroomTreatmentId,
} from '../utils/darkroomOmniLoopSample';
import {
  DarkroomDevelopBench,
  DarkroomImageSlot,
} from './DarkroomDevelopBench';
import { TreatmentCabinetPanel } from './TreatmentCabinetPanel';
import { TreatmentBatchPanel } from './TreatmentBatchPanel';
import { TreatmentExtractorPanel } from './TreatmentExtractorPanel';

type DarkroomDestination = 'create' | 'develop' | 'cabinet' | 'batch';

const SEEDED_DEFAULT_RECIPE_IDS = new Set([
  'recipe_monolith_haze',
  'recipe_vapor_monolith',
  'recipe_silver_gelatin',
  'recipe_travertine_warm',
  'recipe_litho_halftone',
]);

interface DarkroomViewProps {
  onUseTreatmentInStudio?: (recipe: TreatmentRecipe) => void;
  onShootPlateInStudio?: (recipe: TreatmentRecipe) => void;
  incomingPocketHandoff?: PocketObjectHandoff | null;
  onClearPocketHandoff?: () => void;
}

function pickInitialRecipe(
  uid: string,
  recipes: TreatmentRecipe[]
): TreatmentRecipe | null {
  const active = recipes.filter((r) => r.status !== 'archived');
  if (active.length === 0) return null;

  const lastActiveId = getLastActiveDarkroomTreatmentId(uid);
  // Never auto-default the creator/bench into built-in sample looks (e.g. Vapor Monolith)
  if (lastActiveId && !SEEDED_DEFAULT_RECIPE_IDS.has(lastActiveId)) {
    const match = active.find((r) => r.id === lastActiveId);
    if (match) return match;
  }

  return null;
}

export const DarkroomView: React.FC<DarkroomViewProps> = ({
  onUseTreatmentInStudio,
  onShootPlateInStudio,
  incomingPocketHandoff,
  onClearPocketHandoff,
}) => {
  const { user, profile } = useUser();
  const uid = user?.uid || profile?.uid || 'ghost_user';

  const initialRecipeForBoot = useMemo(() => {
    return pickInitialRecipe(uid, getLocalTreatmentRecipes(uid));
  }, [uid]);

  const [activeTab, setActiveTab] = useState<DarkroomDestination>(() =>
    initialRecipeForBoot ? 'develop' : 'create'
  );
  const [creatorEditingRecipe, setCreatorEditingRecipe] =
    useState<TreatmentRecipe | null>(null);
  const [recipes, setRecipes] = useState<TreatmentRecipe[]>(() =>
    getLocalTreatmentRecipes(uid)
  );
  const [accountDefaultId, setAccountDefaultId] = useState<string | null>(() =>
    getAccountDefaultTreatmentId(uid)
  );

  const [activeRecipeId, setActiveRecipeId] = useState<string | null>(
    () => initialRecipeForBoot?.id || null
  );
  const [unsavedDraftRecipe, setUnsavedDraftRecipe] = useState<TreatmentRecipe | null>(
    null
  );
  const [isExplicitNewLook, setIsExplicitNewLook] = useState(() => !initialRecipeForBoot);

  const [referenceImage, setReferenceImage] = useState<DarkroomImageSlot | null>(() =>
    initialRecipeForBoot?.referenceThumbnailUrl
      ? {
          url: initialRecipeForBoot.referenceThumbnailUrl,
          name: `${initialRecipeForBoot.name} reference`,
        }
      : null
  );
  const [testImage, setTestImage] = useState<DarkroomImageSlot | null>(null);
  const [sampleBatchSeeds, setSampleBatchSeeds] = useState<
    DarkroomSampleBatchSeed[] | null
  >(null);

  useEffect(() => {
    let cancelled = false;
    const localList = getLocalTreatmentRecipes(uid);
    setRecipes(localList);
    setAccountDefaultId(getAccountDefaultTreatmentId(uid));

    const initialLocal = pickInitialRecipe(uid, localList);
    if (initialLocal) {
      setActiveRecipeId(initialLocal.id);
      setUnsavedDraftRecipe(null);
      setIsExplicitNewLook(false);
      setReferenceImage(
        initialLocal.referenceThumbnailUrl
          ? {
              url: initialLocal.referenceThumbnailUrl,
              name: `${initialLocal.name} reference`,
            }
          : null
      );
    } else {
      setActiveRecipeId(null);
      setUnsavedDraftRecipe(null);
      setIsExplicitNewLook(true);
      setReferenceImage(null);
    }

    fetchCompleteTreatmentRecipes(uid)
      .then((cloudRecipes) => {
        if (cancelled || !Array.isArray(cloudRecipes)) return;
        setRecipes(cloudRecipes);
        setActiveRecipeId((prev) => {
          if (prev && cloudRecipes.some((r) => r.id === prev && r.status !== 'archived')) {
            return prev;
          }
          const nextInit = pickInitialRecipe(uid, cloudRecipes);
          return nextInit ? nextInit.id : null;
        });
      })
      .catch(() => {});

    const handleTreatmentsChanged = (event: Event) => {
      const detail = (
        event as CustomEvent<{ uid?: string; recipes?: TreatmentRecipe[] }>
      ).detail;
      if (!detail?.uid || detail.uid === uid) {
        setRecipes(detail?.recipes || getLocalTreatmentRecipes(uid));
      }
    };
    window.addEventListener('mimi:treatments-changed', handleTreatmentsChanged);

    return () => {
      cancelled = true;
      window.removeEventListener('mimi:treatments-changed', handleTreatmentsChanged);
    };
  }, [uid]);

  useEffect(() => {
    if (!incomingPocketHandoff) return;
    if (!isPocketHandoffValidForOwner(incomingPocketHandoff, uid)) return;
    if (incomingPocketHandoff.imageUrl) {
      setTestImage({
        url: incomingPocketHandoff.imageUrl,
        name: incomingPocketHandoff.title || 'Pocket Photo',
      });
      setIsExplicitNewLook(false);
      setActiveTab('develop');
    }
    onClearPocketHandoff?.();
  }, [incomingPocketHandoff, uid, onClearPocketHandoff]);

  const activeRecipe: TreatmentRecipe | null = useMemo(() => {
    if (isExplicitNewLook) return null;
    if (unsavedDraftRecipe) return unsavedDraftRecipe;
    if (activeRecipeId) {
      const found = recipes.find((r) => r.id === activeRecipeId && r.status !== 'archived');
      if (found) return found;
    }
    return null;
  }, [isExplicitNewLook, unsavedDraftRecipe, activeRecipeId, recipes]);

  const handleSelectRecipe = (recipe: TreatmentRecipe) => {
    setIsExplicitNewLook(false);
    setUnsavedDraftRecipe(null);
    setActiveRecipeId(recipe.id);
    setLastActiveDarkroomTreatmentId(uid, recipe.id);
    setReferenceImage(
      recipe.referenceThumbnailUrl
        ? {
            url: recipe.referenceThumbnailUrl,
            name: `${recipe.name} reference`,
          }
        : null
    );
  };

  const handleSaveRecipe = async (recipe: TreatmentRecipe, _isNewRevision: boolean) => {
    const normalized: TreatmentRecipe = {
      ...recipe,
      ownerId: uid,
      createdAt: recipe.createdAt || Date.now(),
      updatedAt: Date.now(),
    };
    const updatedLocal = saveLocalTreatmentRecipe(uid, normalized);
    setRecipes(updatedLocal);
    setUnsavedDraftRecipe(null);
    setIsExplicitNewLook(false);
    setActiveRecipeId(normalized.id);
    setLastActiveDarkroomTreatmentId(uid, normalized.id);
    try {
      const persisted = await saveCompleteTreatmentRecipe(uid, normalized);
      if (Array.isArray(persisted) && persisted.length > 0) {
        setRecipes(persisted);
      }
    } catch (err) {
      console.warn('[Darkroom] Cloud save failed; treatment kept locally:', err);
    }
  };

  const handleUpdateRecipes = async (nextRecipes: TreatmentRecipe[]) => {
    setRecipes(nextRecipes);
    saveLocalTreatmentRecipes(nextRecipes, uid);
    if (
      activeRecipeId &&
      !nextRecipes.some((r) => r.id === activeRecipeId && r.status !== 'archived')
    ) {
      const fallback = pickInitialRecipe(uid, nextRecipes);
      setActiveRecipeId(fallback?.id || null);
      setLastActiveDarkroomTreatmentId(uid, fallback?.id || null);
    }
    try {
      await saveCompleteTreatmentRecipes(uid, nextRecipes);
    } catch {}
  };

  const handleSetAccountDefault = async (recipeId: string | null) => {
    setAccountDefaultId(recipeId);
    try {
      await saveAccountDefaultTreatment(uid, recipeId);
    } catch {}
  };

  const handleStartNewLook = () => {
    setCreatorEditingRecipe(null);
    setIsExplicitNewLook(true);
    setUnsavedDraftRecipe(null);
    setReferenceImage(null);
    setSampleBatchSeeds(null);
    setActiveTab('create');
  };

  const handleOpenRecipeInCreator = (recipe: TreatmentRecipe) => {
    setCreatorEditingRecipe(recipe);
    setActiveRecipeId(recipe.id);
    setIsExplicitNewLook(false);
    setActiveTab('create');
  };

  const handleLoadOmniLoopSample = () => {
    const sampleRecipe = buildOmniLoopSampleDraftRecipe(uid);
    setIsExplicitNewLook(false);
    setUnsavedDraftRecipe(sampleRecipe);
    setActiveRecipeId(sampleRecipe.id);
    setReferenceImage({
      url: OMNI_LOOP_SAMPLE.cathedralReference.url,
      name: OMNI_LOOP_SAMPLE.cathedralReference.name,
    });
    setTestImage({
      url: OMNI_LOOP_SAMPLE.leadGown.url,
      name: OMNI_LOOP_SAMPLE.leadGown.name,
    });
    setSampleBatchSeeds(createOmniLoopSampleBatchSeeds());
    setActiveTab('develop');
  };

  const handleGradeBatchWithRecipe = (recipe: TreatmentRecipe) => {
    if (recipe.id.startsWith('sample_omni_loop_')) {
      setUnsavedDraftRecipe(recipe);
      setActiveRecipeId(recipe.id);
    } else {
      handleSelectRecipe(recipe);
    }
    setActiveTab('batch');
  };

  const activeSavedCount = useMemo(
    () => recipes.filter((r) => r.status !== 'archived').length,
    [recipes]
  );

  const showFirstVisitEmpty = isExplicitNewLook || !activeRecipe;

  return (
    <ChamberInterior
      chamber="darkroom"
      className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-6 lg:py-8 pb-36 space-y-6 lg:space-y-7 min-w-0 overflow-x-clip"
    >
      {/* Signature Editorial Chamber Header matching The Tailor & Studio */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-nous-border pb-5 min-w-0">
        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle tabular-nums">
            <span>The Darkroom</span>
            <span aria-hidden="true">·</span>
            <span>
              {activeRecipe
                ? `Active look: ${activeRecipe.name}`
                : activeSavedCount > 0
                ? `${activeSavedCount} saved ${activeSavedCount === 1 ? 'look' : 'looks'}`
                : 'Optical grading & looks'}
            </span>
          </div>
          <h1 className="font-serif italic text-[2.2rem] sm:text-5xl leading-[1.05] text-nous-text tracking-tight break-words [text-wrap:balance]">
            The Darkroom.
          </h1>
          <p className="font-sans text-[13px] text-nous-subtle max-w-2xl leading-relaxed break-words">
            Extract a look from one photograph, test how it holds up on another, and carry the recipe into Batch or Studio.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
          <button
            type="button"
            onClick={handleStartNewLook}
            className="flex-1 sm:flex-none justify-center min-h-[40px] px-4 py-2 rounded-full border border-nous-border bg-white dark:bg-zinc-900 hover:border-[#0D7A53] font-sans text-xs font-medium text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus size={13} aria-hidden="true" />
            <span>New treatment</span>
          </button>
        </div>
      </header>

      {/* Primary Four-Destination Bar (Create · Develop · Cabinet · Batch) */}
      <div className="flex flex-wrap items-center justify-between gap-3 min-w-0">
        <nav
          aria-label="Darkroom destinations"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 min-w-0"
        >
          {(
            [
              { id: 'create' as const, label: 'Treatments Creator', icon: Wand2 },
              { id: 'develop' as const, label: 'Develop', icon: Sliders },
              {
                id: 'cabinet' as const,
                label: 'Cabinet',
                count: activeSavedCount > 0 ? activeSavedCount : undefined,
                icon: Archive,
              },
              { id: 'batch' as const, label: 'Batch', icon: Grid },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isCurrent = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={isCurrent ? 'page' : undefined}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[38px] sm:min-h-[34px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border font-sans text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isCurrent
                    ? 'bg-nous-text text-nous-base border-nous-text'
                    : 'bg-nous-surface border-nous-border text-nous-subtle hover:border-[#0D7A53] hover:text-nous-text'
                }`}
              >
                <Icon size={12} aria-hidden="true" />
                <span>{tab.label}</span>
                {'count' in tab && tab.count !== undefined && (
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      isCurrent ? 'opacity-75' : 'text-nous-subtle'
                    }`}
                  >
                    ({tab.count})
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {activeRecipe && activeTab !== 'develop' && (
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-nous-subtle truncate max-w-[280px]">
            Carrying: <span className="text-nous-text font-medium">{activeRecipe.name}</span>
          </span>
        )}
      </div>

      {/* Destination Body */}
      <div className="min-w-0">
        {activeTab === 'create' && (
          <TreatmentExtractorPanel
            uid={uid}
            editingRecipe={creatorEditingRecipe}
            onCancelEditRevision={() => setCreatorEditingRecipe(null)}
            onSaveRecipe={(recipe, isNewRevision) => {
              void handleSaveRecipe(recipe, isNewRevision);
              setCreatorEditingRecipe(recipe);
            }}
            onSaveAndOpenBatch={(recipe) => {
              void handleSaveRecipe(recipe, Boolean(creatorEditingRecipe));
              handleGradeBatchWithRecipe(recipe);
            }}
            onUseInStudio={onUseTreatmentInStudio}
          />
        )}

        {activeTab === 'develop' && (
          <DarkroomDevelopBench
            uid={uid}
            recipes={recipes}
            activeRecipe={activeRecipe}
            showFirstVisitEmpty={showFirstVisitEmpty}
            referenceImage={referenceImage}
            testImage={testImage}
            onChangeReferenceImage={(img) => {
              setIsExplicitNewLook(false);
              setReferenceImage(img);
            }}
            onChangeTestImage={setTestImage}
            onSelectRecipe={handleSelectRecipe}
            onStartNewLook={handleStartNewLook}
            onOpenCreator={() => {
              setCreatorEditingRecipe(activeRecipe && !activeRecipe.id.startsWith('sample_omni_loop_') ? activeRecipe : null);
              setActiveTab('create');
            }}
            onLoadOmniLoopSample={handleLoadOmniLoopSample}
            onSaveRecipe={handleSaveRecipe}
            onGradeBatch={handleGradeBatchWithRecipe}
            onUseInStudio={onUseTreatmentInStudio}
            onShootPlateInStudio={onShootPlateInStudio}
          />
        )}

        {activeTab === 'cabinet' && (
          <TreatmentCabinetPanel
            uid={uid}
            recipes={recipes}
            selectedRecipeId={activeRecipe?.id || null}
            accountDefaultId={accountDefaultId}
            onSelectRecipe={handleSelectRecipe}
            onEditRecipe={(recipe) => {
              handleSelectRecipe(recipe);
              setActiveTab('develop');
            }}
            onEditInCreator={handleOpenRecipeInCreator}
            onUpdateRecipes={handleUpdateRecipes}
            onSetAccountDefault={handleSetAccountDefault}
            onOpenBatchWithRecipe={handleGradeBatchWithRecipe}
            onUseInStudio={onUseTreatmentInStudio}
            onStartNewLook={handleStartNewLook}
            onOpenOmniLoopSample={handleLoadOmniLoopSample}
          />
        )}

        {activeTab === 'batch' && (
          <TreatmentBatchPanel
            uid={uid}
            recipes={recipes}
            selectedRecipeId={activeRecipe?.id || null}
            activeTreatmentOverride={unsavedDraftRecipe}
            sampleBatchSeeds={sampleBatchSeeds}
            onSelectRecipe={handleSelectRecipe}
            onUseInStudio={onUseTreatmentInStudio}
            onOpenCabinet={() => setActiveTab('cabinet')}
          />
        )}
      </div>
    </ChamberInterior>
  );
};
