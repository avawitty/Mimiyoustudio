import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Loader2,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  DollClothingTone,
  DollFinish,
  DollRecord,
  LikenessUsagePolicy,
  MimiCharacter,
  SimulationIntensity,
} from '../types';
import { saveCompleteDoll } from '../services/workspaceRecords';
import { normalizeDollRecordForPassport } from '../utils/dollPassport';
import { normalizeLikenessUsagePolicy } from '../utils/likenessUsage';
import { normalizeUploadedImageFile } from '../utils/imageNormalization';

const FINISH_OPTIONS: Array<{ value: DollFinish; label: string; note: string }> = [
  { value: 'porcelain', label: 'Porcelain', note: 'Luminous matte bisque' },
  { value: 'opalescent', label: 'Opalescent', note: 'Soft pearlescent sheen' },
  { value: 'resin', label: 'Resin', note: 'Warm sculpted satin' },
];

const CLOTHING_TONE_OPTIONS: Array<{ value: DollClothingTone; label: string; swatch: string }> = [
  { value: 'ivory', label: 'Ivory', swatch: '#F5F0E6' },
  { value: 'ballet_blush', label: 'Ballet Blush', swatch: '#EAD1D4' },
  { value: 'taupe', label: 'Taupe', swatch: '#C2B7AA' },
];

const INTENSITY_OPTIONS: Array<{ value: SimulationIntensity; label: string; note: string }> = [
  { value: 'subtle', label: 'Subtle', note: 'Natural photographic presence' },
  { value: 'balanced', label: 'Balanced', note: 'Editorial couture poise' },
  { value: 'intense', label: 'Intense', note: 'High-sculpture doll aura' },
];

const TRAIT_PRESETS: Array<{ group: string; traits: string[] }> = [
  {
    group: 'Facial Structure',
    traits: ['oval jawline', 'soft high cheekbones', 'delicate nose bridge', 'defined brow arch', 'full natural lips', 'almond eyes'],
  },
  {
    group: 'Hair & Framing',
    traits: ['glossy dark hair', 'soft wispy bangs', 'sleek center part', 'loose sculptural waves', 'chin-length bob', 'swept-up editorial chignon'],
  },
  {
    group: 'Skin & Finish',
    traits: ['luminous skin texture', 'natural freckles', 'subtle rose blush', 'cool porcelain undertone', 'warm olive undertone', 'dewy cheekbone highlight'],
  },
  {
    group: 'Gaze & Posture',
    traits: ['poised calm gaze', 'tilted serene chin', 'graceful elongated neck', 'quiet melancholic expression', 'soft parted-lip poise'],
  },
];

const NEGATIVE_PRESETS = [
  'no pasted head or face swap',
  'no heavy airbrushing or plastic skin',
  'no altered eye color',
  'no changed hair length',
  'no mismatched lighting',
  'no harsh flash',
  'no extra jewelry',
  'no text or watermarks',
];

import {
  LIKENESS_PRESETS,
  PRESET_CATEGORIES,
  type DollLikenessPreset,
  type DollPresetCategory,
} from '../utils/dollLikenessPresets';

function fidelityDescriptor(strength: number): string {
  if (strength >= 90) return 'Exact Anchor';
  if (strength >= 78) return 'High Fidelity';
  if (strength >= 60) return 'Balanced Likeness';
  return 'Interpretive';
}

function normalizeTag(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, 80);
}

function resolvePreviewPortrait(doll?: DollRecord | null): string {
  if (!doll) return '';
  return (
    doll.characterMeta?.userPhotoUrl ||
    doll.canonicalPortraitUrl ||
    doll.characterMeta?.profileImageUrl ||
    doll.baseDollUrl ||
    ''
  );
}

export interface DollPassportEditorModalProps {
  isOpen: boolean;
  uid: string;
  doll: DollRecord | null;
  onClose: () => void;
  onSaved?: (updatedDoll: DollRecord, updatedList: DollRecord[]) => void;
}

export const DollPassportEditorModal: React.FC<DollPassportEditorModalProps> = ({
  isOpen,
  uid,
  doll,
  onClose,
  onSaved,
}) => {
  const [name, setName] = useState('');
  const [starTag, setStarTag] = useState('');
  const [aliasesInput, setAliasesInput] = useState('');
  const [portraitUrl, setPortraitUrl] = useState('');
  const [likenessDescription, setLikenessDescription] = useState('');
  const [appearanceTraits, setAppearanceTraits] = useState<string[]>([]);
  const [traitDraft, setTraitDraft] = useState('');
  const [negativeConstraints, setNegativeConstraints] = useState<string[]>([]);
  const [negativeDraft, setNegativeDraft] = useState('');
  const [finish, setFinish] = useState<DollFinish>('porcelain');
  const [clothingTone, setClothingTone] = useState<DollClothingTone>('ivory');
  const [simulationIntensity, setSimulationIntensity] = useState<SimulationIntensity>('balanced');
  const [consistencyStrength, setConsistencyStrength] = useState(92);
  const [narrativeDossier, setNarrativeDossier] = useState('');
  const [personalityNotes, setPersonalityNotes] = useState('');
  const [likenessUsage, setLikenessUsage] = useState<LikenessUsagePolicy>(() =>
    normalizeLikenessUsagePolicy(undefined)
  );

  const [selectedPresetId, setSelectedPresetId] = useState('');
  const [isPresetMenuOpen, setIsPresetMenuOpen] = useState(false);
  const [activePresetCategory, setActivePresetCategory] = useState<DollPresetCategory>('All');
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'saved' | 'error'; message: string } | null>(
    null
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const presetMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen || !doll) return;
    const normalized = normalizeDollRecordForPassport(doll, uid);
    setName(normalized.name || '');
    setStarTag(normalized.starTag || '');
    setAliasesInput((normalized.aliases || []).join(', '));
    setPortraitUrl(resolvePreviewPortrait(normalized));
    setLikenessDescription(normalized.characterMeta?.likenessDescription || '');
    setAppearanceTraits(Array.isArray(normalized.appearanceTraits) ? normalized.appearanceTraits : []);
    setTraitDraft('');
    setNegativeConstraints(
      Array.isArray(normalized.negativeConstraints) ? normalized.negativeConstraints : []
    );
    setNegativeDraft('');
    setFinish(normalized.characterMeta?.style?.finish || 'porcelain');
    setClothingTone(normalized.characterMeta?.style?.clothingTone || 'ivory');
    setSimulationIntensity(normalized.characterMeta?.style?.simulationIntensity || 'balanced');
    setConsistencyStrength(
      typeof normalized.identityConsistencyStrength === 'number'
        ? Math.max(40, Math.min(100, Math.round(normalized.identityConsistencyStrength)))
        : 92
    );
    setNarrativeDossier(normalized.narrativeDossier || '');
    setPersonalityNotes(normalized.personalityAndVoiceNotes || '');
    setLikenessUsage(
      normalizeLikenessUsagePolicy({
        ...(normalized.characterMeta?.likenessUsage || {}),
        allowProfileAvatar: normalized.characterMeta?.likenessUsage?.allowProfileAvatar === true,
      })
    );
    setSelectedPresetId('');
    setIsPresetMenuOpen(false);
    setActivePresetCategory('All');
    setFeedback(null);
  }, [isOpen, doll?.id, uid]);

  useEffect(() => {
    if (!isPresetMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (presetMenuRef.current && !presetMenuRef.current.contains(e.target as Node)) {
        setIsPresetMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [isPresetMenuOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isPresetMenuOpen) {
          e.stopPropagation();
          setIsPresetMenuOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isPresetMenuOpen, onClose]);

  if (!isOpen || !doll) return null;

  const activePreset = LIKENESS_PRESETS.find((p) => p.id === selectedPresetId) || null;
  const filteredPresets =
    activePresetCategory === 'All'
      ? LIKENESS_PRESETS
      : LIKENESS_PRESETS.filter((p) => p.categories.includes(activePresetCategory));

  const handleApplyPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    setIsPresetMenuOpen(false);
    const preset = LIKENESS_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setLikenessDescription(preset.likenessDescription);
    setAppearanceTraits([...preset.appearanceTraits]);
    setFinish(preset.finish);
    setClothingTone(preset.clothingTone);
    setSimulationIntensity(preset.simulationIntensity);
    setConsistencyStrength(preset.consistencyStrength);
    setNegativeConstraints([...preset.negativeConstraints]);
    setPersonalityNotes(preset.personalityNotes);
    setFeedback({
      kind: 'saved',
      message: `Applied "${preset.label}" preset. Fine-tune any field below, then save.`,
    });
  };

  const toggleTrait = (trait: string) => {
    const clean = normalizeTag(trait);
    if (!clean) return;
    setAppearanceTraits((prev) =>
      prev.some((t) => t.toLowerCase() === clean.toLowerCase())
        ? prev.filter((t) => t.toLowerCase() !== clean.toLowerCase())
        : [...prev, clean].slice(0, 28)
    );
  };

  const addCustomTrait = () => {
    const clean = normalizeTag(traitDraft);
    if (!clean) return;
    setAppearanceTraits((prev) =>
      prev.some((t) => t.toLowerCase() === clean.toLowerCase())
        ? prev
        : [...prev, clean].slice(0, 28)
    );
    setTraitDraft('');
  };

  const toggleNegative = (item: string) => {
    const clean = normalizeTag(item);
    if (!clean) return;
    setNegativeConstraints((prev) =>
      prev.some((n) => n.toLowerCase() === clean.toLowerCase())
        ? prev.filter((n) => n.toLowerCase() !== clean.toLowerCase())
        : [...prev, clean].slice(0, 20)
    );
  };

  const addCustomNegative = () => {
    const clean = normalizeTag(negativeDraft);
    if (!clean) return;
    setNegativeConstraints((prev) =>
      prev.some((n) => n.toLowerCase() === clean.toLowerCase())
        ? prev
        : [...prev, clean].slice(0, 20)
    );
    setNegativeDraft('');
  };

  const handleReplacePortrait = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || isUploadingPhoto) return;
    setIsUploadingPhoto(true);
    setFeedback(null);
    try {
      const normalized = await normalizeUploadedImageFile(file, {
        maxEdge: 1280,
        quality: 0.88,
        maxBytes: 420_000,
      });
      setPortraitUrl(normalized.dataUrl);
      setFeedback({
        kind: 'saved',
        message: 'Portrait staged. Save your likeness profile to apply it.',
      });
    } catch {
      setFeedback({
        kind: 'error',
        message: 'Could not read that image. Try a clear JPG, PNG, or WebP portrait.',
      });
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const cleanName = name.trim() || doll.name || 'Doll Passport';
    const rawTag = starTag.trim();
    const cleanStarTag = rawTag
      ? rawTag.startsWith('*')
        ? rawTag
        : `*${rawTag.replace(/^[@#]+/, '')}`
      : doll.starTag;
    const cleanAliases = aliasesInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 12);

    const existingMeta = doll.characterMeta;
    const nextHandle = (cleanStarTag || cleanName)
      .replace(/^[*@#]+/, '')
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_')
      .slice(0, 36) || 'doll';

    const nextCharacterMeta: MimiCharacter = existingMeta
      ? {
          ...existingMeta,
          displayName: cleanName,
          handle: existingMeta.handle || nextHandle,
          userPhotoUrl: portraitUrl || existingMeta.userPhotoUrl,
          profileImageUrl: existingMeta.profileImageUrl || portraitUrl,
          baseImageUrl: existingMeta.baseImageUrl || portraitUrl,
          codeImageUrl: existingMeta.codeImageUrl || portraitUrl,
          style: { finish, clothingTone, simulationIntensity },
          likenessDescription: likenessDescription.trim().slice(0, 1200) || undefined,
          likenessUsage: normalizeLikenessUsagePolicy(likenessUsage),
          characterVersion: (existingMeta.characterVersion || 1) + 1,
        }
      : {
          id: doll.id,
          userId: uid,
          displayName: cleanName,
          handle: nextHandle,
          profileImageUrl: portraitUrl,
          baseImageUrl: portraitUrl,
          codeImageUrl: portraitUrl,
          userPhotoUrl: portraitUrl || undefined,
          style: { finish, clothingTone, simulationIntensity },
          likenessDescription: likenessDescription.trim().slice(0, 1200) || undefined,
          likenessUsage: normalizeLikenessUsagePolicy(likenessUsage),
          tier: 'swan',
          characterVersion: 1,
          promptVersion: 'doll_passport_editor_v1',
          createdAt: new Date().toISOString(),
        };

    const nextDoll: DollRecord = normalizeDollRecordForPassport(
      {
        ...doll,
        ownerId: doll.ownerId || uid,
        name: cleanName,
        starTag: cleanStarTag,
        aliases: cleanAliases,
        canonicalPortraitUrl: doll.canonicalPortraitUrl || portraitUrl || undefined,
        appearanceTraits,
        negativeConstraints,
        identityConsistencyStrength: consistencyStrength,
        narrativeDossier: narrativeDossier.trim().slice(0, 1200) || undefined,
        personalityAndVoiceNotes: personalityNotes.trim().slice(0, 800) || undefined,
        characterMeta: nextCharacterMeta,
        version: (doll.version || 1) + 1,
        updatedAt: Date.now(),
      },
      uid
    );

    setIsSaving(true);
    setFeedback(null);
    try {
      const updatedList = await saveCompleteDoll(uid, nextDoll);
      setFeedback({
        kind: 'saved',
        message: 'Likeness characteristics saved. Future plate redepictions will follow this profile.',
      });
      onSaved?.(nextDoll, updatedList);
    } catch (err) {
      setFeedback({
        kind: 'error',
        message:
          err instanceof Error && err.message
            ? err.message
            : 'Could not save likeness characteristics right now. Please retry.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Refine Doll Passport likeness for ${name || doll.name}`}
      data-testid="doll-passport-editor-modal"
      className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSave}
        className="w-full max-w-3xl max-h-[92vh] rounded-[18px] bg-white text-[#141413] border border-[#D8D3CA] shadow-2xl flex flex-col overflow-hidden my-auto"
      >
        {/* Header */}
        <header className="px-5 sm:px-7 py-4 border-b border-[#E5E0D8] flex items-center justify-between gap-4 bg-[#FAF8F5] shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-full overflow-hidden border border-[#0D7A53]/50 bg-[#EAE5DC] shrink-0 flex items-center justify-center">
              {portraitUrl ? (
                <img
                  src={portraitUrl}
                  alt={name || doll.name}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <UserCheck size={18} className="text-[#0D7A53]" />
              )}
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#0D7A53] text-white px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.14em]">
                  <SlidersHorizontal size={9} />
                  Doll Passport Editor
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6E6A63]">
                  v{doll.version || 1}
                </span>
              </div>
              <h2 className="font-serif italic text-xl sm:text-2xl text-[#141413] leading-snug truncate">
                Refine Likeness Characteristics
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Doll Passport editor"
            className="w-9 h-9 rounded-full border border-[#D8D3CA] bg-white hover:border-[#141413] flex items-center justify-center text-[#141413] transition-colors cursor-pointer shrink-0"
          >
            <X size={16} />
          </button>
        </header>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6">
          {/* Quick-Selector Aesthetic Preset Dropdown with Embedded Category Tag Filter */}
          <section className="rounded-[14px] border border-[#0D7A53]/25 bg-[#0D7A53]/[0.04] p-4 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="space-y-0.5 min-w-0">
                <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#0D7A53] font-semibold block">
                  Quick-Apply Likeness Preset
                </span>
                <p className="font-sans text-[11.5px] text-[#524E48]">
                  {activePreset
                    ? activePreset.summary
                    : 'Instantly load predefined facial traits, finish, consistency, and guardrails.'}
                </p>
              </div>

              <div ref={presetMenuRef} className="relative sm:w-72 shrink-0">
                <button
                  type="button"
                  id="doll-passport-preset-select"
                  data-testid="doll-passport-preset-select"
                  aria-haspopup="listbox"
                  aria-expanded={isPresetMenuOpen}
                  onClick={() => setIsPresetMenuOpen((open) => !open)}
                  className="w-full min-h-[38px] px-3 rounded-[10px] border border-[#0D7A53]/40 bg-white hover:border-[#0D7A53] text-xs font-sans font-medium text-[#141413] flex items-center justify-between gap-2 focus:outline-none focus:border-[#0D7A53] cursor-pointer transition-colors"
                >
                  <span className="truncate">
                    {activePreset ? activePreset.label : 'Select a likeness preset…'}
                  </span>
                  <ChevronDown
                    size={14}
                    className={`text-[#0D7A53] shrink-0 transition-transform ${
                      isPresetMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isPresetMenuOpen && (
                  <div
                    data-testid="doll-passport-preset-dropdown"
                    className="absolute right-0 mt-1.5 z-30 w-full sm:w-[360px] rounded-[14px] border border-[#D8D3CA] bg-white shadow-xl overflow-hidden"
                  >
                    {/* Embedded Category Tag Filter List */}
                    <div
                      data-testid="preset-dropdown-category-tags"
                      className="p-3 border-b border-[#E5E0D8] bg-[#FAF8F5] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-[#524E48] font-semibold">
                          Filter by Era or Archetype
                        </span>
                        <span className="font-mono text-[8.5px] text-[#6E6A63] tabular-nums">
                          {filteredPresets.length} match{filteredPresets.length === 1 ? '' : 'es'}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {PRESET_CATEGORIES.map((category) => {
                          const active = activePresetCategory === category;
                          return (
                            <button
                              key={category}
                              type="button"
                              data-testid={`preset-category-tag-${category.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                              aria-pressed={active}
                              onClick={() => setActivePresetCategory(category)}
                              className={`rounded-full px-2 py-0.5 font-sans text-[10.5px] border transition-colors cursor-pointer ${
                                active
                                  ? 'border-[#0D7A53] bg-[#0D7A53] text-white font-medium'
                                  : 'border-[#D8D3CA] bg-white text-[#524E48] hover:border-[#0D7A53] hover:text-[#0D7A53]'
                              }`}
                            >
                              {category}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Filtered Presets List */}
                    <div role="listbox" aria-label="Likeness presets" className="max-h-64 overflow-y-auto divide-y divide-[#F0ECE4]">
                      {filteredPresets.length > 0 ? (
                        filteredPresets.map((preset) => {
                          const isSelected = preset.id === selectedPresetId;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              role="option"
                              aria-selected={isSelected}
                              data-testid={`preset-option-${preset.id}`}
                              onClick={() => handleApplyPreset(preset.id)}
                              className={`w-full px-3.5 py-2.5 text-left transition-colors cursor-pointer space-y-1 ${
                                isSelected
                                  ? 'bg-[#0D7A53]/[0.08]'
                                  : 'hover:bg-[#FAF8F5]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-sans text-xs font-semibold text-[#141413]">
                                  {preset.label}
                                </span>
                                {isSelected && (
                                  <Check size={12} className="text-[#0D7A53] shrink-0" />
                                )}
                              </div>
                              <p className="font-sans text-[11px] text-[#6E6A63] leading-snug">
                                {preset.summary}
                              </p>
                              <div className="flex flex-wrap gap-1 pt-0.5">
                                {preset.categories.map((cat) => (
                                  <span
                                    key={cat}
                                    className="font-mono text-[8.5px] uppercase tracking-[0.08em] text-[#0D7A53] bg-[#0D7A53]/[0.08] px-1.5 py-0.5 rounded"
                                  >
                                    {cat}
                                  </span>
                                ))}
                              </div>
                            </button>
                          );
                        })
                      ) : (
                        <div className="p-4 text-center space-y-1.5">
                          <p className="font-sans text-xs text-[#6E6A63]">
                            No presets match &ldquo;{activePresetCategory}&rdquo;.
                          </p>
                          <button
                            type="button"
                            onClick={() => setActivePresetCategory('All')}
                            className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#0D7A53] hover:underline cursor-pointer"
                          >
                            Reset Filter
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 1. Identity & Portrait */}
          <section className="rounded-[14px] border border-[#E5E0D8] bg-[#FAF8F5] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#524E48] font-semibold">
                1. Identity &amp; Private Base Portrait
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.heic,.heif"
                onChange={handleReplacePortrait}
                className="hidden"
                aria-label="Replace Doll Passport base portrait"
              />
              <button
                type="button"
                disabled={isUploadingPhoto}
                onClick={() => fileInputRef.current?.click()}
                className="px-3.5 py-1.5 rounded-full border border-[#141413] bg-white hover:bg-[#141413] hover:text-white text-[#141413] font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                {isUploadingPhoto ? <Loader2 size={11} className="animate-spin" /> : <Upload size={11} />}
                <span>{portraitUrl ? 'Replace Portrait' : 'Upload Portrait'}</span>
              </button>
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <label className="space-y-1 block">
                <span className="font-mono text-[9px] uppercase tracking-[0.15em] text-[#6E6A63]">
                  Doll Name
                </span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={64}
                  required
                  className="w-full min-h-[38px] px-3 rounded-[10px] border border-[#D8D3CA] bg-white text-xs font-sans text-[#141413] focus:outline-none focus:border-[#0D7A53]"
                />
              </label>

              <label className="space-y-1 block">
                <span className="font-mono text-[9px] uppercase tracking-[0.15em] text-[#6E6A63]">
                  Star Tag
                </span>
                <input
                  type="text"
                  value={starTag}
                  onChange={(e) => setStarTag(e.target.value)}
                  placeholder="*MyDoll"
                  maxLength={40}
                  className="w-full min-h-[38px] px-3 rounded-[10px] border border-[#D8D3CA] bg-white text-xs font-mono text-[#141413] focus:outline-none focus:border-[#0D7A53]"
                />
              </label>

              <label className="space-y-1 block">
                <span className="font-mono text-[9px] uppercase tracking-[0.15em] text-[#6E6A63]">
                  Aliases
                </span>
                <input
                  type="text"
                  value={aliasesInput}
                  onChange={(e) => setAliasesInput(e.target.value)}
                  placeholder="comma-separated"
                  maxLength={160}
                  className="w-full min-h-[38px] px-3 rounded-[10px] border border-[#D8D3CA] bg-white text-xs font-sans text-[#141413] focus:outline-none focus:border-[#0D7A53]"
                />
              </label>
            </div>
          </section>

          {/* 2. Written Likeness Description */}
          <section className="space-y-2">
            <label className="block space-y-1.5">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#524E48] font-semibold block">
                2. Likeness Description
              </span>
              <span className="font-sans text-xs text-[#6E6A63] block">
                Describe key facial proportions, eye color/shape, skin undertone, hair texture, and overall build so re-edited issue plates stay unmistakably you.
              </span>
              <textarea
                rows={3}
                value={likenessDescription}
                onChange={(e) => setLikenessDescription(e.target.value)}
                maxLength={1200}
                placeholder="e.g., Warm olive undertone, soft oval jawline, dark expressive almond eyes, delicate straight brows, shoulder-length espresso waves parted slightly off-center, poised calm expression…"
                className="w-full p-3 rounded-[12px] border border-[#D8D3CA] bg-[#FAF8F5] text-xs sm:text-[13px] font-sans text-[#141413] leading-relaxed focus:outline-none focus:border-[#0D7A53] resize-y"
              />
            </label>
          </section>

          {/* 3. Appearance Traits & Quick Presets */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#524E48] font-semibold">
                3. Appearance Traits ({appearanceTraits.length}/28)
              </span>
              <span className="font-sans text-[11px] text-[#6E6A63]">
                Click presets or add custom traits
              </span>
            </div>

            {appearanceTraits.length > 0 && (
              <div className="flex flex-wrap gap-1.5 p-3 rounded-[12px] border border-[#0D7A53]/25 bg-[#0D7A53]/[0.05]">
                {appearanceTraits.map((trait) => (
                  <button
                    key={trait}
                    type="button"
                    onClick={() => toggleTrait(trait)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#0D7A53] text-white px-2.5 py-1 font-sans text-[11px] font-medium cursor-pointer hover:bg-[#0A6242] transition-colors"
                    title="Remove trait"
                  >
                    <span>{trait}</span>
                    <X size={10} />
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={traitDraft}
                onChange={(e) => setTraitDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCustomTrait();
                  }
                }}
                placeholder="Add custom trait (e.g., beauty mark on left cheek, silver wire glasses)…"
                maxLength={80}
                className="flex-1 min-h-[38px] px-3 rounded-[10px] border border-[#D8D3CA] bg-white text-xs font-sans text-[#141413] focus:outline-none focus:border-[#0D7A53]"
              />
              <button
                type="button"
                onClick={addCustomTrait}
                className="min-h-[38px] px-3.5 rounded-[10px] border border-[#141413] bg-white hover:bg-[#141413] hover:text-white text-[#141413] font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
              >
                <Plus size={12} />
                <span>Add</span>
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 pt-1">
              {TRAIT_PRESETS.map((category) => (
                <div
                  key={category.group}
                  className="rounded-[12px] border border-[#E5E0D8] bg-[#FAF8F5] p-3 space-y-2"
                >
                  <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-[#6E6A63]">
                    {category.group}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {category.traits.map((preset) => {
                      const active = appearanceTraits.some(
                        (t) => t.toLowerCase() === preset.toLowerCase()
                      );
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => toggleTrait(preset)}
                          className={`rounded-full px-2.5 py-1 font-sans text-[11px] border transition-colors cursor-pointer ${
                            active
                              ? 'border-[#0D7A53] bg-[#0D7A53]/12 text-[#0D7A53] font-medium'
                              : 'border-[#D8D3CA] bg-white text-[#524E48] hover:border-[#141413] hover:text-[#141413]'
                          }`}
                        >
                          {preset}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 4. Editorial Sculpt Style & Consistency */}
          <section className="rounded-[14px] border border-[#E5E0D8] bg-[#FAF8F5] p-4 space-y-4">
            <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#524E48] font-semibold block">
              4. Sculpt Finish, Tone &amp; Identity Anchor
            </span>

            <div className="grid sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#6E6A63] block">
                  Material Finish
                </span>
                <div className="flex flex-col gap-1.5">
                  {FINISH_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setFinish(opt.value)}
                      className={`px-3 py-2 rounded-[10px] border text-left transition-colors cursor-pointer ${
                        finish === opt.value
                          ? 'border-[#0D7A53] bg-white ring-1 ring-[#0D7A53]/40'
                          : 'border-[#D8D3CA] bg-white/60 hover:border-[#141413]'
                      }`}
                    >
                      <span className="block font-sans text-xs font-medium text-[#141413]">
                        {opt.label}
                      </span>
                      <span className="block font-sans text-[10.5px] text-[#6E6A63]">
                        {opt.note}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#6E6A63] block">
                  Wardrobe / Cast Tone
                </span>
                <div className="flex flex-col gap-1.5">
                  {CLOTHING_TONE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setClothingTone(opt.value)}
                      className={`px-3 py-2 rounded-[10px] border flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                        clothingTone === opt.value
                          ? 'border-[#0D7A53] bg-white ring-1 ring-[#0D7A53]/40'
                          : 'border-[#D8D3CA] bg-white/60 hover:border-[#141413]'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: opt.swatch }}
                        aria-hidden="true"
                      />
                      <span className="font-sans text-xs font-medium text-[#141413]">
                        {opt.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#6E6A63] block">
                  Stylization Intensity
                </span>
                <div className="flex flex-col gap-1.5">
                  {INTENSITY_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setSimulationIntensity(opt.value)}
                      className={`px-3 py-2 rounded-[10px] border text-left transition-colors cursor-pointer ${
                        simulationIntensity === opt.value
                          ? 'border-[#0D7A53] bg-white ring-1 ring-[#0D7A53]/40'
                          : 'border-[#D8D3CA] bg-white/60 hover:border-[#141413]'
                      }`}
                    >
                      <span className="block font-sans text-xs font-medium text-[#141413]">
                        {opt.label}
                      </span>
                      <span className="block font-sans text-[10.5px] text-[#6E6A63]">
                        {opt.note}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-[#E5E0D8] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[9px] uppercase tracking-[0.15em] text-[#6E6A63]">
                  Identity Consistency Strength
                </span>
                <span className="font-mono text-[11px] font-semibold text-[#0D7A53] tabular-nums">
                  {consistencyStrength}% · {fidelityDescriptor(consistencyStrength)}
                </span>
              </div>
              <input
                type="range"
                min={40}
                max={100}
                step={1}
                value={consistencyStrength}
                onChange={(e) => setConsistencyStrength(Number(e.target.value))}
                className="w-full accent-[#0D7A53] cursor-pointer"
                aria-label="Identity consistency strength"
              />
              <div className="flex justify-between font-mono text-[8.5px] uppercase tracking-[0.12em] text-[#8A857D]">
                <span>Interpretive (40%)</span>
                <span>Balanced (75%)</span>
                <span>Exact Anchor (100%)</span>
              </div>
            </div>
          </section>

          {/* 5. Guardrails / Avoid Directives */}
          <section className="space-y-3">
            <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#524E48] font-semibold block">
              5. Avoid &amp; Guardrail Directives ({negativeConstraints.length}/20)
            </span>

            {negativeConstraints.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {negativeConstraints.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleNegative(item)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#8B1E24]/30 bg-[#8B1E24]/[0.06] text-[#8B1E24] px-2.5 py-1 font-sans text-[11px] cursor-pointer"
                    title="Remove directive"
                  >
                    <span>{item}</span>
                    <X size={10} />
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={negativeDraft}
                onChange={(e) => setNegativeDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCustomNegative();
                  }
                }}
                placeholder="Add something to avoid (e.g., no bangs, no harsh shadows)…"
                maxLength={80}
                className="flex-1 min-h-[38px] px-3 rounded-[10px] border border-[#D8D3CA] bg-white text-xs font-sans text-[#141413] focus:outline-none focus:border-[#0D7A53]"
              />
              <button
                type="button"
                onClick={addCustomNegative}
                className="min-h-[38px] px-3.5 rounded-[10px] border border-[#D8D3CA] bg-white hover:border-[#141413] text-[#141413] font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
              >
                <Plus size={12} />
                <span>Add</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {NEGATIVE_PRESETS.map((preset) => {
                const active = negativeConstraints.some(
                  (n) => n.toLowerCase() === preset.toLowerCase()
                );
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => toggleNegative(preset)}
                    className={`rounded-full px-2.5 py-1 font-sans text-[11px] border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#8B1E24]/50 bg-[#8B1E24]/10 text-[#8B1E24] font-medium'
                        : 'border-[#E5E0D8] bg-[#FAF8F5] text-[#6E6A63] hover:border-[#141413] hover:text-[#141413]'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 6. Presence, Narrative & Permissions */}
          <section className="grid sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 block">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#524E48] font-semibold block">
                Presence &amp; Expression Notes
              </span>
              <textarea
                rows={2}
                value={personalityNotes}
                onChange={(e) => setPersonalityNotes(e.target.value)}
                maxLength={800}
                placeholder="e.g., quiet assured gaze, subtle poise, never overly smiling…"
                className="w-full p-2.5 rounded-[10px] border border-[#D8D3CA] bg-[#FAF8F5] text-xs font-sans text-[#141413] focus:outline-none focus:border-[#0D7A53] resize-y"
              />
            </label>

            <label className="space-y-1.5 block">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#524E48] font-semibold block">
                World &amp; Dossier Notes
              </span>
              <textarea
                rows={2}
                value={narrativeDossier}
                onChange={(e) => setNarrativeDossier(e.target.value)}
                maxLength={1200}
                placeholder="e.g., museum-lit winter interior, vintage couture sensibility…"
                className="w-full p-2.5 rounded-[10px] border border-[#D8D3CA] bg-[#FAF8F5] text-xs font-sans text-[#141413] focus:outline-none focus:border-[#0D7A53] resize-y"
              />
            </label>
          </section>

          <section className="rounded-[14px] border border-[#E5E0D8] bg-[#FAF8F5] p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#524E48] font-semibold">
              <ShieldCheck size={12} className="text-[#0D7A53]" />
              <span>Likeness Usage Preferences</span>
            </div>
            <div className="grid sm:grid-cols-2 gap-2">
              {[
                { key: 'allowPublication' as const, label: 'Allow inside published zine plates' },
                { key: 'allowSelfGeneration' as const, label: 'Allow in image redepictions' },
                { key: 'allowProfileAvatar' as const, label: 'Allow use as account avatar' },
              ].map((perm) => (
                <label
                  key={perm.key}
                  className="flex items-center gap-2 rounded-[10px] border border-[#E5E0D8] bg-white px-3 py-2 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(likenessUsage[perm.key])}
                    onChange={(e) =>
                      setLikenessUsage((prev) => ({ ...prev, [perm.key]: e.target.checked }))
                    }
                    className="h-3.5 w-3.5 accent-[#0D7A53]"
                  />
                  <span className="font-sans text-xs text-[#141413]">{perm.label}</span>
                </label>
              ))}
              <label className="flex items-center gap-2 rounded-[10px] border border-[#E5E0D8] bg-white px-3 py-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={likenessUsage.friendAccessMode === 'approved_friends'}
                  onChange={(e) =>
                    setLikenessUsage((prev) => ({
                      ...prev,
                      friendAccessMode: e.target.checked ? 'approved_friends' : 'private_only',
                    }))
                  }
                  className="h-3.5 w-3.5 accent-[#0D7A53]"
                />
                <span className="font-sans text-xs text-[#141413]">
                  Allow sharing with approved friends
                </span>
              </label>
            </div>
          </section>
        </div>

        {/* Sticky Footer */}
        <footer className="px-5 sm:px-7 py-3.5 border-t border-[#E5E0D8] bg-[#FAF8F5] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0 flex-1">
            {feedback ? (
              <p
                role={feedback.kind === 'error' ? 'alert' : 'status'}
                className={`text-xs font-sans ${
                  feedback.kind === 'error' ? 'text-[#8B1E24]' : 'text-[#0D7A53]'
                }`}
              >
                {feedback.message}
              </p>
            ) : (
              <p className="text-[11px] font-sans text-[#6E6A63]">
                Changes sync privately to your Doll Passport and guide future plate redepictions.
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] px-4 rounded-full border border-[#D8D3CA] bg-white hover:border-[#141413] text-[#141413] font-mono text-[9.5px] uppercase tracking-[0.14em] cursor-pointer transition-colors"
            >
              Close
            </button>
            <button
              type="submit"
              data-testid="save-doll-passport-editor-btn"
              disabled={isSaving}
              className="min-h-[38px] px-5 rounded-full bg-[#0D7A53] hover:bg-[#0A6242] text-white font-mono text-[9.5px] font-semibold uppercase tracking-[0.15em] inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
            >
              {isSaving ? (
                <Loader2 size={12} className="animate-spin" />
              ) : feedback?.kind === 'saved' ? (
                <Check size={12} />
              ) : (
                <Sparkles size={12} />
              )}
              <span>{isSaving ? 'Saving…' : 'Save Likeness Profile'}</span>
            </button>
          </div>
        </footer>
      </form>
    </div>
  );
};
