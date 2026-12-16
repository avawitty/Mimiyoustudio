import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  computeElevatorOpticalState,
  ElevatorOpticalPhase,
} from '../utils/zineLogic';

const PONDERS = [
  'Interpreting the inquiry and mapping primary knowledge domains...',
  'Assembling evidence stacks and classifying epistemic claims...',
  'Tracing conceptual relationships and cross-cluster tensions...',
  'Drafting the editorial blueprint and act architecture...',
  'Composing monograph plates and provenance annotations...',
  'Verifying source attributions and evidentiary boundaries...',
];

const FLOORS = [
  '1 — INQUIRY / SCOPE',
  '2 — DOMAINS / TAXONOMY',
  '3 — EVIDENCE / STACKS',
  '4 — CLUSTERS / TENSIONS',
  '5 — BLUEPRINT / ACTS',
  '6 — MONOGRAPH / EDITION',
];

const CYCLE_MS = 3200;

export const ElevatorLoader: React.FC = () => {
  const [ponderIndex, setPonderIndex] = useState(0);
  const [floorIndex, setFloorIndex] = useState(0);
  const [phaseElapsedMs, setPhaseElapsedMs] = useState(120);

  useEffect(() => {
    const startTs = performance.now() - 120;
    let lastBucket = -1;
    let lastCycle = -1;

    const tick = () => {
      const now = performance.now();
      const totalElapsed = now - startTs;
      const currentCycleIndex = Math.floor(totalElapsed / CYCLE_MS) % PONDERS.length;
      const elapsedInCycle = totalElapsed % CYCLE_MS;
      const bucket = Math.floor(elapsedInCycle / 120);

      if (currentCycleIndex !== lastCycle) {
        lastCycle = currentCycleIndex;
        setPonderIndex(currentCycleIndex);
      }
      if (bucket !== lastBucket) {
        lastBucket = bucket;
        setPhaseElapsedMs(elapsedInCycle);
      }
    };

    const timer = setInterval(tick, 120);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setFloorIndex((prev) => (prev + 1) % FLOORS.length);
    }, 1200);
    return () => clearInterval(interval);
  }, []);

  const optical = computeElevatorOpticalState(phaseElapsedMs, CYCLE_MS);
  const opticalPhase: ElevatorOpticalPhase = optical.phase;

  return (
    <div
      role="status"
      aria-live="polite"
      data-optical-phase={opticalPhase}
      className="fixed inset-0 z-[100] flex bg-[#0A0A0A] text-[#F5F5F7] overflow-hidden"
    >
      {/* Subtle Top-Right Floor Numerals */}
      <div className="absolute right-8 top-8 md:right-14 md:top-12 pointer-events-none z-10 flex items-center gap-3">
        <span className="font-mono text-[10px] uppercase tracking-[0.28em] text-stone-400">
          FLOOR 0{floorIndex + 1} / 06
        </span>
      </div>

      {/* Bottom-left 6-Floor Conceptual Elevator */}
      <div className="absolute left-8 bottom-10 md:left-14 md:bottom-14 flex flex-col gap-3 pointer-events-none z-10">
        <div className="flex flex-col-reverse gap-2">
          {FLOORS.map((floor, i) => (
            <div
              key={floor}
              className={`font-mono text-[10px] tracking-[0.22em] uppercase transition-all duration-500 tabular-nums ${
                i === floorIndex
                  ? 'opacity-100 font-medium text-white translate-x-1.5'
                  : 'opacity-25 text-stone-400'
              }`}
            >
              {floor}
            </div>
          ))}
        </div>
        <div className="w-px h-12 bg-white/20 ml-1 mt-1" />
      </div>

      {/* Center Developing Negatives Display */}
      <div className="flex-1 flex items-center justify-center p-8 z-10">
        <div className="relative w-full max-w-2xl text-center space-y-8">
          <div className="min-h-[5.5rem] sm:min-h-[6.5rem] flex items-center justify-center px-4">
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
              className="font-serif text-3xl sm:text-4xl md:text-5xl italic font-light leading-[1.3] text-[#F5F5F7] text-balance select-none"
            >
              “{PONDERS[ponderIndex]}”
            </h2>
          </div>

          <div className="w-28 h-px bg-white/15 mx-auto overflow-hidden relative">
            <motion.div
              className="absolute top-0 left-0 h-full w-12 bg-white/80"
              initial={{ x: '-100%' }}
              animate={{ x: '250%' }}
              transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
