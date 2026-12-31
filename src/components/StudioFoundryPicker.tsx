import React, { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  ExternalLink,
  ImagePlus,
  Layers,
  Loader2,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useUser } from '../contexts/UserContext';
import {
  hasCustomLayeredPlate,
  renderFoundryPlateDataUri,
  type FoundryMotifItem,
  type FoundryPlatePreset,
} from '../utils/foundryPlateEngine';
import { rasterizeFoundryPresetToPngDataUrl } from '../utils/foundryPlateExport';
import {
  fetchCompleteFoundryMotifs,
  fetchCompleteFoundryPresets,
  getLocalFoundryMotifs,
  getLocalFoundryPresets,
  getLocalRecentFoundryCustomizations,
  getStudioSessionFoundryPresetId,
  removeLocalRecentFoundryCustomization,
  saveFoundryPresetForAccount,
  setStudioSessionFoundryPresetId,
  type FoundryRecentCustomization,
} from '../services/foundryStore';
import type { MimiMintPublicEditionView } from '../types/mimiMint';
import {
  fetchPublicMintEditions,
  recheckMintRightsApi,
} from '../services/mimiMintClient';

export interface ActiveMintSelection {
  editionId: string;
  componentRevision: string;
}

export interface PulledFoundryPngPayload {
  preset: FoundryPlatePreset;
  pngDataUrl: string;
  fileName: string;
  width: number;
  height: number;
  customizationSummary: string;
}

const MINT_SELECTION_STORAGE_KEY = 'mimi_active_mint_selection';

function readStoredMintSelection(): ActiveMintSelection | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(MINT_SELECTION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveMintSelection>;
    if (parsed?.editionId && parsed?.componentRevision) {
      return {
        editionId: String(parsed.editionId),
        componentRevision: String(parsed.componentRevision),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredMintSelection(next: ActiveMintSelection | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (next) {
      window.sessionStorage.setItem(MINT_SELECTION_STORAGE_KEY, JSON.stringify(next));
    } else {
      window.sessionStorage.removeItem(MINT_SELECTION_STORAGE_KEY);
    }
    window.dispatchEvent(new CustomEvent('mimi:mint-edition-selected', { detail: next }));
  } catch {
    // Ignore storage errors
  }
}

function summarizeFoundryCustomizations(preset: FoundryPlatePreset): string {
  const bits: string[] = [];
  if (preset.repertoire?.archetype) bits.push(preset.repertoire.archetype.replace(/_/g, ' '));
  if (hasCustomLayeredPlate(preset)) bits.push('layered artwork');
  if (preset.surface?.activeMotifIds?.length) {
    bits.push(`${preset.surface.activeMotifIds.length} motif${preset.surface.activeMotifIds.length === 1 ? '' : 's'}`);
  }
  if (preset.imprint?.primaryLogoUrl || preset.imprint?.houseName) {
    bits.push(preset.imprint.houseName || 'custom imprint');
  }
  if (preset.surface?.syncedChromaticThemeName) {
    bits.push(preset.surface.syncedChromaticThemeName);
  }
  return bits.join(' · ') || 'default plate';
}

interface StudioFoundryPickerProps {
  onOpenFoundryChamber?: () => void;
  onSelectPreset?: (preset: FoundryPlatePreset | null) => void;
  onAttachPlatePng?: (payload: PulledFoundryPngPayload) => void;
  editionTitleHint?: string;
}

export const StudioFoundryPicker: React.FC<StudioFoundryPickerProps> = ({
  onOpenFoundryChamber,
  onSelectPreset,
  onAttachPlatePng,
  editionTitleHint,
}) => {
  const { user, profile } = useUser();
  const uid = user?.uid || profile?.uid || 'ghost_user';

  const [presets, setPresets] = useState<FoundryPlatePreset[]>(() => getLocalFoundryPresets(uid));
  const [motifs, setMotifs] = useState<FoundryMotifItem[]>(() => getLocalFoundryMotifs(uid));
  const [recents, setRecents] = useState<FoundryRecentCustomization[]>(() =>
    getLocalRecentFoundryCustomizations(uid)
  );
  const [sessionPresetId, setSessionPresetId] = useState<string | null>(() =>
    getStudioSessionFoundryPresetId()
  );
  const [mintEditions, setMintEditions] = useState<MimiMintPublicEditionView[]>([]);
  const [activeMint, setActiveMint] = useState<ActiveMintSelection | null>(() =>
    readStoredMintSelection()
  );
  const [rightsNote, setRightsNote] = useState<{ ok: boolean; message: string } | null>(null);
  const [pullingId, setPullingId] = useState<string | null>(null);
  const [pullNotice, setPullNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchCompleteFoundryPresets(uid).then((list) => {
      if (active) setPresets(list);
    });
    void fetchCompleteFoundryMotifs(uid).then((list) => {
      if (active) setMotifs(list);
    });
    setRecents(getLocalRecentFoundryCustomizations(uid));
    void fetchPublicMintEditions()
      .then((rows) => {
        if (active) setMintEditions(rows);
      })
      .catch(() => {
        if (active) setMintEditions([]);
      });
    const onUpdated = () => {
      setPresets(getLocalFoundryPresets(uid));
      setMotifs(getLocalFoundryMotifs(uid));
      setRecents(getLocalRecentFoundryCustomizations(uid));
      setSessionPresetId(getStudioSessionFoundryPresetId());
    };
    const onMintSelected = () => {
      setActiveMint(readStoredMintSelection());
    };
    window.addEventListener('mimi:foundry-updated', onUpdated);
    window.addEventListener('mimi:foundry-session-changed', onUpdated);
    window.addEventListener('mimi:mint-edition-selected', onMintSelected);
    return () => {
      active = false;
      window.removeEventListener('mimi:foundry-updated', onUpdated);
      window.removeEventListener('mimi:foundry-session-changed', onUpdated);
      window.removeEventListener('mimi:mint-edition-selected', onMintSelected);
    };
  }, [uid]);

  useEffect(() => {
    if (!activeMint) {
      setRightsNote(null);
      return;
    }
    let active = true;
    void recheckMintRightsApi(
      {
        editionId: activeMint.editionId,
        componentRevision: activeMint.componentRevision,
        requestedScope: 'subscriberComposition',
        provider: 'mimi-foundry-renderer',
      },
      uid
    ).then((res) => {
      if (!active) return;
      setRightsNote({ ok: res.allowed, message: res.reason });
    });
    return () => {
      active = false;
    };
  }, [activeMint, uid]);

  const activePreset =
    (sessionPresetId ? presets.find((p) => p.id === sessionPresetId) : undefined) ||
    presets.find((p) => p.isDefault) ||
    presets[0];

  const selectedMintEdition = activeMint
    ? mintEditions.find(
        (ed) => ed.editionId === activeMint.editionId || ed.slug === activeMint.editionId
      ) || null
    : null;

  const handleChoose = (preset: FoundryPlatePreset) => {
    const nextId = preset.isDefault ? null : preset.id;
    setSessionPresetId(nextId);
    setStudioSessionFoundryPresetId(nextId);
    onSelectPreset?.(preset);
  };

  const handlePullPlatePng = async (
    preset: FoundryPlatePreset,
    itemKey: string,
    opts?: { activateAsSessionPreset?: boolean }
  ) => {
    setPullingId(itemKey);
    setPullNotice(null);
    try {
      let targetPreset = preset;
      if (opts?.activateAsSessionPreset && !presets.some((p) => p.id === preset.id)) {
        const revived = {
          ...preset,
          id: `foundry_recent_${Date.now().toString(36)}`,
          isDefault: false,
        };
        const updated = await saveFoundryPresetForAccount(uid, revived);
        setPresets(updated);
        targetPreset = updated.find((p) => p.id === revived.id) || revived;
      }

      handleChoose(targetPreset);

      const { dataUrl, width, height } = await rasterizeFoundryPresetToPngDataUrl(
        targetPreset,
        {
          role: 'interior',
          title: editionTitleHint?.trim() || targetPreset.name,
          subtitle: targetPreset.repertoire.archetype.replace(/_/g, ' '),
          plateNumber: 1,
          accountHandle: profile?.handle,
          authorName: profile?.displayName || (profile?.handle ? `@${profile.handle}` : undefined),
          motifCabinet: motifs,
        },
        2
      );
      const slug = targetPreset.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'foundry-plate';

      onAttachPlatePng?.({
        preset: targetPreset,
        pngDataUrl: dataUrl,
        fileName: `${slug}.png`,
        width,
        height,
        customizationSummary: summarizeFoundryCustomizations(targetPreset),
      });

      setPullNotice(`Pulled "${targetPreset.name}" PNG (${width}×${height}) with all customizations into Studio.`);
      window.setTimeout(() => setPullNotice(null), 3500);
    } catch {
      setPullNotice('Could not rasterize Foundry plate PNG.');
    } finally {
      setPullingId(null);
    }
  };

  return (
    <div
      data-testid="studio-foundry-picker"
      className="rounded-2xl border border-nous-border/75 bg-[#FAF8F5] dark:bg-stone-900/80 p-4 space-y-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-nous-text">
            <Layers size={14} className="text-[#0D7A53]" />
            <span>Foundry Plates</span>
          </div>
          <p className="text-[11px] text-nous-subtle">
            Select a plate identity or pull a PNG render with all customizations directly into Studio.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activePreset && onAttachPlatePng && (
            <button
              type="button"
              data-testid="studio-foundry-pull-active-png-btn"
              disabled={pullingId !== null}
              onClick={() => void handlePullPlatePng(activePreset, `active_${activePreset.id}`)}
              className="px-3 py-1.5 rounded-lg bg-[#0D7A53] hover:bg-[#0A6343] text-white text-[11px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              {pullingId === `active_${activePreset.id}` ? (
                <Loader2 size={12} className="animate-spin" />
              ) : (
                <ImagePlus size={12} />
              )}
              <span>{activePreset.isDefault ? 'Pull Default PNG' : 'Pull Active PNG'}</span>
            </button>
          )}
          {onOpenFoundryChamber && (
            <button
              type="button"
              onClick={onOpenFoundryChamber}
              className="px-3 py-1.5 rounded-lg border border-nous-border/80 bg-white dark:bg-stone-950 text-[11px] font-medium text-nous-text hover:border-[#0D7A53] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <span>Open Foundry</span>
              <ExternalLink size={12} />
            </button>
          )}
        </div>
      </div>

      {pullNotice && (
        <p className="text-[11px] font-medium text-[#0D7A53] dark:text-emerald-400">
          {pullNotice}
        </p>
      )}

      {/* Active Mimi Mint Component Selection */}
      {(selectedMintEdition || mintEditions.length > 0) && (
        <div
          data-testid="studio-mint-edition-strip"
          className="border-t border-b border-nous-border/60 py-2 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck
              size={13}
              className={rightsNote?.ok === false ? 'text-[#8B2635] shrink-0' : 'text-[#0D7A53] shrink-0'}
            />
            <div className="min-w-0 text-[11px] text-nous-text truncate">
              {selectedMintEdition
                ? `${selectedMintEdition.editionLabel} (${activeMint?.componentRevision})`
                : activeMint
                ? `Mint: ${activeMint.editionId}`
                : 'Attach Approved Mimi Mint (Optional)'}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {mintEditions.length > 0 && (
              <select
                aria-label="Select approved Mimi Mint edition"
                data-testid="studio-mint-edition-select"
                value={selectedMintEdition?.editionId || activeMint?.editionId || ''}
                onChange={(e) => {
                  const chosen = mintEditions.find((m) => m.editionId === e.target.value);
                  writeStoredMintSelection(
                    chosen
                      ? { editionId: chosen.editionId, componentRevision: chosen.componentRevision }
                      : null
                  );
                }}
                className="px-2 py-1 rounded border border-nous-border bg-white dark:bg-stone-950 text-[10px] font-mono text-nous-text"
              >
                <option value="">None</option>
                {mintEditions.map((m) => (
                  <option key={m.editionId} value={m.editionId}>
                    {m.editionLabel} ({m.componentRevision})
                  </option>
                ))}
              </select>
            )}
            {activeMint && (
              <button
                type="button"
                aria-label="Clear selected Mimi Mint edition"
                onClick={() => writeStoredMintSelection(null)}
                className="p-1 text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                <X size={12} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Default & Saved Foundry Plates */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
        {presets.map((preset) => {
          const isSelected = activePreset?.id === preset.id;
          const previewUri = renderFoundryPlateDataUri(preset, {
            role: 'interior',
            title: editionTitleHint?.trim() || preset.name,
            subtitle: preset.repertoire.archetype,
            plateNumber: 1,
            accountHandle: profile?.handle,
            authorName: profile?.displayName || undefined,
            motifCabinet: motifs,
          });
          const isPullingThis = pullingId === preset.id;
          return (
            <div
              key={preset.id}
              className={`rounded-xl border p-2 text-left transition-colors flex flex-col gap-1.5 ${
                isSelected
                  ? 'border-[#0D7A53] bg-[#0D7A53]/8'
                  : 'border-nous-border/70 bg-white dark:bg-stone-950 hover:border-nous-text/40'
              }`}
            >
              <button
                type="button"
                onClick={() => handleChoose(preset)}
                className="text-left space-y-1.5 cursor-pointer flex-1"
              >
                <img
                  src={previewUri}
                  alt={`${preset.name} Foundry plate preview`}
                  referrerPolicy="no-referrer"
                  className="w-full aspect-[4/5] object-contain rounded-md border border-nous-border/40"
                />
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-medium text-nous-text truncate">
                    {preset.name}
                  </span>
                  {isSelected && <Check size={12} className="text-[#0D7A53] shrink-0" />}
                </div>
                <div className="text-[9.5px] font-mono text-nous-subtle truncate">
                  {preset.isDefault ? 'Default · ' : ''}
                  {summarizeFoundryCustomizations(preset)}
                </div>
              </button>

              {onAttachPlatePng && (
                <button
                  type="button"
                  disabled={pullingId !== null}
                  onClick={() => void handlePullPlatePng(preset, preset.id)}
                  className="w-full py-1 px-2 rounded-md border border-nous-border/80 bg-nous-base hover:border-[#0D7A53] text-[10px] font-medium text-nous-text inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  {isPullingThis ? (
                    <Loader2 size={10} className="animate-spin" />
                  ) : (
                    <ImagePlus size={10} />
                  )}
                  <span>Pull PNG</span>
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Recent Foundry Customizations */}
      {recents.length > 0 && (
        <div
          data-testid="studio-foundry-recents"
          className="pt-3 border-t border-nous-border/60 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle">
              <Clock size={11} />
              <span>Recent Customizations ({recents.length})</span>
            </span>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1">
            {recents.map((item) => {
              const thumbUri = renderFoundryPlateDataUri(item.preset, {
                role: 'interior',
                title: item.name,
                subtitle: item.preset.repertoire.archetype,
                plateNumber: 1,
                accountHandle: profile?.handle,
                motifCabinet: motifs,
              });
              const isPullingThis = pullingId === item.id;
              return (
                <div
                  key={item.id}
                  className="w-[122px] shrink-0 rounded-xl border border-nous-border/75 bg-white dark:bg-stone-950 p-1.5 space-y-1.5"
                >
                  <img
                    src={thumbUri}
                    alt={`${item.name} recent customization`}
                    className="w-full aspect-[4/5] object-contain rounded border border-nous-border/40"
                  />
                  <div className="min-w-0 leading-tight">
                    <span className="block text-[10.5px] font-medium text-nous-text truncate">
                      {item.name}
                    </span>
                    <span className="block font-mono text-[8.5px] text-nous-subtle truncate">
                      {summarizeFoundryCustomizations(item.preset)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    {onAttachPlatePng && (
                      <button
                        type="button"
                        disabled={pullingId !== null}
                        onClick={() =>
                          void handlePullPlatePng(item.preset, item.id, {
                            activateAsSessionPreset: true,
                          })
                        }
                        className="flex-1 py-1 rounded border border-nous-border bg-nous-base hover:border-[#0D7A53] text-[9.5px] font-medium text-nous-text inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        {isPullingThis ? (
                          <Loader2 size={9} className="animate-spin" />
                        ) : (
                          <ImagePlus size={9} />
                        )}
                        <span>PNG</span>
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label={`Remove recent customization ${item.name}`}
                      onClick={() => {
                        setRecents(removeLocalRecentFoundryCustomization(item.id, uid));
                      }}
                      className="p-1 rounded border border-nous-border/60 text-nous-subtle hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 size={9} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
