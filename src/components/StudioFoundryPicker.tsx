import React, { useEffect, useState } from 'react';
import { Check, ExternalLink, Layers, ShieldCheck, X } from 'lucide-react';
import { useUser } from '../contexts/UserContext';
import {
  hasCustomLayeredPlate,
  renderFoundryPlateDataUri,
  type FoundryMotifItem,
  type FoundryPlatePreset,
} from '../utils/foundryPlateEngine';
import {
  fetchCompleteFoundryMotifs,
  fetchCompleteFoundryPresets,
  getLocalFoundryMotifs,
  getLocalFoundryPresets,
  getStudioSessionFoundryPresetId,
  setStudioSessionFoundryPresetId,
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

interface StudioFoundryPickerProps {
  onOpenFoundryChamber?: () => void;
  onSelectPreset?: (preset: FoundryPlatePreset | null) => void;
}

export const StudioFoundryPicker: React.FC<StudioFoundryPickerProps> = ({
  onOpenFoundryChamber,
  onSelectPreset,
}) => {
  const { user, profile } = useUser();
  const uid = user?.uid || profile?.uid || 'ghost_user';

  const [presets, setPresets] = useState<FoundryPlatePreset[]>(() => getLocalFoundryPresets(uid));
  const [motifs, setMotifs] = useState<FoundryMotifItem[]>(() => getLocalFoundryMotifs(uid));
  const [sessionPresetId, setSessionPresetId] = useState<string | null>(() =>
    getStudioSessionFoundryPresetId()
  );
  const [mintEditions, setMintEditions] = useState<MimiMintPublicEditionView[]>([]);
  const [activeMint, setActiveMint] = useState<ActiveMintSelection | null>(() =>
    readStoredMintSelection()
  );
  const [rightsNote, setRightsNote] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    let active = true;
    void fetchCompleteFoundryPresets(uid).then((list) => {
      if (active) setPresets(list);
    });
    void fetchCompleteFoundryMotifs(uid).then((list) => {
      if (active) setMotifs(list);
    });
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

  return (
    <div
      data-testid="studio-foundry-picker"
      className="rounded-2xl border border-nous-border/75 bg-[#FAF8F5] dark:bg-stone-900/80 p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-nous-text">
            <Layers size={14} className="text-[#0D7A53]" />
            <span>Foundry Stand-In Plate Identity</span>
          </div>
          <p className="text-[11px] text-nous-subtle">
            Choose which grounded plate architecture styles this Studio edition before optional
            image generation.
          </p>
        </div>

        {onOpenFoundryChamber && (
          <button
            type="button"
            onClick={onOpenFoundryChamber}
            className="px-3 py-1.5 rounded-lg border border-nous-border/80 bg-white dark:bg-stone-950 text-[11px] font-medium text-nous-text hover:border-[#0D7A53] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <span>Open The Foundry</span>
            <ExternalLink size={12} />
          </button>
        )}
      </div>

      {/* Active Mimi Mint Component Selection (carried from Embed / Proscenium / Dossier) */}
      {(selectedMintEdition || mintEditions.length > 0) && (
        <div
          data-testid="studio-mint-edition-strip"
          className="border-t border-b border-nous-border/60 py-2.5 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck
              size={14}
              className={rightsNote?.ok === false ? 'text-[#8B2635] shrink-0' : 'text-[#0D7A53] shrink-0'}
            />
            <div className="min-w-0 space-y-0.5">
              <div className="text-[11px] font-medium text-nous-text truncate">
                {selectedMintEdition
                  ? `${selectedMintEdition.editionLabel} · ${selectedMintEdition.componentLabel} (${activeMint?.componentRevision})`
                  : activeMint
                  ? `Selected Mint: ${activeMint.editionId} (${activeMint.componentRevision})`
                  : 'Attach Approved Mimi Mint Component (Optional)'}
              </div>
              {rightsNote ? (
                <div
                  className={`text-[10px] font-mono ${
                    rightsNote.ok ? 'text-[#0D7A53]' : 'text-[#8B2635]'
                  }`}
                >
                  {rightsNote.ok ? 'Rights verified for Foundry export' : rightsNote.message}
                </div>
              ) : (
                <div className="text-[10px] font-mono text-nous-subtle">
                  Private portraits remain withheld · Subscription pool eligible on export
                </div>
              )}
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
                  if (chosen) {
                    writeStoredMintSelection({
                      editionId: chosen.editionId,
                      componentRevision: chosen.componentRevision,
                    });
                  } else {
                    writeStoredMintSelection(null);
                  }
                }}
                className="px-2 py-1 rounded border border-nous-border bg-white dark:bg-stone-950 text-[10px] font-mono text-nous-text"
              >
                <option value="">None attached</option>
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

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
        {presets.map((preset) => {
          const isSelected = activePreset?.id === preset.id;
          const previewUri = renderFoundryPlateDataUri(preset, {
            role: 'interior',
            title: preset.name,
            subtitle: preset.repertoire.archetype,
            plateNumber: 1,
            accountHandle: profile?.handle,
            motifCabinet: motifs,
          });
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleChoose(preset)}
              className={`rounded-xl border p-2 text-left transition-colors cursor-pointer space-y-1.5 ${
                isSelected
                  ? 'border-[#0D7A53] bg-[#0D7A53]/8'
                  : 'border-nous-border/70 bg-white dark:bg-stone-950 hover:border-nous-text/40'
              }`}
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
              <div className="text-[10px] font-mono text-nous-subtle truncate">
                {hasCustomLayeredPlate(preset)
                  ? preset.isDefault
                    ? 'Archive Default · Layers'
                    : 'Editable Layers'
                  : preset.isDefault
                  ? 'Account Default'
                  : preset.repertoire.archetype}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

