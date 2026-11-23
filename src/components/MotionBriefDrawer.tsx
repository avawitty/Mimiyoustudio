import React, { useState } from 'react';
import { X, Film, Lock, Play, Music, Shield, DollarSign, Check, Loader2, Sparkles } from 'lucide-react';
import { createExecutionReceipt } from '../utils/mediaCapabilityContract';

export interface MotionBrief {
  plateId: string;
  plateTitle: string;
  whatMayMove: string;
  whatMustRemainFixed: string[];
  durationSeconds: number; // 3..15
  cameraBehavior: 'slow_pan' | 'dolly_zoom' | 'static_chiaroscuro' | 'orbital_sweep';
  audioRights: 'silent' | 'ambient_room_pulse' | 'voiceover_narration';
  publicationScope: 'private_draft' | 'studio_archive' | 'public_embed';
  estimatedCostUsd: number;
}

interface MotionBriefDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  plateId: string;
  plateTitle: string;
  plateImageUrl?: string;
  onGenerateMotion: (brief: MotionBrief) => void;
}

export const MotionBriefDrawer: React.FC<MotionBriefDrawerProps> = ({
  isOpen,
  onClose,
  plateId,
  plateTitle,
  plateImageUrl,
  onGenerateMotion,
}) => {
  const [whatMayMove, setWhatMayMove] = useState('Subtle side lighting sweep across travertine stone and boiled wool sway.');
  const [lockedElementsText, setLockedElementsText] = useState('Travertine column geometry, 1:1 square frame margins');
  const [durationSeconds, setDurationSeconds] = useState(5);
  const [cameraBehavior, setCameraBehavior] = useState<MotionBrief['cameraBehavior']>('slow_pan');
  const [audioRights, setAudioRights] = useState<MotionBrief['audioRights']>('ambient_room_pulse');
  const [publicationScope, setPublicationScope] = useState<MotionBrief['publicationScope']>('studio_archive');
  const [isGenerating, setIsGenerating] = useState(false);

  if (!isOpen) return null;

  const estimatedCostUsd = Number((durationSeconds * 0.07).toFixed(2));

  const handleGenerate = () => {
    setIsGenerating(true);
    const lockedArray = lockedElementsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const brief: MotionBrief = {
      plateId,
      plateTitle,
      whatMayMove,
      whatMustRemainFixed: lockedArray,
      durationSeconds,
      cameraBehavior,
      audioRights,
      publicationScope,
      estimatedCostUsd,
    };

    setTimeout(() => {
      setIsGenerating(false);
      onGenerateMotion(brief);
      onClose();
    }, 1500);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Motion Specification Brief"
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200"
    >
      <div className="w-full max-w-lg bg-white dark:bg-[#121110] paper-card rounded-3xl border border-nous-border shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-nous-border bg-[#FAF8F5] dark:bg-stone-900/80 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-white dark:bg-stone-800 border border-nous-border text-[#109E6C]">
              <Film size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-mono text-xs sm:text-sm font-bold uppercase tracking-[0.2em] text-nous-text">
                  Plate Motion Brief
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-purple-500/15 border border-purple-500/30 text-purple-700 dark:text-purple-300 font-mono text-[8.5px] uppercase font-bold">
                  Omni 1.2 Flash
                </span>
              </div>
              <p className="font-mono text-[9.5px] text-nous-subtle mt-0.5 truncate max-w-xs">
                Animate accepted plate without identity drift: "{plateTitle}"
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close motion drawer"
            className="w-8 h-8 rounded-full border border-nous-border bg-white dark:bg-stone-800 flex items-center justify-center text-nous-subtle hover:text-nous-text hover:border-[#109E6C] transition-colors cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 font-mono text-xs flex-1">
          {/* Plate Image Preview */}
          {plateImageUrl && (
            <div className="h-28 rounded-2xl bg-black overflow-hidden border border-nous-border relative flex items-center justify-center">
              <img src={plateImageUrl} alt={plateTitle} className="w-full h-full object-cover opacity-80" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-2.5">
                <span className="font-serif italic text-white text-xs truncate">{plateTitle}</span>
              </div>
            </div>
          )}

          {/* 1. What May Move */}
          <div className="space-y-1.5">
            <label className="font-bold uppercase tracking-wider text-[10px] text-nous-text block">
              1. What May Move (Motion Target)
            </label>
            <textarea
              value={whatMayMove}
              onChange={(e) => setWhatMayMove(e.target.value)}
              className="w-full p-3 rounded-xl border border-nous-border bg-white dark:bg-stone-900 text-nous-text font-sans text-xs focus:outline-none focus:border-[#109E6C]"
              rows={2}
            />
          </div>

          {/* 2. What Must Remain Fixed */}
          <div className="space-y-1.5">
            <label className="font-bold uppercase tracking-wider text-[10px] text-nous-text block flex items-center gap-1">
              <Lock size={12} className="text-amber-500" />
              <span>2. Locked Elements (Identity Preservation)</span>
            </label>
            <input
              type="text"
              value={lockedElementsText}
              onChange={(e) => setLockedElementsText(e.target.value)}
              placeholder="Comma separated locked elements"
              className="w-full p-2.5 rounded-xl border border-nous-border bg-white dark:bg-stone-900 text-nous-text font-sans text-xs focus:outline-none"
            />
          </div>

          {/* 3. Duration & Camera Behavior */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="font-bold uppercase tracking-wider text-[10px] text-nous-text block">
                Duration (3–15 sec)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={3}
                  max={15}
                  value={durationSeconds}
                  onChange={(e) => setDurationSeconds(Number(e.target.value))}
                  className="w-full accent-[#109E6C] cursor-pointer"
                />
                <span className="font-bold text-nous-text">{durationSeconds}s</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="font-bold uppercase tracking-wider text-[10px] text-nous-text block">
                Camera Behavior
              </label>
              <select
                value={cameraBehavior}
                onChange={(e) => setCameraBehavior(e.target.value as any)}
                className="w-full p-2 rounded-xl border border-nous-border bg-white dark:bg-stone-900 text-nous-text font-mono text-xs focus:outline-none"
              >
                <option value="slow_pan">Slow Horizontal Pan</option>
                <option value="dolly_zoom">Subtle Dolly Zoom</option>
                <option value="static_chiaroscuro">Static Chiaroscuro</option>
                <option value="orbital_sweep">Orbital Specimen Sweep</option>
              </select>
            </div>
          </div>

          {/* 4. Audio Rights & Scope */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="font-bold uppercase tracking-wider text-[10px] text-nous-text block flex items-center gap-1">
                <Music size={12} className="text-[#109E6C]" />
                <span>Audio Rights</span>
              </label>
              <select
                value={audioRights}
                onChange={(e) => setAudioRights(e.target.value as any)}
                className="w-full p-2 rounded-xl border border-nous-border bg-white dark:bg-stone-900 text-nous-text font-mono text-xs focus:outline-none"
              >
                <option value="ambient_room_pulse">Ambient Room Pulse</option>
                <option value="voiceover_narration">Scribe Voiceover</option>
                <option value="silent">Silent Motion</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="font-bold uppercase tracking-wider text-[10px] text-nous-text block flex items-center gap-1">
                <Shield size={12} className="text-blue-500" />
                <span>Publication Scope</span>
              </label>
              <select
                value={publicationScope}
                onChange={(e) => setPublicationScope(e.target.value as any)}
                className="w-full p-2 rounded-xl border border-nous-border bg-white dark:bg-stone-900 text-nous-text font-mono text-xs focus:outline-none"
              >
                <option value="studio_archive">Studio Archive</option>
                <option value="private_draft">Private Draft Only</option>
                <option value="public_embed">Public Embed Ready</option>
              </select>
            </div>
          </div>

          {/* Cost Ceiling Banner */}
          <div className="p-3 rounded-2xl bg-[#FAF8F5] dark:bg-stone-900 border border-nous-border flex items-center justify-between font-mono text-xs">
            <span className="text-nous-subtle font-semibold flex items-center gap-1">
              <DollarSign size={13} className="text-[#109E6C]" />
              <span>Est. API Cost ($0.07/s):</span>
            </span>
            <span className="font-bold text-[#109E6C] text-sm">${estimatedCostUsd.toFixed(2)} USD</span>
          </div>
        </div>

        {/* Footer Submit */}
        <div className="p-4 sm:p-5 border-t border-nous-border bg-[#FAF8F5] dark:bg-stone-900/80 flex items-center justify-between shrink-0">
          <span className="font-mono text-[9px] text-nous-subtle">PROVIDER: GOOGLE GEMINI OMNI 1.2 FLASH</span>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating}
            className="px-5 py-2.5 rounded-full bg-[#141413] text-white dark:bg-white dark:text-stone-900 font-mono text-xs font-bold uppercase tracking-wider hover:opacity-90 transition-opacity flex items-center gap-2 cursor-pointer shadow-md disabled:opacity-50"
          >
            {isGenerating ? <Loader2 size={14} className="animate-spin text-[#109E6C]" /> : <Sparkles size={14} />}
            <span>{isGenerating ? 'Synthesizing Motion...' : 'Generate Motion Variant'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
