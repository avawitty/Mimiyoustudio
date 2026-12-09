import React, { useId, useState } from 'react';
import { ChevronDown, ChevronUp, ShieldCheck, UserCheck } from 'lucide-react';
import type {
  MonographEnclosureWardrobeCue,
  StudioPlateBinding,
  StudioPlateSlotKey,
  TreatmentRecipe,
  VerifiedDollConditioningBinding,
} from '../types';
import { STUDIO_PLATE_SLOTS } from '../utils/studioInheritance';

interface StudioPlateBindingsStripProps {
  bindings: StudioPlateBinding[];
  dollBinding: VerifiedDollConditioningBinding | null;
  wardrobeCues: MonographEnclosureWardrobeCue[];
  availableTreatments: TreatmentRecipe[];
  activeTreatment: TreatmentRecipe | null;
  defaultExpanded?: boolean;
  onUpdateSlot: (
    slot: StudioPlateSlotKey,
    patch: Partial<StudioPlateBinding>
  ) => void;
}

export const StudioPlateBindingsStrip: React.FC<StudioPlateBindingsStripProps> = ({
  bindings,
  dollBinding,
  wardrobeCues,
  availableTreatments,
  activeTreatment,
  defaultExpanded = false,
  onUpdateSlot,
}) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(defaultExpanded);
  const instanceId = useId();

  const boundSubjectsCount = bindings.filter(
    (b) => b.includeSubject && Boolean(dollBinding?.isVerifiedImageBound)
  ).length;
  const customizedPlatesCount = bindings.filter(
    (b) =>
      b.includeSubject ||
      Boolean(b.wardrobeLabel) ||
      b.treatmentMode !== 'inherit' ||
      Boolean(b.sceneNote?.trim())
  ).length;

  return (
    <section
      data-testid="studio-plate-bindings-strip"
      aria-label="Pre-Generation Plate Bindings"
      className="border border-[#D8D3CA] dark:border-stone-700 bg-white dark:bg-[#141413] rounded-xl overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        data-testid="studio-plate-bindings-toggle"
        aria-expanded={isExpanded}
        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#FAF8F5] dark:hover:bg-stone-900/60 transition-colors cursor-pointer"
      >
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] tracking-[0.14em] text-[#524E48] dark:text-stone-400">
            <span className="font-semibold text-[#141413] dark:text-stone-100">
              Pre-Generation Plate Bindings
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {customizedPlatesCount}/4 SLOTS CONFIGURED
            </span>
            {boundSubjectsCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#0D7A53] dark:text-emerald-400 tabular-nums">
                  {boundSubjectsCount} VERIFIED SUBJECT PLATE
                  {boundSubjectsCount === 1 ? '' : 'S'}
                </span>
              </>
            )}
          </div>
          <p className="font-sans text-[11px] text-[#6E6A63] dark:text-stone-400 truncate">
            Cover · Act I · Act II · Conclusion — bind subject, wardrobe, treatment, and scene before Lift
          </p>
        </div>
        <span className="text-[#6E6A63] dark:text-stone-400 shrink-0">
          {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </span>
      </button>

      {isExpanded && (
        <div className="border-t border-[#E5E0D8] dark:border-stone-800 grid grid-cols-1 sm:grid-cols-2 gap-px bg-[#E5E0D8] dark:bg-stone-800">
          {STUDIO_PLATE_SLOTS.map(({ slot, label, code }) => {
            const binding =
              bindings.find((b) => b.slot === slot) || {
                slot,
                label,
                includeSubject: false,
                treatmentMode: 'inherit' as const,
              };
            const hasVerifiedThumb =
              binding.includeSubject && Boolean(dollBinding?.isVerifiedImageBound);

            const treatmentSelectValue =
              binding.treatmentMode === 'none'
                ? '__none__'
                : binding.treatmentMode === 'override' && binding.treatmentRecipeId
                ? binding.treatmentRecipeId
                : '__inherit__';

            return (
              <div
                key={slot}
                data-testid={`studio-plate-slot-${slot}`}
                className="p-3.5 bg-white dark:bg-[#141413] space-y-2.5"
              >
                {/* Slot Header */}
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-mono text-[10px] tabular-nums text-[#6E6A63] dark:text-stone-400 shrink-0">
                      {code}
                    </span>
                    <span className="font-serif italic text-[14.5px] leading-tight text-[#141413] dark:text-stone-100 truncate">
                      {label}
                    </span>
                  </div>
                  <button
                    type="button"
                    data-testid={`studio-plate-subject-toggle-${slot}`}
                    onClick={() =>
                      onUpdateSlot(slot, {
                        includeSubject: !binding.includeSubject,
                        ...(dollBinding && !binding.includeSubject
                          ? {
                              subjectDollId: dollBinding.dollId,
                              subjectManifestationId: dollBinding.manifestationId,
                              subjectLabel: dollBinding.manifestationLabel
                                ? `${dollBinding.dollName} · ${dollBinding.manifestationLabel}`
                                : dollBinding.dollName,
                              subjectImageUrl: dollBinding.isVerifiedImageBound
                                ? dollBinding.conditioningImageUrl
                                : undefined,
                            }
                          : {}),
                      })
                    }
                    className={`min-h-[28px] px-2 inline-flex items-center gap-1 rounded-md border font-mono text-[9.5px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      binding.includeSubject
                        ? 'border-[#109E6C] bg-[#109E6C]/10 text-[#0D7A53] dark:text-emerald-300'
                        : 'border-[#D8D3CA] dark:border-stone-700 bg-[#FAF8F5] dark:bg-stone-900 text-[#6E6A63] dark:text-stone-400 hover:text-[#141413] dark:hover:text-stone-200'
                    }`}
                  >
                    {hasVerifiedThumb && dollBinding?.conditioningImageUrl ? (
                      <img
                        src={dollBinding.conditioningImageUrl}
                        alt={dollBinding.dollName}
                        referrerPolicy="no-referrer"
                        className="w-3.5 h-3.5 rounded-full object-cover object-top"
                      />
                    ) : hasVerifiedThumb ? (
                      <ShieldCheck size={11} aria-hidden="true" />
                    ) : (
                      <UserCheck size={11} aria-hidden="true" />
                    )}
                    <span>{binding.includeSubject ? 'Subject On' : 'Subject Off'}</span>
                  </button>
                </div>

                {/* Treatment Binding */}
                <div className="space-y-1">
                  <label
                    htmlFor={`${instanceId}-plate-treatment-${slot}`}
                    className="block font-mono text-[9.5px] tracking-[0.12em] text-[#6E6A63] dark:text-stone-400"
                  >
                    Treatment
                  </label>
                  <select
                    id={`${instanceId}-plate-treatment-${slot}`}
                    data-testid={`studio-plate-treatment-${slot}`}
                    value={treatmentSelectValue}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '__inherit__') {
                        onUpdateSlot(slot, {
                          treatmentMode: 'inherit',
                          treatmentRecipeId: activeTreatment?.id,
                          treatmentLabel: activeTreatment?.name,
                        });
                      } else if (val === '__none__') {
                        onUpdateSlot(slot, {
                          treatmentMode: 'none',
                          treatmentRecipeId: undefined,
                          treatmentLabel: undefined,
                        });
                      } else {
                        const matched = availableTreatments.find((t) => t.id === val);
                        onUpdateSlot(slot, {
                          treatmentMode: 'override',
                          treatmentRecipeId: val,
                          treatmentLabel: matched?.name || val,
                        });
                      }
                    }}
                    className="w-full h-8 px-2 rounded-md border border-[#D8D3CA] dark:border-stone-700 bg-[#FAF8F5] dark:bg-stone-900 text-[11px] font-sans text-[#141413] dark:text-stone-100 focus:outline-none focus:border-[#109E6C]"
                  >
                    <option value="__inherit__">
                      Inherit Studio{activeTreatment ? ` (${activeTreatment.name})` : ''}
                    </option>
                    <option value="__none__">Raw · No Treatment</option>
                    {availableTreatments.slice(0, 12).map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                        {t.catalogueCode ? ` · ${t.catalogueCode}` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Wardrobe Binding (if cues available) */}
                {wardrobeCues.length > 0 && (
                  <div className="space-y-1">
                    <label
                      htmlFor={`${instanceId}-plate-wardrobe-${slot}`}
                      className="block font-mono text-[9.5px] tracking-[0.12em] text-[#6E6A63] dark:text-stone-400"
                    >
                      Wardrobe
                    </label>
                    <select
                      id={`${instanceId}-plate-wardrobe-${slot}`}
                      data-testid={`studio-plate-wardrobe-${slot}`}
                      value={binding.wardrobeCueId || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        const matched = wardrobeCues.find((c) => c.id === val);
                        onUpdateSlot(slot, {
                          wardrobeCueId: matched?.id,
                          wardrobeLabel: matched?.label,
                        });
                      }}
                      className="w-full h-8 px-2 rounded-md border border-[#D8D3CA] dark:border-stone-700 bg-[#FAF8F5] dark:bg-stone-900 text-[11px] font-sans text-[#141413] dark:text-stone-100 focus:outline-none focus:border-[#109E6C]"
                    >
                      <option value="">No wardrobe cue</option>
                      {wardrobeCues.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Scene Framing Note */}
                <div className="space-y-1">
                  <label
                    htmlFor={`${instanceId}-plate-scene-${slot}`}
                    className="block font-mono text-[9.5px] tracking-[0.12em] text-[#6E6A63] dark:text-stone-400"
                  >
                    Scene Direction
                  </label>
                  <input
                    id={`${instanceId}-plate-scene-${slot}`}
                    data-testid={`studio-plate-scene-${slot}`}
                    type="text"
                    value={binding.sceneNote || ''}
                    onChange={(e) => onUpdateSlot(slot, { sceneNote: e.target.value })}
                    placeholder={`Framing or scene cue for ${label}…`}
                    className="w-full h-8 px-2.5 rounded-md border border-[#D8D3CA] dark:border-stone-700 bg-[#FAF8F5] dark:bg-stone-900 text-[11px] font-sans text-[#141413] dark:text-stone-100 placeholder:text-[#969188] focus:outline-none focus:border-[#109E6C]"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
