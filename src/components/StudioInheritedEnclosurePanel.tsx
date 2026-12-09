import React, { useMemo, useRef } from 'react';
import {
  AlertTriangle,
  Check,
  ShieldCheck,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  DollRecord,
  StudioInheritanceLayerKey,
  StudioInheritedEnclosureState,
  TreatmentRecipe,
} from '../types';
import { getApprovedManifestations, resolveDollConditioningImageUrl } from '../utils/dollPassport';
import { STUDIO_INHERITANCE_LAYERS } from '../utils/studioInheritance';
import { SPONSORSHIP_STATUS_LABELS } from '../utils/brandEnclosureGovernance';
import { EditorialEmblemMark } from './TreatmentEmblemSystem';
import type { EditorialEmblemSymbolKey } from '../types';

function resolveSymbolKeyForRecipe(recipeId?: string): EditorialEmblemSymbolKey {
  if (recipeId === 'omni_biopraxis_origin') return 'biopraxis_origin';
  if (recipeId === 'omni_haute_simulation') return 'haute_simulation';
  if (recipeId === 'omni_biofragment_merge') return 'biofragment_merge';
  return 'house_press_aperture';
}

interface StudioInheritedEnclosurePanelProps {
  state: StudioInheritedEnclosureState;
  dolls: DollRecord[];
  availableTreatments: TreatmentRecipe[];
  activeTreatment: TreatmentRecipe | null;
  onToggleLayer: (layer: StudioInheritanceLayerKey) => void;
  onSelectDollOption: (dollId: string, manifestationId?: string | null) => void;
  onUploadConditioningPortrait: (dataUrl: string, fileName: string) => void;
  onDetach: () => void;
}

export const StudioInheritedEnclosurePanel: React.FC<StudioInheritedEnclosurePanelProps> = ({
  state,
  dolls,
  availableTreatments,
  activeTreatment,
  onToggleLayer,
  onSelectDollOption,
  onUploadConditioningPortrait,
  onDetach,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { handoff, layers, dollBinding } = state;

  const primaryRecipeId = handoff.treatmentRecipeIds[0];
  const primaryRecipe = useMemo(
    () => availableTreatments.find((t) => t.id === primaryRecipeId) || null,
    [availableTreatments, primaryRecipeId]
  );
  const primaryEmblemKey = useMemo(
    () => (primaryRecipeId ? resolveSymbolKeyForRecipe(primaryRecipeId) : null),
    [primaryRecipeId]
  );

  const passportOptions = useMemo(() => {
    const opts: Array<{
      value: string;
      dollId: string;
      manifestationId?: string;
      label: string;
      previewUrl?: string;
    }> = [];
    for (const d of dolls) {
      const canonical = resolveDollConditioningImageUrl(d, null);
      opts.push({
        value: d.id,
        dollId: d.id,
        label: `${d.name} (${d.starTag || `*${d.name}`}) · Canonical Passport`,
        previewUrl: canonical,
      });
      for (const m of getApprovedManifestations(d)) {
        opts.push({
          value: `${d.id}::${m.id}`,
          dollId: d.id,
          manifestationId: m.id,
          label: `${d.name} · ${m.label} (Manifestation)`,
          previewUrl: m.derivativeAssetUrl || canonical,
        });
      }
    }
    return opts;
  }, [dolls]);

  const activeSelectValue = dollBinding
    ? dollBinding.manifestationId
      ? `${dollBinding.dollId}::${dollBinding.manifestationId}`
      : dollBinding.dollId
    : '';

  const enabledCount = Object.values(layers).filter(Boolean).length;
  const hasDoubleTreatmentCaution = Boolean(
    layers.subject &&
      dollBinding?.manifestationId &&
      (layers.treatment || activeTreatment)
  );

  const getLayerMeta = (key: StudioInheritanceLayerKey): string => {
    switch (key) {
      case 'subject':
        if (dollBinding?.isVerifiedImageBound) {
          return `${dollBinding.dollName}${
            dollBinding.manifestationLabel ? ` · ${dollBinding.manifestationLabel}` : ''
          } · Image bound`;
        }
        if (dollBinding) {
          return `${dollBinding.dollName} · Portrait needed`;
        }
        return 'Select or upload a Doll Passport portrait';
      case 'treatment':
        if (primaryRecipe) {
          return `${primaryRecipe.name}${
            primaryRecipe.catalogueCode ? ` · ${primaryRecipe.catalogueCode}` : ''
          }`;
        }
        if (handoff.treatmentRecipeIds.length > 0) {
          return `${handoff.treatmentRecipeIds.length} Darkroom recipe${
            handoff.treatmentRecipeIds.length === 1 ? '' : 's'
          }`;
        }
        return 'No Darkroom recipe enclosed';
      case 'wardrobe':
        if (handoff.wardrobeCues.length > 0) {
          return handoff.wardrobeCues.map((c) => c.label).slice(0, 2).join(' · ');
        }
        return 'No wardrobe cues enclosed';
      case 'scene':
        return (
          handoff.castingSceneTitle ||
          (handoff.castingScenePrompt
            ? handoff.castingScenePrompt.slice(0, 56) +
              (handoff.castingScenePrompt.length > 56 ? '…' : '')
            : 'Editorial scene framing')
        );
      case 'foundry':
        if (handoff.plateOutline && handoff.plateOutline.length > 0) {
          return `${handoff.plateOutline.length} plate outline${
            handoff.foundryPresetIds.length > 0
              ? ` · ${handoff.foundryPresetIds.length} preset${
                  handoff.foundryPresetIds.length === 1 ? '' : 's'
                }`
              : ''
          }`;
        }
        if (handoff.foundryPresetIds.length > 0) {
          return `${handoff.foundryPresetIds.length} Foundry preset${
            handoff.foundryPresetIds.length === 1 ? '' : 's'
          }`;
        }
        return 'Standard monograph cadence';
      case 'lexicon':
        if (handoff.lexiconCues && handoff.lexiconCues.length > 0) {
          return handoff.lexiconCues.slice(0, 3).join(' · ');
        }
        return 'Immutable source credit & motifs';
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg|webp|gif)$/i.test(file.type)) {
      return;
    }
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
      data-testid="studio-inherited-enclosure-panel"
      aria-label="Inherited Monograph Enclosure"
      className="border border-[#D8D3CA] dark:border-stone-700 bg-[#FAF8F5] dark:bg-stone-900/70 rounded-xl overflow-hidden"
    >
      {/* Top Archival Header */}
      <div className="px-4 py-3 border-b border-[#D8D3CA] dark:border-stone-800 flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400">
            <span className="font-semibold">
              {handoff.mode === 'fork_edition'
                ? 'INHERITED ENCLOSURE · PRIVATE FORK'
                : 'INHERITED ENCLOSURE · REINTERPRET'}
            </span>
            <span aria-hidden="true" className="text-[#A19D95]">
              ·
            </span>
            <span className="text-[#524E48] dark:text-stone-400 tabular-nums">
              {enabledCount}/6 LAYERS ACTIVE
            </span>
          </div>
          <h3 className="font-serif italic text-lg text-[#141413] dark:text-stone-100 leading-snug truncate">
            {handoff.sourceEditionTitle}
          </h3>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] text-[#6E6A63] dark:text-stone-400">
            <span>{handoff.imprintName}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate max-w-[260px]" title={handoff.enclosureUrn}>
              {handoff.enclosureUrn}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onDetach}
          data-testid="studio-detach-enclosure-btn"
          aria-label="Detach inherited enclosure"
          className="min-h-[36px] px-2.5 inline-flex items-center gap-1 font-mono text-[10px] text-[#524E48] dark:text-stone-300 hover:text-[#141413] dark:hover:text-white border border-[#D8D3CA] dark:border-stone-700 bg-white dark:bg-stone-900 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <X size={12} aria-hidden="true" />
          <span>Detach</span>
        </button>
      </div>

      {/* Selective Inheritance Checklist (6 Independent Layers) */}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] tracking-[0.14em] text-[#524E48] dark:text-stone-400">
            Selective Inheritance Layers
          </span>
          <span className="font-sans text-[11px] text-[#6E6A63] dark:text-stone-400">
            Toggle any layer off without affecting the original edition
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-[#E5E0D8] dark:bg-stone-800 border border-[#E5E0D8] dark:border-stone-800 rounded-lg overflow-hidden">
          {STUDIO_INHERITANCE_LAYERS.map((layer) => {
            const checked = Boolean(layers[layer.key]);
            const metaText = getLayerMeta(layer.key);
            return (
              <label
                key={layer.key}
                data-testid={`studio-inherit-layer-${layer.key}`}
                className={`flex items-start gap-2.5 p-3 cursor-pointer transition-colors ${
                  checked
                    ? 'bg-white dark:bg-[#171615]'
                    : 'bg-[#FAF8F5]/75 dark:bg-stone-900/50 opacity-75 hover:opacity-100'
                }`}
              >
                <span className="relative flex items-center justify-center mt-0.5 shrink-0">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleLayer(layer.key)}
                    aria-label={`Inherit ${layer.label}`}
                    className="peer sr-only"
                  />
                  <span
                    className={`w-4 h-4 rounded-[4px] border flex items-center justify-center transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#109E6C] ${
                      checked
                        ? 'bg-[#109E6C] border-[#109E6C] text-white'
                        : 'bg-white dark:bg-stone-900 border-[#B8B2A7] dark:border-stone-600'
                    }`}
                  >
                    {checked && <Check size={11} strokeWidth={2.8} aria-hidden="true" />}
                  </span>
                </span>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-sans text-xs font-medium text-[#141413] dark:text-stone-100 truncate">
                      {layer.label}
                    </span>
                    {layer.key === 'treatment' && primaryEmblemKey && (
                      <EditorialEmblemMark
                        symbolKind="geometric_seal"
                        symbolKey={primaryEmblemKey}
                        size={16}
                        className="text-[#141413] dark:text-stone-200 shrink-0"
                      />
                    )}
                  </div>
                  <p className="font-mono text-[10px] text-[#6E6A63] dark:text-stone-400 truncate">
                    {metaText}
                  </p>
                </div>
              </label>
            );
          })}
        </div>

        {/* Verified Doll Passport Visual Conditioning Slot */}
        <div
          data-testid="studio-doll-conditioning-slot"
          className="pt-3 border-t border-[#E5E0D8] dark:border-stone-800 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] tracking-[0.14em] text-[#524E48] dark:text-stone-400">
                Doll Passport Visual Conditioning
              </span>
              <span aria-hidden="true" className="text-[#B8B2A7]">
                ·
              </span>
              <span className="font-mono text-[10px] text-[#6E6A63] dark:text-stone-400">
                Private-by-default
              </span>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Upload Doll Passport portrait for visual conditioning"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              data-testid="studio-upload-doll-portrait-btn"
              className="min-h-[32px] px-2.5 inline-flex items-center gap-1.5 font-mono text-[10px] text-[#141413] dark:text-stone-200 bg-white dark:bg-stone-900 border border-[#D8D3CA] dark:border-stone-700 rounded-md hover:border-[#109E6C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload size={11} aria-hidden="true" />
              <span>Attach Portrait</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-lg bg-white dark:bg-[#141413] border border-[#E5E0D8] dark:border-stone-800">
            {/* Live Verified Thumbnail */}
            <div className="w-12 h-12 rounded-lg overflow-hidden border border-[#D8D3CA] dark:border-stone-700 bg-[#FAF8F5] dark:bg-stone-900 shrink-0 flex items-center justify-center">
              {dollBinding?.conditioningImageUrl ? (
                <img
                  src={dollBinding.conditioningImageUrl}
                  alt={dollBinding.dollName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <UserCheck size={18} className="text-[#6E6A63] dark:text-stone-400" aria-hidden="true" />
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              {/* Verification Status Line (Explicit icon + text, never hue-only) */}
              <div className="flex items-center gap-1.5 text-xs font-sans">
                {dollBinding?.isVerifiedImageBound ? (
                  <>
                    <ShieldCheck
                      size={14}
                      className="text-[#0D7A53] dark:text-emerald-400 shrink-0"
                      aria-hidden="true"
                    />
                    <span
                      data-testid="studio-doll-conditioning-status"
                      className="font-medium text-[#0D7A53] dark:text-emerald-400"
                    >
                      Verified image conditioning bound
                    </span>
                  </>
                ) : (
                  <>
                    <AlertTriangle
                      size={14}
                      className="text-amber-700 dark:text-amber-400 shrink-0"
                      aria-hidden="true"
                    />
                    <span
                      data-testid="studio-doll-conditioning-status"
                      className="font-medium text-amber-800 dark:text-amber-300"
                    >
                      {dollBinding?.verificationStatus === 'blocked_by_policy'
                        ? 'Blocked by likeness policy'
                        : 'No raster portrait bound (text cue only)'}
                    </span>
                  </>
                )}
              </div>

              <p className="text-[11px] font-sans text-[#524E48] dark:text-stone-400 leading-snug">
                {dollBinding?.reason ||
                  'Select a saved Doll Passport manifestation or attach a local portrait to send verified visual pixels into plate translation.'}
              </p>

              {passportOptions.length > 0 && (
                <select
                  aria-label="Select Doll Passport manifestation for visual conditioning"
                  data-testid="studio-doll-passport-select"
                  value={activeSelectValue}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!val) return;
                    const [dId, mId] = val.includes('::') ? val.split('::') : [val, undefined];
                    onSelectDollOption(dId, mId || null);
                  }}
                  className="w-full h-9 px-2.5 rounded-md border border-[#D8D3CA] dark:border-stone-700 bg-[#FAF8F5] dark:bg-stone-900 text-xs font-sans text-[#141413] dark:text-stone-100 focus:outline-none focus:border-[#109E6C]"
                >
                  <option value="">Select saved Doll Passport…</option>
                  {passportOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {hasDoubleTreatmentCaution && (
            <div className="flex items-start gap-2 px-3 py-2 rounded-lg border border-amber-500/40 bg-amber-50/70 dark:bg-amber-950/30 text-[11px] font-sans text-amber-900 dark:text-amber-200">
              <AlertTriangle size={13} className="shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Selected manifestation already has an applied Darkroom look. Set individual plates to{' '}
                <strong>Raw</strong> below if you want to avoid double-treatment.
              </span>
            </div>
          )}
        </div>

        {/* Brand House Governance & Immutable Source Attribution Footnote */}
        <div className="space-y-1.5 pt-2 border-t border-[#E5E0D8] dark:border-stone-800">
          {handoff.brandGovernance && (
            <div
              data-testid="studio-inherited-brand-governance"
              className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 font-mono text-[10px] text-[#524E48] dark:text-stone-300"
            >
              <span className="font-semibold text-[#0D7A53] dark:text-emerald-400">
                {SPONSORSHIP_STATUS_LABELS[handoff.brandGovernance.sponsorshipStatus]}
                {handoff.brandGovernance.sponsorEntity
                  ? ` · ${handoff.brandGovernance.sponsorEntity}`
                  : ''}
              </span>
              <span>
                {handoff.brandGovernance.derivativePolicy?.allowPublicDerivatives === false
                  ? 'Private Studio draft only'
                  : 'Public derivatives permitted (attributed)'}
              </span>
            </div>
          )}
          {handoff.brandGovernance?.derivativePolicy?.allowPublicDerivatives === false && (
            <div
              data-testid="studio-private-derivative-notice"
              className="flex items-start gap-2 px-2.5 py-2 rounded-lg border border-amber-500/40 bg-amber-50/70 dark:bg-amber-950/30 text-[11px] font-sans text-amber-900 dark:text-amber-200"
            >
              <AlertTriangle size={13} className="shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Source enclosure restricts reinterpretations to private Studio drafts. External Proscenium publication will be blocked at Publish Lift.
              </span>
            </div>
          )}
          <p className="font-mono text-[10px] text-[#6E6A63] dark:text-stone-400 leading-relaxed">
            Attribution preserved: {handoff.attributionNote}
          </p>
        </div>
      </div>
    </section>
  );
};
