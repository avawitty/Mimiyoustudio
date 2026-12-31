import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Camera,
  Check,
  Code2,
  Compass,
  Globe,
  Layers,
  Lock,
  Save,
  Shield,
  Sliders,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  BiosemioticMode,
  LinguisticSignatureRecord,
  SpecimenRecord,
  StudioContextPanelKey,
  StudioGroundingSource,
  StudioLensId,
  StudioLensSelection,
  StudioOutputType,
  StudioPrivacyLevel,
  StudioProtocolPreset,
  StudioResearchDepth,
  StudioSessionConfig,
  StudioWritebackPolicy,
  ToneTag,
} from '../types';
import {
  STUDIO_LENS_CATALOG,
  STUDIO_OUTPUT_TYPE_CATALOG,
} from '../utils/studioInstrumentRegistry';
import { BIOSEMIOTIC_MODES } from '../services/biosemiotics';
import { SonicSignatureTailorControl } from './SonicSignatureTailorControl';

interface StudioContextPanelProps {
  activePanel: StudioContextPanelKey | null;
  onClose: () => void;
  config: StudioSessionConfig;
  // Lenses
  activeLenses: StudioLensSelection[];
  onToggleLens: (id: StudioLensId) => void;
  onUpdateLensWeight: (id: StudioLensId, weight: number) => void;
  onSetBiosemioticMode: (mode: BiosemioticMode) => void;
  // Grounding
  onSetGroundingEnabled: (enabled: boolean) => void;
  onToggleGroundingSource: (source: StudioGroundingSource) => void;
  onSetResearchDepth: (depth: StudioResearchDepth) => void;
  onSetRequireCitations: (req: boolean) => void;
  onSetUseMaps: (maps: boolean) => void;
  // Specimens
  specimens: SpecimenRecord[];
  selectedSpecimenIds: string[];
  onToggleSpecimen: (id: string) => void;
  // DNA & Aesthetic Intelligence
  tailorScope: {
    prose: boolean;
    spark: boolean;
    plates: boolean;
    weight?: number;
    semioticCulturalCurrency?: 'contemporary' | 'balanced' | 'archival';
    semioticGuidanceCue?: string;
  };
  brandLikeness?: {
    enabled: boolean;
    brandName: string;
    brandThesis?: string;
  };
  onUpdateTailorScope: (
    patch: Partial<{
      tailorDna: boolean;
      prose: boolean;
      spark: boolean;
      plates: boolean;
      weight: number;
      semioticCulturalCurrency: 'contemporary' | 'balanced' | 'archival';
      semioticGuidanceCue: string;
      brandLikeness: boolean;
      linguisticSignature: boolean;
      tasteGraph: boolean;
      aestheticDossier: boolean;
      paletteMateriality: boolean;
      visualGrammar: boolean;
    }>
  ) => void;
  idiolectSignature: LinguisticSignatureRecord;
  onOpenTailor?: () => void;
  onOpenDossier?: () => void;
  // Generation & Presets
  availableTones: string[];
  onSetOutputType: (type: StudioOutputType) => void;
  onSetTone: (tone: ToneTag) => void;
  onSetDriftLevel: (val: number) => void;
  protocolPresets: StudioProtocolPreset[];
  onApplyPreset: (preset: StudioProtocolPreset) => void;
  onSavePreset: (name: string) => void;
  onDeletePreset: (id: string) => void;
  onOpenDrafts: () => void;
  // Governance
  onSetPrivacy: (p: StudioPrivacyLevel) => void;
  onSetMemoryWriteback: (w: StudioWritebackPolicy) => void;
  onSetPublishApprovalRequired: (req: boolean) => void;
  onToggleRawMode: () => void;
  onResetSession: () => void;
  // Camera Capture
  onCaptureImageFile: (file: File) => void;
  // Sonic Signature (shares the same userId & draft spec as InputStudio)
  userId?: string;
  onChangeSonicSpec?: (spec: import('../types/sonicSignature').SonicColophonSpec | null) => void;
}

export const StudioContextPanel: React.FC<StudioContextPanelProps> = ({
  activePanel,
  onClose,
  config,
  activeLenses,
  onToggleLens,
  onUpdateLensWeight,
  onSetBiosemioticMode,
  onSetGroundingEnabled,
  onToggleGroundingSource,
  onSetResearchDepth,
  onSetRequireCitations,
  onSetUseMaps,
  specimens,
  selectedSpecimenIds,
  onToggleSpecimen,
  tailorScope,
  brandLikeness,
  onUpdateTailorScope,
  idiolectSignature,
  onOpenTailor,
  onOpenDossier,
  availableTones,
  onSetOutputType,
  onSetTone,
  onSetDriftLevel,
  protocolPresets,
  onApplyPreset,
  onSavePreset,
  onDeletePreset,
  onOpenDrafts,
  onSetPrivacy,
  onSetMemoryWriteback,
  onSetPublishApprovalRequired,
  onToggleRawMode,
  onResetSession,
  onCaptureImageFile,
  userId,
  onChangeSonicSpec,
}) => {
  const [presetNameInput, setPresetNameInput] = useState('');
  const [specimenQuery, setSpecimenQuery] = useState('');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isStreamActive, setIsStreamActive] = useState(false);
  const [showGovJson, setShowGovJson] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const EASE_EDITORIAL: [number, number, number, number] = [0.16, 1, 0.3, 1];
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const captureInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (activePanel !== 'camera') {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      setIsStreamActive(false);
      setCameraError(null);
    }
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [activePanel]);

  if (
    !activePanel ||
    !['lens', 'grounding', 'specimens', 'dna', 'generation', 'governance', 'camera'].includes(
      activePanel
    )
  ) {
    return null;
  }

  const s = config.studio;

  const startLiveCamera = async () => {
    setCameraError(null);
    if (!navigator?.mediaDevices?.getUserMedia) {
      setCameraError('Live camera unavailable in this browser. Use device image capture below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setIsStreamActive(true);
    } catch {
      setCameraError('Camera permission unavailable. Use direct photo capture below.');
    }
  };

  const captureVideoSnapshot = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], `studio_capture_${Date.now()}.png`, {
        type: 'image/png',
      });
      onCaptureImageFile(file);
      onClose();
    }, 'image/png');
  };

  const panelMeta: Record<string, { code: string; title: string; subtitle: string }> = {
    lens: {
      code: 'Lenses',
      title: 'Interpretive Lenses',
      subtitle: 'Combine analytical frameworks and adjust their influence.',
    },
    grounding: {
      code: 'Research',
      title: 'Web Search & Sources',
      subtitle: 'Independent from Lite / Normal / Deep mode. Choose where to look and whether to cite sources.',
    },
    specimens: {
      code: 'Library',
      title: 'Saved Specimens',
      subtitle: 'Attach saved specimens from your cabinet to this session.',
    },
    dna: {
      code: 'Tailor',
      title: 'Tailor · Aesthetic Calibration',
      subtitle: 'Independently enable your unified Personal Tailor profile and Brand Likeness house constraints.',
    },
    generation: {
      code: 'Format',
      title: 'Output Format & Presets',
      subtitle: 'Pick your output format, narrative tone, drift, or apply a saved preset.',
    },
    governance: {
      code: 'Privacy',
      title: 'Privacy & Sharing',
      subtitle: 'Control who can see this session, memory updates, and Raw Mode.',
    },
    camera: {
      code: 'Capture',
      title: 'Visual Capture',
      subtitle: 'Take a photo or choose an image from your device.',
    },
  };

  const currentMeta = panelMeta[activePanel];

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={currentMeta.title}
      data-testid={`studio-context-panel-${activePanel}`}
      initial={prefersReducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: prefersReducedMotion ? 0 : 0.16, ease: EASE_EDITORIAL }}
      className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 10, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.2, ease: EASE_EDITORIAL }}
        className="w-full max-w-2xl bg-[#FAF8F5] dark:bg-[#121110] border border-nous-border rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-nous-border bg-white/80 dark:bg-stone-900/70 flex items-start justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400 block">
              {currentMeta.code}
            </span>
            <h2 className="font-serif italic text-2xl text-nous-text leading-tight">
              {currentMeta.title}
            </h2>
            <p className="font-sans text-xs text-nous-subtle">
              {currentMeta.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${currentMeta.title}`}
            className="w-8 h-8 rounded-full border border-nous-border bg-white dark:bg-stone-800 flex items-center justify-center text-nous-subtle hover:text-nous-text shrink-0 cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* LENS PANEL */}
          {activePanel === 'lens' && (
            <div className="space-y-3">
              {STUDIO_LENS_CATALOG.map((lens) => {
                const active = activeLenses.find((l) => l.id === lens.id);
                return (
                  <div
                    key={lens.id}
                    className={`p-4 rounded-2xl border transition-all space-y-3 ${
                      active
                        ? 'bg-white dark:bg-stone-900 border-[#109E6C]/70 shadow-2xs'
                        : 'bg-white/60 dark:bg-stone-900/40 border-nous-border/80'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-serif text-base font-semibold text-nous-text">
                            {lens.title}
                          </span>
                          <span className="font-mono text-[10px] text-nous-subtle uppercase tracking-wider">
                            {lens.subtitle}
                          </span>
                        </div>
                        <p className="font-sans text-xs text-nous-subtle">
                          {lens.description}
                        </p>
                      </div>

                      <button
                        type="button"
                        data-testid={`lens-toggle-${lens.id}`}
                        aria-label={active ? `Disable ${lens.title}` : `Enable ${lens.title}`}
                        onClick={() => onToggleLens(lens.id)}
                        aria-pressed={Boolean(active)}
                        className={`px-3 py-1 rounded-lg border font-mono text-[10px] uppercase tracking-wider shrink-0 cursor-pointer transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#109E6C] text-white border-[#109E6C]'
                            : 'bg-[#FAF8F5] dark:bg-stone-800 border-nous-border text-nous-text hover:border-[#109E6C]'
                        }`}
                      >
                        {active ? 'Active' : 'Enable'}
                      </button>
                    </div>

                    {active && (
                      <div className="pt-2 border-t border-nous-border/50 space-y-2.5">
                        <div className="flex items-center justify-between gap-3 font-mono text-[10px] text-nous-subtle">
                          <label htmlFor={`lens-weight-${lens.id}`}>
                            Interpretive Weight: {Math.round(active.weight * 100)}%
                          </label>
                          <input
                            id={`lens-weight-${lens.id}`}
                            type="range"
                            min={0.1}
                            max={1}
                            step={0.05}
                            value={active.weight}
                            onChange={(e) =>
                              onUpdateLensWeight(lens.id, Number(e.target.value))
                            }
                            className="w-44 accent-[#109E6C] cursor-pointer"
                          />
                        </div>

                        {lens.id === 'biosemiotic' && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                              Biosemiotic Mode:
                            </span>
                            {BIOSEMIOTIC_MODES.map((bm) => (
                              <button
                                key={bm.id}
                                type="button"
                                onClick={() => onSetBiosemioticMode(bm.id)}
                                className={`px-2.5 py-1 rounded-lg border font-mono text-[10px] uppercase tracking-wider cursor-pointer transition-colors whitespace-nowrap ${
                                  (active.mode || 'morphological') === bm.id
                                    ? 'bg-[#141413] text-white border-[#141413] dark:bg-white dark:text-black'
                                    : 'bg-[#FAF8F5] dark:bg-stone-800 border-nous-border text-nous-subtle hover:text-nous-text'
                                }`}
                              >
                                {bm.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* GROUNDING PANEL */}
          {activePanel === 'grounding' && (
            <div className="space-y-5">
              <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-nous-border flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 font-serif text-base font-semibold text-nous-text">
                    <motion.span
                      className="inline-flex items-center justify-center"
                      animate={
                        prefersReducedMotion
                          ? undefined
                          : { rotate: s.grounding.enabled ? 0 : -24, scale: s.grounding.enabled ? 1 : 0.92 }
                      }
                      transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
                    >
                      <Globe size={15} className="text-[#109E6C]" />
                    </motion.span>
                    <span>Search Grounding</span>
                  </div>
                  <p className="font-sans text-xs text-nous-subtle">
                    Independent from Lite / Normal / Deep mode. Grounds Studio drafts in current cultural events, live news, exhibitions, and archival sources.
                  </p>
                </div>
                <motion.button
                  type="button"
                  role="switch"
                  aria-checked={s.grounding.enabled}
                  whileHover={prefersReducedMotion ? undefined : { y: -1 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                  transition={{ duration: 0.14, ease: EASE_EDITORIAL }}
                  onClick={() => onSetGroundingEnabled(!s.grounding.enabled)}
                  className={`px-3.5 py-1.5 rounded-lg border font-mono text-[10px] font-bold uppercase tracking-wider cursor-pointer whitespace-nowrap inline-flex items-center gap-2 transition-colors duration-200 ${
                    s.grounding.enabled
                      ? 'bg-[#109E6C] text-white border-[#109E6C]'
                      : 'bg-[#FAF8F5] dark:bg-stone-800 border-nous-border text-nous-text hover:border-[#109E6C]'
                  }`}
                >
                  <span>{s.grounding.enabled ? 'Grounding ON' : 'Grounding OFF'}</span>
                  <span
                    aria-hidden="true"
                    className={`w-6 h-3.5 rounded-full p-0.5 inline-flex items-center transition-colors duration-150 ${
                      s.grounding.enabled ? 'bg-white/25' : 'bg-stone-300/80 dark:bg-stone-700'
                    }`}
                  >
                    <motion.span
                      className={`w-2.5 h-2.5 rounded-full block ${
                        s.grounding.enabled ? 'bg-white' : 'bg-stone-500 dark:bg-stone-300'
                      }`}
                      animate={{ x: s.grounding.enabled ? 10 : 0 }}
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 520, damping: 34, mass: 0.7 }
                      }
                    />
                  </span>
                </motion.button>
              </div>

              <div className="space-y-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-nous-text block">
                  Source Scope
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'cultural_news', label: 'Cultural Events & News' },
                      { id: 'web', label: 'Web' },
                      { id: 'library', label: 'User Library' },
                      { id: 'mimi', label: 'Mimi Intelligence' },
                      { id: 'combined', label: 'Combined' },
                    ] as const
                  ).map((src) => {
                    const active = s.grounding.sources.includes(src.id);
                    return (
                      <motion.button
                        key={src.id}
                        type="button"
                        data-testid={`studio-grounding-source-${src.id}`}
                        whileHover={prefersReducedMotion ? undefined : { y: -1 }}
                        whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                        transition={{ duration: 0.14, ease: EASE_EDITORIAL }}
                        onClick={() => onToggleGroundingSource(src.id)}
                        className={`p-3 rounded-xl border text-left font-mono text-[10px] uppercase tracking-wider cursor-pointer transition-colors duration-150 ${
                          active
                            ? 'bg-[#141413] text-white border-[#141413] dark:bg-white dark:text-black font-bold'
                            : 'bg-white dark:bg-stone-900 border-nous-border text-nous-text hover:border-[#109E6C]'
                        }`}
                      >
                        {src.label}
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-nous-text block">
                  Research Depth
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'quick', label: 'Quick Lookup', desc: 'Fast factual verification' },
                      { id: 'focused', label: 'Focused Study', desc: 'Cross-checked lineage' },
                      { id: 'comprehensive', label: 'Comprehensive', desc: 'Deep evidence synthesis' },
                    ] as const
                  ).map((d) => (
                    <motion.button
                      key={d.id}
                      type="button"
                      whileHover={prefersReducedMotion ? undefined : { y: -1 }}
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                      transition={{ duration: 0.14, ease: EASE_EDITORIAL }}
                      onClick={() => onSetResearchDepth(d.id)}
                      className={`p-3 rounded-xl border text-left cursor-pointer transition-colors duration-150 ${
                        s.grounding.researchDepth === d.id
                          ? 'bg-[#109E6C] text-white border-[#109E6C]'
                          : 'bg-white dark:bg-stone-900 border-nous-border text-nous-text hover:border-[#109E6C]'
                      }`}
                    >
                      <span className="block font-mono text-[10px] font-bold uppercase tracking-wider">
                        {d.label}
                      </span>
                      <span className="block font-sans text-[11px] opacity-85 mt-0.5">
                        {d.desc}
                      </span>
                    </motion.button>
                  ))}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onSetRequireCitations(!s.grounding.requireCitations)}
                  className={`p-3.5 rounded-xl border flex items-center justify-between text-left cursor-pointer ${
                    s.grounding.requireCitations
                      ? 'bg-white dark:bg-stone-900 border-[#109E6C]'
                      : 'bg-white/60 dark:bg-stone-900/40 border-nous-border'
                  }`}
                >
                  <div>
                    <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-nous-text">
                      Require Citations
                    </span>
                    <span className="block font-sans text-[11px] text-nous-subtle">
                      Populate Reference Ledger & inline claims
                    </span>
                  </div>
                  <span className="font-mono text-[10px] font-bold text-[#0D7A53]">
                    {s.grounding.requireCitations ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onSetUseMaps(!s.grounding.useMaps)}
                  className={`p-3.5 rounded-xl border flex items-center justify-between text-left cursor-pointer ${
                    s.grounding.useMaps
                      ? 'bg-white dark:bg-stone-900 border-[#109E6C]'
                      : 'bg-white/60 dark:bg-stone-900/40 border-nous-border'
                  }`}
                >
                  <div>
                    <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-nous-text">
                      Geographic / Maps Coordinates
                    </span>
                    <span className="block font-sans text-[11px] text-nous-subtle">
                      Anchor architectural & site references
                    </span>
                  </div>
                  <span className="font-mono text-[10px] font-bold text-[#0D7A53]">
                    {s.grounding.useMaps ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* SPECIMENS REFERENCE PICKER PANEL */}
          {activePanel === 'specimens' && (
            <div className="space-y-4">
              <input
                type="text"
                value={specimenQuery}
                onChange={(e) => setSpecimenQuery(e.target.value)}
                placeholder="Search Cabinet specimens by title, category, or *tag..."
                className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-stone-900 border border-nous-border font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
              <div className="grid sm:grid-cols-2 gap-3 max-h-80 overflow-y-auto pr-1">
                {specimens
                  .filter((sp) => {
                    const q = specimenQuery.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      sp.title.toLowerCase().includes(q) ||
                      sp.category.toLowerCase().includes(q) ||
                      (sp.starTag || '').toLowerCase().includes(q)
                    );
                  })
                  .map((sp) => {
                    const isSelected = selectedSpecimenIds.includes(sp.id);
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => onToggleSpecimen(sp.id)}
                        className={`p-3 rounded-2xl border text-left flex items-start gap-3 cursor-pointer transition-all ${
                          isSelected
                            ? 'bg-white dark:bg-stone-900 border-[#109E6C] ring-1 ring-[#109E6C]/30'
                            : 'bg-white/70 dark:bg-stone-900/40 border-nous-border hover:border-[#109E6C]'
                        }`}
                      >
                        {(sp.imageUrl || sp.previewSvgUrl || sp.dataUrl) && (
                          <img
                            src={sp.imageUrl || sp.previewSvgUrl || sp.dataUrl}
                            alt={sp.title}
                            className="w-12 h-12 rounded-lg object-cover border border-nous-border shrink-0"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-serif text-sm font-semibold text-nous-text truncate">
                              {sp.title}
                            </span>
                            {isSelected && (
                              <Check size={14} className="text-[#109E6C] shrink-0" />
                            )}
                          </div>
                          <span className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-400 block">
                            {sp.starTag || sp.category}
                          </span>
                          <p className="font-sans text-[11px] text-nous-subtle line-clamp-2 mt-0.5">
                            {sp.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
              </div>
              <p className="font-mono text-[10px] text-nous-subtle">
                {selectedSpecimenIds.length} specimen references bound. Full specimen editing remains in the Specimen Cabinet chamber.
              </p>
            </div>
          )}

          {/* TAILOR · AESTHETIC CALIBRATION PANEL */}
          {activePanel === 'dna' && (() => {
            const personalOn = s.intelligence.tailorDna && !s.governance.rawMode;
            const brandOn = Boolean(brandLikeness?.enabled) && !s.governance.rawMode;
            const modeLabel = s.governance.rawMode
              ? 'Raw Mode · All Calibration Bypassed'
              : personalOn && brandOn
              ? `Dual · Personal Tailor + ${brandLikeness?.brandName || 'Brand Likeness'}`
              : personalOn
              ? 'Personal Tailor Only'
              : brandOn
              ? `Brand Likeness Only · ${brandLikeness?.brandName || 'House Identity'}`
              : 'Neither Active (Neutral Composition)';
            const modeDescription = s.governance.rawMode
              ? 'Raw Mode is enabled in Privacy & Sharing, temporarily bypassing both Personal Tailor and Brand Likeness.'
              : personalOn && brandOn
              ? 'Brand Likeness is interpreted through your Personal Tailor sensibility while honoring mandatory brand house constraints.'
              : personalOn
              ? 'Your unified Personal Tailor profile informs voice, materiality, and visual grammar. Organizational brand rules are excluded.'
              : brandOn
              ? 'Only house brand rules, typography, and swatches condition this composition. Personal Tailor is off.'
              : 'Neither Personal Tailor nor Brand Likeness is active. Generation will follow only your prompt, layout, and bound references.';

            return (
              <div className="space-y-4">
                {/* Unified 4-State Calibration Readout */}
                <div
                  data-testid="studio-panel-calibration-mode"
                  className={`p-4 rounded-2xl border space-y-1 ${
                    personalOn || brandOn
                      ? 'bg-[#E6F7F0]/45 dark:bg-emerald-950/25 border-[#109E6C]/45'
                      : 'bg-white/75 dark:bg-stone-900/60 border-nous-border'
                  }`}
                >
                  <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-300 block">
                    ACTIVE CALIBRATION STATE
                  </span>
                  <div className="font-serif italic text-lg text-nous-text leading-snug">
                    {modeLabel}
                  </div>
                  <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                    {modeDescription}
                  </p>
                </div>

                {/* Master Toggle 1: Unified Personal Tailor */}
                <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-nous-border space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span className="font-serif text-base font-semibold text-nous-text block">
                        Personal Tailor
                      </span>
                      <span className="font-sans text-xs text-nous-subtle">
                        Apply your unified personal Tailor JSON profile (voice, materiality, chromatics, and visual grammar) as one cohesive switch.
                      </span>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={s.intelligence.tailorDna}
                      data-testid="studio-panel-personal-tailor-toggle"
                      disabled={s.governance.rawMode}
                      onClick={() =>
                        onUpdateTailorScope({ tailorDna: !s.intelligence.tailorDna })
                      }
                      className={`px-3 py-1 rounded-lg border font-mono text-[10px] font-bold uppercase tracking-wider shrink-0 cursor-pointer disabled:opacity-40 ${
                        s.intelligence.tailorDna && !s.governance.rawMode
                          ? 'bg-[#109E6C] text-white border-[#109E6C]'
                          : 'bg-[#FAF8F5] dark:bg-stone-800 border-nous-border text-nous-text'
                      }`}
                    >
                      {s.intelligence.tailorDna && !s.governance.rawMode ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  {s.intelligence.tailorDna && !s.governance.rawMode && (
                    <div className="space-y-3 pt-2 border-t border-nous-border/50">
                      {/* Tailor Lens Weight Slider */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="studio-panel-tailor-weight-slider"
                            className="font-mono text-[10px] uppercase tracking-wider text-nous-text font-semibold"
                          >
                            Tailor Lens Weight
                          </label>
                          <span className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300 font-semibold tabular-nums">
                            {Math.round((tailorScope.weight ?? 0.5) * 100)}% ·{' '}
                            {(tailorScope.weight ?? 0.5) <= 0.35
                              ? 'Subtle Whisper'
                              : (tailorScope.weight ?? 0.5) < 0.7
                              ? 'Balanced Lens'
                              : 'Strong Signature'}
                          </span>
                        </div>
                        <input
                          id="studio-panel-tailor-weight-slider"
                          data-testid="studio-panel-tailor-weight-slider"
                          type="range"
                          min={10}
                          max={100}
                          step={5}
                          value={Math.round((tailorScope.weight ?? 0.5) * 100)}
                          onChange={(e) =>
                            onUpdateTailorScope({ weight: Number(e.target.value) / 100 })
                          }
                          className="w-full accent-[#109E6C] cursor-pointer"
                        />
                        <p className="font-sans text-[11px] text-nous-subtle leading-snug">
                          Dial down to 20–50% so Tailor tints cadence and taste like an open lens without constraining your prompt.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-nous-border/40">
                        <span className="font-mono text-[10px] uppercase text-nous-subtle">
                          Applies To:
                        </span>
                        {(
                          [
                            { key: 'prose', label: 'Prose' },
                            { key: 'spark', label: 'Spark' },
                            { key: 'plates', label: 'Visual Plates' },
                          ] as const
                        ).map((item) => (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() =>
                              onUpdateTailorScope({ [item.key]: !tailorScope[item.key] })
                            }
                            className={`px-2.5 py-1 rounded-lg border font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
                              tailorScope[item.key]
                                ? 'bg-[#141413] text-white border-[#141413] dark:bg-white dark:text-black'
                                : 'bg-[#FAF8F5] dark:bg-stone-800 border-nous-border text-nous-subtle'
                            }`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Semiotic Reference Currency & Contemporary Guidance */}
                <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-nous-border space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-serif text-base font-semibold text-nous-text">
                      Semiotic Reference Currency
                    </span>
                    <span className="font-mono text-[9.5px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300">
                      Tailor-Guided
                    </span>
                  </div>
                  <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                    Guide Semiotic Touchpoints toward living designers, recent exhibitions, and current makers adjacent to artists in your Tailor profile.
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'contemporary', label: 'Contemporary (2020s)' },
                        { id: 'balanced', label: 'Balanced' },
                        { id: 'archival', label: 'Archival' },
                      ] as const
                    ).map((mode) => {
                      const active = (tailorScope.semioticCulturalCurrency || 'contemporary') === mode.id;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() =>
                            onUpdateTailorScope({ semioticCulturalCurrency: mode.id })
                          }
                          className={`px-2.5 py-1 rounded-lg border font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
                            active
                              ? 'bg-[#109E6C] text-white border-[#109E6C]'
                              : 'bg-[#FAF8F5] dark:bg-stone-800 border-nous-border text-nous-subtle hover:text-nous-text'
                          }`}
                        >
                          {mode.label}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={tailorScope.semioticGuidanceCue || ''}
                    onChange={(e) =>
                      onUpdateTailorScope({ semioticGuidanceCue: e.target.value })
                    }
                    placeholder="Optional steer (e.g. adjacent to Rei Kawakubo, Tokyo craft 2025)"
                    className="w-full px-3 py-1.5 rounded-lg border border-nous-border bg-[#FAF8F5] dark:bg-stone-800 font-sans text-xs text-nous-text placeholder:text-nous-subtle/70"
                  />
                </div>

                {/* Master Toggle 2: Brand Likeness */}
                {brandLikeness && (
                  <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-nous-border flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="font-serif text-base font-semibold text-nous-text block">
                        Brand Likeness · {brandLikeness.brandName}
                      </span>
                      <span className="font-sans text-xs text-nous-subtle block">
                        {brandLikeness.enabled
                          ? brandLikeness.brandThesis ||
                            'House typography, swatches, and mandatory constraints active.'
                          : 'Off — organizational brand constraints are excluded.'}
                      </span>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={brandLikeness.enabled}
                      data-testid="studio-panel-brand-likeness-toggle"
                      disabled={s.governance.rawMode}
                      onClick={() =>
                        onUpdateTailorScope({ brandLikeness: !brandLikeness.enabled })
                      }
                      className={`px-3 py-1 rounded-lg border font-mono text-[10px] font-bold uppercase tracking-wider shrink-0 cursor-pointer disabled:opacity-40 ${
                        brandLikeness.enabled && !s.governance.rawMode
                          ? 'bg-[#109E6C] text-white border-[#109E6C]'
                          : 'bg-[#FAF8F5] dark:bg-stone-800 border-nous-border text-nous-text'
                      }`}
                    >
                      {brandLikeness.enabled && !s.governance.rawMode ? 'ON' : 'OFF'}
                    </button>
                  </div>
                )}

                {/* Collapsible Advanced Breakdown — keeps Personal Tailor unified by default */}
                <details className="rounded-2xl border border-nous-border/80 bg-white/55 dark:bg-stone-900/40 overflow-hidden">
                  <summary className="px-4 py-3 cursor-pointer font-mono text-[10px] font-bold uppercase tracking-wider text-nous-subtle hover:text-nous-text select-none flex items-center justify-between">
                    <span>Inspect Personal Tailor Profile Dimensions (Advanced)</span>
                    <span className="text-[9.5px] font-normal">
                      {personalOn ? 'Unified JSON Active' : 'Personal Tailor Off'}
                    </span>
                  </summary>
                  <div className="px-4 pb-4 pt-1 space-y-3 border-t border-nous-border/50">
                    <p className="font-sans text-[11px] text-nous-subtle leading-relaxed">
                      Personal Tailor applies your calibrated profile as a single cohesive JSON object. Individual sub-dimensions only participate when Personal Tailor is ON.
                    </p>
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      {(
                        [
                          {
                            key: 'linguisticSignature',
                            title: 'Idiolect / Linguistic Signature',
                            detail: `${(idiolectSignature.metrics.typeTokenRatio * 100).toFixed(0)}% TTR · ${idiolectSignature.metrics.averageSentenceLength} w/s`,
                            active: s.intelligence.linguisticSignature,
                          },
                          {
                            key: 'aestheticDossier',
                            title: 'Aesthetic Dossier Rules',
                            detail: 'Living taste rules & anti-drift bounds',
                            active: s.intelligence.aestheticDossier,
                          },
                          {
                            key: 'paletteMateriality',
                            title: 'Palette & Materiality',
                            detail: 'Tactile substrate & chromatic tokens',
                            active: s.intelligence.paletteMateriality,
                          },
                          {
                            key: 'visualGrammar',
                            title: 'Visual Grammar',
                            detail: 'Museum framing & typographic pace',
                            active: s.intelligence.visualGrammar,
                          },
                        ] as const
                      ).map((layer) => (
                        <button
                          key={layer.key}
                          type="button"
                          disabled={!personalOn}
                          onClick={() => onUpdateTailorScope({ [layer.key]: !layer.active })}
                          className={`p-3 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors disabled:opacity-45 cursor-pointer ${
                            personalOn && layer.active
                              ? 'bg-white dark:bg-stone-900 border-[#109E6C]'
                              : 'bg-white/60 dark:bg-stone-900/40 border-nous-border'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="font-serif text-xs font-semibold text-nous-text block truncate">
                              {layer.title}
                            </span>
                            <span className="font-mono text-[9.5px] text-nous-subtle block truncate">
                              {layer.detail}
                            </span>
                          </div>
                          <span className="font-mono text-[9.5px] font-bold uppercase text-[#0D7A53] shrink-0">
                            {personalOn && layer.active ? 'ON' : 'OFF'}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </details>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {onOpenTailor && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenTailor();
                      }}
                      className="px-4 py-2 rounded-xl border border-nous-border bg-white dark:bg-stone-900 font-mono text-[10px] font-bold uppercase tracking-wider text-nous-text hover:border-[#109E6C] cursor-pointer"
                    >
                      Edit in Tailor Chamber →
                    </button>
                  )}
                  {onOpenDossier && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenDossier();
                      }}
                      className="px-4 py-2 rounded-xl border border-nous-border bg-white dark:bg-stone-900 font-mono text-[10px] font-bold uppercase tracking-wider text-nous-text hover:border-[#109E6C] cursor-pointer"
                    >
                      Open Aesthetic Dossier →
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

          {/* GENERATION & PRESETS PANEL */}
          {activePanel === 'generation' && (
            <div className="space-y-5">
              <div className="space-y-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-nous-text block">
                  Output Type
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {STUDIO_OUTPUT_TYPE_CATALOG.map((out) => (
                    <button
                      key={out.id}
                      type="button"
                      onClick={() => onSetOutputType(out.id)}
                      className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                        s.generation.outputType === out.id
                          ? 'bg-[#141413] text-white border-[#141413] dark:bg-white dark:text-black'
                          : 'bg-white dark:bg-stone-900 border-nous-border text-nous-text hover:border-[#109E6C]'
                      }`}
                    >
                      <span className="block font-mono text-[10px] font-bold uppercase tracking-wider">
                        {out.label}
                      </span>
                      <span className="block font-sans text-[11px] opacity-80 line-clamp-2 mt-0.5">
                        {out.description}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-white dark:bg-stone-900 border border-nous-border">
                <div className="space-y-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle block">
                    Tone / Frequency
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {availableTones.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => onSetTone(t as ToneTag)}
                        className={`px-2.5 py-1 rounded-lg border font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
                          s.generation.tone === t
                            ? 'bg-[#109E6C] text-white border-[#109E6C]'
                            : 'bg-[#FAF8F5] dark:bg-stone-800 border-nous-border text-nous-text'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                    <label htmlFor="studio-drift-slider">Ontological Drift</label>
                    <span className="font-bold text-nous-text">{s.generation.driftLevel}%</span>
                  </div>
                  <input
                    id="studio-drift-slider"
                    type="range"
                    min={10}
                    max={100}
                    value={s.generation.driftLevel}
                    onChange={(e) => onSetDriftLevel(Number(e.target.value))}
                    className="w-full accent-[#109E6C] cursor-pointer"
                  />
                </div>
              </div>

              {/* Protocol Presets */}
              <div className="space-y-3 pt-1 border-t border-nous-border/70">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-nous-text">
                    Protocol Presets
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenDrafts();
                    }}
                    className="font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] hover:underline cursor-pointer"
                  >
                    Open Drafts & Templates →
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={presetNameInput}
                    onChange={(e) => setPresetNameInput(e.target.value)}
                    placeholder="Save current instruments as preset name..."
                    className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-stone-900 border border-nous-border font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                  />
                  <button
                    type="button"
                    disabled={!presetNameInput.trim()}
                    onClick={() => {
                      if (!presetNameInput.trim()) return;
                      onSavePreset(presetNameInput.trim());
                      setPresetNameInput('');
                    }}
                    className="px-4 py-2 rounded-xl bg-[#109E6C] text-white font-mono text-[10px] font-bold uppercase tracking-wider disabled:opacity-40 cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Save size={12} />
                    <span>Save Preset</span>
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 gap-2.5">
                  {protocolPresets.map((preset) => {
                    const isApplied = s.generation.protocolPreset === preset.id;
                    return (
                      <div
                        key={preset.id}
                        className={`p-3.5 rounded-2xl border space-y-2 ${
                          isApplied
                            ? 'bg-white dark:bg-stone-900 border-[#109E6C]'
                            : 'bg-white/70 dark:bg-stone-900/40 border-nous-border'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-serif text-sm font-semibold text-nous-text block">
                              {preset.name}
                            </span>
                            <span className="font-sans text-[11px] text-nous-subtle line-clamp-2">
                              {preset.subtitle}
                            </span>
                          </div>
                          {!preset.isBuiltin && (
                            <button
                              type="button"
                              onClick={() => onDeletePreset(preset.id)}
                              aria-label={`Delete preset ${preset.name}`}
                              className="p-1 text-nous-subtle hover:text-red-500 cursor-pointer"
                            >
                              <Trash2 size={12} />
                            </button>
                          )}
                        </div>
                        <div className="flex items-center justify-between pt-1">
                          <span className="font-mono text-[10px] text-nous-subtle uppercase">
                            {preset.config.mode} · {preset.config.generation.outputType}
                          </span>
                          <button
                            type="button"
                            onClick={() => onApplyPreset(preset)}
                            className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#0D7A53] hover:underline cursor-pointer"
                          >
                            {isApplied ? 'Applied ✓' : 'Apply →'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* ♪ Sonic Signature Tailor Sound Control */}
              <div className="pt-4 border-t border-nous-border/70">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-nous-text block mb-2.5">
                  Sonic Signature &middot; Soundtrack Tailoring
                </span>
                <SonicSignatureTailorControl
                  userId={userId || 'guest'}
                  compact={true}
                  onChangeSonicSpec={onChangeSonicSpec}
                />
              </div>
            </div>
          )}

          {/* GOVERNANCE & JSON PANEL */}
          {activePanel === 'governance' && (
            <div className="space-y-5">
              <div className="space-y-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-nous-text block">
                  Privacy & Boundary Controls (Private Default)
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'private', label: 'Private', desc: 'Personal archive only' },
                      { id: 'clique', label: 'Clique', desc: 'Trusted circle sharing' },
                      { id: 'public', label: 'Public', desc: 'Eligible for Proscenium' },
                    ] as const
                  ).map((priv) => (
                    <button
                      key={priv.id}
                      type="button"
                      onClick={() => onSetPrivacy(priv.id)}
                      className={`p-3 rounded-xl border text-left cursor-pointer ${
                        s.governance.privacy === priv.id
                          ? 'bg-[#141413] text-white border-[#141413] dark:bg-white dark:text-black'
                          : 'bg-white dark:bg-stone-900 border-nous-border text-nous-text'
                      }`}
                    >
                      <span className="block font-mono text-[10px] font-bold uppercase tracking-wider">
                        {priv.label}
                      </span>
                      <span className="block font-sans text-[11px] opacity-80 mt-0.5">
                        {priv.desc}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl bg-white dark:bg-stone-900 border border-nous-border space-y-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-nous-text block">
                    Memory Writeback Policy
                  </span>
                  <div className="flex gap-2">
                    {(
                      [
                        { id: 'approval_required', label: 'Approval Gate' },
                        { id: 'manual_only', label: 'Manual Only' },
                      ] as const
                    ).map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => onSetMemoryWriteback(w.id)}
                        className={`flex-1 py-1.5 px-2 rounded-lg border font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
                          s.governance.memoryWriteback === w.id
                            ? 'bg-[#109E6C] text-white border-[#109E6C]'
                            : 'bg-[#FAF8F5] dark:bg-stone-800 border-nous-border text-nous-text'
                        }`}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-white dark:bg-stone-900 border border-nous-border flex items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-nous-text block">
                      Publish Approval Gate
                    </span>
                    <span className="font-sans text-[11px] text-nous-subtle">
                      Require explicit consent before publication
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onSetPublishApprovalRequired(!s.governance.publishApprovalRequired)
                    }
                    className={`px-3 py-1 rounded-lg border font-mono text-[10px] font-bold uppercase cursor-pointer ${
                      s.governance.publishApprovalRequired
                        ? 'bg-[#109E6C] text-white border-[#109E6C]'
                        : 'bg-[#FAF8F5] dark:bg-stone-800 border-nous-border text-nous-text'
                    }`}
                  >
                    {s.governance.publishApprovalRequired ? 'Locked' : 'Open'}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={onToggleRawMode}
                  className={`px-3.5 py-2 rounded-xl border font-mono text-[10px] font-bold uppercase tracking-wider cursor-pointer ${
                    s.governance.rawMode
                      ? 'bg-[#141413] text-white border-[#141413]'
                      : 'bg-white dark:bg-stone-900 border-nous-border text-nous-text hover:border-[#109E6C]'
                  }`}
                >
                  {s.governance.rawMode ? 'Raw Mode: ON (Click to Restore DNA)' : 'Enable Raw / Clear Mode'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onResetSession();
                    onClose();
                  }}
                  className="px-3.5 py-2 rounded-xl border border-red-300 dark:border-red-900 text-red-600 dark:text-red-400 font-mono text-[10px] font-bold uppercase tracking-wider hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                >
                  Reset Active Composition
                </button>
              </div>

              <div className="pt-2 border-t border-nous-border/60">
                <button
                  type="button"
                  onClick={() => setShowGovJson((prev) => !prev)}
                  className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-nous-text flex items-center gap-1.5 cursor-pointer"
                >
                  <Code2 size={12} />
                  <span>{showGovJson ? 'Hide Developer JSON' : 'Show Developer JSON'}</span>
                </button>

                {showGovJson && (
                  <div className="mt-3 p-4 rounded-2xl bg-[#141413] text-emerald-200 border border-stone-700 space-y-2">
                    <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-emerald-400">
                      <span className="flex items-center gap-1.5">
                        <Code2 size={12} />
                        <span>Session Config JSON</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(JSON.stringify(config, null, 2));
                        }}
                        className="hover:underline cursor-pointer"
                      >
                        Copy
                      </button>
                    </div>
                    <pre className="text-[11px] font-mono overflow-x-auto max-h-56 leading-relaxed">
                      {JSON.stringify(config, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* CAMERA CAPTURE PANEL */}
          {activePanel === 'camera' && (
            <div className="space-y-4">
              <input
                ref={captureInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onCaptureImageFile(file);
                    onClose();
                  }
                }}
              />

              {isStreamActive ? (
                <div className="space-y-3">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full max-h-72 rounded-2xl bg-black object-cover border border-nous-border"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={captureVideoSnapshot}
                      className="px-5 py-2.5 rounded-xl bg-[#109E6C] text-white font-mono text-[10px] font-bold uppercase tracking-wider cursor-pointer"
                    >
                      Capture Still Frame
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-6 rounded-2xl border border-dashed border-nous-border bg-white/70 dark:bg-stone-900/40 text-center space-y-3">
                  <Camera size={28} className="mx-auto text-[#109E6C]" />
                  <p className="font-sans text-xs text-nous-subtle max-w-md mx-auto">
                    Capture a visual specimen directly via device camera or import an image from your camera roll into Studio.
                  </p>
                  {cameraError && (
                    <p className="font-mono text-[11px] text-amber-700 dark:text-amber-300">
                      {cameraError}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={startLiveCamera}
                      className="px-4 py-2 rounded-xl bg-[#141413] text-white font-mono text-[10px] font-bold uppercase tracking-wider cursor-pointer"
                    >
                      Start Live Camera
                    </button>
                    <button
                      type="button"
                      onClick={() => captureInputRef.current?.click()}
                      className="px-4 py-2 rounded-xl border border-nous-border bg-white dark:bg-stone-800 text-nous-text font-mono text-[10px] font-bold uppercase tracking-wider hover:border-[#109E6C] cursor-pointer"
                    >
                      Import / Device Capture
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-nous-border bg-white/85 dark:bg-stone-900/75 flex items-center justify-between gap-3 shrink-0">
          <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
            Changes update active session configuration live
          </span>
          <motion.button
            type="button"
            whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-[#141413] text-white dark:bg-white dark:text-black font-mono text-[10px] font-bold uppercase tracking-wider hover:opacity-90 transition-opacity cursor-pointer"
          >
            Done
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
};
