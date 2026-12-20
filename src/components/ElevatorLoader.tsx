import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  computeElevatorOpticalState,
  ElevatorOpticalPhase,
} from '../utils/zineLogic';
import { FortuneFishSeal } from './OracleReveal';

const PONDERS = [
  'Warming the premise and listening for the central tension…',
  'Gathering provenance, sensory textures, and cultural echoes…',
  'Tracing the hidden counterpoint between image and ink…',
  'Setting the monograph spreads and typographic cadence…',
  'Developing latent plates in the archival darkroom…',
  'Binding your edition and sealing the oracle provenance…',
];

const FLOORS = [
  '01 · PREMISE & FORTUNE',
  '02 · PROVENANCE & ECHOES',
  '03 · SYMBOLIC TENSION',
  '04 · SPREAD ARCHITECTURE',
  '05 · DARKROOM PLATES',
  '06 · EDITION BINDING',
];

const CYCLE_MS = 3200;

export const ElevatorLoader: React.FC = () => {
  const [ponderIndex, setPonderIndex] = useState(0);
  const [floorIndex, setFloorIndex] = useState(0);
  const [phaseElapsedMs, setPhaseElapsedMs] = useState(120);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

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

  const optical = computeElevatorOpticalState(phaseElapsedMs, CYCLE_MS);
  const opticalPhase: ElevatorOpticalPhase = optical.phase;
  const stageProgressPct = Math.min(96, Math.round(((floorIndex + 1) / FLOORS.length) * 100));

  return (
    <div
      role="status"
      aria-live="polite"
      data-optical-phase={opticalPhase}
      className="fixed inset-0 z-[100] flex flex-col bg-[#0C0B0A] text-[#F6F3EE] overflow-hidden pt-safe pb-safe"
    >
      {/* Subtle Silver-Halide Emulsion Sheen */}
      <div
        aria-hidden="true"
        className="oracle-emulsion-sheen pointer-events-none absolute inset-0 opacity-45"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(158,42,43,0.12)_0%,transparent_62%)]"
      />

      {/* Top Archival Bar */}
      <div className="relative z-10 flex items-center justify-between px-6 sm:px-10 md:px-14 pt-6 sm:pt-9 pointer-events-none">
        <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-[#E89494]">
          <FortuneFishSeal size={14} curling />
          <span>Oracle Press · Composing</span>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-stone-400 tabular-nums">
          STAGE 0{floorIndex + 1} / 06 · {elapsedSeconds}s
        </span>
      </div>

      {/* Center Developing Negatives Display */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-6 sm:px-10">
        <div className="relative w-full max-w-2xl text-center space-y-8">
          <div className="mx-auto w-12 h-12 rounded-full border border-[#E89494]/30 bg-[#9E2A2B]/15 text-[#F0A3A3] flex items-center justify-center">
            <FortuneFishSeal size={22} curling />
          </div>

          <div className="min-h-[5.5rem] sm:min-h-[6.5rem] flex items-center justify-center px-2">
            <h2
              key={ponderIndex}
              data-testid="elevator-ponder-text"
              style={{
                opacity: optical.opacity,
                filter: optical.filter,
                transform: optical.transform,
                transition: optical.transition,
                WebkitFontSmoothing: 'antialiased',
                textRendering: 'optimizeLegibility',
              }}
              className="font-serif text-2xl sm:text-4xl md:text-[42px] italic font-light leading-[1.32] text-[#F6F3EE] text-balance select-none"
            >
              “{PONDERS[ponderIndex]}”
            </h2>
          </div>

          {/* Stepped Emulsion Progress Bar */}
          <div className="max-w-xs mx-auto space-y-2.5">
            <div className="w-full h-[2px] bg-white/15 overflow-hidden relative rounded-full">
              <motion.div
                className="absolute top-0 left-0 h-full bg-[#E89494]"
                animate={{ width: `${stageProgressPct}%` }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
            <p className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-stone-400">
              {FLOORS[floorIndex]}
            </p>
          </div>
        </div>
      </div>

      {/* Bottom-left 6-Stage Sequence (Hidden on tight mobile heights to prevent text collision) */}
      <div className="hidden md:flex relative z-10 px-14 pb-10 items-end justify-between pointer-events-none">
        <div className="flex flex-col gap-1.5">
          {FLOORS.map((floor, i) => (
            <div
              key={floor}
              className={`font-mono text-[10px] tracking-[0.22em] uppercase transition-all duration-500 tabular-nums ${
                i === floorIndex
                  ? 'opacity-100 font-medium text-[#F6F3EE] translate-x-1.5'
                  : i < floorIndex
                  ? 'opacity-50 text-[#E89494]'
                  : 'opacity-25 text-stone-400'
              }`}
            >
              {floor}
            </div>
          ))}
        </div>
        <span className="font-serif italic text-xs text-stone-400">
          Developing text &amp; archival plates…
        </span>
      </div>
    </div>
  );
};
