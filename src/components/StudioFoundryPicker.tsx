import React, { useEffect, useState } from 'react';
import { Check, ExternalLink, Layers } from 'lucide-react';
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

  useEffect(() => {
    let active = true;
    void fetchCompleteFoundryPresets(uid).then((list) => {
      if (active) setPresets(list);
    });
    void fetchCompleteFoundryMotifs(uid).then((list) => {
      if (active) setMotifs(list);
    });
    const onUpdated = () => {
      setPresets(getLocalFoundryPresets(uid));
      setMotifs(getLocalFoundryMotifs(uid));
      setSessionPresetId(getStudioSessionFoundryPresetId());
    };
    window.addEventListener('mimi:foundry-updated', onUpdated);
    window.addEventListener('mimi:foundry-session-changed', onUpdated);
    return () => {
      active = false;
      window.removeEventListener('mimi:foundry-updated', onUpdated);
      window.removeEventListener('mimi:foundry-session-changed', onUpdated);
    };
  }, [uid]);

  const activePreset =
    (sessionPresetId ? presets.find((p) => p.id === sessionPresetId) : undefined) ||
    presets.find((p) => p.isDefault) ||
    presets[0];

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
