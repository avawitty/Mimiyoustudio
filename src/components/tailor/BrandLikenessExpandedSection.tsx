import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  ChromaticThemeReference,
  TailorBrandLikenessConditioning,
  TailorCalibrationInput,
  TailorInfluencePreset,
} from '../../types';
import { createEmptyAura } from '../../utils/tailorExpressiveOntology';
import { ChromaticThemeBuilder } from './ChromaticThemeBuilder';

interface BrandLikenessExpandedSectionProps {
  ownerId: string;
  calibration: TailorCalibrationInput;
  brandThesis: string;
  onChangeBrandThesis: (value: string) => void;
  applyBrandKitAssets: boolean;
  onToggleBrandKitAssets: (value: boolean) => void;
  chromaticThemeRef?: ChromaticThemeReference | null;
  onChangeChromaticThemeRef: (ref: ChromaticThemeReference | undefined) => void;
  conditioning: TailorBrandLikenessConditioning;
  onChangeConditioning: (next: TailorBrandLikenessConditioning) => void;
}

type OptionalSectionKey =
  | 'house_thesis'
  | 'brand_aura'
  | 'material_sensory'
  | 'visual_grammar'
  | 'language_narrative'
  | 'semiotics_audience'
  | 'boundaries_elasticity';

function splitCommaList(value: string): string[] {
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export const BrandLikenessExpandedSection: React.FC<BrandLikenessExpandedSectionProps> = ({
  ownerId,
  calibration,
  brandThesis,
  onChangeBrandThesis,
  applyBrandKitAssets,
  onToggleBrandKitAssets,
  chromaticThemeRef,
  onChangeChromaticThemeRef,
  conditioning,
  onChangeConditioning,
}) => {
  const brandAura = conditioning.brandAura || createEmptyAura();

  // Open the primary 4 distinct optional sections by default when populated, keeping others tidy & expandable
  const [openSections, setOpenSections] = useState<Record<OptionalSectionKey, boolean>>({
    house_thesis: true,
    brand_aura: Boolean(
      brandAura.ambientIdentity || brandAura.emotionalAtmosphere || brandAura.perceptualIntention
    ),
    material_sensory: true,
    visual_grammar: true,
    language_narrative: true,
    semiotics_audience: Boolean(
      (conditioning.semioticRepertoire?.motifs?.length || 0) > 0 ||
        conditioning.audiencePerceptionIntent
    ),
    boundaries_elasticity: Boolean(
      (conditioning.nearMisses?.length || 0) > 0 || conditioning.elasticity?.variationRoom
    ),
  });

  const toggleSection = (key: OptionalSectionKey) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const updateField = <K extends keyof TailorBrandLikenessConditioning>(
    field: K,
    value: TailorBrandLikenessConditioning[K]
  ) => {
    onChangeConditioning({
      ...conditioning,
      [field]: value,
    });
  };

  const sectionConfigured: Record<OptionalSectionKey, boolean> = {
    house_thesis: Boolean(
      brandThesis.trim() ||
        conditioning.culturalPositioning?.trim() ||
        conditioning.authorityPosture?.trim()
    ),
    brand_aura: Boolean(
      brandAura.ambientIdentity.trim() ||
        brandAura.emotionalAtmosphere.trim() ||
        brandAura.perceptualIntention.trim() ||
        brandAura.aestheticTensions.length > 0 ||
        brandAura.whatBreaksAura.length > 0
    ),
    material_sensory: Boolean(conditioning.sensoryLanguage?.trim()),
    visual_grammar: Boolean(conditioning.perceptualGrammar?.trim()),
    language_narrative: Boolean(conditioning.narrativeIntelligence?.trim()),
    semiotics_audience: Boolean(
      (conditioning.semioticRepertoire?.motifs?.length || 0) > 0 ||
        (conditioning.semioticRepertoire?.symbols?.length || 0) > 0 ||
        (conditioning.semioticRepertoire?.culturalLineages?.length || 0) > 0 ||
        conditioning.audiencePerceptionIntent?.trim()
    ),
    boundaries_elasticity: Boolean(
      (conditioning.nearMisses?.length || 0) > 0 ||
        (conditioning.antiReferences?.length || 0) > 0 ||
        conditioning.elasticity?.variationRoom?.trim() ||
        conditioning.elasticity?.preset
    ),
  };

  return (
    <div className="space-y-5 pt-5 border-t border-nous-border">
      {/* Brand Kit Assets vs. Brand Likeness Expressive Conditioning */}
      <div className="porcelain-card rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-400 font-semibold block">
            Brand Kit vs. Brand Likeness Separation
          </span>
          <h4 className="font-serif text-base font-semibold text-nous-text">
            Include Brand Kit Assets (Exact Swatches, Typography Tokens &amp; Marks)
          </h4>
          <p className="font-sans text-xs text-nous-subtle max-w-2xl leading-relaxed">
            Brand Likeness conditions house thesis, aura, sensory language, perceptual grammar, and
            narrative intelligence. Turn Brand Kit Assets off to channel the house sensibility
            without enforcing literal logos, exact swatches, or locked typography tokens.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={applyBrandKitAssets}
          onClick={() => onToggleBrandKitAssets(!applyBrandKitAssets)}
          className={`min-h-[40px] px-4 py-2 rounded-full border font-mono text-[10px] font-semibold uppercase tracking-[0.16em] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            applyBrandKitAssets
              ? 'bg-[#109E6C] text-white border-[#109E6C]'
              : 'bg-[#F7F4EE] dark:bg-zinc-800 border-nous-border text-nous-subtle hover:text-nous-text'
          }`}
        >
          {applyBrandKitAssets ? 'Kit Active' : 'Likeness Only'}
        </button>
      </div>

      {/* Distinct Optional Brand Likeness Sections */}
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
          <div>
            <h4 className="font-serif italic text-xl text-nous-text">
              Expanded Brand Likeness Conditioning
            </h4>
            <p className="font-sans text-xs text-nous-subtle mt-0.5">
              Each section is optional and independently scoped from your Personal Tailor profile.
            </p>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-nous-subtle tabular-nums">
            {Object.values(sectionConfigured).filter(Boolean).length} of 7 configured
          </span>
        </div>

        {/* 10.1 House Thesis */}
        <div
          data-testid="brand-likeness-house-thesis"
          className="porcelain-card rounded-3xl overflow-hidden"
        >
          <button
            type="button"
            onClick={() => toggleSection('house_thesis')}
            aria-expanded={openSections.house_thesis}
            className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-3 text-left hover:bg-[#F7F4EE]/60 dark:hover:bg-zinc-800/50 transition-colors cursor-pointer"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-[0.14em]">
                <span className="text-[#0D7A53] dark:text-emerald-400 font-semibold">10.1</span>
                <span className="text-nous-subtle">Optional</span>
                {sectionConfigured.house_thesis && (
                  <>
                    <span aria-hidden="true" className="text-nous-subtle">
                      ·
                    </span>
                    <span className="text-[#0D7A53] dark:text-emerald-400">Configured</span>
                  </>
                )}
              </div>
              <div className="font-serif text-lg font-semibold text-nous-text mt-0.5">
                House Thesis
              </div>
            </div>
            {openSections.house_thesis ? (
              <ChevronUp className="w-4 h-4 text-nous-subtle shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-nous-subtle shrink-0" />
            )}
          </button>

          {openSections.house_thesis && (
            <div className="px-5 sm:px-6 pb-5 pt-3 border-t border-nous-border/70 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2 space-y-1.5">
                <label
                  htmlFor="axis10-house-thesis"
                  className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle"
                >
                  House Thesis
                </label>
                <textarea
                  id="axis10-house-thesis"
                  aria-label="House Thesis"
                  rows={2}
                  value={brandThesis}
                  onChange={(e) => onChangeBrandThesis(e.target.value)}
                  placeholder="The governing intellectual or cultural thesis that defines what the house stands for..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-sm font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                  Cultural Positioning &amp; Worldview
                </label>
                <textarea
                  rows={2}
                  value={conditioning.culturalPositioning || ''}
                  onChange={(e) => updateField('culturalPositioning', e.target.value)}
                  placeholder="Where the house sits culturally and how it distinguishes itself from category clichés..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                  Authority Posture
                </label>
                <textarea
                  rows={2}
                  value={conditioning.authorityPosture || ''}
                  onChange={(e) => updateField('authorityPosture', e.target.value)}
                  placeholder="e.g., Quiet institutional confidence without pretentiousness or hype..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>
            </div>
          )}
        </div>

        {/* 10.2 Brand Aesthetic Aura */}
        <div
          data-testid="brand-likeness-aura"
          className="porcelain-card rounded-3xl overflow-hidden"
        >
          <button
            type="button"
            onClick={() => toggleSection('brand_aura')}
            aria-expanded={openSections.brand_aura}
            className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-3 text-left hover:bg-[#F7F4EE]/60 dark:hover:bg-zinc-800/50 transition-colors cursor-pointer"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-[0.14em]">
                <span className="text-[#0D7A53] dark:text-emerald-400 font-semibold">10.2</span>
                <span className="text-nous-subtle">Optional</span>
                {sectionConfigured.brand_aura && (
                  <>
                    <span aria-hidden="true" className="text-nous-subtle">
                      ·
                    </span>
                    <span className="text-[#0D7A53] dark:text-emerald-400">Configured</span>
                  </>
                )}
              </div>
              <div className="font-serif text-lg font-semibold text-nous-text mt-0.5">
                Brand Aesthetic Aura
              </div>
            </div>
            {openSections.brand_aura ? (
              <ChevronUp className="w-4 h-4 text-nous-subtle shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-nous-subtle shrink-0" />
            )}
          </button>

          {openSections.brand_aura && (
            <div className="px-5 sm:px-6 pb-5 pt-3 border-t border-nous-border/70 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                  Ambient Brand Identity
                </label>
                <textarea
                  rows={2}
                  value={brandAura.ambientIdentity}
                  onChange={(e) =>
                    updateField('brandAura', { ...brandAura, ambientIdentity: e.target.value })
                  }
                  placeholder="The unmistakable mood that carries across campaigns, zines, spaces, and products..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                  Emotional Atmosphere &amp; Perceptual Intention
                </label>
                <textarea
                  rows={2}
                  value={brandAura.emotionalAtmosphere}
                  onChange={(e) =>
                    updateField('brandAura', { ...brandAura, emotionalAtmosphere: e.target.value })
                  }
                  placeholder="How the house should feel in the room before a single word is read..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                  House Tensions (Comma-Separated)
                </label>
                <input
                  type="text"
                  value={brandAura.aestheticTensions.join(', ')}
                  onChange={(e) =>
                    updateField('brandAura', {
                      ...brandAura,
                      aestheticTensions: splitCommaList(e.target.value),
                    })
                  }
                  placeholder="e.g., Editorial precision vs. human warmth"
                  className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                  What Breaks the House Aura (Comma-Separated)
                </label>
                <input
                  type="text"
                  value={brandAura.whatBreaksAura.join(', ')}
                  onChange={(e) =>
                    updateField('brandAura', {
                      ...brandAura,
                      whatBreaksAura: splitCommaList(e.target.value),
                    })
                  }
                  placeholder="e.g., Promotional urgency, glossy stock clichés"
                  className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>
            </div>
          )}
        </div>

        {/* 10.3 Material & Sensory Language */}
        <div
          data-testid="brand-likeness-material-sensory"
          className="porcelain-card rounded-3xl overflow-hidden"
        >
          <button
            type="button"
            onClick={() => toggleSection('material_sensory')}
            aria-expanded={openSections.material_sensory}
            className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-3 text-left hover:bg-[#F7F4EE]/60 dark:hover:bg-zinc-800/50 transition-colors cursor-pointer"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-[0.14em]">
                <span className="text-[#0D7A53] dark:text-emerald-400 font-semibold">10.3</span>
                <span className="text-nous-subtle">Optional</span>
                {sectionConfigured.material_sensory && (
                  <>
                    <span aria-hidden="true" className="text-nous-subtle">
                      ·
                    </span>
                    <span className="text-[#0D7A53] dark:text-emerald-400">Configured</span>
                  </>
                )}
              </div>
              <div className="font-serif text-lg font-semibold text-nous-text mt-0.5">
                Material &amp; Sensory Language
              </div>
            </div>
            {openSections.material_sensory ? (
              <ChevronUp className="w-4 h-4 text-nous-subtle shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-nous-subtle shrink-0" />
            )}
          </button>

          {openSections.material_sensory && (
            <div className="px-5 sm:px-6 pb-5 pt-3 border-t border-nous-border/70 space-y-1.5">
              <label
                htmlFor="axis10-material-sensory"
                className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle"
              >
                Material &amp; Sensory Language — Tactile Surfaces, Weight &amp; Finishes
              </label>
              <textarea
                id="axis10-material-sensory"
                aria-label="Material & Sensory Language"
                rows={2}
                value={conditioning.sensoryLanguage || ''}
                onChange={(e) => updateField('sensoryLanguage', e.target.value)}
                placeholder="e.g., Honed travertine, matte archival paper, brushed zinc, quiet acoustic rooms, unhurried tactile weight..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-sm font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>
          )}
        </div>

        {/* 10.4 Visual & Perceptual Grammar */}
        <div
          data-testid="brand-likeness-visual-grammar"
          className="porcelain-card rounded-3xl overflow-hidden"
        >
          <button
            type="button"
            onClick={() => toggleSection('visual_grammar')}
            aria-expanded={openSections.visual_grammar}
            className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-3 text-left hover:bg-[#F7F4EE]/60 dark:hover:bg-zinc-800/50 transition-colors cursor-pointer"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-[0.14em]">
                <span className="text-[#0D7A53] dark:text-emerald-400 font-semibold">10.4</span>
                <span className="text-nous-subtle">Optional</span>
                {sectionConfigured.visual_grammar && (
                  <>
                    <span aria-hidden="true" className="text-nous-subtle">
                      ·
                    </span>
                    <span className="text-[#0D7A53] dark:text-emerald-400">Configured</span>
                  </>
                )}
              </div>
              <div className="font-serif text-lg font-semibold text-nous-text mt-0.5">
                Visual &amp; Perceptual Grammar
              </div>
            </div>
            {openSections.visual_grammar ? (
              <ChevronUp className="w-4 h-4 text-nous-subtle shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-nous-subtle shrink-0" />
            )}
          </button>

          {openSections.visual_grammar && (
            <div className="px-5 sm:px-6 pb-5 pt-3 border-t border-nous-border/70 space-y-1.5">
              <label
                htmlFor="axis10-visual-grammar"
                className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle"
              >
                Visual &amp; Perceptual Grammar — Framing, Negative Space &amp; Lighting
              </label>
              <textarea
                id="axis10-visual-grammar"
                aria-label="Visual & Perceptual Grammar"
                rows={2}
                value={conditioning.perceptualGrammar || ''}
                onChange={(e) => updateField('perceptualGrammar', e.target.value)}
                placeholder="e.g., Generous quiet margins, asymmetric architectural framing, proof-first plates with single focal anchors..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-sm font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>
          )}
        </div>

        {/* 10.5 Language & Narrative Intelligence */}
        <div
          data-testid="brand-likeness-language-narrative"
          className="porcelain-card rounded-3xl overflow-hidden"
        >
          <button
            type="button"
            onClick={() => toggleSection('language_narrative')}
            aria-expanded={openSections.language_narrative}
            className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-3 text-left hover:bg-[#F7F4EE]/60 dark:hover:bg-zinc-800/50 transition-colors cursor-pointer"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-[0.14em]">
                <span className="text-[#0D7A53] dark:text-emerald-400 font-semibold">10.5</span>
                <span className="text-nous-subtle">Optional</span>
                {sectionConfigured.language_narrative && (
                  <>
                    <span aria-hidden="true" className="text-nous-subtle">
                      ·
                    </span>
                    <span className="text-[#0D7A53] dark:text-emerald-400">Configured</span>
                  </>
                )}
              </div>
              <div className="font-serif text-lg font-semibold text-nous-text mt-0.5">
                Language &amp; Narrative Intelligence
              </div>
            </div>
            {openSections.language_narrative ? (
              <ChevronUp className="w-4 h-4 text-nous-subtle shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-nous-subtle shrink-0" />
            )}
          </button>

          {openSections.language_narrative && (
            <div className="px-5 sm:px-6 pb-5 pt-3 border-t border-nous-border/70 space-y-1.5">
              <label
                htmlFor="axis10-language-narrative"
                className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle"
              >
                Language &amp; Narrative Intelligence — Editorial Voice, Stance &amp; Cadence
              </label>
              <textarea
                id="axis10-language-narrative"
                aria-label="Language & Narrative Intelligence"
                rows={2}
                value={conditioning.narrativeIntelligence || ''}
                onChange={(e) => updateField('narrativeIntelligence', e.target.value)}
                placeholder="e.g., Intellectual without being inaccessible; demonstrate through artifacts rather than announcing claims..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-sm font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>
          )}
        </div>

        {/* 10.6 Semiotic Repertoire & Audience Perception */}
        <div
          data-testid="brand-likeness-semiotics"
          className="porcelain-card rounded-3xl overflow-hidden"
        >
          <button
            type="button"
            onClick={() => toggleSection('semiotics_audience')}
            aria-expanded={openSections.semiotics_audience}
            className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-3 text-left hover:bg-[#F7F4EE]/60 dark:hover:bg-zinc-800/50 transition-colors cursor-pointer"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-[0.14em]">
                <span className="text-[#0D7A53] dark:text-emerald-400 font-semibold">10.6</span>
                <span className="text-nous-subtle">Optional</span>
                {sectionConfigured.semiotics_audience && (
                  <>
                    <span aria-hidden="true" className="text-nous-subtle">
                      ·
                    </span>
                    <span className="text-[#0D7A53] dark:text-emerald-400">Configured</span>
                  </>
                )}
              </div>
              <div className="font-serif text-lg font-semibold text-nous-text mt-0.5">
                Semiotic Repertoire &amp; Audience Perception
              </div>
            </div>
            {openSections.semiotics_audience ? (
              <ChevronUp className="w-4 h-4 text-nous-subtle shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-nous-subtle shrink-0" />
            )}
          </button>

          {openSections.semiotics_audience && (
            <div className="px-5 sm:px-6 pb-5 pt-3 border-t border-nous-border/70 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                  Recurring Motifs &amp; Objects (Comma-Separated)
                </label>
                <input
                  type="text"
                  value={(conditioning.semioticRepertoire?.motifs || []).join(', ')}
                  onChange={(e) =>
                    updateField('semioticRepertoire', {
                      ...conditioning.semioticRepertoire,
                      motifs: splitCommaList(e.target.value),
                    })
                  }
                  placeholder="e.g., Contact-sheet borders, brass hairline rules, limestone plinths"
                  className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                  Audience &amp; Perceptual Intent
                </label>
                <input
                  type="text"
                  value={conditioning.audiencePerceptionIntent || ''}
                  onChange={(e) => updateField('audiencePerceptionIntent', e.target.value)}
                  placeholder="Who the house speaks to and how it should be experienced..."
                  className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>
            </div>
          )}
        </div>

        {/* 10.7 Boundaries, Near Misses & Expressive Elasticity */}
        <div
          data-testid="brand-likeness-boundaries"
          className="porcelain-card rounded-3xl overflow-hidden"
        >
          <button
            type="button"
            onClick={() => toggleSection('boundaries_elasticity')}
            aria-expanded={openSections.boundaries_elasticity}
            className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-3 text-left hover:bg-[#F7F4EE]/60 dark:hover:bg-zinc-800/50 transition-colors cursor-pointer"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-[0.14em]">
                <span className="text-[#0D7A53] dark:text-emerald-400 font-semibold">10.7</span>
                <span className="text-nous-subtle">Optional</span>
                {sectionConfigured.boundaries_elasticity && (
                  <>
                    <span aria-hidden="true" className="text-nous-subtle">
                      ·
                    </span>
                    <span className="text-[#0D7A53] dark:text-emerald-400">Configured</span>
                  </>
                )}
              </div>
              <div className="font-serif text-lg font-semibold text-nous-text mt-0.5">
                Near Misses, Anti-References &amp; Expressive Elasticity
              </div>
            </div>
            {openSections.boundaries_elasticity ? (
              <ChevronUp className="w-4 h-4 text-nous-subtle shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-nous-subtle shrink-0" />
            )}
          </button>

          {openSections.boundaries_elasticity && (
            <div className="px-5 sm:px-6 pb-5 pt-3 border-t border-nous-border/70 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                  Near Misses &amp; Anti-References
                </label>
                <input
                  type="text"
                  value={[
                    ...(conditioning.nearMisses || []),
                    ...(conditioning.antiReferences || []),
                  ].join(', ')}
                  onChange={(e) => {
                    const list = splitCommaList(e.target.value);
                    onChangeConditioning({
                      ...conditioning,
                      nearMisses: list,
                      antiReferences: [],
                    });
                  }}
                  placeholder="Adjacent clichés or anti-references to avoid"
                  className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                  Elasticity Posture
                </label>
                <select
                  value={conditioning.elasticity?.preset || 'adaptive'}
                  onChange={(e) =>
                    updateField('elasticity', {
                      ...conditioning.elasticity,
                      preset: e.target.value as TailorInfluencePreset,
                    })
                  }
                  className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-xs font-mono text-nous-text focus:outline-none focus:border-[#109E6C]"
                >
                  <option value="ambient">Ambient (Loose atmospheric echo)</option>
                  <option value="adaptive">Adaptive (Medium-responsive)</option>
                  <option value="faithful">Faithful (Tight house continuity)</option>
                  <option value="experimental">Experimental (Creative stretch)</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                  Variation Room
                </label>
                <input
                  type="text"
                  value={conditioning.elasticity?.variationRoom || ''}
                  onChange={(e) =>
                    updateField('elasticity', {
                      ...conditioning.elasticity,
                      variationRoom: e.target.value,
                    })
                  }
                  placeholder="Where the house can flex across mediums"
                  className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Reusable Brand Chromatic Theme Binding */}
      <ChromaticThemeBuilder
        ownerId={ownerId}
        scope="brand"
        activeThemeRef={chromaticThemeRef}
        calibration={calibration}
        onSelectThemeRef={onChangeChromaticThemeRef}
        title="House Chromatic Theme Reference"
        subtitle="Bind a saved versioned Chromatic Theme to Brand Likeness without duplicating its definition."
      />
    </div>
  );
};
