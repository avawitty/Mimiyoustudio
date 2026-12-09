import React, { useId, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw, ShieldCheck, Upload, UserCheck } from 'lucide-react';
import type {
  DollRecord,
  MonographEnclosureWardrobeCue,
  StudioPlateBinding,
  StudioPlateSlotKey,
  TreatmentRecipe,
  VerifiedDollConditioningBinding,
} from '../types';
import { getApprovedManifestations, resolveDollConditioningImageUrl } from '../utils/dollPassport';
import { STUDIO_PLATE_SLOTS } from '../utils/studioInheritance';

interface StudioPlateBindingsStripProps {
  bindings: StudioPlateBinding[];
  dollBinding: VerifiedDollConditioningBinding | null;
  availableDolls?: DollRecord[];
  wardrobeCues: MonographEnclosureWardrobeCue[];
  availableTreatments: TreatmentRecipe[];
  activeTreatment: TreatmentRecipe | null;
  defaultExpanded?: boolean;
  onSelectDoll?: (dollId: string, manifestationId?: string | null) => void;
  onUploadConditioningPortrait?: (dataUrl: string, fileName: string) => void;
  onResetBindings?: () => void;
  onUpdateSlot: (
    slot: StudioPlateSlotKey,
    patch: Partial<StudioPlateBinding>
  ) => void;
}

export const StudioPlateBindingsStrip: React.FC<StudioPlateBindingsStripProps> = ({
  bindings,
  dollBinding,
  availableDolls = [],
  wardrobeCues,
  availableTreatments,
  activeTreatment,
  defaultExpanded = true,
  onSelectDoll,
  onUploadConditioningPortrait,
  onResetBindings,
  onUpdateSlot,
}) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(defaultExpanded);
  const instanceId = useId();
  const portraitInputRef = useRef<HTMLInputElement | null>(null);

  const passportOptions = useMemo(() => {
    const opts: Array<{
      value: string;
      dollId: string;
      manifestationId?: string;
      label: string;
      previewUrl?: string;
    }> = [];
    for (const d of availableDolls) {
      const canonical = resolveDollConditioningImageUrl(d, null);
      opts.push({
        value: d.id,
        dollId: d.id,
        label: `${d.name} (${d.starTag || `*${d.name}`}) · Passport`,
        previewUrl: canonical,
      });
      for (const m of getApprovedManifestations(d)) {
        opts.push({
          value: `${d.id}::${m.id}`,
          dollId: d.id,
          manifestationId: m.id,
          label: `${d.name} · ${m.label}`,
          previewUrl: m.derivativeAssetUrl || canonical,
        });
      }
    }
    return opts;
  }, [availableDolls]);

  const activeDollSelectValue = dollBinding
    ? dollBinding.dollId === 'custom_passport_portrait'
      ? '__uploaded__'
      : dollBinding.manifestationId
      ? `${dollBinding.dollId}::${dollBinding.manifestationId}`
      : dollBinding.dollId
    : '';

  const boundSubjectsCount = bindings.filter(
    (b) => b.includeSubject && Boolean(dollBinding?.isVerifiedImageBound)
  ).length;
  const enabledSubjectsCount = bindings.filter((b) => b.includeSubject).length;
  const customizedPlatesCount = bindings.filter(
    (b) =>
      b.includeSubject ||
      Boolean(b.wardrobeLabel) ||
      b.treatmentMode !== 'inherit' ||
      Boolean(b.sceneNote?.trim())
  ).length;

  const allSubjectsEnabled =
    STUDIO_PLATE_SLOTS.length > 0 &&
    STUDIO_PLATE_SLOTS.every(({ slot }) =>
      Boolean(bindings.find((b) => b.slot === slot)?.includeSubject)
    );

  const handleToggleAllSubjects = () => {
    const nextEnabled = !allSubjectsEnabled;
    for (const { slot } of STUDIO_PLATE_SLOTS) {
      onUpdateSlot(slot, {
        includeSubject: nextEnabled,
        ...(dollBinding && nextEnabled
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
      });
    }
  };

  const handlePortraitFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onUploadConditioningPortrait) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadConditioningPortrait(reader.result, file.name);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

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
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] tracking-[0.12em] text-[#524E48] dark:text-stone-400">
            <span className="font-semibold text-[#141413] dark:text-stone-100">
              Pre-Generation Plate Bindings
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {customizedPlatesCount}/4 slots configured
            </span>
            {boundSubjectsCount > 0 ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#0D7A53] dark:text-emerald-400 tabular-nums">
                  {boundSubjectsCount} verified subject plate
                  {boundSubjectsCount === 1 ? '' : 's'}
                </span>
              </>
            ) : enabledSubjectsCount > 0 ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {enabledSubjectsCount} subject slot
                  {enabledSubjectsCount === 1 ? '' : 's'} active
                </span>
              </>
            ) : null}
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
        <>
          {/* Subject Doll & Slot Quick Controls */}
          {(onSelectDoll || onUploadConditioningPortrait || onResetBindings) && (
            <div
              data-testid="studio-plate-bindings-toolbar"
              className="border-t border-[#E5E0D8] dark:border-stone-800 px-4 py-2.5 bg-[#FAF8F5]/75 dark:bg-stone-900/45 flex flex-wrap items-center justify-between gap-2.5"
            >
              <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                {dollBinding?.isVerifiedImageBound && dollBinding.conditioningImageUrl ? (
                  <img
                    src={dollBinding.conditioningImageUrl}
                    alt={dollBinding.dollName}
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-full object-cover object-top border border-[#109E6C]/50 shrink-0"
                  />
                ) : (
                  <span className="w-6 h-6 rounded-full border border-[#D8D3CA] dark:border-stone-700 bg-white dark:bg-[#141413] flex items-center justify-center text-[#6E6A63] dark:text-stone-400 shrink-0">
                    <UserCheck size={12} aria-hidden="true" />
                  </span>
                )}
                {onSelectDoll && (
                  <div className="flex items-center gap-2 min-w-0 flex-1 sm:flex-initial">
                    <label
                      htmlFor={`${instanceId}-subject-select`}
                      className="font-mono text-[10px] tracking-[0.1em] text-[#6E6A63] dark:text-stone-400 whitespace-nowrap shrink-0"
                    >
                      Subject
                    </label>
                    <select
                      id={`${instanceId}-subject-select`}
                      data-testid="studio-plate-subject-select"
                      value={activeDollSelectValue}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (!raw) {
                          onSelectDoll('', null);
                          return;
                        }
                        if (raw === '__uploaded__') return;
                        const [dId, mId] = raw.split('::');
                        onSelectDoll(dId, mId || null);
                      }}
                      className="h-8 min-w-[165px] max-w-[260px] flex-1 sm:flex-initial px-2 rounded-md border border-[#D8D3CA] dark:border-stone-700 bg-white dark:bg-[#141413] text-[11px] font-sans text-[#141413] dark:text-stone-100 focus:outline-none focus:border-[#109E6C]"
                    >
                      <option value="">No subject doll</option>
                      {dollBinding?.dollId === 'custom_passport_portrait' && (
                        <option value="__uploaded__">
                          {dollBinding.dollName} (Uploaded Portrait)
                        </option>
                      )}
                      {passportOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {onUploadConditioningPortrait && (
                  <>
                    <input
                      ref={portraitInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handlePortraitFileChange}
                      className="hidden"
                      aria-label="Upload subject portrait for visual conditioning"
                    />
                    <button
                      type="button"
                      data-testid="studio-plate-upload-portrait"
                      onClick={() => portraitInputRef.current?.click()}
                      className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-md border border-[#D8D3CA] dark:border-stone-700 bg-white dark:bg-[#141413] font-sans text-[11px] text-[#524E48] dark:text-stone-300 hover:border-[#109E6C] hover:text-[#141413] dark:hover:text-stone-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Upload size={11} aria-hidden="true" />
                      <span>Upload Portrait</span>
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  data-testid="studio-plate-toggle-all-subjects"
                  onClick={handleToggleAllSubjects}
                  className="h-8 px-2.5 inline-flex items-center gap-1 rounded-md border border-[#D8D3CA] dark:border-stone-700 bg-white dark:bg-[#141413] font-sans text-[11px] text-[#524E48] dark:text-stone-300 hover:border-[#109E6C] hover:text-[#141413] dark:hover:text-stone-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{allSubjectsEnabled ? 'All Subject Off' : 'All Subject On'}</span>
                </button>
                {onResetBindings && customizedPlatesCount > 0 && (
                  <button
                    type="button"
                    data-testid="studio-plate-reset-bindings"
                    onClick={onResetBindings}
                    title="Reset all 4 plate slots to Studio defaults"
                    className="h-8 px-2.5 inline-flex items-center gap-1 rounded-md border border-[#D8D3CA] dark:border-stone-700 bg-white dark:bg-[#141413] font-sans text-[11px] text-[#6E6A63] dark:text-stone-400 hover:text-[#141413] dark:hover:text-stone-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw size={11} aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* 4-Slot Plate Bindings Grid */}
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

              const selectedWardrobeMissing =
                Boolean(binding.wardrobeCueId) &&
                !wardrobeCues.some((c) => c.id === binding.wardrobeCueId);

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
                      className={`min-h-[30px] px-2.5 inline-flex items-center gap-1.5 rounded-md border font-mono text-[9.5px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
                      className="block font-mono text-[9.5px] tracking-[0.1em] text-[#6E6A63] dark:text-stone-400"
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
                      {availableTreatments.slice(0, 16).map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                          {t.catalogueCode ? ` · ${t.catalogueCode}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Wardrobe Binding (always present across all Studio entries) */}
                  <div className="space-y-1">
                    <label
                      htmlFor={`${instanceId}-plate-wardrobe-${slot}`}
                      className="block font-mono text-[9.5px] tracking-[0.1em] text-[#6E6A63] dark:text-stone-400"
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
                      <option value="">
                        {wardrobeCues.length > 0
                          ? 'No wardrobe cue'
                          : 'No wardrobe cue (none saved yet)'}
                      </option>
                      {selectedWardrobeMissing && binding.wardrobeCueId && (
                        <option value={binding.wardrobeCueId}>
                          {binding.wardrobeLabel || binding.wardrobeCueId}
                        </option>
                      )}
                      {wardrobeCues.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Scene Framing Note */}
                  <div className="space-y-1">
                    <label
                      htmlFor={`${instanceId}-plate-scene-${slot}`}
                      className="block font-mono text-[9.5px] tracking-[0.1em] text-[#6E6A63] dark:text-stone-400"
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
        </>
      )}
    </section>
  );
};
