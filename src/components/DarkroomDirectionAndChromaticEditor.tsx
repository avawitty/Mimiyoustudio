import React, { useState } from 'react';
import {
  Camera,
  Check,
  Compass,
  Copy,
  Layers,
  Loader2,
  Palette,
  Plus,
  RotateCcw,
  Sparkles,
  Sun,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  ChromaticCalibrationProfile,
  ChromaticSwatchRole,
  EditableChromaticSwatch,
  TreatmentArtDirectionSpec,
} from '../types';
import {
  CHROMATIC_SWATCH_ROLES,
  normalizeChromaticCalibration,
  normalizeHexColor,
  parseArtDirectionBriefLocally,
} from '../utils/treatmentCompiler';
import { analyzeDarkroomArtDirection } from '../services/geminiService';
import { useUser } from '../contexts/UserContext';

export interface DarkroomDirectionAndChromaticEditorProps {
  /** Which panels to render; defaults to both. */
  sections?: Array<'artDirection' | 'chromatic'>;
  /** Compact density for inspector rails (e.g., Compare Lab / Treatments rail). */
  compact?: boolean;
  /** Active image URL (if any) used by the AI Vision Art Direction Analyzer. */
  activeImageUrl?: string | null;
  activeImageLabel?: string;
  /** Art Direction state */
  artDirection: TreatmentArtDirectionSpec;
  onArtDirectionChange: (next: TreatmentArtDirectionSpec) => void;
  /** Chromatic Calibration state */
  chromatic: ChromaticCalibrationProfile;
  onChromaticChange: (next: ChromaticCalibrationProfile) => void;
  /** Optional baseline chromatic profile for "Reset to Measured" */
  measuredChromaticBaseline?: ChromaticCalibrationProfile | null;
  /** Optional callback when analyzer suggests a fresh palette from AI Vision */
  onApplySuggestedPalette?: (hexes: string[]) => void;
  /** Optional callback to persist directly as a new revision (used inside Treatments rail) */
  onCommitRevision?: () => void;
  commitLabel?: string;
  isCommitting?: boolean;
}

const ROLE_LABELS: Record<ChromaticSwatchRole, string> = {
  shadow: 'Shadow',
  ground: 'Ground',
  surface: 'Surface',
  midtone: 'Midtone',
  accent: 'Accent',
  highlight: 'Highlight',
};

const QUICK_SWATCH_PRESETS: Array<{ hex: string; label: string; role: ChromaticSwatchRole }> = [
  { hex: '#141413', label: 'Archival Ink', role: 'shadow' },
  { hex: '#38464F', label: 'Slate Cast', role: 'ground' },
  { hex: '#8A8174', label: 'Mineral Taupe', role: 'midtone' },
  { hex: '#B97B4A', label: 'Burnished Ochre', role: 'accent' },
  { hex: '#F3EFE8', label: 'Limestone Ivory', role: 'highlight' },
];

export const DarkroomDirectionAndChromaticEditor: React.FC<
  DarkroomDirectionAndChromaticEditorProps
> = ({
  sections = ['artDirection', 'chromatic'],
  compact = false,
  activeImageUrl,
  activeImageLabel,
  artDirection,
  onArtDirectionChange,
  chromatic,
  onChromaticChange,
  measuredChromaticBaseline,
  onApplySuggestedPalette,
  onCommitRevision,
  commitLabel = 'Save Calibrated Revision',
  isCommitting = false,
}) => {
  const { login } = useUser();
  const [briefInput, setBriefInput] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisNote, setAnalysisNote] = useState<string | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [showExtendedDirection, setShowExtendedDirection] = useState(false);
  const [hexDrafts, setHexDrafts] = useState<Record<string, string>>({});

  const showArtDirection = sections.includes('artDirection');
  const showChromatic = sections.includes('chromatic');

  const safeChromatic = normalizeChromaticCalibration(chromatic);
  const totalPct = Math.max(
    1,
    safeChromatic.swatches.reduce((acc, s) => acc + Math.max(1, s.percentage), 0)
  );

  const handleCopyHex = (hex: string) => {
    try {
      navigator.clipboard?.writeText(hex);
    } catch {
      // ignore clipboard errors in restricted frames
    }
    setCopiedHex(hex);
    setTimeout(() => setCopiedHex((prev) => (prev === hex ? null : prev)), 1300);
  };

  const updateArtField = <K extends keyof TreatmentArtDirectionSpec>(
    key: K,
    value: TreatmentArtDirectionSpec[K]
  ) => {
    onArtDirectionChange({
      ...artDirection,
      [key]: value,
      analysisOrigin: 'manual',
      updatedAt: Date.now(),
    });
  };

  const handleAnalyzeLocalBrief = () => {
    const sourceText =
      briefInput.trim() ||
      [
        artDirection.artDirectionSummary,
        artDirection.compositionDirection,
        artDirection.materialsAndTexture,
        artDirection.lightingDirection,
      ]
        .filter(Boolean)
        .join(' ');
    const parsed = parseArtDirectionBriefLocally(sourceText);
    onArtDirectionChange({
      ...parsed,
      analyzedSourceLabel: activeImageLabel || 'Editorial Brief',
      analysisOrigin: 'brief',
      updatedAt: Date.now(),
    });
    setAnalysisError(null);
    setAnalysisNote('Parsed brief into structured composition, materials, and lighting directives.');
  };

  const handleAnalyzeWithVision = async () => {
    if (!activeImageUrl && !briefInput.trim()) {
      handleAnalyzeLocalBrief();
      return;
    }
    setIsAnalyzing(true);
    setAnalysisError(null);
    setAnalysisNote(null);
    try {
      const result = await analyzeDarkroomArtDirection({
        imageUrl: activeImageUrl,
        imageName: activeImageLabel,
        brief: briefInput.trim() || undefined,
      });
      onArtDirectionChange({
        artDirectionSummary: result.artDirectionSummary,
        compositionDirection: result.compositionDirection,
        materialsAndTexture: result.materialsAndTexture,
        lightingDirection: result.lightingDirection,
        cameraAndFraming: result.cameraAndFraming || artDirection.cameraAndFraming,
        moodAndAtmosphere: result.moodAndAtmosphere || artDirection.moodAndAtmosphere,
        analyzedSourceLabel: activeImageLabel || (briefInput.trim() ? 'Brief + AI Vision' : 'Reference Plate'),
        analysisOrigin: result.fallback ? 'brief' : 'ai_vision',
        updatedAt: Date.now(),
      });
      if (result.suggestedPalette && result.suggestedPalette.length > 0 && onApplySuggestedPalette) {
        onApplySuggestedPalette(result.suggestedPalette);
      }
      setAnalysisNote(
        result.fallback
          ? 'Local structured breakdown populated (live vision unavailable).'
          : activeImageUrl
            ? 'AI Vision analyzed art direction, framing, materials, and lighting.'
            : 'AI Art Director analyzed your brief into structured directives.'
      );
    } catch (err: any) {
      setAnalysisError(err?.message || 'Art direction analysis failed.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const updateSwatch = (id: string, patch: Partial<EditableChromaticSwatch>) => {
    const nextSwatches = safeChromatic.swatches.map((sw) =>
      sw.id === id ? { ...sw, ...patch } : sw
    );
    onChromaticChange({
      ...safeChromatic,
      swatches: nextSwatches,
      isCustomEdited: true,
    });
  };

  const handleCommitHexDraft = (id: string, fallbackHex: string) => {
    const draft = hexDrafts[id];
    if (draft === undefined) return;
    const normalized = normalizeHexColor(draft, fallbackHex);
    updateSwatch(id, { hex: normalized });
    setHexDrafts((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
  };

  const handleAddSwatch = () => {
    if (safeChromatic.swatches.length >= 8) return;
    const preset =
      QUICK_SWATCH_PRESETS[safeChromatic.swatches.length % QUICK_SWATCH_PRESETS.length];
    const nextSwatch: EditableChromaticSwatch = {
      id: `sw_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      hex: preset.hex,
      label: preset.label,
      role: preset.role,
      percentage: 12,
    };
    onChromaticChange({
      ...safeChromatic,
      swatches: [...safeChromatic.swatches, nextSwatch],
      isCustomEdited: true,
    });
  };

  const handleRemoveSwatch = (id: string) => {
    if (safeChromatic.swatches.length <= 1) return;
    onChromaticChange({
      ...safeChromatic,
      swatches: safeChromatic.swatches.filter((s) => s.id !== id),
      isCustomEdited: true,
    });
  };

  const handleResetChromatic = () => {
    if (!measuredChromaticBaseline) return;
    setHexDrafts({});
    onChromaticChange({
      ...normalizeChromaticCalibration(measuredChromaticBaseline),
      isCustomEdited: false,
    });
  };

  return (
    <div className={compact ? 'space-y-4' : 'space-y-6'}>
      {showArtDirection && (
        <section
          aria-label="Art Direction, Composition, Materials & Lighting Analyzer"
          className={`border border-black/12 dark:border-white/12 bg-white dark:bg-[#171615] ${
            compact ? 'p-3.5 space-y-3' : 'p-5 space-y-4'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-black/8 dark:border-white/8">
            <div>
              <div className="flex items-center gap-2 text-[9px] font-mono uppercase tracking-[0.22em] text-black/55 dark:text-white/55">
                <Compass className="w-3.5 h-3.5 text-[#8A5A36] dark:text-[#D9B694]" />
                <span>Art Direction · Composition · Materials · Lighting</span>
              </div>
              <p className="mt-1 text-[11px] font-serif italic text-black/65 dark:text-white/65">
                Analyze an image or editorial brief, then refine each structural directive directly into the treatment specification.
              </p>
            </div>
            <div className="flex items-center gap-2 text-[9px] font-mono uppercase tracking-[0.16em] text-black/45 dark:text-white/45">
              <span>
                {artDirection.analysisOrigin === 'ai_vision'
                  ? 'AI Vision'
                  : artDirection.analysisOrigin === 'optical'
                    ? 'Optical'
                    : artDirection.analysisOrigin === 'brief'
                      ? 'Brief'
                      : 'Edited'}
              </span>
            </div>
          </div>

          {/* Analyzer Input Row */}
          <div className="space-y-2">
            <label className="block text-[9px] font-mono uppercase tracking-[0.2em] text-black/50 dark:text-white/50">
              Direction Brief or Analyzer Focus
            </label>
            <div className={`flex ${compact ? 'flex-col' : 'flex-col sm:flex-row'} gap-2`}>
              <input
                type="text"
                value={briefInput}
                onChange={(e) => setBriefInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !isAnalyzing) {
                    e.preventDefault();
                    handleAnalyzeWithVision();
                  }
                }}
                placeholder={
                  activeImageUrl
                    ? 'Optional focus (e.g. "study alabaster skin, asymmetric margin, north light")...'
                    : 'Paste an art-direction brief to decompose into composition, materials & lighting...'
                }
                className="flex-1 min-w-0 px-3 py-2 text-[11px] bg-[#FAF8F5] dark:bg-[#11100F] border border-black/15 dark:border-white/15 text-black dark:text-white placeholder:text-black/35 dark:placeholder:text-white/35 focus:outline-none focus:border-black dark:focus:border-white"
              />
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleAnalyzeWithVision}
                  disabled={isAnalyzing}
                  className="px-3 py-2 bg-black text-white dark:bg-white dark:text-black text-[9px] font-mono uppercase tracking-[0.18em] flex items-center gap-1.5 whitespace-nowrap hover:opacity-90 disabled:opacity-45 cursor-pointer transition-opacity"
                >
                  {isAnalyzing ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Sparkles className="w-3 h-3" />
                  )}
                  <span>{activeImageUrl ? 'Analyze Plate' : 'Analyze Brief'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleAnalyzeLocalBrief}
                  disabled={isAnalyzing}
                  title="Instant local parse without AI call"
                  className="px-2.5 py-2 border border-black/15 dark:border-white/15 text-[9px] font-mono uppercase tracking-[0.16em] text-black/70 dark:text-white/70 hover:border-black dark:hover:border-white whitespace-nowrap flex items-center gap-1 cursor-pointer"
                >
                  <Wand2 className="w-3 h-3" />
                  <span>Quick Parse</span>
                </button>
              </div>
            </div>
            {analysisNote && (
              <p className="text-[10px] font-mono text-emerald-700 dark:text-emerald-300">
                {analysisNote}
              </p>
            )}
            {analysisError && (
              <div
                role="alert"
                className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2"
              >
                <p className="text-[11px] font-sans text-amber-900 dark:text-amber-200 flex-1 min-w-[180px]">
                  {analysisError}
                </p>
                {/sign in|auth|token/i.test(analysisError) && (
                  <button
                    type="button"
                    onClick={() => void login()}
                    className="shrink-0 px-2.5 py-1 rounded-full bg-nous-text text-nous-base font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    Sign in with Google
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Four Structured Editable Directive Fields */}
          <div className={`grid grid-cols-1 ${compact ? 'gap-2.5' : 'md:grid-cols-2 gap-3.5'}`}>
            <div className="space-y-1">
              <label className="flex items-center gap-1.5 text-[9px] font-mono uppercase tracking-[0.18em] text-black/60 dark:text-white/60">
                <Compass className="w-3 h-3" />
                <span>Art Direction Thesis</span>
              </label>
              <textarea
                rows={compact ? 2 : 3}
                value={artDirection.artDirectionSummary}
                onChange={(e) => updateArtField('artDirectionSummary', e.target.value)}
                placeholder="Overall visual world, institutional register, editorial tone..."
                className="w-full px-2.5 py-2 text-[11px] leading-relaxed bg-[#FAF8F5] dark:bg-[#11100F] border border-black/15 dark:border-white/15 text-black dark:text-white placeholder:text-black/35 dark:placeholder:text-white/35 focus:outline-none focus:border-black dark:focus:border-white resize-y"
              />
            </div>

            <div className="space-y-1">
              <label className="flex items-center gap-1.5 text-[9px] font-mono uppercase tracking-[0.18em] text-black/60 dark:text-white/60">
                <Camera className="w-3 h-3" />
                <span>Composition &amp; Framing</span>
              </label>
              <textarea
                rows={compact ? 2 : 3}
                value={artDirection.compositionDirection}
                onChange={(e) => updateArtField('compositionDirection', e.target.value)}
                placeholder="Margins, negative space, focal axis, subject placement, lens perspective..."
                className="w-full px-2.5 py-2 text-[11px] leading-relaxed bg-[#FAF8F5] dark:bg-[#11100F] border border-black/15 dark:border-white/15 text-black dark:text-white placeholder:text-black/35 dark:placeholder:text-white/35 focus:outline-none focus:border-black dark:focus:border-white resize-y"
              />
            </div>

            <div className="space-y-1">
              <label className="flex items-center gap-1.5 text-[9px] font-mono uppercase tracking-[0.18em] text-black/60 dark:text-white/60">
                <Layers className="w-3 h-3" />
                <span>Materials &amp; Surface Tactility</span>
              </label>
              <textarea
                rows={compact ? 2 : 3}
                value={artDirection.materialsAndTexture}
                onChange={(e) => updateArtField('materialsAndTexture', e.target.value)}
                placeholder="Porcelain matte, brushed steel, uncoated cotton rag, raw silk, silver-halide grain..."
                className="w-full px-2.5 py-2 text-[11px] leading-relaxed bg-[#FAF8F5] dark:bg-[#11100F] border border-black/15 dark:border-white/15 text-black dark:text-white placeholder:text-black/35 dark:placeholder:text-white/35 focus:outline-none focus:border-black dark:focus:border-white resize-y"
              />
            </div>

            <div className="space-y-1">
              <label className="flex items-center gap-1.5 text-[9px] font-mono uppercase tracking-[0.18em] text-black/60 dark:text-white/60">
                <Sun className="w-3 h-3" />
                <span>Lighting Direction &amp; Quality</span>
              </label>
              <textarea
                rows={compact ? 2 : 3}
                value={artDirection.lightingDirection}
                onChange={(e) => updateArtField('lightingDirection', e.target.value)}
                placeholder="Key angle, north-window diffusion, chiaroscuro falloff, specular halation..."
                className="w-full px-2.5 py-2 text-[11px] leading-relaxed bg-[#FAF8F5] dark:bg-[#11100F] border border-black/15 dark:border-white/15 text-black dark:text-white placeholder:text-black/35 dark:placeholder:text-white/35 focus:outline-none focus:border-black dark:focus:border-white resize-y"
              />
            </div>
          </div>

          {/* Optional Extended Optics & Atmosphere */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowExtendedDirection((v) => !v)}
              className="text-[9px] font-mono uppercase tracking-[0.18em] text-black/55 dark:text-white/55 hover:text-black dark:hover:text-white underline underline-offset-4 cursor-pointer"
            >
              {showExtendedDirection
                ? 'Hide Optics & Atmospheric Register'
                : '+ Camera Optics & Atmospheric Register'}
            </button>
            {showExtendedDirection && (
              <div className={`mt-2.5 grid grid-cols-1 ${compact ? 'gap-2' : 'md:grid-cols-2 gap-3'}`}>
                <div className="space-y-1">
                  <label className="block text-[9px] font-mono uppercase tracking-[0.18em] text-black/50 dark:text-white/50">
                    Camera &amp; Optics
                  </label>
                  <input
                    type="text"
                    value={artDirection.cameraAndFraming || ''}
                    onChange={(e) => updateArtField('cameraAndFraming', e.target.value)}
                    placeholder="Medium-format 80mm, shallow focal plane, orthographic eye-level..."
                    className="w-full px-2.5 py-1.5 text-[11px] bg-[#FAF8F5] dark:bg-[#11100F] border border-black/15 dark:border-white/15 text-black dark:text-white focus:outline-none focus:border-black dark:focus:border-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[9px] font-mono uppercase tracking-[0.18em] text-black/50 dark:text-white/50">
                    Mood &amp; Atmosphere
                  </label>
                  <input
                    type="text"
                    value={artDirection.moodAndAtmosphere || ''}
                    onChange={(e) => updateArtField('moodAndAtmosphere', e.target.value)}
                    placeholder="Monastic stillness, high-fashion glacial poise, warm archival intimacy..."
                    className="w-full px-2.5 py-1.5 text-[11px] bg-[#FAF8F5] dark:bg-[#11100F] border border-black/15 dark:border-white/15 text-black dark:text-white focus:outline-none focus:border-black dark:focus:border-white"
                  />
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {showChromatic && (
        <section
          aria-label="Editable Chromatic Calibration"
          className={`border border-black/12 dark:border-white/12 bg-white dark:bg-[#171615] ${
            compact ? 'p-3.5 space-y-3' : 'p-5 space-y-4'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-black/8 dark:border-white/8">
            <div>
              <div className="flex items-center gap-2 text-[9px] font-mono uppercase tracking-[0.22em] text-black/55 dark:text-white/55">
                <Palette className="w-3.5 h-3.5 text-[#8A5A36] dark:text-[#D9B694]" />
                <span>Chromatic Calibration · Editable Palette &amp; Casts</span>
              </div>
              <p className="mt-0.5 text-[11px] font-serif italic text-black/60 dark:text-white/60">
                Edit hex anchors, tonal roles, shadow/highlight casts, and Kelvin bias live.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {measuredChromaticBaseline && safeChromatic.isCustomEdited && (
                <button
                  type="button"
                  onClick={handleResetChromatic}
                  className="px-2.5 py-1 border border-black/15 dark:border-white/15 text-[9px] font-mono uppercase tracking-[0.15em] text-black/65 dark:text-white/65 hover:border-black dark:hover:border-white flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset Measured</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleAddSwatch}
                disabled={safeChromatic.swatches.length >= 8}
                className="px-2.5 py-1 border border-black/20 dark:border-white/20 text-[9px] font-mono uppercase tracking-[0.15em] text-black dark:text-white hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black disabled:opacity-40 flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Plus className="w-3 h-3" />
                <span>Add Swatch</span>
              </button>
            </div>
          </div>

          {/* Live Proportional Chromatic Bar */}
          <div
            className="w-full h-3.5 flex overflow-hidden border border-black/15 dark:border-white/15"
            aria-label="Proportional chromatic palette bar"
          >
            {safeChromatic.swatches.map((sw) => (
              <div
                key={`bar_${sw.id}`}
                style={{
                  backgroundColor: sw.hex,
                  width: `${Math.max(4, (Math.max(1, sw.percentage) / totalPct) * 100)}%`,
                }}
                title={`${sw.label} · ${sw.hex} (${sw.percentage}%)`}
                className="h-full transition-all duration-200"
              />
            ))}
          </div>

          {/* Editable Swatches List */}
          <div className={`grid grid-cols-1 ${compact ? 'gap-2' : 'sm:grid-cols-2 gap-2.5'}`}>
            {safeChromatic.swatches.map((sw) => {
              const draftVal = hexDrafts[sw.id] ?? sw.hex;
              return (
                <div
                  key={sw.id}
                  className="flex items-center gap-2 p-2 border border-black/10 dark:border-white/10 bg-[#FAF8F5] dark:bg-[#11100F]"
                >
                  <label
                    className="relative w-8 h-8 shrink-0 border border-black/20 dark:border-white/20 cursor-pointer overflow-hidden"
                    style={{ backgroundColor: sw.hex }}
                    title={`Pick color for ${sw.label}`}
                  >
                    <input
                      type="color"
                      aria-label={`Color picker for ${sw.label}`}
                      value={sw.hex}
                      onChange={(e) => {
                        const nextHex = normalizeHexColor(e.target.value, sw.hex);
                        setHexDrafts((prev) => {
                          const copy = { ...prev };
                          delete copy[sw.id];
                          return copy;
                        });
                        updateSwatch(sw.id, { hex: nextHex });
                      }}
                      className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                    />
                  </label>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        aria-label={`Label for swatch ${sw.hex}`}
                        value={sw.label}
                        onChange={(e) => updateSwatch(sw.id, { label: e.target.value })}
                        className="flex-1 min-w-0 bg-transparent border-b border-transparent focus:border-black/30 dark:focus:border-white/30 text-[11px] font-medium text-black dark:text-white focus:outline-none"
                      />
                      <select
                        aria-label={`Role for ${sw.label}`}
                        value={sw.role}
                        onChange={(e) =>
                          updateSwatch(sw.id, { role: e.target.value as ChromaticSwatchRole })
                        }
                        className="bg-transparent text-[9px] font-mono uppercase tracking-[0.12em] text-black/65 dark:text-white/65 border border-black/12 dark:border-white/12 px-1 py-0.5 focus:outline-none"
                      >
                        {CHROMATIC_SWATCH_ROLES.map((r) => (
                          <option key={r} value={r} className="bg-white dark:bg-[#171615]">
                            {ROLE_LABELS[r]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        aria-label={`Hex code for ${sw.label}`}
                        value={draftVal}
                        onChange={(e) =>
                          setHexDrafts((prev) => ({ ...prev, [sw.id]: e.target.value }))
                        }
                        onBlur={() => handleCommitHexDraft(sw.id, sw.hex)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleCommitHexDraft(sw.id, sw.hex);
                          }
                        }}
                        className="w-[74px] px-1.5 py-0.5 text-[10px] font-mono uppercase bg-white dark:bg-[#191817] border border-black/15 dark:border-white/15 text-black dark:text-white tabular-nums focus:outline-none focus:border-black dark:focus:border-white"
                      />
                      <div className="flex items-center gap-1 text-[9px] font-mono text-black/55 dark:text-white/55 tabular-nums">
                        <input
                          type="number"
                          min={1}
                          max={100}
                          aria-label={`Weight percent for ${sw.label}`}
                          value={sw.percentage}
                          onChange={(e) =>
                            updateSwatch(sw.id, {
                              percentage: Math.max(1, Math.min(100, Number(e.target.value) || 1)),
                            })
                          }
                          className="w-11 px-1 py-0.5 text-[10px] font-mono bg-white dark:bg-[#191817] border border-black/12 dark:border-white/12 text-black dark:text-white text-right tabular-nums focus:outline-none"
                        />
                        <span>%</span>
                      </div>
                      <div className="ml-auto flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleCopyHex(sw.hex)}
                          title={`Copy ${sw.hex}`}
                          className="p-1 text-black/45 dark:text-white/45 hover:text-black dark:hover:text-white cursor-pointer"
                        >
                          {copiedHex === sw.hex ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                        {safeChromatic.swatches.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveSwatch(sw.id)}
                            title={`Remove ${sw.label}`}
                            className="p-1 text-black/40 dark:text-white/40 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Shadow Cast, Highlight Cast, Kelvin Bias & Harmony */}
          <div className={`grid grid-cols-1 ${compact ? 'gap-2.5' : 'md:grid-cols-2 gap-3'} pt-2 border-t border-black/8 dark:border-white/8`}>
            <div className="flex items-center justify-between gap-2 p-2.5 border border-black/10 dark:border-white/10 bg-[#FAF8F5] dark:bg-[#11100F]">
              <div className="flex items-center gap-2 min-w-0">
                <label
                  className="relative w-6 h-6 shrink-0 border border-black/20 dark:border-white/20 cursor-pointer"
                  style={{ backgroundColor: safeChromatic.shadowCastHex }}
                >
                  <input
                    type="color"
                    aria-label="Shadow Cast Hex Picker"
                    value={safeChromatic.shadowCastHex}
                    onChange={(e) =>
                      onChromaticChange({
                        ...safeChromatic,
                        shadowCastHex: normalizeHexColor(e.target.value, safeChromatic.shadowCastHex),
                        isCustomEdited: true,
                      })
                    }
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                </label>
                <span className="text-[9px] font-mono uppercase tracking-[0.16em] text-black/60 dark:text-white/60 whitespace-nowrap">
                  Shadow Cast
                </span>
              </div>
              <input
                type="text"
                aria-label="Shadow Cast Hex"
                value={hexDrafts.__shadow ?? safeChromatic.shadowCastHex}
                onChange={(e) => setHexDrafts((p) => ({ ...p, __shadow: e.target.value }))}
                onBlur={() => {
                  const nextHex = normalizeHexColor(
                    hexDrafts.__shadow ?? safeChromatic.shadowCastHex,
                    safeChromatic.shadowCastHex
                  );
                  setHexDrafts((p) => {
                    const c = { ...p };
                    delete c.__shadow;
                    return c;
                  });
                  onChromaticChange({
                    ...safeChromatic,
                    shadowCastHex: nextHex,
                    isCustomEdited: true,
                  });
                }}
                className="w-[78px] px-1.5 py-0.5 text-[10px] font-mono uppercase bg-white dark:bg-[#191817] border border-black/15 dark:border-white/15 text-black dark:text-white tabular-nums focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between gap-2 p-2.5 border border-black/10 dark:border-white/10 bg-[#FAF8F5] dark:bg-[#11100F]">
              <div className="flex items-center gap-2 min-w-0">
                <label
                  className="relative w-6 h-6 shrink-0 border border-black/20 dark:border-white/20 cursor-pointer"
                  style={{ backgroundColor: safeChromatic.highlightCastHex }}
                >
                  <input
                    type="color"
                    aria-label="Highlight Cast Hex Picker"
                    value={safeChromatic.highlightCastHex}
                    onChange={(e) =>
                      onChromaticChange({
                        ...safeChromatic,
                        highlightCastHex: normalizeHexColor(
                          e.target.value,
                          safeChromatic.highlightCastHex
                        ),
                        isCustomEdited: true,
                      })
                    }
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                </label>
                <span className="text-[9px] font-mono uppercase tracking-[0.16em] text-black/60 dark:text-white/60 whitespace-nowrap">
                  Highlight Cast
                </span>
              </div>
              <input
                type="text"
                aria-label="Highlight Cast Hex"
                value={hexDrafts.__highlight ?? safeChromatic.highlightCastHex}
                onChange={(e) => setHexDrafts((p) => ({ ...p, __highlight: e.target.value }))}
                onBlur={() => {
                  const nextHex = normalizeHexColor(
                    hexDrafts.__highlight ?? safeChromatic.highlightCastHex,
                    safeChromatic.highlightCastHex
                  );
                  setHexDrafts((p) => {
                    const c = { ...p };
                    delete c.__highlight;
                    return c;
                  });
                  onChromaticChange({
                    ...safeChromatic,
                    highlightCastHex: nextHex,
                    isCustomEdited: true,
                  });
                }}
                className="w-[78px] px-1.5 py-0.5 text-[10px] font-mono uppercase bg-white dark:bg-[#191817] border border-black/15 dark:border-white/15 text-black dark:text-white tabular-nums focus:outline-none"
              />
            </div>

            <div className="p-2.5 border border-black/10 dark:border-white/10 bg-[#FAF8F5] dark:bg-[#11100F] space-y-1.5">
              <div className="flex items-center justify-between text-[9px] font-mono uppercase tracking-[0.16em] text-black/60 dark:text-white/60">
                <span>Color Temp (Kelvin)</span>
                <span className="text-black dark:text-white tabular-nums">
                  {safeChromatic.kelvinEstimate}K ·{' '}
                  {safeChromatic.kelvinEstimate <= 4200
                    ? 'Warm Tungsten'
                    : safeChromatic.kelvinEstimate >= 6400
                      ? 'Cool Daylight'
                      : 'Balanced'}
                </span>
              </div>
              <input
                type="range"
                min={2600}
                max={9000}
                step={100}
                aria-label="Chromatic Color Temperature Kelvin"
                value={safeChromatic.kelvinEstimate}
                onChange={(e) =>
                  onChromaticChange({
                    ...safeChromatic,
                    kelvinEstimate: Number(e.target.value),
                    isCustomEdited: true,
                  })
                }
                className="w-full accent-black dark:accent-white cursor-pointer"
              />
            </div>

            <div className="p-2.5 border border-black/10 dark:border-white/10 bg-[#FAF8F5] dark:bg-[#11100F] space-y-1">
              <label className="block text-[9px] font-mono uppercase tracking-[0.16em] text-black/60 dark:text-white/60">
                Chromatic Harmony Register
              </label>
              <input
                type="text"
                aria-label="Chromatic Harmony Register"
                value={safeChromatic.harmonyLabel}
                onChange={(e) =>
                  onChromaticChange({
                    ...safeChromatic,
                    harmonyLabel: e.target.value,
                    isCustomEdited: true,
                  })
                }
                placeholder="e.g. Split-Complementary Porcelain & Pewter"
                className="w-full px-2 py-1 text-[11px] bg-white dark:bg-[#191817] border border-black/12 dark:border-white/12 text-black dark:text-white focus:outline-none focus:border-black dark:focus:border-white"
              />
            </div>
          </div>
        </section>
      )}

      {onCommitRevision && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onCommitRevision}
            disabled={isCommitting}
            className="px-4 py-2 bg-black text-white dark:bg-white dark:text-black text-[9px] font-mono uppercase tracking-[0.2em] hover:opacity-90 disabled:opacity-45 whitespace-nowrap cursor-pointer"
          >
            {isCommitting ? 'Saving Revision…' : commitLabel}
          </button>
        </div>
      )}
    </div>
  );
};
