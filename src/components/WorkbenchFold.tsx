import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Circle,
  ArrowRight,
  Sparkles,
  Layers,
  Wand2,
  Sliders,
  Archive,
  ShoppingBag,
  ExternalLink,
} from 'lucide-react';
import { ViewMode } from './NavigationMenu';

export interface WorkbenchTask {
  id: string;
  label: string;
  required?: boolean;
  done?: boolean;
  actionNote?: string;
}

interface WorkbenchFoldProps {
  activeView: ViewMode;
  onNavigateTo?: (view: ViewMode) => void;
}

export const CHAMBER_WORKBENCH_DATA: Partial<
  Record<
    ViewMode,
    {
      title: string;
      stageLabel: string;
      tasks: WorkbenchTask[];
      nextAction: string;
      nextView?: ViewMode;
    }
  >
> = {
  studio: {
    title: 'Studio Worktable',
    stageLabel: 'Composition Phase',
    tasks: [
      { id: 'st_1', label: 'Assemble Scribe prose or transcribed voice memo', required: true, done: true },
      { id: 'st_2', label: 'Stage reference media (Facade, Plates, Archive)', required: false },
      { id: 'st_3', label: 'Select Composition Mode (Lite, Standard, Deep)', required: true },
      { id: 'st_4', label: 'Pre-flight Context Receipt inspection', required: false },
      { id: 'st_5', label: 'Bind editorial zine monograph issue', required: true },
    ],
    nextAction: 'Inspect brief & Bind Issue',
    nextView: 'studio',
  },
  the_edit: {
    title: 'The Edit Publishing Desk',
    stageLabel: 'Commerce & Commentary Phase',
    tasks: [
      { id: 'ed_1', label: 'Select owned source pack (Pocket / Wardrobe)', required: true, done: true },
      { id: 'ed_2', label: 'Generate curatorial reading & thesis', required: true, done: true },
      { id: 'ed_3', label: 'Refine product critique facts vs opinions', required: true },
      { id: 'ed_4', label: 'Authorize publication & generate embed token', required: true },
    ],
    nextAction: 'Approve & Open Simulator',
    nextView: 'the_edit',
  },
  wardrobe: {
    title: 'Wardrobe & Capsule Closet',
    stageLabel: 'Physical Sourcing & Silhouettes',
    tasks: [
      { id: 'wd_1', label: 'Catalog owned garments and wishlist targets', required: true, done: true },
      { id: 'wd_2', label: 'Group pieces into curated styling capsules', required: true },
      { id: 'wd_3', label: 'Review cost-per-wear and textile integrity', required: false },
      { id: 'wd_4', label: 'Send capsule to Studio or The Edit', required: true },
    ],
    nextAction: 'Send Capsule to The Edit',
    nextView: 'the_edit',
  },
  tailor: {
    title: 'Tailor Calibration Desk',
    stageLabel: 'Aesthetic DNA Phase',
    tasks: [
      { id: 'tl_1', label: 'Review declared aesthetic tone axioms', required: true, done: true },
      { id: 'tl_2', label: 'Calibrate celestial rising & solar coordinates', required: false },
      { id: 'tl_3', label: 'Declare negative space and banned tropes', required: true },
      { id: 'tl_4', label: 'Update Mimi Logic Report snapshot', required: true },
    ],
    nextAction: 'Apply Calibrations to Studio',
    nextView: 'studio',
  },
  scry: {
    title: 'Scry Discovery Engine',
    stageLabel: 'Reflection & Hypotheses',
    tasks: [
      { id: 'sc_1', label: 'Select discovery mode (Lineage, Contrast, Shadow)', required: true, done: true },
      { id: 'sc_2', label: 'Inspect extracted semiotic directives', required: true },
      { id: 'sc_3', label: 'Approve or reject inferred hypotheses', required: true },
    ],
    nextAction: 'Push Approved Motifs to Tailor',
    nextView: 'tailor',
  },
  darkroom: {
    title: 'Darkroom Image Lab',
    stageLabel: 'Optical Processing',
    tasks: [
      { id: 'dk_1', label: 'Stage image specimen or optical reference', required: true, done: true },
      { id: 'dk_2', label: 'Apply tactile recipe (Ilford, Travertine, Cyanotype)', required: true },
      { id: 'dk_3', label: 'Compare original vs treated plate', required: false },
      { id: 'dk_4', label: 'Deposit treated plate to Pocket or Studio facade', required: true },
    ],
    nextAction: 'Send Treated Media to Studio',
    nextView: 'studio',
  },
  archive: {
    title: 'Stands & Pocket Cabinet',
    stageLabel: 'Memory & Curation',
    tasks: [
      { id: 'ar_1', label: 'Deposit newly imported media or link drops', required: false, done: true },
      { id: 'ar_2', label: 'Assign specimen roles (Identity, Treatment, Citation)', required: true },
      { id: 'ar_3', label: 'Bundle into project source pack', required: true },
    ],
    nextAction: 'Send Pack to The Edit',
    nextView: 'the_edit',
  },
  dossier: {
    title: 'Aesthetic Dossier',
    stageLabel: 'Living Manifestation',
    tasks: [
      { id: 'ds_1', label: 'Review cultural lineages & cinema citations', required: true, done: true },
      { id: 'ds_2', label: 'Inspect active dialectic tensions', required: false },
      { id: 'ds_3', label: 'Export sovereign JSON-LD profile manifest', required: false },
    ],
    nextAction: 'Proceed to Studio Worktable',
    nextView: 'studio',
  },
  mirror: {
    title: 'Obsidian Mirror',
    stageLabel: 'Contemplative Daily Reading',
    tasks: [
      { id: 'mr_1', label: 'Read 5-part contemplative synthesis', required: true, done: true },
      { id: 'mr_2', label: 'Review today’s botanical emblem and motif', required: true },
      { id: 'mr_3', label: 'Execute optional creative exercise in Studio', required: false },
    ],
    nextAction: 'Translate into Studio Zine',
    nextView: 'studio',
  },
  salon: {
    title: 'Curatorial Salon',
    stageLabel: 'Real-Time Voice Consultation',
    tasks: [
      { id: 'sl_1', label: 'Connect real-time audio session with Mimi (Kore)', required: true },
      { id: 'sl_2', label: 'Verbalize creative tension and direction queries', required: false },
      { id: 'sl_3', label: 'Save live transcription notes to Pocket', required: false },
    ],
    nextAction: 'Save Directives to Dossier',
    nextView: 'dossier',
  },
  clique: {
    title: 'The Proscenium',
    stageLabel: 'Field Guide, Stage & Circulation',
    tasks: [
      { id: 'cl_1', label: 'Explore foundational Field Guide monographs', required: true, done: true },
      { id: 'cl_2', label: 'Search @handles and friend-gated editions in My Circulation', required: false },
      { id: 'cl_3', label: 'Dispatch a public or friends-only digest', required: false },
    ],
    nextAction: 'View Global Folio',
    nextView: 'archive',
  },
  proscenium: {
    title: 'The Proscenium',
    stageLabel: 'Field Guide, Stage & Circulation',
    tasks: [
      { id: 'ps_1', label: 'Browse curated stage monographs and seasonal report', required: true, done: true },
      { id: 'ps_2', label: 'Search @handles and friend-gated editions in My Circulation', required: false },
      { id: 'ps_3', label: 'Manage circulation audience and dispatch publications', required: false },
    ],
    nextAction: 'Open Circulation',
    nextView: 'proscenium',
  },
  profile: {
    title: 'Identity Vault',
    stageLabel: 'Account & Cosmic Coordinates',
    tasks: [
      { id: 'pr_1', label: 'Verify sovereign user identity handle', required: true, done: true },
      { id: 'pr_2', label: 'Review Firebase Auth status & storage tokens', required: true },
      { id: 'pr_3', label: 'Manage exported publications & embed tokens', required: false },
    ],
    nextAction: 'Open The Edit',
    nextView: 'the_edit',
  },
  shadow_memory: {
    title: 'Shadow Memory 🕸️',
    stageLabel: 'Spider Web Substrate',
    tasks: [
      { id: 'sm_1', label: 'Inspect account-bound data & pinned dashboard nodes', required: true, done: true },
      { id: 'sm_2', label: 'Review cached Pocket archive items', required: true },
      { id: 'sm_3', label: 'Re-scry dormant research threads', required: false },
    ],
    nextAction: 'Return to Studio Worktable',
    nextView: 'studio',
  },
  colophon: {
    title: 'The Colophon & Chamber Guide',
    stageLabel: 'Origin & Methodology',
    tasks: [
      { id: 'co_1', label: 'Read Mimi, in Several Senses', required: false, done: true },
      { id: 'co_2', label: 'Review the five-gesture curatorial practice cycle', required: false },
      { id: 'co_3', label: 'Inspect chamber purposes, intentions & utilization', required: false },
    ],
    nextAction: 'Open Studio Worktable',
    nextView: 'studio',
  },
  the_loom: {
    title: 'The Loom Orchestration Atelier',
    stageLabel: 'Campaign Intelligence & Production',
    tasks: [
      { id: 'lm_1', label: 'Calibrate Brand Doctrine from Axis 10 & Tailor', required: true, done: true },
      { id: 'lm_2', label: 'Compose Source Campaign Thesis & @Concordance bindings', required: true },
      { id: 'lm_3', label: 'Approve Creative Approaches & target platform/associate dossiers', required: true },
      { id: 'lm_4', label: 'Execute deduplicated Asset Manifest & seal via Lift', required: true },
    ],
    nextAction: 'Dispatch Assets to Studio',
    nextView: 'studio',
  },
  moodboard: {
    title: 'Moodboard Canvas',
    stageLabel: 'Infinite Spatial Composition',
    tasks: [
      { id: 'mb_1', label: 'Drop images or pull references from Pocket & Artifacts', required: false },
      { id: 'mb_2', label: 'Connect visual threads across cards and swatches', required: false },
      { id: 'mb_3', label: 'Run a Refraction Report to audit coherence', required: false },
      { id: 'mb_4', label: 'Export PNG/JSON or publish an unlisted share link', required: false },
    ],
    nextAction: 'Open Studio Worktable',
    nextView: 'studio',
  },
  omni_loop: {
    title: 'Omni Loop World',
    stageLabel: 'Playable Aesthetic Publishing',
    tasks: [
      { id: 'ol_1', label: 'Stamp Act I · The Origin Fragment', required: false },
      { id: 'ol_2', label: 'Connect Act II · Doll Passport & Playable Zine', required: false },
      { id: 'ol_3', label: 'Complete Act III · Biofragment Merge & Solitairian Conditions', required: false },
      { id: 'ol_4', label: 'Issue a Spectator or Guest invitation link', required: false },
    ],
    nextAction: 'Enter Proscenium',
    nextView: 'clique',
  },
  foundry: {
    title: 'The Foundry Plate Atelier',
    stageLabel: 'Stand-In Plate Identity & Imprint',
    tasks: [
      { id: 'fn_1', label: 'Choose architectural plate archetype & framing rhythm', required: true, done: true },
      { id: 'fn_2', label: 'Configure editorial slots, folio metadata & imprint signature', required: false },
      { id: 'fn_3', label: 'Save account default or restyle existing stand-in plates', required: true },
    ],
    nextAction: 'Return to Studio Worktable',
    nextView: 'studio',
  },
};

export const WorkbenchFold: React.FC<WorkbenchFoldProps> = ({ activeView, onNavigateTo }) => {
  const [isOpen, setIsOpen] = useState(false);

  const currentData = CHAMBER_WORKBENCH_DATA[activeView] || CHAMBER_WORKBENCH_DATA.studio!;

  return (
    <div className="relative flex flex-col items-center">
      {/* Centered Seam Fold Tab */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label="Toggle Contextual Workbench Fold"
        className="group px-3 py-1 bg-nous-surface/90 hover:bg-nous-surface border-x border-b border-nous-border/80 rounded-b-lg shadow-2xs flex items-center gap-1.5 text-[11px] font-mono tracking-wider uppercase text-nous-subtle hover:text-nous-text transition-all cursor-pointer"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[#109E6C] group-hover:scale-125 transition-transform" />
        <span>WORKBENCH</span>
        {isOpen ? (
          <ChevronUp size={12} className="text-nous-subtle" />
        ) : (
          <ChevronDown size={12} className="text-nous-subtle" />
        )}
      </button>

      {/* Expanded Contextual Panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="absolute top-full mt-2 w-80 sm:w-96 bg-nous-surface border border-nous-border rounded-xl shadow-xl p-4 z-50 text-nous-text"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-nous-border">
              <div>
                <span className="font-mono text-[10px] text-[#109E6C] uppercase tracking-wider block">
                  {currentData.stageLabel}
                </span>
                <h3 className="font-serif italic text-base font-semibold text-nous-text">
                  {currentData.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-[11px] font-mono text-nous-subtle hover:text-nous-text"
              >
                Close
              </button>
            </div>

            {/* Chamber Tasks Checklist */}
            <div className="space-y-2 mb-4">
              {currentData.tasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-start gap-2 text-xs leading-snug py-0.5"
                >
                  {task.done ? (
                    <CheckCircle2 size={14} className="text-[#109E6C] shrink-0 mt-0.5" />
                  ) : (
                    <Circle size={14} className="text-nous-border shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1">
                    <span className={task.done ? 'text-nous-subtle line-through' : 'text-nous-text'}>
                      {task.label}
                    </span>
                    {task.required && !task.done && (
                      <span className="ml-1 text-[10px] font-mono text-amber-600 dark:text-amber-400">
                        *required
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Next Action Link */}
            {currentData.nextAction && (
              <div className="pt-2 border-t border-nous-border flex items-center justify-between">
                <span className="text-[11px] font-mono text-nous-subtle">RECOMMENDED NEXT:</span>
                <button
                  type="button"
                  onClick={() => {
                    if (currentData.nextView && onNavigateTo) {
                      onNavigateTo(currentData.nextView);
                    }
                    setIsOpen(false);
                  }}
                  className="text-xs font-semibold text-[#109E6C] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>{currentData.nextAction}</span>
                  <ArrowRight size={12} />
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
