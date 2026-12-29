import React, { useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import {
  ARCHIVAL_EASE,
  TAILOR_CARD_HOVER,
  TAILOR_CARD_REST_SHADOW,
  TAILOR_CARD_TAP,
  TAILOR_LAYOUT_SPRING,
  TAILOR_REORDER_TRANSITION,
  TAILOR_SPRING,
} from '../EditorialPlateMotion';
import {
  ChevronDown,
  Download,
  Plus,
  Shield,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  CreativeLawEnforcement,
  ExpressiveStatement,
  TailorCalibrationInput,
  TailorCreativeLaw,
  TailorExpressiveOntologyV2,
  TailorInfluencePreset,
} from '../../types';
import {
  CREATIVE_LAW_ENFORCEMENT_META,
  DEFAULT_INFLUENCE_CALIBRATION,
  INFLUENCE_PRESET_CONFIGS,
  createEmptyAura,
  exportTailorV2CanonicalProfile,
  importLegacyTailorLogic,
  normalizeExpressiveOntology,
} from '../../utils/tailorExpressiveOntology';
import {
  isInteractiveCardClick,
  PorcelainProvenanceDrawer,
} from '../PorcelainProvenanceDrawer';
import { TailorCardOrderControls, TailorGridSortBar } from './TailorGridSortBar';
import {
  TailorCategoryFilterPills,
  type TailorCardCategory,
} from './TailorCategoryFilterPills';
import { TailorMultiSelectFilterBar } from './TailorMultiSelectFilterBar';
import {
  extractFacetOptions,
  matchesSelectedFacets,
  toggleFacetSelection,
  type TailorFacetMatchMode,
} from '../../utils/tailorFacetFilter';
import { TailorTouchpointBadge } from './TailorTouchpointBadge';
import { collectCardTouchpoints } from '../../utils/tailorTouchpoints';
import { TailorCardAccordionDrawer } from './TailorCardAccordionDrawer';
import { TailorCardActionBar } from './TailorCardActionBar';
import { TailorResonanceBadge } from './TailorResonanceBadge';
import { TailorResonanceTagBar } from './TailorResonanceTagBar';
import { TailorCardSelectCheckbox, TailorExportMenu } from './TailorExportMenu';
import { TailorGridSearchInput } from './TailorGridSearchInput';
import { matchesTailorQuery } from '../../utils/tailorGridSearch';
import {
  handleTailorTiltPointerLeave,
  handleTailorTiltPointerMove,
} from '../../utils/tailorParallaxTilt';
import { scoreInfluencePostureResonance } from '../../utils/tailorResonance';
import {
  toggleSelectedCardId,
  type TailorExportProfileRecord,
} from '../../utils/tailorProfileExport';
import {
  countResonanceTags,
  matchesResonanceTags,
  resolveResonanceTags,
  toggleResonanceTag,
  type TailorResonanceTagId,
} from '../../utils/tailorResonanceTags';
import {
  buildClonedProfileName,
  buildProfileDnaPayload,
  exportProfileDnaJson,
} from '../../utils/tailorProfileActions';
import {
  applyCardOrder,
  hasCustomCardOrder,
  loadTailorGridOrder,
  moveCardById,
  nudgeCardByOffset,
  saveTailorGridOrder,
  sortCardIdsByDate,
  sortCardIdsByLabel,
  sortCardIdsByScore,
  sortCardIdsByTouchpoints,
  type TailorGridSortMode,
} from '../../utils/tailorGridOrder';

const POSTURE_ORDER_STORAGE_KEY = 'mimi_tailor_posture_grid_order';

interface AestheticAuraAndOntologyPanelProps {
  calibration: TailorCalibrationInput;
  onUpdateOntology: (next: TailorExpressiveOntologyV2) => void;
  onImportLegacyCalibration?: (next: TailorCalibrationInput, summary: string) => void;
}

const LAW_ENFORCEMENT_OPTIONS: CreativeLawEnforcement[] = [
  'invariant',
  'preference',
  'conditional',
  'exploratory',
  'refusal',
];

const MEDIUM_OPTIONS = [
  'all',
  'zine',
  'image',
  'prose',
  'campaign',
  'audio',
  'interface',
];

function splitCommaList(value: string): string[] {
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export const AestheticAuraAndOntologyPanel: React.FC<AestheticAuraAndOntologyPanelProps> = ({
  calibration,
  onUpdateOntology,
  onImportLegacyCalibration,
}) => {
  const ontology = normalizeExpressiveOntology(calibration.expressiveOntology);
  const aura = ontology.aestheticAura || createEmptyAura();
  const influence = ontology.influenceCalibration || DEFAULT_INFLUENCE_CALIBRATION;
  const laws = ontology.creativeLaws || [];
  const evolution = ontology.creativeEvolution || {
    deepen: [],
    reduce: [],
    experiment: [],
    refuse: [],
  };
  const customDomainStatements = (ontology.statements || []).filter(
    (s) => s.domain === 'custom' && s.scope === 'personal'
  );

  const [activeTab, setActiveTab] = useState<'aura' | 'influence' | 'laws' | 'evolution'>('aura');
  const [expandedPostureKey, setExpandedPostureKey] = useState<TailorInfluencePreset | null>(null);
  const [postureCategory, setPostureCategory] = useState<TailorCardCategory>('all');
  const [postureSearchQuery, setPostureSearchQuery] = useState('');
  const [postureResonanceTags, setPostureResonanceTags] = useState<TailorResonanceTagId[]>([]);
  const [postureSelectedFacets, setPostureSelectedFacets] = useState<string[]>([]);
  const [postureSelectedExportIds, setPostureSelectedExportIds] = useState<string[]>([]);
  const [postureFacetMatchMode, setPostureFacetMatchMode] = useState<TailorFacetMatchMode>('any');
  const [postureOrder, setPostureOrder] = useState<string[]>(() =>
    loadTailorGridOrder(POSTURE_ORDER_STORAGE_KEY)
  );
  const [postureSortMode, setPostureSortMode] = useState<TailorGridSortMode>(() =>
    loadTailorGridOrder(POSTURE_ORDER_STORAGE_KEY).length > 0 ? 'custom' : 'default'
  );
  const [draggedPostureKey, setDraggedPostureKey] = useState<TailorInfluencePreset | null>(null);
  const [dragOverPostureKey, setDragOverPostureKey] = useState<TailorInfluencePreset | null>(null);
  const prefersReducedMotion = Boolean(useReducedMotion());

  const defaultPostureKeys = Object.keys(INFLUENCE_PRESET_CONFIGS) as TailorInfluencePreset[];
  const orderedPostureKeys = applyCardOrder(
    defaultPostureKeys,
    (k) => k,
    postureOrder
  );
  const isPostureOrderCustom = hasCustomCardOrder(orderedPostureKeys, defaultPostureKeys);

  const commitPostureOrder = (nextIds: string[], mode: TailorGridSortMode) => {
    setPostureOrder(nextIds);
    setPostureSortMode(mode);
    saveTailorGridOrder(POSTURE_ORDER_STORAGE_KEY, nextIds);
  };
  const matchesPostureSearch = (presetKey: TailorInfluencePreset) => {
    const c = INFLUENCE_PRESET_CONFIGS[presetKey];
    const clonedLabels = (ontology.statements || [])
      .filter((s) => s.evidenceRefs?.includes(`cloned_from:${presetKey}`))
      .map((s) => s.customDomainLabel);
    return matchesTailorQuery(postureSearchQuery, [
      presetKey,
      c.label,
      c.description,
      calibration.brandIdentity?.brandName,
      calibration.brandIdentity?.monogramText,
      aura.emotionalAtmosphere,
      aura.aestheticTensions,
      laws.map((l) => l.interpretation),
      clonedLabels,
    ]);
  };
  const getPostureResonanceTags = (presetKey: TailorInfluencePreset): TailorResonanceTagId[] => {
    const c = INFLUENCE_PRESET_CONFIGS[presetKey];
    const explicitTags: TailorResonanceTagId[] = [];
    if (c.executionFidelityWeight >= 75) explicitTags.push('archival');
    if (c.dissonanceDial >= 50) explicitTags.push('experimental');
    if (c.expansionTolerance < 55) explicitTags.push('minimal');
    if (c.conceptualIdentityWeight >= 75) explicitTags.push('editorial');
    if (c.dissonanceDial >= 60) explicitTags.push('cinematic');
    return resolveResonanceTags({
      texts: [
        presetKey,
        c.label,
        c.description,
        aura.emotionalAtmosphere,
        aura.aestheticTensions,
        calibration.materiality,
        calibration.culturalLineage,
        calibration.editorialIntent,
        laws.map((l) => l.interpretation),
      ],
      hexes: calibration.chromatics?.favoriteColors,
      explicitTags,
    });
  };
  const [newLawText, setNewLawText] = useState('');
  const [newLawEnforcement, setNewLawEnforcement] =
    useState<CreativeLawEnforcement>('preference');
  const [newLawMediums, setNewLawMediums] = useState<string[]>(['all']);
  const [newLawContexts, setNewLawContexts] = useState('');
  const [newLawExclusions, setNewLawExclusions] = useState('');

  const [newDomainLabel, setNewDomainLabel] = useState('');
  const [newDomainNotes, setNewDomainNotes] = useState('');
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const updateAura = (patch: Partial<typeof aura>) => {
    onUpdateOntology({
      ...ontology,
      aestheticAura: {
        ...aura,
        ...patch,
      },
    });
  };

  const applyInfluencePreset = (preset: TailorInfluencePreset) => {
    const config = INFLUENCE_PRESET_CONFIGS[preset];
    onUpdateOntology({
      ...ontology,
      influenceCalibration: {
        ...influence,
        preset,
        conceptualIdentityWeight: config.conceptualIdentityWeight,
        expressiveConventionsWeight: config.expressiveConventionsWeight,
        executionFidelityWeight: config.executionFidelityWeight,
        expansionTolerance: config.expansionTolerance,
        dissonanceDial: config.dissonanceDial,
      },
    });
  };

  const handleAddLaw = () => {
    const interpretation = newLawText.trim();
    if (!interpretation) return;
    const now = Date.now();
    const law: TailorCreativeLaw = {
      id: `law_${now}_${Math.random().toString(36).slice(2, 6)}`,
      interpretation,
      evidenceRefs: ['creator_authored'],
      enforcement: newLawEnforcement,
      domain: 'aestheticAura',
      scope: 'personal',
      applicability: {
        mediums: newLawMediums.length > 0 ? newLawMediums : ['all'],
        contexts: splitCommaList(newLawContexts),
        exclusions: splitCommaList(newLawExclusions),
      },
      creatorConfirmed: true,
    };
    onUpdateOntology({
      ...ontology,
      creativeLaws: [...laws, law],
    });
    setNewLawText('');
    setNewLawContexts('');
    setNewLawExclusions('');
  };

  const handleToggleLawConfirmed = (id: string) => {
    onUpdateOntology({
      ...ontology,
      creativeLaws: laws.map((law) =>
        law.id === id ? { ...law, creatorConfirmed: !law.creatorConfirmed } : law
      ),
    });
  };

  const handleRemoveLaw = (id: string) => {
    onUpdateOntology({
      ...ontology,
      creativeLaws: laws.filter((law) => law.id !== id),
    });
  };

  const handleAddCustomDomain = () => {
    if (!newDomainLabel.trim() || !newDomainNotes.trim()) return;
    const now = Date.now();
    const nextStatement: ExpressiveStatement = {
      id: `stmt_custom_${now}_${Math.random().toString(36).slice(2, 6)}`,
      domain: 'custom',
      customDomainLabel: newDomainLabel.trim(),
      statement: newDomainNotes.trim(),
      scope: 'personal',
      evidenceRefs: ['creator_authored'],
      creatorConfirmed: true,
      updatedAt: now,
    };
    onUpdateOntology({
      ...ontology,
      statements: [...(ontology.statements || []), nextStatement],
    });
    setNewDomainLabel('');
    setNewDomainNotes('');
  };

  const handleExportV2Json = () => {
    const profile = exportTailorV2CanonicalProfile(calibration);
    const blob = new Blob([JSON.stringify(profile, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tailor_v2_profile_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportLegacyJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const {
        calibration: importedPartial,
        expressiveOntology: importedOntology,
        importedFieldCount,
        skippedEmptyFields,
      } = importLegacyTailorLogic(parsed);
      const merged: TailorCalibrationInput = {
        ...calibration,
        ...importedPartial,
        brandIdentity: importedPartial.brandIdentity
          ? { ...calibration.brandIdentity, ...importedPartial.brandIdentity }
          : calibration.brandIdentity,
        expressiveOntology: importedOntology,
      };
      if (onImportLegacyCalibration) {
        onImportLegacyCalibration(
          merged,
          `Imported ${importedFieldCount} populated expressive fields (${skippedEmptyFields.length} empty or placeholder fields safely ignored).`
        );
      } else {
        onUpdateOntology(importedOntology);
      }
      setImportStatus(
        `Imported ${importedFieldCount} populated fields · skipped ${skippedEmptyFields.length} empty/placeholder fields.`
      );
    } catch (err: any) {
      setImportStatus(err?.message || 'Could not parse Tailor JSON file.');
    } finally {
      if (importInputRef.current) importInputRef.current.value = '';
    }
  };

  const toggleNewLawMedium = (medium: string) => {
    if (medium === 'all') {
      setNewLawMediums(['all']);
      return;
    }
    const withoutAll = newLawMediums.filter((m) => m !== 'all');
    if (withoutAll.includes(medium)) {
      const next = withoutAll.filter((m) => m !== medium);
      setNewLawMediums(next.length > 0 ? next : ['all']);
    } else {
      setNewLawMediums([...withoutAll, medium]);
    }
  };

  const [ontologyProvenanceExpanded, setOntologyProvenanceExpanded] = useState(false);
  const activeAura = ontology.aestheticAura;
  const activeInfluence = ontology.influenceCalibration || DEFAULT_INFLUENCE_CALIBRATION;
  const activeLaws = ontology.creativeLaws || [];
  const activeStatements = ontology.statements || [];

  return (
    <section
      id="tailor-axis-aura"
      data-provenance-card="true"
      onClick={(e) => {
        if (isInteractiveCardClick(e.target)) return;
        setOntologyProvenanceExpanded((prev) => !prev);
      }}
      className="porcelain-card rounded-3xl p-4 sm:p-7 space-y-6 border border-nous-border/80 min-w-0 max-w-full overflow-hidden"
    >
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 border-b border-nous-border pb-5 min-w-0">
        <div className="space-y-1 min-w-0 flex-1">
          <span className="text-[10px] font-mono uppercase tracking-[0.14em] sm:tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400 font-semibold block break-words">
            Expressive Ontology · Medium-Independent Identity
          </span>
          <h3 className="font-serif italic text-[1.45rem] sm:text-3xl leading-[1.15] text-nous-text break-words [text-wrap:balance]">
            Aesthetic Aura, Creative Laws &amp; Influence
          </h3>
          <p className="font-sans text-xs text-nous-subtle mt-1 max-w-2xl leading-relaxed">
            Describe the transferable sensibility that makes your work recognizable across writing,
            photography, campaigns, spaces, and sound—without locking every output to a rigid preset.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportLegacyJson}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="min-h-[40px] px-4 py-2 rounded-full border border-nous-border bg-white dark:bg-zinc-900 text-nous-text text-[10px] font-mono uppercase tracking-[0.14em] hover:border-[#109E6C] hover:text-[#0D7A53] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Import Legacy
          </button>
          <button
            type="button"
            onClick={handleExportV2Json}
            className="min-h-[40px] px-4 py-2 rounded-full border border-nous-border bg-white dark:bg-zinc-900 text-nous-text text-[10px] font-mono uppercase tracking-[0.14em] hover:border-[#109E6C] hover:text-[#0D7A53] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export V2
          </button>
        </div>
      </div>

      {importStatus && (
        <div className="rounded-2xl border border-[#109E6C]/35 bg-[#E6F7F0]/55 dark:bg-emerald-950/30 px-4 py-3 text-xs text-nous-text">
          {importStatus}
        </div>
      )}

      {/* Rounded Segmented Sub-navigation */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-[#F7F4EE] dark:bg-zinc-800/80 border border-nous-border max-w-full overflow-x-auto no-scrollbar">
        {(
          [
            { id: 'aura', label: 'Aesthetic Aura', icon: Sparkles },
            { id: 'influence', label: 'Influence Posture', icon: Sliders },
            { id: 'laws', label: `Creative Laws (${laws.length})`, icon: Shield },
            { id: 'evolution', label: 'Evolution & Domains', icon: Plus },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative min-h-[40px] sm:min-h-[38px] px-3 sm:px-3.5 py-2 rounded-xl text-[10px] sm:text-[10.5px] font-mono uppercase tracking-[0.1em] sm:tracking-[0.12em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'text-[#0D7A53] dark:text-emerald-300 font-semibold'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="tailor-ontology-tab-pill"
                  aria-hidden="true"
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : TAILOR_SPRING
                  }
                  className="absolute inset-0 rounded-xl bg-white dark:bg-zinc-900 border border-[#109E6C]/40 shadow-xs"
                />
              )}
              <Icon className="relative z-10 w-3.5 h-3.5 shrink-0" />
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait" initial={false}>
      {/* TAB 1: AESTHETIC AURA */}
      {activeTab === 'aura' && (
        <motion.div
          key="ontology-tab-aura"
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
          transition={{ duration: prefersReducedMotion ? 0.12 : 0.24, ease: ARCHIVAL_EASE }}
          className="space-y-5"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[9.5px] font-mono uppercase tracking-[0.16em] text-nous-subtle">
                Ambient Identity
              </label>
              <textarea
                rows={2}
                value={aura.ambientIdentity}
                onChange={(e) => updateAura({ ambientIdentity: e.target.value })}
                placeholder="What makes your work unmistakably yours across any medium?"
                className="w-full min-w-0 max-w-full box-border px-3.5 py-2.5 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-base sm:text-sm font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[9.5px] font-mono uppercase tracking-[0.16em] text-nous-subtle">
                Emotional Atmosphere
              </label>
              <textarea
                rows={2}
                value={aura.emotionalAtmosphere}
                onChange={(e) => updateAura({ emotionalAtmosphere: e.target.value })}
                placeholder="e.g., Quiet structural poise, tender melancholy, crisp intellectual warmth"
                className="w-full min-w-0 max-w-full box-border px-3.5 py-2.5 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-base sm:text-sm font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[9.5px] font-mono uppercase tracking-[0.16em] text-nous-subtle">
                Conceptual Associations (Comma-Separated)
              </label>
              <textarea
                rows={2}
                value={aura.conceptualAssociations.join(', ')}
                onChange={(e) =>
                  updateAura({ conceptualAssociations: splitCommaList(e.target.value) })
                }
                placeholder="Ideas, cultural references, rituals, or architectural metaphors..."
                className="w-full min-w-0 max-w-full box-border px-3.5 py-2.5 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-base sm:text-sm font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[9.5px] font-mono uppercase tracking-[0.16em] text-nous-subtle">
                Perceptual Intention
              </label>
              <textarea
                rows={2}
                value={aura.perceptualIntention}
                onChange={(e) => updateAura({ perceptualIntention: e.target.value })}
                placeholder="How should someone feel five seconds after encountering the work?"
                className="w-full min-w-0 max-w-full box-border px-3.5 py-2.5 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-base sm:text-sm font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[9.5px] font-mono uppercase tracking-[0.16em] text-nous-subtle">
                Aesthetic Tensions (Comma-Separated)
              </label>
              <input
                type="text"
                value={aura.aestheticTensions.join(', ')}
                onChange={(e) => updateAura({ aestheticTensions: splitCommaList(e.target.value) })}
                placeholder="e.g., Monastic restraint vs. sensuous warmth, precision vs. weathered grain"
                className="w-full min-w-0 max-w-full box-border min-h-[44px] sm:min-h-[42px] px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-base sm:text-sm font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[9.5px] font-mono uppercase tracking-[0.16em] text-nous-subtle">
                What Breaks the Aura (Comma-Separated)
              </label>
              <input
                type="text"
                value={aura.whatBreaksAura.join(', ')}
                onChange={(e) => updateAura({ whatBreaksAura: splitCommaList(e.target.value) })}
                placeholder="e.g., Over-explained captions, glossy stock lighting, forced luxury clichés"
                className="w-full min-w-0 max-w-full box-border min-h-[44px] sm:min-h-[42px] px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-base sm:text-sm font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>
          </div>

          {/* Optional Technical Mechanics Toggle */}
          <div className="rounded-2xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="font-serif text-sm font-semibold text-nous-text">
                Apply Advanced Technical Mechanics (Optical, Paper Stock, Prose Cadence)
              </div>
              <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                Leave on for monograph-faithful production, or switch off to let Aesthetic Aura
                guide outputs freely without mandatory lens, border, or sentence-length rules.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={ontology.applyTechnicalMechanics !== false}
              onClick={() =>
                onUpdateOntology({
                  ...ontology,
                  applyTechnicalMechanics: ontology.applyTechnicalMechanics === false,
                })
              }
              className={`min-h-[38px] px-4 py-1.5 rounded-full border font-mono text-[10px] font-semibold uppercase tracking-[0.16em] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                ontology.applyTechnicalMechanics !== false
                  ? 'bg-[#109E6C] text-white border-[#109E6C]'
                  : 'bg-white dark:bg-zinc-900 border-nous-border text-nous-subtle hover:text-nous-text'
              }`}
            >
              {ontology.applyTechnicalMechanics !== false ? 'Active' : 'Aura Only'}
            </button>
          </div>
        </motion.div>
      )}

      {/* TAB 2: INFLUENCE POSTURE */}
      {activeTab === 'influence' && (
        <motion.div
          key="ontology-tab-influence"
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
          transition={{ duration: prefersReducedMotion ? 0.12 : 0.24, ease: ARCHIVAL_EASE }}
          className="space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            {(() => {
              const facetMatchedPostures = orderedPostureKeys.filter((presetKey) => {
                const c = INFLUENCE_PRESET_CONFIGS[presetKey];
                return (
                  matchesPostureSearch(presetKey) &&
                  matchesResonanceTags(getPostureResonanceTags(presetKey), postureResonanceTags) &&
                  matchesSelectedFacets(
                    {
                      domains: [
                        c.executionFidelityWeight >= 75 ? 'Faithful' : 'Fluid',
                        c.dissonanceDial >= 50 ? 'Experimental' : 'Grounded',
                      ],
                      lineages: [
                        c.conceptualIdentityWeight >= 75 ? 'High Identity' : 'Balanced Identity',
                        c.expansionTolerance >= 60 ? 'Expansive' : 'Restrained',
                      ],
                      traits: [
                        c.dissonanceDial >= 60 ? 'High Dissonance' : 'Measured',
                        ...aura.aestheticTensions.slice(0, 2),
                      ],
                    },
                    postureSelectedFacets,
                    postureFacetMatchMode
                  )
                );
              });
              return (
                <TailorCategoryFilterPills
                  value={postureCategory}
                  onChange={setPostureCategory}
                  counts={{
                    all: facetMatchedPostures.length,
                    active: facetMatchedPostures.filter((k) => influence.preset === k).length,
                    archived: facetMatchedPostures.filter((k) => influence.preset !== k).length,
                    calibration: facetMatchedPostures.filter((k) => {
                      const c = INFLUENCE_PRESET_CONFIGS[k];
                      return c.executionFidelityWeight >= 45 || c.dissonanceDial >= 50;
                    }).length,
                  }}
                  layoutGroupId="tailor-posture-category"
                  labels={{ active: 'Active', calibration: 'Calibration', archived: 'Standby' }}
                  ariaLabel="Filter influence postures by role type"
                  testId="tailor-posture-category-pills"
                  compact
                />
              );
            })()}
            <TailorGridSortBar
              testId="tailor-posture-sort"
              compact
              activeSort={isPostureOrderCustom ? postureSortMode : 'default'}
              hasCustomOrder={isPostureOrderCustom}
              onSortResonance={(explicitDir) => {
                const nextDir =
                  explicitDir ||
                  (isPostureOrderCustom && postureSortMode === 'resonance_desc' ? 'asc' : 'desc');
                commitPostureOrder(
                  sortCardIdsByScore(
                    defaultPostureKeys,
                    (k) => k,
                    (k) => scoreInfluencePostureResonance(INFLUENCE_PRESET_CONFIGS[k], influence),
                    nextDir,
                    (k) => INFLUENCE_PRESET_CONFIGS[k].label
                  ),
                  nextDir === 'desc' ? 'resonance_desc' : 'resonance_asc'
                );
              }}
              onSortDate={(explicitDir) => {
                const nextDir =
                  explicitDir ||
                  (isPostureOrderCustom && postureSortMode === 'date_desc' ? 'asc' : 'desc');
                const statements = ontology.statements || [];
                commitPostureOrder(
                  sortCardIdsByDate(
                    defaultPostureKeys,
                    (k) => k,
                    (k) => {
                      const relatedTs = statements
                        .filter((s) => s.evidenceRefs?.includes(`cloned_from:${k}`))
                        .reduce((max, s) => Math.max(max, s.updatedAt || 0), 0);
                      if (relatedTs > 0) return relatedTs;
                      return influence.preset === k ? Date.now() : 0;
                    },
                    nextDir,
                    (k) => INFLUENCE_PRESET_CONFIGS[k].label
                  ),
                  nextDir === 'desc' ? 'date_desc' : 'date_asc'
                );
              }}
              onSortTouchpoints={() => {
                const nextDir =
                  isPostureOrderCustom && postureSortMode === 'touchpoints_desc'
                    ? 'asc'
                    : 'desc';
                const sharedCount = collectCardTouchpoints([
                  aura.emotionalAtmosphere,
                  aura.aestheticTensions.slice(0, 2),
                  laws.slice(0, 2).map((l) => l.interpretation),
                ]).length;
                commitPostureOrder(
                  sortCardIdsByTouchpoints(
                    defaultPostureKeys,
                    (k) => k,
                    () => sharedCount,
                    nextDir,
                    (k) => INFLUENCE_PRESET_CONFIGS[k].label
                  ),
                  nextDir === 'desc' ? 'touchpoints_desc' : 'touchpoints_asc'
                );
              }}
              onSortAsc={() =>
                commitPostureOrder(
                  sortCardIdsByLabel(
                    defaultPostureKeys,
                    (k) => k,
                    (k) => INFLUENCE_PRESET_CONFIGS[k].label,
                    'asc'
                  ),
                  'alpha_asc'
                )
              }
              onSortDesc={() =>
                commitPostureOrder(
                  sortCardIdsByLabel(
                    defaultPostureKeys,
                    (k) => k,
                    (k) => INFLUENCE_PRESET_CONFIGS[k].label,
                    'desc'
                  ),
                  'alpha_desc'
                )
              }
              onResetOrder={() => commitPostureOrder([], 'default')}
            />
          </div>

          {(() => {
            const getPostureFacets = (presetKey: TailorInfluencePreset) => {
              const c = INFLUENCE_PRESET_CONFIGS[presetKey];
              return {
                domains: [
                  c.executionFidelityWeight >= 75 ? 'Faithful' : 'Fluid',
                  c.dissonanceDial >= 50 ? 'Experimental' : 'Grounded',
                ],
                lineages: [
                  c.conceptualIdentityWeight >= 75 ? 'High Identity' : 'Balanced Identity',
                  c.expansionTolerance >= 60 ? 'Expansive' : 'Restrained',
                ],
                traits: [
                  c.dissonanceDial >= 60 ? 'High Dissonance' : 'Measured',
                  ...aura.aestheticTensions.slice(0, 2),
                ],
              };
            };
            const postureFacetOptions = extractFacetOptions(
              orderedPostureKeys,
              getPostureFacets
            );
            const postureResonanceTagCounts = countResonanceTags(
              orderedPostureKeys.filter((k) => matchesPostureSearch(k)),
              getPostureResonanceTags,
              postureResonanceTags
            );
            const visiblePostureKeys = orderedPostureKeys.filter((presetKey) => {
              if (postureCategory === 'active' && influence.preset !== presetKey) return false;
              if (postureCategory === 'archived' && influence.preset === presetKey) return false;
              if (postureCategory === 'calibration') {
                const c = INFLUENCE_PRESET_CONFIGS[presetKey];
                if (!(c.executionFidelityWeight >= 45 || c.dissonanceDial >= 50)) return false;
              }
              return (
                matchesPostureSearch(presetKey) &&
                matchesResonanceTags(getPostureResonanceTags(presetKey), postureResonanceTags) &&
                matchesSelectedFacets(
                  getPostureFacets(presetKey),
                  postureSelectedFacets,
                  postureFacetMatchMode
                )
              );
            });
            const postureExportRecords: TailorExportProfileRecord[] = visiblePostureKeys.map(
              (presetKey) => {
                const c = INFLUENCE_PRESET_CONFIGS[presetKey];
                const tags = getPostureResonanceTags(presetKey).map(
                  (t) => t.charAt(0).toUpperCase() + t.slice(1)
                );
                return {
                  id: presetKey,
                  kind: 'Influence Posture',
                  title: c.label,
                  handleOrOwner: calibration.brandIdentity?.brandName || undefined,
                  status: influence.preset === presetKey ? 'active' : 'available',
                  resonanceScore: scoreInfluencePostureResonance(c, influence),
                  resonanceTags: tags,
                  paletteHexes: calibration.chromatics?.favoriteColors || [],
                  touchpoints: collectCardTouchpoints([
                    aura.emotionalAtmosphere,
                    aura.aestheticTensions.slice(0, 2),
                    laws.slice(0, 2).map((l) => l.interpretation),
                  ]),
                  summary: c.description,
                };
              }
            );
            return (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <TailorGridSearchInput
                    value={postureSearchQuery}
                    onChange={setPostureSearchQuery}
                    placeholder="Search postures by @handle, label, tension, or keyword..."
                    ariaLabel="Search influence postures"
                    matchCount={visiblePostureKeys.length}
                    totalCount={orderedPostureKeys.length}
                    testId="tailor-posture-search"
                    compact
                    className="flex-1 sm:max-w-md"
                  />
                  <TailorExportMenu
                    collectionTitle="Influence Postures"
                    collectionSlug="tailor-influence-postures"
                    records={postureExportRecords}
                    selectedIds={postureSelectedExportIds}
                    onSelectAll={() => setPostureSelectedExportIds([...visiblePostureKeys])}
                    onClearSelection={() => setPostureSelectedExportIds([])}
                    getMetaKey={(r) => `tailor-posture-actions-${r.id}`}
                    sortMode={isPostureOrderCustom ? postureSortMode : 'default'}
                    testId="tailor-posture-export"
                    compact
                  />
                </div>
                <TailorResonanceTagBar
                  tags={postureResonanceTagCounts}
                  selectedTags={postureResonanceTags}
                  totalCount={orderedPostureKeys.filter((k) => matchesPostureSearch(k)).length}
                  onToggle={(tag) =>
                    setPostureResonanceTags((prev) => toggleResonanceTag(prev, tag))
                  }
                  onClear={() => setPostureResonanceTags([])}
                  layoutGroupId="tailor-posture-resonance-tags"
                  ariaLabel="Filter influence postures by resonance tag"
                  testId="tailor-posture-resonance-tags"
                  compact
                />
                <TailorMultiSelectFilterBar
                  options={postureFacetOptions}
                  selectedIds={postureSelectedFacets}
                  matchMode={postureFacetMatchMode}
                  onMatchModeChange={setPostureFacetMatchMode}
                  onToggle={(id) =>
                    setPostureSelectedFacets((prev) => toggleFacetSelection(prev, id))
                  }
                  onClear={() => setPostureSelectedFacets([])}
                  ariaLabel="Filter influence postures by domain, lineage, or trait tags"
                  testId="tailor-posture-facet-bar"
                  compact
                />
                {visiblePostureKeys.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-nous-border bg-white/60 dark:bg-zinc-900/50 p-4 text-center space-y-2">
                    <p className="font-serif italic text-xs text-nous-subtle">
                      {postureSearchQuery.trim()
                        ? `No influence postures match “${postureSearchQuery.trim()}”.`
                        : 'No influence postures match the active filter combination.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setPostureCategory('all');
                        setPostureSearchQuery('');
                        setPostureResonanceTags([]);
                        setPostureSelectedFacets([]);
                      }}
                      className="px-3 py-1 rounded-full border border-nous-border bg-white dark:bg-zinc-900 font-mono text-[9.5px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 hover:border-[#109E6C] cursor-pointer"
                    >
                      Show All
                    </button>
                  </div>
                ) : (
          <LayoutGroup id="tailor-posture-grid">
          <motion.div
            layout
            layoutDependency={visiblePostureKeys.join('|')}
            transition={prefersReducedMotion ? { duration: 0 } : TAILOR_LAYOUT_SPRING}
            onPointerMove={handleTailorTiltPointerMove}
            onPointerLeave={handleTailorTiltPointerLeave}
            onPointerCancel={handleTailorTiltPointerLeave}
            className="tailor-chamber-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-3 gap-y-4 pt-2 items-start"
          >
            {visiblePostureKeys.map((presetKey, idx, visibleKeys) => {
              const cfg = INFLUENCE_PRESET_CONFIGS[presetKey];
              const isSelected = influence.preset === presetKey;
              const isDragging = draggedPostureKey === presetKey;
              const isDropTarget =
                dragOverPostureKey === presetKey && draggedPostureKey !== presetKey;
              const postureResonanceScore = scoreInfluencePostureResonance(cfg, influence);
              const postureTouchpoints = collectCardTouchpoints([
                aura.emotionalAtmosphere,
                aura.aestheticTensions.slice(0, 2),
                laws.slice(0, 2).map((l) => l.interpretation),
              ]);
              return (
                <motion.div
                  key={presetKey}
                  layout="position"
                  layoutDependency={visiblePostureKeys.join('|')}
                  initial={false}
                  animate={{
                    opacity: isDragging ? 0.55 : 1,
                    y: 0,
                    scale: 1,
                    zIndex: isDragging ? 30 : 0,
                    ...(prefersReducedMotion ? {} : { boxShadow: TAILOR_CARD_REST_SHADOW }),
                  }}
                  whileHover={prefersReducedMotion || isDragging ? undefined : TAILOR_CARD_HOVER}
                  whileTap={prefersReducedMotion || isDragging ? undefined : TAILOR_CARD_TAP}
                  transition={prefersReducedMotion ? { duration: 0 } : TAILOR_REORDER_TRANSITION}
                  data-testid={`tailor-posture-card-${presetKey}`}
                  data-drop-target={isDropTarget ? 'true' : 'false'}
                  className={`tailor-luminous-card relative will-change-transform rounded-2xl ${
                    isDragging ? 'z-30' : ''
                  }`}
                >
                  <TailorCardSelectCheckbox
                    selected={postureSelectedExportIds.includes(presetKey)}
                    label={cfg.label}
                    onToggle={() =>
                      setPostureSelectedExportIds((prev) => toggleSelectedCardId(prev, presetKey))
                    }
                    testId={`tailor-posture-select-${presetKey}`}
                  />
                  <TailorResonanceBadge
                    score={postureResonanceScore}
                    testId={`tailor-posture-resonance-${presetKey}`}
                    bookmarkKey={`tailor-posture-actions-${presetKey}`}
                    bookmarkLabel={cfg.label}
                    bookmarkTestId={`tailor-posture-favorite-${presetKey}`}
                  />
                  <div
                    draggable
                    role="button"
                    tabIndex={0}
                    aria-expanded={expandedPostureKey === presetKey}
                    onDragStart={(e) => {
                      setDraggedPostureKey(presetKey);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', presetKey);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      if (dragOverPostureKey !== presetKey) {
                        setDragOverPostureKey(presetKey);
                      }
                    }}
                    onDragLeave={() => {
                      if (dragOverPostureKey === presetKey) {
                        setDragOverPostureKey(null);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const sourceId =
                        draggedPostureKey || (e.dataTransfer.getData('text/plain') as TailorInfluencePreset);
                      if (sourceId && sourceId !== presetKey) {
                        commitPostureOrder(
                          moveCardById(orderedPostureKeys, sourceId, presetKey),
                          'custom'
                        );
                      }
                      setDraggedPostureKey(null);
                      setDragOverPostureKey(null);
                    }}
                    onDragEnd={() => {
                      setDraggedPostureKey(null);
                      setDragOverPostureKey(null);
                    }}
                    onClick={() => {
                      applyInfluencePreset(presetKey);
                      setExpandedPostureKey((prev) =>
                        prev === presetKey ? null : presetKey
                      );
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        applyInfluencePreset(presetKey);
                        setExpandedPostureKey((prev) =>
                          prev === presetKey ? null : presetKey
                        );
                      }
                    }}
                    className={`relative h-full w-full text-left p-4 rounded-2xl border transition-[border-color,color,background-color] duration-200 cursor-pointer overflow-hidden ${
                      isDropTarget
                        ? 'border-[#109E6C] ring-2 ring-[#109E6C]/50 bg-[#E6F7F0]/60 dark:bg-emerald-950/40'
                        : isSelected
                        ? 'border-transparent text-[#0D7A53] dark:text-emerald-200 shadow-xs'
                        : 'border-nous-border bg-[#F7F4EE] dark:bg-zinc-800/80 text-nous-text hover:border-[#109E6C]/60'
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="tailor-influence-preset-ring"
                        aria-hidden="true"
                        transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
                        className="pointer-events-none absolute inset-0 rounded-2xl border border-[#109E6C] bg-[#E6F7F0] dark:bg-emerald-950/50 shadow-xs"
                      />
                    )}
                    <div className="relative z-10 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-serif text-base font-semibold leading-tight">{cfg.label}</div>
                        <div className="flex items-center gap-1 shrink-0">
                          <TailorTouchpointBadge
                            touchpoints={postureTouchpoints}
                            active={expandedPostureKey === presetKey}
                            testId={`tailor-posture-touchpoints-${presetKey}`}
                            onInspect={() =>
                              setExpandedPostureKey((prev) =>
                                prev === presetKey ? null : presetKey
                              )
                            }
                          />
                          <TailorCardOrderControls
                            label={cfg.label}
                            orientation="horizontal"
                            canMovePrev={idx > 0}
                            canMoveNext={idx < visibleKeys.length - 1}
                            testIdPrefix={`tailor-posture-move-${presetKey}`}
                            onMovePrev={() => {
                              const prevKey = visibleKeys[idx - 1];
                              if (prevKey) {
                                commitPostureOrder(
                                  moveCardById(orderedPostureKeys, presetKey, prevKey),
                                  'custom'
                                );
                              }
                            }}
                            onMoveNext={() => {
                              const nextKey = visibleKeys[idx + 1];
                              if (nextKey) {
                                commitPostureOrder(
                                  moveCardById(orderedPostureKeys, presetKey, nextKey),
                                  'custom'
                                );
                              }
                            }}
                          />
                          <ChevronDown
                            className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                              expandedPostureKey === presetKey ? 'rotate-180' : 'opacity-55'
                            }`}
                          />
                        </div>
                      </div>
                      <TailorCardActionBar
                        profileName={cfg.label}
                        testIdPrefix={`tailor-posture-actions-${presetKey}`}
                        compact
                        onClone={() => {
                          const existingLabels = (ontology.statements || [])
                            .map((s) => s.customDomainLabel || '')
                            .filter(Boolean);
                          const clonedLabel = buildClonedProfileName(cfg.label, existingLabels);
                          const now = Date.now();
                          const clonedStatement: ExpressiveStatement = {
                            id: `stmt_posture_${now}_${Math.random().toString(36).slice(2, 6)}`,
                            domain: 'custom',
                            customDomainLabel: clonedLabel,
                            statement: `${cfg.description} (Identity ${cfg.conceptualIdentityWeight}%, Conventions ${cfg.expressiveConventionsWeight}%, Fidelity ${cfg.executionFidelityWeight}%, Expansion ${cfg.expansionTolerance}%, Dissonance ${cfg.dissonanceDial}%).`,
                            scope: 'personal',
                            evidenceRefs: [`cloned_from:${presetKey}`],
                            creatorConfirmed: true,
                            updatedAt: now,
                          };
                          onUpdateOntology({
                            ...ontology,
                            influenceCalibration: {
                              ...influence,
                              preset: presetKey,
                              conceptualIdentityWeight: cfg.conceptualIdentityWeight,
                              expressiveConventionsWeight: cfg.expressiveConventionsWeight,
                              executionFidelityWeight: cfg.executionFidelityWeight,
                              expansionTolerance: cfg.expansionTolerance,
                              dissonanceDial: cfg.dissonanceDial,
                            },
                            statements: [...(ontology.statements || []), clonedStatement],
                          });
                          setImportStatus(`Cloned "${cfg.label}" into ontology as "${clonedLabel}".`);
                        }}
                        onExportDna={() => {
                          const payload = buildProfileDnaPayload({
                            profileType: 'influence_posture',
                            id: presetKey,
                            name: cfg.label,
                            summary: cfg.description,
                            attributes: {
                              active: influence.preset === presetKey,
                              presetKey,
                            },
                            dna: {
                              weights: {
                                conceptualIdentityWeight: cfg.conceptualIdentityWeight,
                                expressiveConventionsWeight: cfg.expressiveConventionsWeight,
                                executionFidelityWeight: cfg.executionFidelityWeight,
                                expansionTolerance: cfg.expansionTolerance,
                                dissonanceDial: cfg.dissonanceDial,
                              },
                              emotionalAtmosphere: aura.emotionalAtmosphere,
                              aestheticTensions: aura.aestheticTensions,
                              creativeLaws: laws.slice(0, 6),
                            },
                          });
                          exportProfileDnaJson(payload);
                        }}
                      />
                      <p
                        className={`text-[11.5px] leading-relaxed transition-colors duration-200 ${
                          isSelected ? 'text-[#0D7A53]/85 dark:text-emerald-300/90' : 'text-nous-subtle'
                        }`}
                      >
                        {cfg.description}
                      </p>
                      <TailorCardAccordionDrawer
                        isOpen={expandedPostureKey === presetKey}
                        drawerKey={`posture-drawer-${presetKey}`}
                        testId={`tailor-posture-drawer-${presetKey}`}
                        weights={[
                          { label: 'Conceptual Identity', value: cfg.conceptualIdentityWeight },
                          { label: 'Expressive Conventions', value: cfg.expressiveConventionsWeight },
                          { label: 'Execution Fidelity', value: cfg.executionFidelityWeight },
                          { label: 'Expansion Tolerance', value: cfg.expansionTolerance },
                          { label: 'Productive Dissonance', value: cfg.dissonanceDial },
                        ]}
                        toneTags={[
                          presetKey,
                          cfg.executionFidelityWeight >= 75 ? 'faithful' : 'fluid',
                          cfg.dissonanceDial >= 50 ? 'experimental' : 'grounded',
                        ]}
                        touchpoints={postureTouchpoints}
                      />
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
          </LayoutGroup>
                )}
              </>
            );
          })()}



          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 rounded-2xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800/80 p-4 sm:p-5">
            {(
              [
                { key: 'conceptualIdentityWeight', label: 'Conceptual Identity' },
                { key: 'expressiveConventionsWeight', label: 'Expressive Conventions' },
                { key: 'executionFidelityWeight', label: 'Execution Fidelity' },
                { key: 'expansionTolerance', label: 'Expansion Tolerance' },
                { key: 'dissonanceDial', label: 'Productive Dissonance' },
              ] as const
            ).map(({ key, label }) => (
              <div key={key} className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-nous-subtle tabular-nums">
                  <span>{label}</span>
                  <span className="text-nous-text font-semibold">{influence[key]}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={influence[key]}
                  onChange={(e) =>
                    onUpdateOntology({
                      ...ontology,
                      influenceCalibration: {
                        ...influence,
                        [key]: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full accent-[#109E6C] cursor-pointer"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[9.5px] font-mono uppercase tracking-[0.16em] text-nous-subtle">
                Where Tailor Should Stay Strict (Comma-Separated)
              </label>
              <input
                type="text"
                value={influence.strictAreas.join(', ')}
                onChange={(e) =>
                  onUpdateOntology({
                    ...ontology,
                    influenceCalibration: {
                      ...influence,
                      strictAreas: splitCommaList(e.target.value),
                    },
                  })
                }
                placeholder="e.g., Emotional pacing, negative space, refusal of sales hype"
                className="w-full min-w-0 max-w-full box-border min-h-[44px] sm:min-h-[42px] px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-base sm:text-sm font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[9.5px] font-mono uppercase tracking-[0.16em] text-nous-subtle">
                Where to Leave Exploratory Room (Comma-Separated)
              </label>
              <input
                type="text"
                value={influence.flexibleRoom.join(', ')}
                onChange={(e) =>
                  onUpdateOntology({
                    ...ontology,
                    influenceCalibration: {
                      ...influence,
                      flexibleRoom: splitCommaList(e.target.value),
                    },
                  })
                }
                placeholder="e.g., Medium formats, unexpected color accents, unfamiliar genres"
                className="w-full min-w-0 max-w-full box-border min-h-[44px] sm:min-h-[42px] px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-base sm:text-sm font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>
          </div>
        </motion.div>
      )}

      {/* TAB 3: CREATIVE LAWS */}
      {activeTab === 'laws' && (
        <motion.div
          key="ontology-tab-laws"
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
          transition={{ duration: prefersReducedMotion ? 0.12 : 0.24, ease: ARCHIVAL_EASE }}
          className="space-y-5"
        >
          <div className="rounded-2xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800/80 p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2 space-y-1">
                <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                  Creative Law Statement
                </label>
                <input
                  type="text"
                  value={newLawText}
                  onChange={(e) => setNewLawText(e.target.value)}
                  placeholder="e.g., Never let headline typography crowd architectural silence."
                  className="w-full min-w-0 max-w-full box-border min-h-[44px] sm:min-h-[42px] px-3.5 py-2 rounded-xl border border-nous-border bg-white dark:bg-zinc-900 text-base sm:text-sm font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>
              <div className="space-y-1 min-w-0">
                <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                  Enforcement Classification
                </label>
                <select
                  value={newLawEnforcement}
                  onChange={(e) =>
                    setNewLawEnforcement(e.target.value as CreativeLawEnforcement)
                  }
                  className="w-full min-w-0 max-w-full box-border min-h-[44px] sm:min-h-[42px] px-3 py-2 rounded-xl border border-nous-border bg-white dark:bg-zinc-900 text-base sm:text-xs font-mono text-nous-text focus:outline-none focus:border-[#109E6C]"
                >
                  {LAW_ENFORCEMENT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {CREATIVE_LAW_ENFORCEMENT_META[opt].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                Applicable Mediums
              </div>
              <div className="flex flex-wrap gap-1.5">
                {MEDIUM_OPTIONS.map((med) => {
                  const active = newLawMediums.includes(med);
                  return (
                    <button
                      key={med}
                      type="button"
                      onClick={() => toggleNewLawMedium(med)}
                      className={`px-3 py-1.5 rounded-full text-[10px] font-mono uppercase tracking-wider border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#E6F7F0] dark:bg-emerald-950/50 text-[#0D7A53] dark:text-emerald-300 border-[#109E6C] font-semibold'
                          : 'bg-white dark:bg-zinc-900 text-nous-subtle border-nous-border hover:border-[#109E6C]'
                      }`}
                    >
                      {med}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                type="text"
                value={newLawContexts}
                onChange={(e) => setNewLawContexts(e.target.value)}
                placeholder="Applies when contexts (comma-separated, optional)"
                className="w-full min-w-0 max-w-full box-border min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-xl border border-nous-border bg-white dark:bg-zinc-900 text-base sm:text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
              <input
                type="text"
                value={newLawExclusions}
                onChange={(e) => setNewLawExclusions(e.target.value)}
                placeholder="Exclude in mediums/contexts (comma-separated, optional)"
                className="w-full min-w-0 max-w-full box-border min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-xl border border-nous-border bg-white dark:bg-zinc-900 text-base sm:text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleAddLaw}
                className="min-h-[40px] px-4 py-2 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white text-[10px] font-mono font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Creative Law
              </button>
            </div>
          </div>

          {laws.length === 0 ? (
            <p className="text-xs text-nous-subtle italic px-1">
              No Creative Laws codified yet. Add invariants, preferences, conditional rules, or
              explicit refusals above.
            </p>
          ) : (
            <div className="space-y-2.5">
              {laws.map((law) => (
                <div
                  key={law.id}
                  className="rounded-2xl border border-nous-border bg-white dark:bg-zinc-900/80 p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-[0.12em]">
                      <span className="text-[#0D7A53] dark:text-emerald-400 font-semibold">
                        {CREATIVE_LAW_ENFORCEMENT_META[law.enforcement].label}
                      </span>
                      <span aria-hidden="true" className="text-nous-subtle">
                        ·
                      </span>
                      <span className="text-nous-subtle">
                        Mediums: {(law.applicability?.mediums || ['all']).join(', ')}
                      </span>
                    </div>
                    <p className="text-sm font-serif text-nous-text">{law.interpretation}</p>
                    {law.applicability?.contexts?.length ||
                    law.applicability?.exclusions?.length ? (
                      <p className="text-[11px] text-nous-subtle">
                        {law.applicability?.contexts?.length
                          ? `When: ${law.applicability.contexts.join(', ')}. `
                          : ''}
                        {law.applicability?.exclusions?.length
                          ? `Except: ${law.applicability.exclusions.join(', ')}.`
                          : ''}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleLawConfirmed(law.id)}
                      className={`px-3 py-1.5 rounded-full text-[10px] font-mono uppercase tracking-wider border transition-colors cursor-pointer ${
                        law.creatorConfirmed
                          ? 'border-[#109E6C] bg-[#E6F7F0] dark:bg-emerald-950/50 text-[#0D7A53] dark:text-emerald-300 font-semibold'
                          : 'border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-nous-subtle'
                      }`}
                    >
                      {law.creatorConfirmed ? 'Confirmed' : 'Draft'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveLaw(law.id)}
                      className="p-2 rounded-xl text-nous-subtle hover:text-rose-600 border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 cursor-pointer"
                      title="Delete Creative Law"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      )}

      {/* TAB 4: EVOLUTION, NEGATIVE NUANCE & CUSTOM DOMAINS */}
      {activeTab === 'evolution' && (
        <motion.div
          key="ontology-tab-evolution"
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
          transition={{ duration: prefersReducedMotion ? 0.12 : 0.24, ease: ARCHIVAL_EASE }}
          className="space-y-6"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                Near Misses (Close, Yet Wrong)
              </label>
              <textarea
                rows={2}
                value={(ontology.nearMisses || []).join(', ')}
                onChange={(e) =>
                  onUpdateOntology({
                    ...ontology,
                    nearMisses: splitCommaList(e.target.value),
                  })
                }
                placeholder="Comma-separated adjacent aesthetics that miss your register"
                className="w-full min-w-0 max-w-full box-border px-3.5 py-2.5 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-base sm:text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                Costume Triggers
              </label>
              <textarea
                rows={2}
                value={(ontology.costumeTriggers || []).join(', ')}
                onChange={(e) =>
                  onUpdateOntology({
                    ...ontology,
                    costumeTriggers: splitCommaList(e.target.value),
                  })
                }
                placeholder="Tropes that make your taste look performative or pastiche"
                className="w-full min-w-0 max-w-full box-border px-3.5 py-2.5 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-base sm:text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                Anti-Logic &amp; Creative Refusals
              </label>
              <textarea
                rows={2}
                value={(ontology.antiLogic || []).join(', ')}
                onChange={(e) =>
                  onUpdateOntology({
                    ...ontology,
                    antiLogic: splitCommaList(e.target.value),
                  })
                }
                placeholder="Explicit anti-patterns to resist across campaigns and zines"
                className="w-full min-w-0 max-w-full box-border px-3.5 py-2.5 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-base sm:text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 border-t border-nous-border pt-5">
            {(
              [
                { key: 'deepen', label: 'Deepen Next', placeholder: 'What to cultivate deeper' },
                { key: 'reduce', label: 'Reduce / Retire', placeholder: 'Habits to dial back' },
                {
                  key: 'experiment',
                  label: 'Experiment With',
                  placeholder: 'New territory to test',
                },
                { key: 'refuse', label: 'Refuse', placeholder: 'Lines never to cross' },
              ] as const
            ).map(({ key, label, placeholder }) => (
              <div key={key} className="space-y-1.5">
                <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                  {label}
                </label>
                <input
                  type="text"
                  value={evolution[key].join(', ')}
                  onChange={(e) =>
                    onUpdateOntology({
                      ...ontology,
                      creativeEvolution: {
                        ...evolution,
                        [key]: splitCommaList(e.target.value),
                      },
                    })
                  }
                  placeholder={placeholder}
                  className="w-full min-w-0 max-w-full box-border min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-base sm:text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>
            ))}
          </div>

          {/* Custom Expressive Domains */}
          <div className="border-t border-nous-border pt-5 space-y-3 min-w-0">
            <div>
              <h4 className="font-serif text-base font-semibold text-nous-text">
                Custom Expressive Domains
              </h4>
              <p className="text-xs text-nous-subtle mt-0.5 leading-relaxed">
                Add optional domain-specific write-ins (e.g., Scent &amp; Olfactory, Exhibition
                Architecture, Sonic Texture, Garment Drape) that persist through compilation and
                export.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 min-w-0">
              <input
                type="text"
                value={newDomainLabel}
                onChange={(e) => setNewDomainLabel(e.target.value)}
                placeholder="Domain title (e.g., Olfactory & Space)"
                className="w-full min-w-0 max-w-full box-border min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-base sm:text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
              <input
                type="text"
                value={newDomainNotes}
                onChange={(e) => setNewDomainNotes(e.target.value)}
                placeholder="Expressive guidance for this domain..."
                className="w-full min-w-0 max-w-full box-border md:col-span-2 min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-base sm:text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleAddCustomDomain}
                className="min-h-[38px] px-4 py-1.5 rounded-full border border-nous-border bg-white dark:bg-zinc-900 text-nous-text text-[10px] font-mono uppercase tracking-[0.14em] hover:border-[#109E6C] hover:text-[#0D7A53] transition-colors cursor-pointer"
              >
                Add Custom Domain
              </button>
            </div>

            {customDomainStatements.length > 0 && (
              <div className="space-y-2">
                {customDomainStatements.map((stmt) => (
                  <div
                    key={stmt.id}
                    className="rounded-2xl border border-nous-border bg-white dark:bg-zinc-900/80 p-3.5 flex items-start justify-between gap-3"
                  >
                    <div>
                      <div className="text-[10.5px] font-mono uppercase tracking-wider text-[#0D7A53] dark:text-emerald-400 font-semibold">
                        {stmt.customDomainLabel || 'Custom Domain'}
                      </div>
                      <p className="text-xs text-nous-text mt-0.5">{stmt.statement}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateOntology({
                          ...ontology,
                          statements: (ontology.statements || []).filter((s) => s.id !== stmt.id),
                        })
                      }
                      className="p-1.5 rounded-xl text-nous-subtle hover:text-rose-600 cursor-pointer"
                      title="Remove custom domain"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </motion.div>
      )}
      </AnimatePresence>

      <PorcelainProvenanceDrawer
        eyebrow="TAILOR ONTOLOGY · EXPRESSIVE AURA PROVENANCE"
        title="Aesthetic Aura & Creative Laws Dossier"
        subtitle="Medium-independent sensibility ledger governing writing, imagery, campaigns, spaces, and audio."
        expanded={ontologyProvenanceExpanded}
        onExpandedChange={setOntologyProvenanceExpanded}
        notes={[
          {
            heading: 'Ambient Identity',
            body:
              activeAura?.ambientIdentity ||
              'No ambient identity thesis defined yet. Describe the recurring atmosphere that unifies your work across mediums.',
          },
          {
            heading: 'Emotional Atmosphere',
            body:
              activeAura?.emotionalAtmosphere ||
              'Emotional atmosphere defaults to your visual vocabulary and narrative register until specified.',
          },
        ]}
        provenance={[
          { label: 'Schema Version', value: 'Tailor Ontology v2', accent: true },
          { label: 'Influence Preset', value: activeInfluence.preset || 'balanced' },
          { label: 'Creative Laws', value: `${activeLaws.length} active` },
          { label: 'Domain Statements', value: `${activeStatements.length} recorded` },
          {
            label: 'Aesthetic Tensions',
            value: `${activeAura?.aestheticTensions?.length || 0} pairs`,
          },
          {
            label: 'Conceptual Links',
            value: `${activeAura?.conceptualAssociations?.length || 0} associations`,
          },
        ]}
        lineageItems={[
          ...(activeAura?.aestheticTensions || []),
          ...(activeAura?.conceptualAssociations || []),
        ]}
        triggerHint={`${activeLaws.length} laws · ${activeStatements.length} domain statements`}
        testIdPrefix="tailor-ontology-provenance"
      />
    </section>
  );
};
