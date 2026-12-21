import React, { useState, useEffect, useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUp, X } from 'lucide-react';
import {
  computeElevatorOpticalState,
  ElevatorOpticalPhase,
} from '../utils/zineLogic';
import { isConstrainedMobileBrowser } from '../utils/mobileRuntime';

const PONDERS = [
  'Ascending to the archive floor and listening for the central tension…',
  'Gathering provenance, sensory textures, and cultural echoes…',
  'Tracing the hidden counterpoint between image and ink…',
  'Setting the monograph spreads and typographic cadence…',
  'Developing latent plates in the archival darkroom…',
  'Binding your edition on the top floor…',
];

const FLOORS = [
  { code: '01', name: 'LOBBY · PREMISE' },
  { code: '02', name: 'ARCHIVE · PROVENANCE' },
  { code: '03', name: 'SALON · TENSION' },
  { code: '04', name: 'PRESS · ARCHITECTURE' },
  { code: '05', name: 'DARKROOM · PLATES' },
  { code: '06', name: 'ATELIER · BINDING' },
];

const CYCLE_MS = 3200;

interface ElevatorLoaderProps {
  onCancel?: () => void;
  stageLabel?: string;
}

export const ElevatorLoader: React.FC<ElevatorLoaderProps> = ({
  onCancel,
  stageLabel = 'Composing spreads & archival plates…',
}) => {
  const [ponderIndex, setPonderIndex] = useState(0);
  const [floorIndex, setFloorIndex] = useState(0);
  const [phaseElapsedMs, setPhaseElapsedMs] = useState(120);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const constrainedMobile = useMemo(() => isConstrainedMobileBrowser(), []);

  useEffect(() => {
    const startTs = performance.now() - 120;
    let lastBucket = -1;
    let lastCycle = -1;
    let lastSecond = -1;

    const tick = () => {
      const now = performance.now();
      const totalElapsed = now - startTs;
      const currentCycleIndex = Math.floor(totalElapsed / CYCLE_MS) % PONDERS.length;
      const elapsedInCycle = totalElapsed % CYCLE_MS;
      const bucket = Math.floor(elapsedInCycle / 120);
      const sec = Math.floor(totalElapsed / 1000);

      if (currentCycleIndex !== lastCycle) {
        lastCycle = currentCycleIndex;
        setPonderIndex(currentCycleIndex);
      }
      if (bucket !== lastBucket) {
        lastBucket = bucket;
        setPhaseElapsedMs(elapsedInCycle);
      }
      if (sec !== lastSecond) {
        lastSecond = sec;
        setElapsedSeconds(sec);
      }
    };

    const timer = setInterval(tick, 120);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setFloorIndex((prev) => (prev + 1) % FLOORS.length);
    }, 1600);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!onCancel) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onCancel]);

  const optical = computeElevatorOpticalState(phaseElapsedMs, CYCLE_MS);
  const opticalPhase: ElevatorOpticalPhase = optical.phase;
  const activeFloor = FLOORS[floorIndex];
  const ascentFraction = floorIndex / (FLOORS.length - 1);
  const stageProgressPct = Math.min(96, Math.round(((floorIndex + 1) / FLOORS.length) * 100));
  const isExtendedWait = elapsedSeconds >= 25;

  return (
    <div
      role="status"
      aria-live="polite"
      data-optical-phase={opticalPhase}
      data-testid="elevator-loader"
      className="fixed inset-0 z-[100] flex flex-col bg-[#0B0B0A] text-[#F6F4EF] overflow-hidden pt-safe pb-safe"
    >
      {/* Subtle Architectural Elevator Shaft Hairlines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-full max-w-4xl border-x border-white/[0.06]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(246,244,239,0.05)_0%,transparent_64%)]"
      />

      {/* Right-Edge Vertical Elevator Shaft & Ascending Carriage */}
      <div
        aria-hidden="true"
        className="hidden sm:flex pointer-events-none absolute right-8 md:right-12 top-1/2 -translate-y-1/2 flex-col items-center gap-3 z-10"
      >
        <ArrowUp size={12} className="text-white/55 animate-pulse" />
        <div className="relative w-[2px] h-48 bg-white/12 rounded-full overflow-hidden">
          <motion.div
            className="absolute left-0 right-0 h-8 bg-[#F6F4EF] rounded-full shadow-[0_0_12px_rgba(246,244,239,0.55)]"
            animate={{ bottom: `${Math.round(ascentFraction * 83)}%` }}
            transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
          />
        </div>
        <span className="font-mono text-[9px] tracking-[0.22em] text-white/45 tabular-nums">
          FL {activeFloor.code}
        </span>
      </div>

      {/* Top Architectural Header Bar */}
      <div className="relative z-10 flex items-center justify-between gap-4 px-6 sm:px-10 md:px-14 pt-6 sm:pt-9">
        <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.26em] text-white/75 pointer-events-none">
          <span className="w-1.5 h-1.5 rounded-full bg-[#F6F4EF]/85 animate-pulse" />
          <span>Mimi Elevator · Ascending</span>
        </div>
        <div className="flex items-center gap-4">
          <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-stone-400 tabular-nums pointer-events-none">
            FLOOR {activeFloor.code} / 06 · {elapsedSeconds}s
          </span>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              data-testid="elevator-cancel-btn"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-white/20 bg-white/[0.04] hover:bg-white/[0.12] hover:border-white/40 text-[10px] font-mono uppercase tracking-[0.2em] text-stone-200 transition-colors cursor-pointer"
            >
              <X size={11} />
              <span>Cancel</span>
            </button>
          )}
        </div>
      </div>

      {/* Center Elevator Dial & Optical Focus-Pull Quote */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-6 sm:px-10">
        <div className="relative w-full max-w-2xl text-center space-y-8">
          {/* Ascending Floor Indicator Dial */}
          <div className="mx-auto inline-flex items-center gap-3 px-4 py-2 rounded-full border border-white/15 bg-white/[0.03]">
            <ArrowUp size={13} className="text-[#F6F4EF]/75" />
            <div className="relative h-5 w-8 overflow-hidden flex items-center justify-center">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={activeFloor.code}
                  initial={{ y: 14, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -14, opacity: 0 }}
                  transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                  className="font-mono text-sm tracking-[0.22em] font-semibold text-[#F6F4EF] tabular-nums"
                >
                  {activeFloor.code}
                </motion.span>
              </AnimatePresence>
            </div>
            <span aria-hidden="true" className="h-3 w-px bg-white/15" />
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-stone-300">
              {activeFloor.name}
            </span>
          </div>

          <div className="min-h-[5.5rem] sm:min-h-[6.5rem] flex items-center justify-center px-2">
            <h2
              key={ponderIndex}
              data-testid="elevator-ponder-text"
              style={{
                opacity: optical.opacity,
                filter: constrainedMobile ? 'none' : optical.filter,
                transform: optical.transform,
                transition: optical.transition,
                WebkitFontSmoothing: 'antialiased',
                textRendering: 'optimizeLegibility',
              }}
              className="font-serif text-2xl sm:text-4xl md:text-[42px] italic font-light leading-[1.32] text-[#F6F4EF] text-balance select-none"
            >
              “{PONDERS[ponderIndex]}”
            </h2>
          </div>

          {/* Minimalist Horizontal Ascent Track */}
          <div className="max-w-xs mx-auto space-y-2.5">
            <div className="w-full h-[2px] bg-white/15 overflow-hidden relative rounded-full">
              <motion.div
                className="absolute top-0 left-0 h-full bg-[#F6F4EF]"
                animate={{ width: `${stageProgressPct}%` }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
            <p className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-stone-400">
              {activeFloor.code} · {activeFloor.name}
            </p>
            <p className="font-serif italic text-xs text-stone-400 md:hidden">
              {stageLabel}
            </p>
          </div>

          {isExtendedWait && onCancel && (
            <div className="pt-2 space-y-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-stone-400">
                Taking longer than usual — your prompt &amp; media are safely preserved.
              </p>
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex items-center gap-2 px-4 py-2 border border-white/25 bg-white/[0.06] hover:bg-white/[0.14] text-[10px] font-mono uppercase tracking-[0.22em] text-[#F6F4EF] transition-colors cursor-pointer"
              >
                <X size={12} />
                <span>Cancel &amp; Return to Studio</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Bottom-left 6-Floor Directory (Hidden on tight mobile heights to prevent collision) */}
      <div className="hidden md:flex relative z-10 px-14 pb-10 items-end justify-between pointer-events-none">
        <div className="flex flex-col gap-1.5">
          {FLOORS.map((floor, i) => (
            <div
              key={floor.code}
              className={`font-mono text-[10px] tracking-[0.22em] uppercase transition-all duration-500 tabular-nums flex items-center gap-2 ${
                i === floorIndex
                  ? 'opacity-100 font-medium text-[#F6F4EF] translate-x-1.5'
                  : i < floorIndex
                  ? 'opacity-45 text-stone-300'
                  : 'opacity-22 text-stone-500'
              }`}
            >
              <span
                aria-hidden="true"
                className={`inline-block w-1 h-1 rounded-full ${
                  i === floorIndex ? 'bg-[#F6F4EF]' : 'bg-white/30'
                }`}
              />
              <span>
                {floor.code} · {floor.name}
              </span>
            </div>
          ))}
        </div>
        <span className="font-serif italic text-xs text-stone-400">
          {stageLabel}
        </span>
      </div>
    </div>
  );
};
