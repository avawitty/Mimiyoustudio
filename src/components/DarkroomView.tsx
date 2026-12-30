import React, { useEffect, useMemo, useState } from 'react';
import { Archive, Grid, Plus, Sliders } from 'lucide-react';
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

type DarkroomDestination = 'develop' | 'cabinet' | 'batch';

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
  if (lastActiveId) {
    const match = active.find((r) => r.id === lastActiveId);
    if (match) return match;
  }

  const sorted = [...active].sort(
    (a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0)
  );
  return sorted[0] || null;
}

export const DarkroomView: React.FC<DarkroomViewProps> = ({
  onUseTreatmentInStudio,
  onShootPlateInStudio,
  incomingPocketHandoff,
  onClearPocketHandoff,
}) => {
  const { user } = useUser();
  const uid = user?.uid || 'guest';

  const [activeTab, setActiveTab] = useState<DarkroomDestination>('develop');
  const [recipes, setRecipes] = useState<TreatmentRecipe[]>(() =>
    getLocalTreatmentRecipes(uid)
  );
  const [accountDefaultId, setAccountDefaultId] = useState<string | null>(() =>
    getAccountDefaultTreatmentId(uid)
  );

  const [activeRecipeId, setActiveRecipeId] = useState<string | null>(() => {
    const initial = pickInitialRecipe(uid, getLocalTreatmentRecipes(uid));
    return initial?.id || null;
  });
  const [unsavedDraftRecipe, setUnsavedDraftRecipe] = useState<TreatmentRecipe | null>(
    null
  );
  const [isExplicitNewLook, setIsExplicitNewLook] = useState(false);

  const [referenceImage, setReferenceImage] = useState<DarkroomImageSlot | null>(() => {
    const initial = pickInitialRecipe(uid, getLocalTreatmentRecipes(uid));
    return initial?.referenceThumbnailUrl
      ? {
          url: initial.referenceThumbnailUrl,
          name: `${initial.name} reference`,
        }
      : null;
  });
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
      if (initialLocal.referenceThumbnailUrl) {
        setReferenceImage({
          url: initialLocal.referenceThumbnailUrl,
          name: `${initialLocal.name} reference`,
        });
      }
    } else {
      setActiveRecipeId(null);
      setUnsavedDraftRecipe(null);
      setReferenceImage(null);
    }

    fetchCompleteTreatmentRecipes(uid)
      .then((cloudRecipes) => {
        if (cancelled || !Array.isArray(cloudRecipes)) return;
        setRecipes(cloudRecipes);
        if (cloudRecipes.length > 0) {
          setActiveRecipeId((prev) => {
            if (prev && cloudRecipes.some((r) => r.id === prev && r.status !== 'archived')) {
              return prev;
            }
            const nextInit = pickInitialRecipe(uid, cloudRecipes);
            if (nextInit) {
              setLastActiveDarkroomTreatmentId(uid, nextInit.id);
              if (nextInit.referenceThumbnailUrl) {
                setReferenceImage((currRef) =>
                  currRef || {
                    url: nextInit.referenceThumbnailUrl!,
                    name: `${nextInit.name} reference`,
                  }
                );
              }
              return nextInit.id;
            }
            return null;
          });
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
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
    const nextList = [recipe, ...recipes.filter((r) => r.id !== recipe.id)];
    setRecipes(nextList);
    setUnsavedDraftRecipe(null);
    setIsExplicitNewLook(false);
    setActiveRecipeId(recipe.id);
    setLastActiveDarkroomTreatmentId(uid, recipe.id);
    saveLocalTreatmentRecipe(uid, recipe);
    try {
      await saveCompleteTreatmentRecipe(uid, recipe);
    } catch {}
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
    setIsExplicitNewLook(true);
    setUnsavedDraftRecipe(null);
    setReferenceImage(null);
    setSampleBatchSeeds(null);
    setActiveTab('develop');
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

  const showFirstVisitEmpty = isExplicitNewLook || (!activeRecipe && activeSavedCount === 0);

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
            className="flex-1 sm:flex-none justify-center min-h-[40px] px-3.5 py-2 rounded-lg border border-nous-border bg-nous-surface hover:border-[#0D7A53] font-sans text-xs font-medium text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus size={13} aria-hidden="true" />
            <span>New look</span>
          </button>
        </div>
      </header>

      {/* Primary Three-Destination Bar (Develop · Cabinet · Batch) matching Tailor workflow rail */}
      <div className="flex flex-wrap items-center justify-between gap-3 min-w-0">
        <nav
          aria-label="Darkroom destinations"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 min-w-0"
        >
          {(
            [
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
