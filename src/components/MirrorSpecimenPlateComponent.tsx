import React, { useState } from 'react';
import { MirrorSpecimenPlate } from '../types';
import { Compass, Bookmark, Check, Sparkles, Sliders, Volume2, BookOpen } from 'lucide-react';

interface MirrorSpecimenPlateComponentProps {
  plate: MirrorSpecimenPlate;
  zineTitle: string;
  userHandle?: string;
  onSaveToPocket?: (plate: MirrorSpecimenPlate) => void;
}

export const MirrorSpecimenPlateComponent: React.FC<MirrorSpecimenPlateComponentProps> = ({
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

  return (
    <div className="w-full my-8 p-6 sm:p-10 rounded-[15px] border border-neutral-700 bg-neutral-950 text-white shadow-2xl space-y-8 relative overflow-hidden">
      {/* Background Subtle Glow */}
      <div className="pointer-events-none absolute inset-0 opacity-15 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-neutral-600 via-black to-black" />

      {/* Header */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-800 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-emerald-400 font-bold">
            <Compass size={14} className="text-[#109E6C] animate-pulse" />
            <span>PLATE MIR.001 // OBSIDIAN MIRROR SPECIMEN</span>
          </div>
          <h2 className="font-serif italic text-2xl sm:text-3xl text-white tracking-tight">
            {plate.motifTitle || plate.title}
          </h2>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {plate.qualitativeAlignment && (
            <span className="px-3 py-1.5 rounded-full bg-neutral-900 border border-neutral-800 font-mono text-[9px] uppercase tracking-[0.18em] text-neutral-300">
              {plate.qualitativeAlignment}
            </span>
          )}
          {onSaveToPocket && (
            <button
              type="button"
              onClick={handleSave}
              className={`px-4 py-2 rounded-full font-mono text-[10px] uppercase tracking-[0.18em] flex items-center gap-1.5 transition-all cursor-pointer ${
                isSaved
                  ? 'bg-[#109E6C] text-white shadow-xs'
                  : 'bg-neutral-900 border border-neutral-800 text-neutral-200 hover:border-[#109E6C]'
              }`}
            >
              {isSaved ? <Check size={12} /> : <Bookmark size={12} className="text-[#109E6C]" />}
              <span>{isSaved ? 'SAVED TO POCKET' : 'SAVE SPECIMEN'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Reflective Interpretation */}
      <div className="relative z-10 bg-neutral-900/80 border border-neutral-800 rounded-[15px] p-6 sm:p-8 space-y-4">
        <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-neutral-400 block">
          REFLECTIVE ESSAY & INTERPRETATION
        </span>
        <p className="font-serif italic text-base sm:text-lg text-neutral-100 leading-relaxed">
          “{plate.reflectiveInterpretation}”
        </p>
      </div>

      {/* Multi-Axis Chromatic & Psychological Vectors */}
      {Array.isArray(plate.chromaticVectors) && plate.chromaticVectors.length > 0 && (
        <div className="relative z-10 space-y-4">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-neutral-400">
            <Sliders size={13} className="text-[#109E6C]" />
            <span>MULTI-AXIS REFRACTION VECTORS</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {plate.chromaticVectors.map((vec, idx) => (
              <div key={idx} className="bg-neutral-900/60 border border-neutral-800 rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider">
                  <span className="text-white font-bold">{vec.axis}</span>
                  <span className="text-emerald-400">{vec.score}%</span>
                </div>
                <div className="w-full bg-neutral-800 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="bg-[#109E6C] h-full rounded-full transition-all duration-500"
                    style={{ width: `${Math.max(5, Math.min(100, vec.score))}%` }}
                  />
                </div>
                <p className="font-serif italic text-xs text-neutral-400">
                  {vec.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bottom Grid: Citation Trail & Audio Frequency Note */}
      <div className="relative z-10 grid md:grid-cols-2 gap-6 pt-2">
        {Array.isArray(plate.citationTrail) && plate.citationTrail.length > 0 && (
          <div className="bg-neutral-900/60 border border-neutral-800 rounded-[15px] p-6 space-y-3">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-neutral-400">
              <BookOpen size={13} className="text-[#109E6C]" />
              <span>ART-HISTORICAL & CULTURAL CITATIONS</span>
            </div>
            <ul className="space-y-2 font-serif italic text-sm text-neutral-300">
              {plate.citationTrail.map((cite, cIdx) => (
                <li key={cIdx} className="flex items-start gap-2">
                  <span className="text-emerald-500 font-mono not-italic text-xs">[{cIdx + 1}]</span>
                  <span>{cite}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {plate.audioFrequencyNote && (
          <div className="bg-neutral-900/60 border border-neutral-800 rounded-[15px] p-6 space-y-3">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-neutral-400">
              <Volume2 size={13} className="text-[#109E6C]" />
              <span>SONIC FREQUENCY & AMBIENT NOTE</span>
            </div>
            <p className="font-serif italic text-sm text-neutral-300 leading-relaxed">
              {plate.audioFrequencyNote}
            </p>
          </div>
        )}
      </div>

      {/* Footer Colophon */}
      <div className="pt-4 border-t border-neutral-800 flex items-center justify-between font-mono text-[9px] uppercase tracking-widest text-neutral-500">
        <span>ISSUE: {zineTitle}</span>
        <span>CURATOR: @{userHandle}</span>
      </div>
    </div>
  );
};
