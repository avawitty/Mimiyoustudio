import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  Anchor,
  Aperture,
  ArrowRight,
  Check,
  Compass,
  Database,
  Diamond,
  Feather,
  FileCheck2,
  Info,
  Layers,
  RotateCw,
  ScrollText,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Wind,
  X,
} from 'lucide-react';
import { BiosemioticMode, ToneTag } from '../types';
import { CONSTITUTIONAL_INVARIANTS } from '../utils/livingConstitutionAndPalimpsest';

export type FlipFace = 'direction' | 'preflight';
export type InstrumentPanelKey =
  | 'thesis'
  | 'evidence'
  | 'anchors'
  | 'lens'
  | 'protocol'
  | 'drift'
  | 'brief'
  | 'preflight_surface'
  | 'palimpsest'
  | 'constitution';

interface ObsidianMuseFlipToolbarProps {
  activeFace: FlipFace;
  onChangeFace: (face: FlipFace) => void;
  input: string;
  onAssignSampleThesis: () => void;
  specimenCount: number;
  referenceCount: number;
  activeAnchorCount: number;
  enableBiosemiotics: boolean;
  biosemioticMode: BiosemioticMode;
  onToggleBiosemiotics: () => void;
  onSetBiosemioticMode: (mode: BiosemioticMode) => void;
  selectedTone: ToneTag;
  availableToneTags: string[];
  onSelectTone: (tone: ToneTag) => void;
  driftLevel: number;
  onChangeDriftLevel: (val: number) => void;
  onOpenAccessionDrawer: () => void;
  onOpenAnchorsTray: () => void;
  onOpenMioGateway: () => void;
  pendingMioCount: number;
  palimpsestEditionRoman: string;
  palimpsestRevisionNumber: number;
  palimpsestVersion: string | number;
  onOpenReceiptModal?: () => void;
}

export const ObsidianMuseFlipToolbar: React.FC<ObsidianMuseFlipToolbarProps> = ({
  activeFace,
  onChangeFace,
  input,
  onAssignSampleThesis,
  specimenCount,
  referenceCount,
  activeAnchorCount,
  enableBiosemiotics,
  biosemioticMode,
  onToggleBiosemiotics,
  onSetBiosemioticMode,
  selectedTone,
  availableToneTags,
  onSelectTone,
  driftLevel,
  onChangeDriftLevel,
  onOpenAccessionDrawer,
  onOpenAnchorsTray,
  onOpenMioGateway,
  pendingMioCount,
  palimpsestEditionRoman,
  palimpsestRevisionNumber,
  palimpsestVersion,
  onOpenReceiptModal,
}) => {
  const [activeInfoKey, setActiveInfoKey] = useState<InstrumentPanelKey | null>(null);

  const isDirection = activeFace === 'direction';

  const directionItems: {
    key: InstrumentPanelKey;
    code: string;
    label: string;
    value: string;
    isReady: boolean;
    Icon: React.FC<{ size?: number; strokeWidth?: number; className?: string }>;
  }[] = [
    {
      key: 'thesis',
      code: '01',
      label: 'Thesis',
      value: input.trim() ? 'Set' : 'Open',
      isReady: Boolean(input.trim()),
      Icon: Feather,
    },
    {
      key: 'evidence',
      code: '02',
      label: 'Evidence',
      value: `${specimenCount}s·${referenceCount}r`,
      isReady: specimenCount > 0 || referenceCount > 0,
      Icon: Layers,
    },
    {
      key: 'anchors',
      code: '03',
      label: 'Anchors',
      value: activeAnchorCount > 0 ? `${activeAnchorCount}` : '0',
      isReady: activeAnchorCount > 0,
      Icon: Anchor,
    },
    {
      key: 'lens',
      code: '04',
      label: 'Lens',
      value: enableBiosemiotics ? 'Bio' : 'Std',
      isReady: enableBiosemiotics,
      Icon: Aperture,
    },
    {
      key: 'protocol',
      code: '05',
      label: 'Protocol',
      value: selectedTone,
      isReady: true,
      Icon: Compass,
    },
    {
      key: 'drift',
      code: '06',
      label: 'Drift',
      value: `${driftLevel}%`,
      isReady: true,
      Icon: SlidersHorizontal,
    },
  ];

  const preflightItems: {
    key: InstrumentPanelKey;
    code: string;
    label: string;
    value: string;
    testId?: string;
    title?: string;
    Icon: React.FC<{ size?: number; strokeWidth?: number; className?: string }>;
  }[] = [
    {
      key: 'thesis',
      code: '01',
      label: 'Input',
      value: input.trim() ? '✓' : 'Draft',
      Icon: FileCheck2,
    },
    {
      key: 'evidence',
      code: '02',
      label: 'Materials',
      value: `${specimenCount}`,
      Icon: Database,
    },
    {
      key: 'anchors',
      code: '03',
      label: 'Anchors',
      value: activeAnchorCount > 0 ? `${activeAnchorCount}` : '—',
      Icon: Anchor,
    },
    {
      key: 'lens',
      code: '04',
      label: 'Biosem',
      value: enableBiosemiotics ? 'On' : 'Off',
      Icon: Aperture,
    },
    {
      key: 'protocol',
      code: '05',
      label: 'Protocol',
      value: selectedTone,
      Icon: Diamond,
    },
    {
      key: 'drift',
      code: '06',
      label: 'Drift',
      value: `${driftLevel}%`,
      Icon: Wind,
    },
    {
      key: 'palimpsest',
      code: '§2.1',
      label: 'Edict',
      value: palimpsestEditionRoman,
      testId: 'preflight-palimpsest-row',
      title: CONSTITUTIONAL_INVARIANTS['§2.1'].rule,
      Icon: ScrollText,
    },
    {
      key: 'constitution',
      code: '§1.1',
      label: 'Auth',
      value: '✓',
      testId: 'preflight-constitution-row',
      title: `${CONSTITUTIONAL_INVARIANTS['§1.1'].rule} ${CONSTITUTIONAL_INVARIANTS['§1.2'].rule}`,
      Icon: ShieldCheck,
    },
  ];

  const allModalTabs: { key: InstrumentPanelKey; code: string; label: string }[] = [
    { key: 'thesis', code: '01', label: 'Thesis' },
    { key: 'evidence', code: '02', label: 'Evidence' },
    { key: 'anchors', code: '03', label: 'Anchors' },
    { key: 'lens', code: '04', label: 'Lens' },
    { key: 'protocol', code: '05', label: 'Protocol' },
    { key: 'drift', code: '06', label: 'Drift' },
    { key: 'brief', code: '*', label: 'Brief' },
    { key: 'preflight_surface', code: '§', label: 'Pre-Flight' },
  ];

  const unselectedExcluded = Math.max(0, specimenCount - referenceCount);

  return (
    <>
      {/* OBSDIAN / MUSE CAPSULE FLIP-PANEL TOOLBAR */}
      <div
        data-testid="obsidian-muse-flip-toolbar"
        className="min-w-0 w-full space-y-2.5"
        style={{ perspective: 1200 }}
      >
        {/* Sleek Pill Capsule with 3D Flip Between Direction & Pre-Flight Faces */}
        <AnimatePresence mode="wait" initial={false}>
          {isDirection ? (
            <motion.div
              key="direction-capsule"
              initial={{ opacity: 0, rotateX: -18, y: 2 }}
              animate={{ opacity: 1, rotateX: 0, y: 0 }}
              exit={{ opacity: 0, rotateX: 18, y: -2 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="w-full h-13 sm:h-14 px-2.5 sm:px-4 rounded-full bg-white dark:bg-stone-900 border border-nous-border/75 shadow-2xs flex items-center justify-between gap-1"
            >
              {/* 6 Thin-Line Obsidian Muse Instrument Icons */}
              <div className="flex-1 flex items-center justify-around min-w-0">
                {directionItems.map(({ key, code, label, value, isReady, Icon }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveInfoKey(key)}
                    title={`${code} ${label} · ${value}`}
                    aria-label={`${code} ${label}: ${value}`}
                    className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-full hover:bg-[#FAF8F5] dark:hover:bg-stone-800 flex items-center justify-center text-nous-text transition-colors cursor-pointer shrink-0 group"
                  >
                    <Icon
                      size={17}
                      strokeWidth={1.35}
                      className="text-nous-text group-hover:text-[#109E6C] transition-colors"
                    />
                    {isReady && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-1.5 w-1 h-1 rounded-full bg-[#109E6C]"
                      />
                    )}
                  </button>
                ))}
              </div>

              {/* Subtle Vertical Divider */}
              <span
                aria-hidden="true"
                className="w-px h-5 bg-nous-border/70 shrink-0 mx-0.5 sm:mx-1"
              />

              {/* Brief / Info Icon + Flip Control */}
              <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveInfoKey('brief')}
                  title="Obsidian Muse :: Direction Brief & MIO Gateway"
                  aria-label="Open Obsidian Muse Information Panel"
                  className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-full hover:bg-[#FAF8F5] dark:hover:bg-stone-800 flex items-center justify-center text-nous-text transition-colors cursor-pointer group"
                >
                  <Info
                    size={17}
                    strokeWidth={1.35}
                    className="text-nous-text group-hover:text-[#109E6C] transition-colors"
                  />
                  {pendingMioCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-amber-500"
                    />
                  )}
                </button>

                <button
                  type="button"
                  data-testid="obsidian-muse-flip-btn"
                  onClick={() => onChangeFace('preflight')}
                  title="Flip toolbar to Pre-Flight Checkpoints"
                  aria-label="Flip toolbar to Pre-Flight panel"
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-full hover:bg-[#FAF8F5] dark:hover:bg-stone-800 flex items-center justify-center text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
                >
                  <RotateCw size={15} strokeWidth={1.35} />
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="preflight-capsule"
              initial={{ opacity: 0, rotateX: 18, y: -2 }}
              animate={{ opacity: 1, rotateX: 0, y: 0 }}
              exit={{ opacity: 0, rotateX: -18, y: 2 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="w-full h-13 sm:h-14 px-2 sm:px-3.5 rounded-full bg-white dark:bg-stone-900 border border-[#109E6C]/45 shadow-2xs flex items-center justify-between gap-0.5 sm:gap-1"
            >
              {/* 8 Thin-Line Pre-Flight Checkpoint Icons */}
              <div className="flex-1 flex items-center justify-around min-w-0">
                {preflightItems.map(
                  ({ key, code, label, value, testId, title, Icon }) => (
                    <button
                      key={`${code}_${label}`}
                      type="button"
                      data-testid={testId}
                      title={title || `${code} ${label} · ${value}`}
                      onClick={() => setActiveInfoKey(key)}
                      aria-label={`${code} ${label}: ${value}`}
                      className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full hover:bg-[#FAF8F5] dark:hover:bg-stone-800 flex items-center justify-center text-nous-text transition-colors cursor-pointer shrink-0 group"
                    >
                      <Icon
                        size={16}
                        strokeWidth={1.35}
                        className="text-nous-text group-hover:text-[#109E6C] transition-colors"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute bottom-1 w-1 h-1 rounded-full bg-[#109E6C]/80"
                      />
                    </button>
                  )
                )}
              </div>

              {/* Subtle Vertical Divider */}
              <span
                aria-hidden="true"
                className="w-px h-5 bg-nous-border/70 shrink-0 mx-0.5"
              />

              {/* Flip Back to Direction Face */}
              <button
                type="button"
                data-testid="obsidian-muse-flip-btn"
                onClick={() => onChangeFace('direction')}
                title="Flip toolbar back to Obsidian Muse Direction"
                aria-label="Flip toolbar to Direction panel"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full hover:bg-[#FAF8F5] dark:hover:bg-stone-800 flex items-center justify-center text-nous-subtle hover:text-nous-text transition-colors cursor-pointer shrink-0"
              >
                <RotateCw size={15} strokeWidth={1.35} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Clean Micro-Caption Strip Below Capsule (Matching IMG_4898 Composition) */}
        <div className="px-2 flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.2em]">
          <button
            type="button"
            onClick={() =>
              setActiveInfoKey(isDirection ? 'brief' : 'preflight_surface')
            }
            className="text-nous-text border-b border-nous-text/50 pb-0.5 hover:text-[#109E6C] hover:border-[#109E6C] transition-colors cursor-pointer truncate"
          >
            {isDirection ? 'OBSIDIAN MUSE · DIRECTION' : 'PRE-FLIGHT · 8/8 READY'}
          </button>

          {isDirection ? (
            <button
              type="button"
              onClick={onOpenMioGateway}
              className="text-[#4F46E5] dark:text-indigo-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              {pendingMioCount > 0
                ? `MIO · ${pendingMioCount} PENDING`
                : `TAILOR · ${selectedTone.toUpperCase()}`}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActiveInfoKey('preflight_surface')}
              className="text-[#0D7A53] dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              PALIMPSEST {palimpsestEditionRoman} · INFO
            </button>
          )}
        </div>
      </div>

      {/* MOTION INFORMATION & RESOLUTION MODAL (Portaled to document.body to escape card backdrop-filter containing block) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {activeInfoKey !== null && (
              <motion.div
                key="obsidian-muse-modal-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
                onClick={() => setActiveInfoKey(null)}
              >
                <motion.div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Obsidian Muse Instrument Information Panel"
                  initial={{ opacity: 0, y: 24, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 18, scale: 0.97 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full sm:max-w-lg bg-white dark:bg-[#141312] border border-nous-border rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
                >
                  {/* Modal Header */}
                  <div className="px-5 py-4 border-b border-nous-border/70 flex items-center justify-between gap-3 bg-[#FAF8F5] dark:bg-stone-900">
                    <div className="flex items-center gap-2 min-w-0">
                      <Sparkles
                        size={14}
                        strokeWidth={1.35}
                        className="text-[#109E6C] shrink-0"
                      />
                      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] sm:tracking-[0.2em] text-nous-text whitespace-nowrap">
                        OBSIDIAN MUSE · INFO<span className="hidden sm:inline">RMATION PANEL</span>
                      </span>
                    </div>
                    <button
                      type="button"
                      aria-label="Close Obsidian Muse information panel"
                      onClick={() => setActiveInfoKey(null)}
                      className="w-7 h-7 rounded-full border border-nous-border flex items-center justify-center text-nous-subtle hover:text-nous-text hover:border-[#109E6C] transition-colors cursor-pointer shrink-0"
                    >
                      <X size={13} strokeWidth={1.5} />
                    </button>
                  </div>

              {/* Instrument Quick-Step Rail */}
              <div className="px-5 py-2.5 border-b border-nous-border/50 flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-white dark:bg-[#141312]">
                {allModalTabs.map((tab) => {
                  const isCurrent = activeInfoKey === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveInfoKey(tab.key)}
                      className={`px-2.5 py-1 rounded-full font-mono text-[8.5px] uppercase tracking-wider whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                        isCurrent
                          ? 'bg-[#141413] text-white dark:bg-white dark:text-stone-900 font-bold'
                          : 'bg-[#FAF8F5] dark:bg-stone-800 text-nous-subtle hover:text-nous-text border border-nous-border/60'
                      }`}
                    >
                      {tab.code} {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Dynamic Modal Panel Body */}
              <div className="p-5 overflow-y-auto space-y-4">
                {activeInfoKey === 'thesis' && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Feather size={15} strokeWidth={1.35} className="text-[#109E6C]" />
                      <h3 className="font-serif italic text-xl text-nous-text">
                        01 · Thesis &amp; Prompt Direction
                      </h3>
                    </div>
                    <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                      {input.trim()
                        ? 'Thesis intent formulated in input prompt. Interpretation calibrated.'
                        : 'Thesis statement unassigned. Provide a journal entry or prompt guidance so the engine anchors every plate to a coherent central tension.'}
                    </p>
                    {input.trim() && (
                      <div className="p-3 rounded-xl bg-[#FAF8F5] dark:bg-stone-900 border border-nous-border/70 font-serif italic text-sm text-nous-text">
                        “{input}”
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onAssignSampleThesis();
                        setActiveInfoKey(null);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#141413] text-white dark:bg-stone-100 dark:text-stone-900 font-mono text-[9.5px] font-bold uppercase tracking-wider cursor-pointer hover:opacity-90"
                    >
                      {input.trim() ? 'Thesis Verified ✓' : 'Assign Sample Thesis'}
                    </button>
                  </div>
                )}

                {activeInfoKey === 'evidence' && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Layers size={15} strokeWidth={1.35} className="text-[#109E6C]" />
                      <h3 className="font-serif italic text-xl text-nous-text">
                        02 · Material Evidence Coverage
                      </h3>
                    </div>
                    <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                      {specimenCount > 0
                        ? `${specimenCount} specimens registered and ${referenceCount} active reference bindings attached for structural semiotic synthesis.`
                        : 'Zero specimens loaded. Material evidence broadens generation authenticity.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveInfoKey(null);
                        onOpenAccessionDrawer();
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#141413] text-white dark:bg-stone-100 dark:text-stone-900 font-mono text-[9.5px] font-bold uppercase tracking-wider cursor-pointer hover:opacity-90"
                    >
                      Open Accession Drawer
                    </button>
                  </div>
                )}

                {activeInfoKey === 'anchors' && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Anchor size={15} strokeWidth={1.35} className="text-[#109E6C]" />
                      <h3 className="font-serif italic text-xl text-nous-text">
                        03 · Anchors &amp; Cross-Issue Continuity
                      </h3>
                    </div>
                    <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                      {activeAnchorCount === 0
                        ? 'No active thematic anchor bound. Syntheses may drift beyond established continuity.'
                        : `${activeAnchorCount} thematic anchors bound for cross-issue continuity.`}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveInfoKey(null);
                        onOpenAnchorsTray();
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#141413] text-white dark:bg-stone-100 dark:text-stone-900 font-mono text-[9.5px] font-bold uppercase tracking-wider cursor-pointer hover:opacity-90"
                    >
                      Configure Anchors
                    </button>
                  </div>
                )}

                {activeInfoKey === 'lens' && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Aperture size={15} strokeWidth={1.35} className="text-[#109E6C]" />
                      <h3 className="font-serif italic text-xl text-nous-text">
                        04 · Interpretive Biosemiotics Lens
                      </h3>
                    </div>
                    <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                      {enableBiosemiotics
                        ? `Biosemiotics lens active (${biosemioticMode}). Biological analog mapping enabled.`
                        : 'Biosemiotics lens disabled. Morphological pattern extraction suggested.'}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={onToggleBiosemiotics}
                        className="px-3.5 py-2 rounded-xl bg-[#141413] text-white dark:bg-stone-100 dark:text-stone-900 font-mono text-[9.5px] font-bold uppercase tracking-wider cursor-pointer hover:opacity-90"
                      >
                        {enableBiosemiotics ? 'Disable Lens' : 'Enable Biosemiotics Lens'}
                      </button>
                      {enableBiosemiotics &&
                        (['morphological', 'systems-analogy', 'scientific-inquiry'] as BiosemioticMode[]).map(
                          (m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => onSetBiosemioticMode(m)}
                              className={`px-3 py-2 rounded-xl font-mono text-[9px] uppercase tracking-wider border cursor-pointer ${
                                biosemioticMode === m
                                  ? 'border-[#109E6C] bg-[#E6F7F0] dark:bg-emerald-950/60 text-[#0D7A53] dark:text-emerald-300 font-bold'
                                  : 'border-nous-border text-nous-subtle'
                              }`}
                            >
                              {m}
                            </button>
                          )
                        )}
                    </div>
                  </div>
                )}

                {activeInfoKey === 'protocol' && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Compass size={15} strokeWidth={1.35} className="text-[#109E6C]" />
                      <h3 className="font-serif italic text-xl text-nous-text">
                        05 · Editorial Protocol &amp; Register
                      </h3>
                    </div>
                    <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                      Editorial protocol set to <strong className="text-nous-text">“{selectedTone}”</strong>. Sets rhetorical stance, structural pacing, and syntactic rhythm.
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {availableToneTags.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => onSelectTone(t as ToneTag)}
                          className={`px-3 py-1.5 rounded-xl font-mono text-[9.5px] font-bold uppercase tracking-wider cursor-pointer border transition-colors ${
                            selectedTone === t
                              ? 'bg-[#141413] text-white border-black dark:bg-white dark:text-stone-900'
                              : 'bg-[#FAF8F5] dark:bg-stone-800 border-nous-border text-nous-text hover:border-[#109E6C]'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {activeInfoKey === 'drift' && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <SlidersHorizontal size={15} strokeWidth={1.35} className="text-[#109E6C]" />
                      <h3 className="font-serif italic text-xl text-nous-text">
                        06 · Tone &amp; Drift Calibration ({driftLevel}%)
                      </h3>
                    </div>
                    <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                      Controls speculative novelty versus thematic anchor fidelity across generated spreads.
                    </p>
                    <div className="p-3.5 rounded-xl bg-[#FAF8F5] dark:bg-stone-900 border border-nous-border/70 flex items-center gap-3">
                      <input
                        type="range"
                        aria-label="Tone and drift percentage"
                        min={0}
                        max={100}
                        value={driftLevel}
                        onChange={(e) => onChangeDriftLevel(Number(e.target.value))}
                        className="w-full accent-[#109E6C] cursor-pointer"
                      />
                      <span className="font-mono text-xs font-bold text-nous-text tabular-nums w-10 text-right">
                        {driftLevel}%
                      </span>
                    </div>
                  </div>
                )}

                {activeInfoKey === 'brief' && (
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between border-b border-nous-border/60 pb-2">
                      <span className="font-mono text-[9.5px] font-bold text-[#109E6C] uppercase tracking-wider">
                        * OBSIDIAN MUSE :: DIRECTION BRIEF
                      </span>
                      <span className="font-mono text-[8.5px] text-nous-subtle uppercase">
                        INTERPRETIVE REGISTRY
                      </span>
                    </div>
                    <div className="space-y-2 text-xs font-sans text-nous-text leading-relaxed">
                      <p>
                        <strong className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle block">
                          Lens / Stance
                        </strong>
                        {enableBiosemiotics
                          ? `Biosemiotics (${biosemioticMode})`
                          : 'Editorial Standard'}{' '}
                        · Protocol: {selectedTone} · Drift {driftLevel}%
                      </p>
                      <p>
                        <strong className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle block">
                          Key Thesis
                        </strong>
                        {input.trim()
                          ? `“${input.slice(0, 120)}${input.length > 120 ? '...' : ''}”`
                          : 'Unassigned (Waiting for input prompt)'}
                      </p>
                      <p>
                        <strong className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle block">
                          Evidence Coverage
                        </strong>
                        {specimenCount} specimens, {referenceCount} references,{' '}
                        {activeAnchorCount} active anchors
                      </p>
                    </div>

                    <div className="pt-3 border-t border-nous-border/60 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveInfoKey(null);
                          onOpenMioGateway();
                        }}
                        className="text-[#0D7A53] dark:text-emerald-400 font-mono text-[9.5px] font-bold hover:underline cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <span>MIO Approval Gateway &amp; Consent</span>
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[8px] font-bold">
                          {pendingMioCount} Pending
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onChangeFace('preflight');
                          setActiveInfoKey('preflight_surface');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#141413] text-white dark:bg-white dark:text-stone-900 font-mono text-[9px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
                      >
                        <span>Proceed to Pre-flight</span>
                        <ArrowRight size={11} strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>
                )}

                {(activeInfoKey === 'preflight_surface' ||
                  activeInfoKey === 'palimpsest' ||
                  activeInfoKey === 'constitution') && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between border-b border-nous-border/60 pb-2">
                      <span className="font-mono text-[9.5px] font-bold text-[#109E6C] uppercase tracking-wider">
                        PRE-FLIGHT · CONTROL SURFACE
                      </span>
                      <span className="font-mono text-[8.5px] text-nous-subtle uppercase">
                        8 CHECKS READY (§1.1 · §1.2 · §2.1)
                      </span>
                    </div>

                    <div className="space-y-1.5 font-mono text-[9.5px]">
                      <div className="flex items-center justify-between p-2 rounded-xl bg-[#FAF8F5] dark:bg-stone-900 border border-nous-border/60">
                        <span className="text-nous-text">01 Journal Input</span>
                        <span className="text-[#109E6C] inline-flex items-center gap-1">
                          <Check size={11} strokeWidth={1.75} /> Ready
                        </span>
                      </div>
                      <div className="flex items-center justify-between p-2 rounded-xl bg-[#FAF8F5] dark:bg-stone-900 border border-nous-border/60">
                        <span className="text-nous-text">
                          §2.1 Palimpsest Edict
                        </span>
                        <span className="text-nous-subtle">
                          Edition {palimpsestEditionRoman} ·{' '}
                          {palimpsestRevisionNumber > 0 ? 'Revised' : 'Original'} (v
                          {palimpsestVersion})
                        </span>
                      </div>
                      <div className="flex items-center justify-between p-2 rounded-xl bg-[#FAF8F5] dark:bg-stone-900 border border-nous-border/60">
                        <span className="text-nous-text">§1.1·§1.2 Scoped Auth</span>
                        <span className="text-[#109E6C]">
                          {referenceCount} authorized · {unselectedExcluded} excluded
                        </span>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-[#FAF8F5] dark:bg-stone-900 border border-nous-border/60 space-y-1 text-[10px] font-sans text-nous-subtle leading-relaxed">
                      <p>
                        <strong className="text-nous-text font-mono text-[9px]">
                          §2.1:
                        </strong>{' '}
                        {CONSTITUTIONAL_INVARIANTS['§2.1'].rule}
                      </p>
                      <p>
                        <strong className="text-nous-text font-mono text-[9px]">
                          §1.1 · §1.2:
                        </strong>{' '}
                        {CONSTITUTIONAL_INVARIANTS['§1.1'].rule}{' '}
                        {CONSTITUTIONAL_INVARIANTS['§1.2'].rule}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          onChangeFace('direction');
                          setActiveInfoKey('brief');
                        }}
                        className="px-3 py-1.5 rounded-xl border border-nous-border font-mono text-[9px] font-bold uppercase tracking-wider text-nous-text hover:border-[#109E6C] cursor-pointer"
                      >
                        ↺ Flip to Direction Brief
                      </button>
                      {onOpenReceiptModal && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveInfoKey(null);
                            onOpenReceiptModal();
                          }}
                          className="px-3 py-1.5 rounded-xl bg-[#141413] text-white dark:bg-white dark:text-stone-900 font-mono text-[9px] font-bold uppercase tracking-wider cursor-pointer"
                        >
                          Open Pre-Flight Receipt →
                        </button>
                      )}
                    </div>
                  </div>
                )}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
};
