import React, { useState } from 'react';
import { BiosemioticsPlate } from '../types';
import { Dna, Bookmark, Check, ShieldAlert, Sparkles, Network } from 'lucide-react';

interface BiosemioticsPlateComponentProps {
  plate: BiosemioticsPlate;
  zineTitle: string;
  userHandle?: string;
  onSaveToPocket?: (plate: BiosemioticsPlate) => void;
}

export const BiosemioticsPlateComponent: React.FC<BiosemioticsPlateComponentProps> = ({
  plate,
  zineTitle,
  userHandle = 'subject_01',
  onSaveToPocket,
}) => {
  const [isSaved, setIsSaved] = useState(false);

  const handleSave = () => {
    if (onSaveToPocket) {
      onSaveToPocket(plate);
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 3000);
    }
  };

  const modeLabel =
    plate.mode === 'morphological'
      ? 'MORPHOLOGY & FORM'
      : plate.mode === 'systems-analogy'
      ? 'SYSTEMS & SYMBIOSIS'
      : 'SCIENTIFIC INQUIRY';

  return (
    <div className="w-full my-8 p-6 sm:p-10 rounded-[15px] border border-[#109E6C]/35 bg-white dark:bg-stone-900/90 shadow-[0_1px_3px_rgba(20,20,19,0.05),0_12px_28px_-14px_rgba(16,158,108,0.12)] space-y-8 text-nous-text transition-all">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-nous-border pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-[#0D7A53] dark:text-emerald-300 font-bold">
            <Dna size={14} className="text-[#109E6C] animate-pulse" />
            <span>
              PLATE BIO.001 // BIOSEMIOTIC LENS · {modeLabel}
            </span>
          </div>
          <h2 className="font-serif italic text-2xl sm:text-3xl text-nous-text tracking-tight">
            {plate.concept || 'Morphological Resonance & Biological Analogy'}
          </h2>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {onSaveToPocket && (
            <button
              type="button"
              onClick={handleSave}
              className={`px-4 py-2 rounded-full font-mono text-[10px] uppercase tracking-[0.18em] flex items-center gap-1.5 transition-all cursor-pointer ${
                isSaved
                  ? 'bg-[#109E6C] text-white shadow-2xs'
                  : 'bg-white dark:bg-stone-800 border border-nous-border text-nous-text hover:border-[#109E6C]'
              }`}
            >
              {isSaved ? <Check size={12} /> : <Bookmark size={12} className="text-[#109E6C]" />}
              <span>{isSaved ? 'SAVED TO POCKET' : 'SAVE PLATE'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Stylized Biological Morphology Diagram (SVG Render) */}
      <div className="relative rounded-[15px] border border-[#109E6C]/20 bg-[#FAFDFB] dark:bg-stone-950 p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-8 overflow-hidden shadow-inner">
        {/* SVG Diagram Canvas */}
        <div className="w-full md:w-1/2 h-52 sm:h-60 flex items-center justify-center relative">
          <svg viewBox="0 0 320 220" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
            {/* Background grid */}
            <defs>
              <pattern id="bioGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                <path d="M 20 0 L 0 0 0 20" fill="none" stroke="currentColor" strokeWidth="0.5" opacity="0.08" />
              </pattern>
            </defs>
            <rect width="320" height="220" fill="url(#bioGrid)" />

            {/* Membrane boundary */}
            <path
              d="M 40 110 C 60 40, 160 30, 240 70 C 290 100, 280 180, 180 195 C 90 200, 20 160, 40 110 Z"
              stroke="#109E6C"
              strokeWidth="1.5"
              strokeDasharray="4 3"
              fill="none"
              opacity="0.4"
            />

            {/* Mycelial / Hyphal branching lines */}
            <path
              d="M 70 120 Q 110 90, 160 110 T 250 100"
              stroke="#0D7A53"
              strokeWidth="2"
              fill="none"
            />
            <path
              d="M 120 100 Q 150 150, 200 160"
              stroke="#109E6C"
              strokeWidth="1.5"
              fill="none"
            />
            <path
              d="M 160 110 Q 190 70, 230 65"
              stroke="#109E6C"
              strokeWidth="1.5"
              strokeDasharray="2 2"
              fill="none"
            />

            {/* Organic Nodes / Receptors */}
            <circle cx="70" cy="120" r="5" fill="#109E6C" />
            <circle cx="110" cy="98" r="4" fill="#0D7A53" />
            <circle cx="160" cy="110" r="7" fill="#109E6C" opacity="0.8" />
            <circle cx="160" cy="110" r="3" fill="#ffffff" />
            <circle cx="200" cy="160" r="5" fill="#0D7A53" />
            <circle cx="250" cy="100" r="6" fill="#109E6C" />
            <circle cx="230" cy="65" r="4" fill="#0D7A53" />

            {/* Sign vectors */}
            <line x1="70" y1="120" x2="110" y2="98" stroke="#109E6C" strokeWidth="1" />
            <line x1="160" y1="110" x2="200" y2="160" stroke="#109E6C" strokeWidth="1" />

            {/* Annotations */}
            <text x="75" y="135" fill="#0D7A53" fontSize="8" fontFamily="monospace" fontWeight="bold">receptors [α]</text>
            <text x="165" y="100" fill="#0D7A53" fontSize="8" fontFamily="monospace" fontWeight="bold">symbiotic_core</text>
            <text x="210" y="172" fill="#0D7A53" fontSize="8" fontFamily="monospace">substrate_vector</text>
          </svg>
        </div>

        {/* Morphological Summary Callout */}
        <div className="w-full md:w-1/2 space-y-3 font-serif">
          <div className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.2em] text-[#0D7A53]">
            <Network size={12} />
            <span>PHENOTYPICAL READOUT</span>
          </div>
          <p className="italic text-sm sm:text-base text-nous-text leading-relaxed">
            “{plate.biologicalDefinition || 'Organic self-organization operates as a non-verbal sign process, translating structural tension into living form.'}”
          </p>
          <div className="pt-2 border-t border-nous-border/60 flex flex-wrap gap-2 text-[9px] font-mono uppercase text-nous-subtle">
            <span>Issue: {zineTitle}</span>
            <span>·</span>
            <span>Subject: @{userHandle}</span>
          </div>
        </div>
      </div>

      {/* 4-Part Analysis Matrix */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Block 1 */}
        <div className="p-4 rounded-[15px] bg-white/80 dark:bg-stone-950/80 border border-nous-border space-y-1.5">
          <span className="block font-mono text-[9px] font-bold uppercase tracking-widest text-[#0D7A53]">
            01 · BIOLOGICAL ANALOGY
          </span>
          <p className="font-serif italic text-xs text-nous-text leading-relaxed">
            {plate.concept}
          </p>
        </div>

        {/* Block 2 */}
        <div className="p-4 rounded-[15px] bg-white/80 dark:bg-stone-950/80 border border-nous-border space-y-1.5">
          <span className="block font-mono text-[9px] font-bold uppercase tracking-widest text-[#0D7A53]">
            02 · SIGN CLASSIFICATION
          </span>
          <p className="font-serif italic text-xs text-nous-text leading-relaxed">
            {plate.relationshipType || 'Symbiotic Structural Metaphor'}
          </p>
          <span className="font-mono text-[8.5px] text-nous-subtle block">
            {plate.signClassification || 'Biosemiotic Index & Morphological Vector'}
          </span>
        </div>

        {/* Block 3 */}
        <div className="p-4 rounded-[15px] bg-white/80 dark:bg-stone-950/80 border border-nous-border space-y-1.5">
          <span className="block font-mono text-[9px] font-bold uppercase tracking-widest text-[#0D7A53]">
            03 · EDITORIAL TRANSLATION
          </span>
          <p className="font-serif italic text-xs text-nous-text leading-relaxed">
            {plate.creativeApplication}
          </p>
        </div>

        {/* Block 4 */}
        <div className="p-4 rounded-[15px] bg-[#E6F7F0]/60 dark:bg-emerald-950/40 border border-[#109E6C]/35 space-y-1.5">
          <div className="flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-widest text-[#0D7A53]">
            <ShieldAlert size={11} />
            <span>04 · ETHICAL GUARDRAIL</span>
          </div>
          <p className="font-serif italic text-[11px] text-nous-text/90 leading-snug">
            {plate.guardrailsNotice ||
              'Biological metaphors serve as structural analogies for form, symbiosis, and transformation — never medical claims or human deterministic scoring.'}
          </p>
        </div>
      </div>
    </div>
  );
};
