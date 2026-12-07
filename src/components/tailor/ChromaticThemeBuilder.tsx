import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Image as ImageIcon,
  Palette,
  Plus,
  Sparkles,
  Trash2,
  Edit3,
  X,
} from 'lucide-react';
import {
  ChromaticAdherenceMode,
  ChromaticThemeReference,
  ChromaticThemeSourceKind,
  CustomChromaticTheme,
  CustomChromaticThemeRoles,
  TailorCalibrationInput,
} from '../../types';
import {
  MIMI_CHROMATIC_THEMES_UPDATED_EVENT,
  createChromaticThemeRef,
  deleteCustomChromaticTheme,
  deriveChromaticThemeDraftFromImage,
  generateChromaticThemeDraftFromTailor,
  hydrateCustomChromaticThemes,
  listCustomChromaticThemes,
  saveCustomChromaticTheme,
} from '../../services/chromaticThemeLibrary';

interface ChromaticThemeBuilderProps {
  ownerId: string;
  scope: 'personal' | 'brand';
  activeThemeRef?: ChromaticThemeReference | null;
  calibration?: TailorCalibrationInput;
  onSelectThemeRef: (ref: ChromaticThemeReference | undefined) => void;
  title?: string;
  subtitle?: string;
}

interface DraftThemeState {
  id?: string;
  name: string;
  sourceKind: ChromaticThemeSourceKind;
  sourceProvenance: string;
  adherenceMode: ChromaticAdherenceMode;
  roles: CustomChromaticThemeRoles;
  chromaticRelationships: string;
  tonalAtmosphere: string;
  contrastNotes: string;
  saturationNotes: string;
  gradientDirection: string;
  contextualApplication: string;
  needsReviewConfirmation: boolean;
}

const DEFAULT_ROLES: CustomChromaticThemeRoles = {
  primary: '#1C1917',
  secondary: '#6B6257',
  neutral: '#D6CFC4',
  accent: '#109E6C',
  background: '#FBF9F5',
  foreground: '#141413',
};

const ROLE_LABELS: Array<{ key: keyof CustomChromaticThemeRoles; label: string; hint: string }> = [
  { key: 'primary', label: 'Primary', hint: 'Dominant tonal anchor' },
  { key: 'secondary', label: 'Secondary', hint: 'Supporting structure' },
  { key: 'neutral', label: 'Neutral', hint: 'Quiet stone / ground' },
  { key: 'accent', label: 'Accent', hint: 'Signal or tension note' },
  { key: 'background', label: 'Background', hint: 'Field / paper surface' },
  { key: 'foreground', label: 'Foreground', hint: 'Ink / primary legibility' },
];

function createBlankDraft(): DraftThemeState {
  return {
    name: '',
    sourceKind: 'manual',
    sourceProvenance: '',
    adherenceMode: 'interpretive',
    roles: { ...DEFAULT_ROLES },
    chromaticRelationships: '',
    tonalAtmosphere: '',
    contrastNotes: '',
    saturationNotes: '',
    gradientDirection: '',
    contextualApplication: '',
    needsReviewConfirmation: false,
  };
}

export const ChromaticThemeBuilder: React.FC<ChromaticThemeBuilderProps> = ({
  ownerId,
  scope,
  activeThemeRef,
  calibration,
  onSelectThemeRef,
  title = 'Custom Chromatic Themes',
  subtitle = 'Build reusable, versioned chromatic worlds referenced across Personal Tailor, Brand Likeness, Studio, and The Loom without duplicating definitions.',
}) => {
  const [themes, setThemes] = useState<CustomChromaticTheme[]>(() =>
    listCustomChromaticThemes(ownerId)
  );
  const [builderOpen, setBuilderOpen] = useState(false);
  const [builderMode, setBuilderMode] = useState<ChromaticThemeSourceKind>('manual');
  const [draft, setDraft] = useState<DraftThemeState>(createBlankDraft);
  const [reviewChecked, setReviewChecked] = useState(false);
  const [isDeriving, setIsDeriving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    setThemes(listCustomChromaticThemes(ownerId));
    hydrateCustomChromaticThemes(ownerId).then((loaded) => {
      if (active) setThemes(loaded);
    });

    const handleUpdated = () => {
      setThemes(listCustomChromaticThemes(ownerId));
    };
    window.addEventListener(MIMI_CHROMATIC_THEMES_UPDATED_EVENT, handleUpdated);
    return () => {
      active = false;
      window.removeEventListener(MIMI_CHROMATIC_THEMES_UPDATED_EVENT, handleUpdated);
    };
  }, [ownerId]);

  const activeTheme = activeThemeRef
    ? themes.find((t) => t.id === activeThemeRef.themeId) || null
    : null;

  const openNewBuilder = (mode: ChromaticThemeSourceKind) => {
    setErrorMsg(null);
    setStatusMsg(null);
    setBuilderMode(mode);
    setReviewChecked(mode === 'manual');

    if (mode === 'tailor_intelligence' && calibration) {
      const generated = generateChromaticThemeDraftFromTailor(calibration);
      setDraft({
        name: generated.name,
        sourceKind: 'tailor_intelligence',
        sourceProvenance: generated.sourceProvenance || '',
        adherenceMode: generated.adherenceMode,
        roles: { ...DEFAULT_ROLES, ...generated.roles },
        chromaticRelationships: generated.chromaticRelationships || '',
        tonalAtmosphere: generated.tonalAtmosphere || '',
        contrastNotes: generated.contrastNotes || '',
        saturationNotes: generated.saturationNotes || '',
        gradientDirection: generated.gradientDirection || '',
        contextualApplication: generated.contextualApplication || '',
        needsReviewConfirmation: true,
      });
      setReviewChecked(false);
    } else {
      const blank = createBlankDraft();
      blank.sourceKind = mode;
      blank.needsReviewConfirmation = mode !== 'manual';
      setDraft(blank);
    }
    setBuilderOpen(true);
  };

  const openEditTheme = (theme: CustomChromaticTheme) => {
    setErrorMsg(null);
    setStatusMsg(null);
    setBuilderMode(theme.sourceKind);
    setDraft({
      id: theme.id,
      name: theme.name,
      sourceKind: theme.sourceKind,
      sourceProvenance: theme.sourceProvenance || '',
      adherenceMode: theme.adherenceMode,
      roles: { ...theme.roles },
      chromaticRelationships: theme.chromaticRelationships || '',
      tonalAtmosphere: theme.tonalAtmosphere || '',
      contrastNotes: theme.contrastNotes || '',
      saturationNotes: theme.saturationNotes || '',
      gradientDirection: theme.gradientDirection || '',
      contextualApplication: theme.contextualApplication || '',
      needsReviewConfirmation: false,
    });
    setReviewChecked(true);
    setBuilderOpen(true);
  };

  const handleReferenceImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsDeriving(true);
    setErrorMsg(null);

    try {
      const derived = await deriveChromaticThemeDraftFromImage(file);
      setDraft({
        name: derived.name,
        sourceKind: 'visual_reference',
        sourceProvenance: derived.sourceProvenance || `Derived from ${file.name}`,
        adherenceMode: derived.adherenceMode,
        roles: { ...DEFAULT_ROLES, ...derived.roles },
        chromaticRelationships: derived.chromaticRelationships || '',
        tonalAtmosphere: derived.tonalAtmosphere || '',
        contrastNotes: derived.contrastNotes || '',
        saturationNotes: derived.saturationNotes || '',
        gradientDirection: derived.gradientDirection || '',
        contextualApplication: derived.contextualApplication || '',
        needsReviewConfirmation: true,
      });
      setReviewChecked(false);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to extract chromatic roles from this image.');
    } finally {
      setIsDeriving(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSaveTheme = () => {
    setErrorMsg(null);
    if (!draft.name.trim()) {
      setErrorMsg('Please name this chromatic theme before saving.');
      return;
    }
    if (draft.needsReviewConfirmation && !reviewChecked) {
      setErrorMsg('Confirm creator review of the drafted colors and notes before saving.');
      return;
    }

    try {
      const { theme: saved, themes: nextList } = saveCustomChromaticTheme(ownerId, {
        id: draft.id,
        name: draft.name.trim(),
        sourceKind: draft.sourceKind,
        sourceProvenance: draft.sourceProvenance.trim() || undefined,
        adherenceMode: draft.adherenceMode,
        roles: draft.roles,
        chromaticRelationships: draft.chromaticRelationships.trim() || undefined,
        tonalAtmosphere: draft.tonalAtmosphere.trim() || undefined,
        contrastNotes: draft.contrastNotes.trim() || undefined,
        saturationNotes: draft.saturationNotes.trim() || undefined,
        gradientDirection: draft.gradientDirection.trim() || undefined,
        contextualApplication: draft.contextualApplication.trim() || undefined,
        creatorReviewed: true,
      });

      setThemes(nextList);
      onSelectThemeRef(createChromaticThemeRef(saved, saved.adherenceMode));
      setBuilderOpen(false);
      setStatusMsg(
        `Saved "${saved.name}" (v${saved.version}) and bound to ${
          scope === 'brand' ? 'Brand Likeness' : 'Personal Tailor'
        }.`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not save chromatic theme.');
    }
  };

  const handleDeleteTheme = (themeId: string) => {
    const nextList = deleteCustomChromaticTheme(ownerId, themeId);
    setThemes(nextList);
    if (activeThemeRef?.themeId === themeId) {
      onSelectThemeRef(undefined);
    }
  };

  const handleToggleAdherence = (mode: ChromaticAdherenceMode) => {
    if (!activeTheme) return;
    onSelectThemeRef(createChromaticThemeRef(activeTheme, mode));
  };

  return (
    <div className="border-t border-nous-border pt-6 mt-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h4 className="font-serif italic text-xl text-nous-text">{title}</h4>
          <p className="font-sans text-xs text-nous-subtle mt-1 max-w-2xl leading-relaxed">
            {subtitle}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openNewBuilder('manual')}
            className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white text-[10px] font-mono font-semibold uppercase tracking-[0.14em] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            New Theme
          </button>
          <button
            type="button"
            onClick={() => openNewBuilder('visual_reference')}
            className="min-h-[38px] px-3.5 py-1.5 rounded-full border border-nous-border bg-white dark:bg-zinc-900 text-nous-text text-[10px] font-mono uppercase tracking-[0.14em] hover:border-[#109E6C] hover:text-[#0D7A53] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            From Image
          </button>
          {calibration && (
            <button
              type="button"
              onClick={() => openNewBuilder('tailor_intelligence')}
              className="min-h-[38px] px-3.5 py-1.5 rounded-full border border-nous-border bg-white dark:bg-zinc-900 text-nous-text text-[10px] font-mono uppercase tracking-[0.14em] hover:border-[#109E6C] hover:text-[#0D7A53] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Draft from Tailor
            </button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-2xl border border-[#109E6C]/35 bg-[#E6F7F0]/55 dark:bg-emerald-950/30 px-4 py-2.5 flex items-center justify-between gap-3">
          <span className="text-xs text-nous-text">{statusMsg}</span>
          <button
            type="button"
            onClick={() => setStatusMsg(null)}
            className="text-nous-subtle hover:text-nous-text cursor-pointer"
            aria-label="Dismiss notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Active Theme Binding & Adherence Control */}
      <div className="rounded-2xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800/80 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[9.5px] font-mono uppercase tracking-[0.16em] text-nous-subtle block">
              Active {scope === 'brand' ? 'Brand House' : 'Personal'} Theme Binding
            </span>
            <p className="text-sm font-serif font-semibold text-nous-text mt-0.5">
              {activeTheme
                ? `${activeTheme.name} (v${activeTheme.version})`
                : 'No custom chromatic theme bound (using base swatches)'}
            </p>
          </div>
          {activeTheme && (
            <div className="flex items-center gap-2">
              <div className="inline-flex p-1 rounded-xl border border-nous-border bg-white dark:bg-zinc-900">
                <button
                  type="button"
                  onClick={() => handleToggleAdherence('interpretive')}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-mono uppercase tracking-[0.12em] transition-colors cursor-pointer ${
                    (activeThemeRef?.adherenceMode || activeTheme.adherenceMode) === 'interpretive'
                      ? 'bg-[#109E6C] text-white font-semibold'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  Interpretive
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleAdherence('strict')}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-mono uppercase tracking-[0.12em] transition-colors cursor-pointer ${
                    (activeThemeRef?.adherenceMode || activeTheme.adherenceMode) === 'strict'
                      ? 'bg-[#109E6C] text-white font-semibold'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  Strict Palette
                </button>
              </div>
              <button
                type="button"
                onClick={() => onSelectThemeRef(undefined)}
                className="px-3 py-1.5 rounded-full text-[10px] font-mono uppercase tracking-[0.12em] text-nous-subtle hover:text-nous-text border border-nous-border bg-white dark:bg-zinc-900 cursor-pointer"
              >
                Unbind
              </button>
            </div>
          )}
        </div>

        {activeTheme && (
          <div className="pt-2 border-t border-nous-border/70 space-y-2">
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {ROLE_LABELS.map(({ key, label }) => (
                <div
                  key={key}
                  className="rounded-xl bg-white dark:bg-zinc-900 border border-nous-border p-2"
                >
                  <div
                    className="h-6 w-full rounded-lg border border-black/10 mb-1.5"
                    style={{ backgroundColor: activeTheme.roles[key] }}
                  />
                  <div className="text-[9px] font-mono uppercase tracking-wider text-nous-subtle">
                    {label}
                  </div>
                  <div className="text-[10px] font-mono text-nous-text uppercase">
                    {activeTheme.roles[key]}
                  </div>
                </div>
              ))}
            </div>
            {(activeTheme.tonalAtmosphere || activeTheme.chromaticRelationships) && (
              <p className="text-xs text-nous-subtle leading-relaxed">
                {[activeTheme.tonalAtmosphere, activeTheme.chromaticRelationships]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Saved Theme Library */}
      {themes.length > 0 && (
        <div className="space-y-2.5">
          <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-nous-subtle">
            Saved Theme Library ({themes.length})
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {themes.map((theme) => {
              const isSelected = activeThemeRef?.themeId === theme.id;
              return (
                <div
                  key={theme.id}
                  className={`rounded-2xl border p-4 transition-colors ${
                    isSelected
                      ? 'border-[#109E6C] bg-[#E6F7F0]/45 dark:bg-emerald-950/30'
                      : 'border-nous-border bg-white dark:bg-zinc-900/80 hover:border-[#109E6C]/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-serif text-sm font-semibold text-nous-text truncate">
                        {theme.name}
                      </div>
                      <div className="text-[10px] font-mono text-nous-subtle mt-0.5">
                        v{theme.version} · {theme.adherenceMode} ·{' '}
                        {theme.sourceKind.replace(/_/g, ' ')}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onSelectThemeRef(
                            isSelected
                              ? undefined
                              : createChromaticThemeRef(theme, theme.adherenceMode)
                          )
                        }
                        className={`px-3 py-1 rounded-full text-[10px] font-mono uppercase tracking-[0.12em] border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#109E6C] text-white border-[#109E6C] font-semibold'
                            : 'bg-[#F7F4EE] dark:bg-zinc-800 text-nous-text border-nous-border hover:border-[#109E6C]'
                        }`}
                      >
                        {isSelected ? 'Bound' : 'Use'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditTheme(theme)}
                        className="p-1.5 rounded-xl text-nous-subtle hover:text-nous-text border border-nous-border bg-white dark:bg-zinc-900 cursor-pointer"
                        title="Edit theme (creates next version)"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTheme(theme.id)}
                        className="p-1.5 rounded-xl text-nous-subtle hover:text-rose-600 border border-nous-border bg-white dark:bg-zinc-900 cursor-pointer"
                        title="Delete theme"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 mt-3">
                    {ROLE_LABELS.map(({ key, label }) => (
                      <div
                        key={key}
                        title={`${label}: ${theme.roles[key]}`}
                        className="h-4 flex-1 rounded-md border border-black/10"
                        style={{ backgroundColor: theme.roles[key] }}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Creator-Reviewed Theme Builder Drawer */}
      {builderOpen && (
        <div className="rounded-3xl border border-[#109E6C]/50 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5 shadow-xs">
          <div className="flex items-start justify-between gap-4 border-b border-nous-border pb-3.5">
            <div>
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-[#109E6C]" />
                <h5 className="font-serif text-lg font-semibold text-nous-text">
                  {draft.id ? 'Edit Chromatic Theme (Next Version)' : 'Compose Chromatic Theme'}
                </h5>
              </div>
              <p className="text-xs text-nous-subtle mt-1">
                {builderMode === 'visual_reference'
                  ? 'Upload a reference image to extract candidate chromatic roles, then refine and confirm.'
                  : builderMode === 'tailor_intelligence'
                  ? 'Synthesized from your Tailor aura and materiality. Review and refine before saving.'
                  : 'Define semantic color roles and optional chromatic relationships.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBuilderOpen(false)}
              className="p-1.5 rounded-xl text-nous-subtle hover:text-nous-text cursor-pointer"
              aria-label="Close theme builder"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {builderMode === 'visual_reference' && (
            <div className="rounded-2xl border border-dashed border-nous-border bg-[#F7F4EE] dark:bg-zinc-800/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-nous-text">
                  Derive chromatic roles from reference image
                </div>
                <div className="text-[11px] text-nous-subtle mt-0.5">
                  {draft.sourceProvenance || 'Upload any JPG, PNG, or WebP still to sample roles.'}
                </div>
              </div>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleReferenceImageUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isDeriving}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[38px] px-4 py-1.5 rounded-full border border-[#109E6C] bg-white dark:bg-zinc-900 text-[#0D7A53] dark:text-emerald-300 text-[10px] font-mono uppercase tracking-[0.14em] hover:bg-[#109E6C] hover:text-white transition-colors cursor-pointer"
                >
                  {isDeriving ? 'Sampling...' : 'Choose Reference Image'}
                </button>
              </div>
            </div>
          )}

          {/* Theme Name & Default Adherence */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2 space-y-1.5">
              <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                Theme Name
              </label>
              <input
                type="text"
                value={draft.name}
                onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="e.g., Limestone Dusk & Oxblood"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-sm font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                Default Adherence
              </label>
              <select
                value={draft.adherenceMode}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    adherenceMode: e.target.value as ChromaticAdherenceMode,
                  }))
                }
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-xs font-mono text-nous-text focus:outline-none focus:border-[#109E6C]"
              >
                <option value="interpretive">Interpretive Guidance (relationships)</option>
                <option value="strict">Strict Palette Adherence (exact roles)</option>
              </select>
            </div>
          </div>

          {/* 6 Semantic Color Roles */}
          <div>
            <div className="text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle mb-2">
              Semantic Chromatic Roles
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {ROLE_LABELS.map(({ key, label, hint }) => (
                <div
                  key={key}
                  className="rounded-2xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800/80 p-2.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-nous-text">
                      {label}
                    </span>
                    <input
                      type="color"
                      value={draft.roles[key]}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          roles: { ...prev.roles, [key]: e.target.value.toUpperCase() },
                        }))
                      }
                      aria-label={`${label} color picker`}
                      className="w-6 h-6 rounded-md border border-nous-border bg-white cursor-pointer p-0"
                    />
                  </div>
                  <input
                    type="text"
                    value={draft.roles[key]}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        roles: { ...prev.roles, [key]: e.target.value.toUpperCase() },
                      }))
                    }
                    className="w-full px-2 py-1 rounded-lg border border-nous-border bg-white dark:bg-zinc-900 text-[11px] font-mono text-nous-text"
                  />
                  <div className="text-[10px] text-nous-subtle leading-tight">{hint}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Optional Chromatic Relationships & Atmospheric Write-ins */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                Chromatic Relationships (Optional)
              </label>
              <textarea
                rows={2}
                value={draft.chromaticRelationships}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, chromaticRelationships: e.target.value }))
                }
                placeholder="How primary, neutral, and accent tones hold tension or harmony..."
                className="w-full px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                Tonal Atmosphere (Optional)
              </label>
              <textarea
                rows={2}
                value={draft.tonalAtmosphere}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, tonalAtmosphere: e.target.value }))
                }
                placeholder="e.g., Quiet overcast mineral light with restrained warm undertones"
                className="w-full px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                Contrast &amp; Saturation Notes (Optional)
              </label>
              <input
                type="text"
                value={draft.contrastNotes}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, contrastNotes: e.target.value }))
                }
                placeholder="e.g., High ink-to-paper contrast, muted mid-tone saturation"
                className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                Gradients &amp; Contextual Application (Optional)
              </label>
              <input
                type="text"
                value={draft.contextualApplication}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, contextualApplication: e.target.value }))
                }
                placeholder="e.g., Flat mineral fields in print; subtle warm-to-ink veil in motion"
                className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>
          </div>

          {/* Creator Review Gate */}
          {draft.needsReviewConfirmation && (
            <label className="flex items-start gap-2.5 rounded-2xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800/80 p-3.5 cursor-pointer">
              <input
                type="checkbox"
                checked={reviewChecked}
                onChange={(e) => setReviewChecked(e.target.checked)}
                className="mt-0.5 accent-[#109E6C]"
              />
              <span className="text-xs text-nous-text leading-relaxed">
                I have reviewed these derived or generated chromatic roles and confirm saving them
                as a versioned theme in my library.
              </span>
            </label>
          )}

          {errorMsg && <p className="text-xs text-rose-600">{errorMsg}</p>}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-nous-border">
            <button
              type="button"
              onClick={() => setBuilderOpen(false)}
              className="min-h-[38px] px-4 py-1.5 rounded-full border border-nous-border bg-white dark:bg-zinc-900 text-nous-subtle hover:text-nous-text text-[10px] font-mono uppercase tracking-[0.14em] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveTheme}
              className="min-h-[38px] px-4 py-1.5 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white text-[10px] font-mono font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Save Reviewed Theme
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
