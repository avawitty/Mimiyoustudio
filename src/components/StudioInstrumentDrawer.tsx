import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronRight,
  Code2,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  StudioContextPanelKey,
  StudioInstrumentCategoryId,
  StudioInstrumentDefinition,
  StudioSessionConfig,
} from '../types';
import {
  STUDIO_INSTRUMENT_CATEGORIES,
  STUDIO_INSTRUMENT_REGISTRY,
} from '../utils/studioInstrumentRegistry';

interface StudioInstrumentDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  config: StudioSessionConfig;
  mediaCount: number;
  activeTreatmentName: string | null;
  onToggleInstrument: (instrumentId: string) => void;
  onOpenPanel: (panelKey: StudioContextPanelKey, instrumentId?: string) => void;
}

export const StudioInstrumentDrawer: React.FC<StudioInstrumentDrawerProps> = ({
  isOpen,
  onClose,
  config,
  mediaCount,
  activeTreatmentName,
  onToggleInstrument,
  onOpenPanel,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<
    StudioInstrumentCategoryId | 'all'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showJsonPreview, setShowJsonPreview] = useState(false);

  const s = config.studio;

  const getInstrumentState = (
    inst: StudioInstrumentDefinition
  ): { active: boolean; statusText: string; toggleable: boolean } => {
    switch (inst.id) {
      case 'ref_anchors':
        return {
          active: s.references.anchors.length > 0,
          statusText:
            s.references.anchors.length > 0
              ? `${s.references.anchors.length} bound`
              : 'Unbound',
          toggleable: false,
        };
      case 'ref_continuum':
        return {
          active: s.references.continuum.length > 0,
          statusText:
            s.references.continuum.length > 0
              ? `${s.references.continuum.length} linked`
              : 'Unlinked',
          toggleable: false,
        };
      case 'ref_specimens':
        return {
          active: s.references.specimens.length > 0,
          statusText:
            s.references.specimens.length > 0
              ? `${s.references.specimens.length} selected`
              : 'None bound',
          toggleable: false,
        };
      case 'ref_pocket':
        return {
          active: s.references.pocketItems.length > 0,
          statusText:
            s.references.pocketItems.length > 0
              ? `${s.references.pocketItems.length} pinned`
              : 'Ready',
          toggleable: false,
        };
      case 'ref_media_manager':
        return {
          active: mediaCount > 0,
          statusText: mediaCount > 0 ? `${mediaCount} staged` : 'Empty',
          toggleable: false,
        };
      case 'ref_session_memory':
        return {
          active:
            s.references.addressTags.length + s.references.topicTags.length > 0,
          statusText: `${s.references.addressTags.length} @ · ${s.references.topicTags.length} #`,
          toggleable: false,
        };
      case 'intel_tailor_dna':
        return {
          active: s.intelligence.tailorDna && !s.governance.rawMode,
          statusText: s.governance.rawMode
            ? 'Bypassed (Raw)'
            : s.intelligence.tailorDna
            ? 'Active'
            : 'Off',
          toggleable: true,
        };
      case 'intel_linguistic_sig':
        return {
          active: s.intelligence.linguisticSignature && !s.governance.rawMode,
          statusText: s.governance.rawMode
            ? 'Bypassed (Raw)'
            : s.intelligence.linguisticSignature
            ? 'Active'
            : 'Off',
          toggleable: true,
        };
      case 'intel_taste_graph':
        return {
          active: s.intelligence.tasteGraph && !s.governance.rawMode,
          statusText: s.intelligence.tasteGraph ? 'Bound' : 'Off',
          toggleable: true,
        };
      case 'intel_aesthetic_dossier':
        return {
          active: s.intelligence.aestheticDossier && !s.governance.rawMode,
          statusText: s.intelligence.aestheticDossier ? 'Aligned' : 'Off',
          toggleable: true,
        };
      case 'intel_palette_materiality':
        return {
          active: s.intelligence.paletteMateriality && !s.governance.rawMode,
          statusText: s.intelligence.paletteMateriality ? 'Active' : 'Off',
          toggleable: true,
        };
      case 'intel_tone_frequency':
        return {
          active: true,
          statusText: `${s.generation.tone} · Drift ${s.generation.driftLevel}%`,
          toggleable: false,
        };
      case 'intel_visual_grammar':
        return {
          active: s.intelligence.visualGrammar && !s.governance.rawMode,
          statusText: s.intelligence.visualGrammar ? 'Active' : 'Off',
          toggleable: true,
        };
      case 'lens_taste':
      case 'lens_semiotic':
      case 'lens_biosemiotic':
      case 'lens_obsidian_mirror':
      case 'lens_cultural':
      case 'lens_historical':
      case 'lens_aesthetic':
      case 'lens_shadow_memory':
      case 'lens_editorial': {
        const lensKey = inst.id.replace('lens_', '');
        const found = s.intelligence.lenses.find((l) => l.id === lensKey);
        return {
          active: Boolean(found),
          statusText: found
            ? `${Math.round(found.weight * 100)}%${
                found.mode ? ` · ${found.mode}` : ''
              }`
            : 'Inactive',
          toggleable: true,
        };
      }
      case 'gen_treatments':
        return {
          active: Boolean(activeTreatmentName),
          statusText: activeTreatmentName || 'Natural',
          toggleable: false,
        };
      case 'gen_output_type':
      case 'out_type_selector':
        return {
          active: true,
          statusText: s.generation.outputType.toUpperCase(),
          toggleable: false,
        };
      case 'gen_narrative_structure':
        return {
          active: true,
          statusText: `${s.mode.toUpperCase()} effort`,
          toggleable: false,
        };
      case 'res_search_grounding':
        return {
          active: s.grounding.enabled,
          statusText: s.grounding.enabled
            ? `${s.grounding.sources.join('+')} · ${s.grounding.researchDepth}`
            : 'Off',
          toggleable: true,
        };
      case 'res_source_scope':
        return {
          active: s.grounding.enabled,
          statusText: s.grounding.sources.join(' + '),
          toggleable: false,
        };
      case 'res_research_depth':
        return {
          active: s.grounding.enabled,
          statusText: s.grounding.researchDepth,
          toggleable: false,
        };
      case 'res_citations_evidence':
        return {
          active: s.grounding.requireCitations,
          statusText: s.grounding.requireCitations ? 'Required' : 'Optional',
          toggleable: true,
        };
      case 'res_claim_verification':
        return {
          active: Boolean(s.grounding.useMaps),
          statusText: s.grounding.useMaps ? 'Maps Active' : 'Standby',
          toggleable: true,
        };
      case 'gov_privacy_boundary':
        return {
          active: s.governance.privacy === 'private',
          statusText: s.governance.privacy.toUpperCase(),
          toggleable: false,
        };
      case 'gov_memory_writeback':
        return {
          active: true,
          statusText:
            s.governance.memoryWriteback === 'approval_required'
              ? 'Approval Gate'
              : 'Manual Only',
          toggleable: false,
        };
      case 'gov_approval_gateways':
        return {
          active: s.governance.publishApprovalRequired,
          statusText: s.governance.publishApprovalRequired
            ? 'Gated'
            : 'Open',
          toggleable: true,
        };
      case 'gov_raw_clear_mode':
        return {
          active: s.governance.rawMode,
          statusText: s.governance.rawMode ? 'Raw ON' : 'Standard',
          toggleable: true,
        };
      case 'gov_protocol_presets':
        return {
          active: Boolean(s.generation.protocolPreset),
          statusText: s.generation.protocolPreset ? 'Applied' : 'Custom',
          toggleable: false,
        };
      default:
        return {
          active: false,
          statusText: 'Available',
          toggleable: false,
        };
    }
  };

  const filteredInstruments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return STUDIO_INSTRUMENT_REGISTRY.filter((inst) => {
      const catOk =
        selectedCategory === 'all' || inst.category === selectedCategory;
      if (!catOk) return false;
      if (!q) return true;
      return (
        inst.title.toLowerCase().includes(q) ||
        inst.purpose.toLowerCase().includes(q) ||
        inst.categoryTitle.toLowerCase().includes(q)
      );
    });
  }, [selectedCategory, searchQuery]);

  const groupedCategories = useMemo(() => {
    return STUDIO_INSTRUMENT_CATEGORIES.map((cat) => ({
      ...cat,
      items: filteredInstruments.filter((inst) => inst.category === cat.id),
    })).filter((g) => g.items.length > 0);
  }, [filteredInstruments]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Studio Instrument Drawer"
      data-testid="studio-instrument-drawer"
      className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-xs flex justify-end animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl h-full bg-[#FAF8F5] dark:bg-[#121110] border-l border-nous-border shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-nous-border bg-white/80 dark:bg-stone-900/70 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400">
              <SlidersHorizontal size={12} />
              <span>Studio Tools</span>
            </div>
            <h2 className="font-serif italic text-2xl text-nous-text truncate">
              Optional Controls &amp; Instruments
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Studio Tools"
            className="w-8 h-8 rounded-full border border-nous-border bg-white dark:bg-stone-800 flex items-center justify-center text-nous-subtle hover:text-nous-text cursor-pointer shrink-0"
          >
            <X size={15} />
          </button>
        </div>

        {/* Search + Category Tabs */}
        <div className="px-5 py-3 border-b border-nous-border/70 space-y-3 shrink-0 bg-[#FAF8F5] dark:bg-[#121110]">
          <div className="relative">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-nous-subtle pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tools (e.g. lenses, search, presets, privacy)..."
              aria-label="Filter instruments"
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-stone-900 border border-nous-border font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-2.5 py-1 rounded-lg border font-mono text-[10px] uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-[#141413] text-white border-[#141413] dark:bg-white dark:text-black'
                  : 'bg-white dark:bg-stone-900 border-nous-border text-nous-subtle hover:text-nous-text'
              }`}
            >
              All
            </button>
            {STUDIO_INSTRUMENT_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-2.5 py-1 rounded-lg border font-mono text-[10px] uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  selectedCategory === cat.id
                    ? 'bg-[#141413] text-white border-[#141413] dark:bg-white dark:text-black'
                    : 'bg-white dark:bg-stone-900 border-nous-border text-nous-subtle hover:text-nous-text'
                }`}
              >
                {cat.title}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
          {showJsonPreview && (
            <section className="p-4 rounded-2xl bg-[#141413] text-emerald-200 border border-stone-700 space-y-2">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-emerald-400">
                <span>Session Configuration JSON</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(JSON.stringify(config, null, 2));
                  }}
                  className="hover:underline cursor-pointer"
                >
                  Copy JSON
                </button>
              </div>
              <pre className="text-[11px] font-mono overflow-x-auto leading-relaxed max-h-64">
                {JSON.stringify(config, null, 2)}
              </pre>
            </section>
          )}

          {groupedCategories.map((group) => (
            <section key={group.id} className="space-y-2.5">
              <div className="flex items-baseline justify-between gap-2 border-b border-nous-border/60 pb-1.5">
                <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-nous-text">
                  {group.title}
                </h3>
                <span className="font-mono text-[10px] text-nous-subtle">
                  {group.items.length}
                </span>
              </div>

              <div className="grid sm:grid-cols-2 gap-2.5">
                {group.items.map((inst) => {
                  const st = getInstrumentState(inst);
                  return (
                    <div
                      key={inst.id}
                      data-testid={`instrument-card-${inst.id}`}
                      className={`p-3.5 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                        st.active
                          ? 'bg-white dark:bg-stone-900 border-[#109E6C]/60 shadow-2xs'
                          : 'bg-white/60 dark:bg-stone-900/40 border-nous-border/80'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-serif font-semibold text-base text-nous-text leading-snug">
                            {inst.title}
                          </span>
                          <span
                            className={`font-mono text-[10px] uppercase tracking-wider shrink-0 ${
                              st.active
                                ? 'text-[#0D7A53] dark:text-emerald-400 font-bold'
                                : 'text-nous-subtle'
                            }`}
                          >
                            {st.statusText}
                          </span>
                        </div>
                        <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                          {inst.purpose}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-nous-border/50">
                        {st.toggleable ? (
                          <button
                            type="button"
                            onClick={() => onToggleInstrument(inst.id)}
                            aria-pressed={st.active}
                            className={`px-2.5 py-1 rounded-lg border font-mono text-[10px] uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                              st.active
                                ? 'bg-[#109E6C] text-white border-[#109E6C]'
                                : 'bg-[#FAF8F5] dark:bg-stone-800 border-nous-border text-nous-text hover:border-[#109E6C]'
                            }`}
                          >
                            {st.active && <Check size={10} />}
                            <span>{st.active ? 'On' : 'Off'}</span>
                          </button>
                        ) : (
                          <span className="font-sans text-[11px] text-nous-subtle">
                            Settings
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenPanel(inst.panelKey, inst.id);
                          }}
                          className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#0D7A53] dark:text-emerald-400 hover:underline flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
                        >
                          <span>Open</span>
                          <ChevronRight size={11} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        {/* Quiet Footer */}
        <div className="px-5 py-3 border-t border-nous-border bg-white/80 dark:bg-stone-900/70 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setShowJsonPreview((prev) => !prev)}
            aria-pressed={showJsonPreview}
            className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-nous-text flex items-center gap-1.5 cursor-pointer"
          >
            <Code2 size={12} />
            <span>{showJsonPreview ? 'Hide Developer JSON' : 'Developer JSON'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-[#141413] text-white dark:bg-white dark:text-black font-mono text-[10px] font-bold uppercase tracking-wider cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
