import React, { useRef, useState } from 'react';
import {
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
      className="porcelain-card rounded-3xl p-5 sm:p-7 space-y-6 border border-nous-border/80 min-w-0"
    >
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 border-b border-nous-border pb-5">
        <div className="space-y-1">
          <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400 font-semibold block">
            Expressive Ontology · Medium-Independent Identity
          </span>
          <h3 className="font-serif italic text-2xl sm:text-3xl text-nous-text">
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
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-[#F7F4EE] dark:bg-zinc-800/80 border border-nous-border">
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
              className={`min-h-[38px] px-3.5 py-2 rounded-xl text-[10.5px] font-mono uppercase tracking-[0.12em] inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-white dark:bg-zinc-900 text-[#0D7A53] dark:text-emerald-300 border border-[#109E6C]/40 font-semibold shadow-xs'
                  : 'text-nous-subtle hover:text-nous-text border border-transparent'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: AESTHETIC AURA */}
      {activeTab === 'aura' && (
        <div className="space-y-5">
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
                className="w-full px-3.5 py-2.5 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-sm font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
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
                className="w-full px-3.5 py-2.5 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-sm font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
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
                className="w-full px-3.5 py-2.5 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-sm font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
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
                className="w-full px-3.5 py-2.5 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-sm font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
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
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-sm font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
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
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-sm font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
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
        </div>
      )}

      {/* TAB 2: INFLUENCE POSTURE */}
      {activeTab === 'influence' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {(Object.keys(INFLUENCE_PRESET_CONFIGS) as TailorInfluencePreset[]).map((presetKey) => {
              const cfg = INFLUENCE_PRESET_CONFIGS[presetKey];
              const isSelected = influence.preset === presetKey;
              return (
                <button
                  key={presetKey}
                  type="button"
                  onClick={() => applyInfluencePreset(presetKey)}
                  className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#109E6C] bg-[#E6F7F0] dark:bg-emerald-950/50 text-[#0D7A53] dark:text-emerald-200 shadow-xs'
                      : 'border-nous-border bg-[#F7F4EE] dark:bg-zinc-800/80 text-nous-text hover:border-[#109E6C]/60'
                  }`}
                >
                  <div className="font-serif text-base font-semibold">{cfg.label}</div>
                  <p
                    className={`text-[11.5px] mt-1 leading-relaxed ${
                      isSelected ? 'text-[#0D7A53]/85 dark:text-emerald-300/90' : 'text-nous-subtle'
                    }`}
                  >
                    {cfg.description}
                  </p>
                </button>
              );
            })}
          </div>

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
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-sm font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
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
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-sm font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CREATIVE LAWS */}
      {activeTab === 'laws' && (
        <div className="space-y-5">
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
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-nous-border bg-white dark:bg-zinc-900 text-sm font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                  Enforcement Classification
                </label>
                <select
                  value={newLawEnforcement}
                  onChange={(e) =>
                    setNewLawEnforcement(e.target.value as CreativeLawEnforcement)
                  }
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-nous-border bg-white dark:bg-zinc-900 text-xs font-mono text-nous-text focus:outline-none focus:border-[#109E6C]"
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
                className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-nous-border bg-white dark:bg-zinc-900 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
              <input
                type="text"
                value={newLawExclusions}
                onChange={(e) => setNewLawExclusions(e.target.value)}
                placeholder="Exclude in mediums/contexts (comma-separated, optional)"
                className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-nous-border bg-white dark:bg-zinc-900 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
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
        </div>
      )}

      {/* TAB 4: EVOLUTION, NEGATIVE NUANCE & CUSTOM DOMAINS */}
      {activeTab === 'evolution' && (
        <div className="space-y-6">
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
                className="w-full px-3.5 py-2.5 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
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
                className="w-full px-3.5 py-2.5 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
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
                className="w-full px-3.5 py-2.5 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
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
                  className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>
            ))}
          </div>

          {/* Custom Expressive Domains */}
          <div className="border-t border-nous-border pt-5 space-y-3">
            <div>
              <h4 className="font-serif text-base font-semibold text-nous-text">
                Custom Expressive Domains
              </h4>
              <p className="text-xs text-nous-subtle mt-0.5">
                Add optional domain-specific write-ins (e.g., Scent &amp; Olfactory, Exhibition
                Architecture, Sonic Texture, Garment Drape) that persist through compilation and
                export.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                value={newDomainLabel}
                onChange={(e) => setNewDomainLabel(e.target.value)}
                placeholder="Domain title (e.g., Olfactory & Space)"
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
              <input
                type="text"
                value={newDomainNotes}
                onChange={(e) => setNewDomainNotes(e.target.value)}
                placeholder="Expressive guidance for this domain..."
                className="md:col-span-2 min-h-[40px] px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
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
        </div>
      )}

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
