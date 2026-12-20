import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Copy, RotateCcw } from 'lucide-react';
import {
  drawFortuneSlipReading,
  FortuneCurlPosture,
  FortuneSlipReading,
} from '../utils/fortuneSlipEngine';
import { triggerEditorialHaptic } from '../utils/editorialHaptics';
import { OracleSelfWritingText } from './OracleReveal';

interface FortuneSlipRitualProps {
  /** Called when the user chooses to seed Studio with the drawn fortune prompt */
  onSeedPrompt: (reading: FortuneSlipReading) => void;
  /** Compact variant for embedding inside shared zines or Studio headers */
  variant?: 'studio' | 'shared_reader';
  className?: string;
}

/**
 * Computes subtle CSS transform mimicking the physical curl of a thin red-cellophane
 * fortune fish reacting to warmth on a palm.
 */
function getFishCurlTransform(
  warmingProgress: number,
  posture: FortuneCurlPosture | null
): React.CSSProperties {
  if (warmingProgress > 0 && !posture) {
    const tilt = -4 + warmingProgress * 12;
    const arch = 1 + warmingProgress * 0.08;
    return {
      transform: `perspective(320px) rotateX(${Math.round(warmingProgress * 22)}deg) rotateZ(${tilt.toFixed(1)}deg) scale(${arch.toFixed(3)})`,
      transition: 'transform 140ms ease-out',
    };
  }
  switch (posture) {
    case 'both_curl':
      return {
        transform: 'perspective(320px) rotateX(28deg) rotateZ(-6deg) scale(1.04)',
        transition: 'transform 620ms cubic-bezier(0.22, 1, 0.36, 1)',
      };
    case 'head_curl':
      return {
        transform: 'perspective(320px) rotateY(-24deg) rotateZ(-9deg) translateY(-2px)',
        transition: 'transform 620ms cubic-bezier(0.22, 1, 0.36, 1)',
      };
    case 'tail_curl':
      return {
        transform: 'perspective(320px) rotateY(24deg) rotateZ(8deg) translateY(-2px)',
        transition: 'transform 620ms cubic-bezier(0.22, 1, 0.36, 1)',
      };
    case 'full_roll':
      return {
        transform: 'perspective(320px) rotateX(34deg) rotateY(16deg) scale(0.95)',
        transition: 'transform 680ms cubic-bezier(0.22, 1, 0.36, 1)',
      };
    case 'turn_over':
      return {
        transform: 'perspective(320px) rotateX(180deg) rotateZ(-4deg)',
        transition: 'transform 760ms cubic-bezier(0.22, 1, 0.36, 1)',
      };
    case 'still_water':
      return {
        transform: 'perspective(320px) rotateX(4deg) scale(1.01)',
        transition: 'transform 620ms cubic-bezier(0.22, 1, 0.36, 1)',
      };
    default:
      return {
        transform: 'perspective(320px) rotateX(0deg) rotateZ(0deg) scale(1)',
        transition: 'transform 400ms cubic-bezier(0.22, 1, 0.36, 1)',
      };
  }
}

export const FortuneSlipRitual: React.FC<FortuneSlipRitualProps> = ({
  onSeedPrompt,
  variant = 'studio',
  className = '',
}) => {
  const [reading, setReading] = useState<FortuneSlipReading | null>(null);
  const [isWarming, setIsWarming] = useState(false);
  const [warmProgress, setWarmProgress] = useState(0);
  const [copiedSlip, setCopiedSlip] = useState(false);
  const [seededSuccess, setSeededSuccess] = useState(false);

  const holdFrameRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);
  const completedHoldRef = useRef<boolean>(false);

  const stopWarmingTimer = () => {
    if (holdFrameRef.current !== null) {
      window.cancelAnimationFrame(holdFrameRef.current);
      holdFrameRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopWarmingTimer();
  }, []);

  const revealNewSlip = () => {
    stopWarmingTimer();
    setIsWarming(false);
    setWarmProgress(1);
    setSeededSuccess(false);
    triggerEditorialHaptic('ui_detent', { enabled: true });
    setReading((prev) => drawFortuneSlipReading({ previousId: prev?.id }));
  };

  const handlePointerDown = () => {
    completedHoldRef.current = false;
    setIsWarming(true);
    setWarmProgress(0.08);
    holdStartRef.current = performance.now();
    stopWarmingTimer();

    const HOLD_DURATION_MS = 520;
    const tick = (now: number) => {
      const elapsed = now - holdStartRef.current;
      const pct = Math.min(1, elapsed / HOLD_DURATION_MS);
      setWarmProgress(pct);
      if (pct >= 1) {
        completedHoldRef.current = true;
        revealNewSlip();
        return;
      }
      holdFrameRef.current = window.requestAnimationFrame(tick);
    };
    holdFrameRef.current = window.requestAnimationFrame(tick);
  };

  const handlePointerUpOrCancel = () => {
    if (!isWarming) return;
    stopWarmingTimer();
    // Single tap/click also draws cleanly so desktop & mobile users never get stuck
    if (!completedHoldRef.current) {
      revealNewSlip();
    }
  };

  const handleSeedClick = () => {
    if (!reading) return;
    triggerEditorialHaptic('ui_detent', { enabled: true });
    onSeedPrompt(reading);
    setSeededSuccess(true);
    window.setTimeout(() => setSeededSuccess(false), 2200);
  };

  const handleCopyFortune = async () => {
    if (!reading) return;
    const text = `${reading.slipNumber} · ${reading.postureLabel} (${reading.temperament})\n“${reading.omen}”\nSeed: ${reading.editorialSeed}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSlip(true);
      window.setTimeout(() => setCopiedSlip(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const isSharedReader = variant === 'shared_reader';
  const fishTransform = getFishCurlTransform(warmProgress, reading?.posture ?? null);

  return (
    <section
      data-testid="fortune-slip-ritual"
      aria-label="Interactive Fortune Slip Ritual"
      className={`rounded-2xl border overflow-hidden transition-colors ${
        isSharedReader
          ? 'border-[#D8D3CA] bg-[#FAF8F4] text-[#141413]'
          : 'border-[#9E2A2B]/20 dark:border-[#E07A7A]/22 bg-[#FCF9F5] dark:bg-[#171414] text-nous-text'
      } ${className}`}
    >
      <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        {/* Left: Tactile Cellophane Fortune Fish Palm Pad */}
        <div className="md:col-span-5 flex flex-col items-center text-center space-y-3">
          <button
            type="button"
            data-testid="fortune-fish-palm-btn"
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUpOrCancel}
            onPointerLeave={() => {
              if (isWarming && !completedHoldRef.current) {
                stopWarmingTimer();
                setIsWarming(false);
                setWarmProgress(0);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                revealNewSlip();
              }
            }}
            aria-label={
              reading
                ? 'Warm the fortune fish again to draw a new oracle slip'
                : 'Press or hold to warm the cellophane fortune fish and draw an edition reading'
            }
            className={`group relative w-full min-h-[124px] rounded-xl border border-dashed flex flex-col items-center justify-center gap-2.5 px-4 py-4 select-none touch-manipulation cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E2A2B] ${
              isWarming
                ? 'border-[#9E2A2B]/65 bg-[#9E2A2B]/[0.07]'
                : isSharedReader
                ? 'border-[#9E2A2B]/30 bg-white/80 hover:border-[#9E2A2B]/55'
                : 'border-[#9E2A2B]/28 dark:border-[#E07A7A]/30 bg-white/70 dark:bg-white/[0.03] hover:border-[#9E2A2B]/55'
            }`}
          >
            {/* Subtle warming halo beneath the cellophane fish */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-xl transition-opacity duration-300"
              style={{
                opacity: isWarming ? 0.85 : reading ? 0.45 : 0.15,
                background:
                  'radial-gradient(circle at 50% 48%, rgba(158, 42, 43, 0.15) 0%, transparent 66%)',
              }}
            />

            {/* Red Cellophane Fortune Fish SVG */}
            <div style={fishTransform} className="relative z-10 text-[#9E2A2B] dark:text-[#E88585]">
              <svg
                width="86"
                height="44"
                viewBox="0 0 86 44"
                fill="none"
                aria-hidden="true"
                className="drop-shadow-[0_6px_12px_rgba(158,42,43,0.18)]"
              >
                <path
                  d="M15 24.5C23 11.2 43 7.5 62.5 14.5C70 17.2 76.2 21 80.5 23.6C74.2 28.4 66 33.4 54.5 34.4C40.5 35.6 29.8 29.8 22.8 28.2C18.6 27.2 16.5 26 15 24.5Z"
                  fill="currentColor"
                  fillOpacity="0.22"
                  stroke="currentColor"
                  strokeWidth="1.45"
                  strokeLinejoin="round"
                />
                <path
                  d="M22.5 26.8L8 16.8L12.6 24.6L7.6 33.2L22.6 27.6"
                  fill="currentColor"
                  fillOpacity="0.18"
                  stroke="currentColor"
                  strokeWidth="1.35"
                  strokeLinejoin="round"
                />
                <path
                  d="M36 16.5C41 19 42.5 24.5 39.5 29.5M47 14.8C52 18.2 53 25 49.5 30.8M57.5 16.2C61.5 19.2 62.2 24.8 59.5 29.6"
                  stroke="currentColor"
                  strokeOpacity="0.45"
                  strokeWidth="1"
                  strokeLinecap="round"
                />
                <circle cx="67.5" cy="21.5" r="2.1" fill="currentColor" />
              </svg>
            </div>

            <span className="relative z-10 font-mono text-[10px] uppercase tracking-[0.2em] text-[#8B1E24] dark:text-[#E89494] font-semibold">
              {isWarming
                ? 'Warming cellophane slip…'
                : reading
                ? `${reading.postureLabel} · Tap to draw again`
                : 'Hold or tap to warm the fortune fish'}
            </span>
          </button>

          {/* Subtle warming progress hairline */}
          <div className="w-full h-[2px] bg-[#9E2A2B]/12 overflow-hidden rounded-full">
            <div
              className="h-full bg-[#9E2A2B] dark:bg-[#E88585] transition-all duration-150"
              style={{ width: `${Math.round(warmProgress * 100)}%` }}
            />
          </div>
        </div>

        {/* Right: Drawn Oracle Provenance Slip & 1-Click Seed Action */}
        <div className="md:col-span-7 space-y-3.5 min-w-0">
          {reading ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-current/10">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em]">
                  <span className="text-[#8B1E24] dark:text-[#E89494] font-semibold">
                    {reading.slipNumber}
                  </span>
                  <span aria-hidden="true" className="opacity-40">·</span>
                  <span className={isSharedReader ? 'text-[#57534E]' : 'text-nous-subtle'}>
                    {reading.temperament}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleCopyFortune()}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg border border-current/15 font-mono text-[9.5px] uppercase tracking-wider opacity-75 hover:opacity-100 inline-flex items-center gap-1 cursor-pointer transition-opacity"
                  >
                    {copiedSlip ? <Check size={11} /> : <Copy size={11} />}
                    <span>{copiedSlip ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={revealNewSlip}
                    aria-label="Draw another fortune slip"
                    className="min-h-[36px] px-2.5 py-1 rounded-lg border border-current/15 font-mono text-[9.5px] uppercase tracking-wider opacity-75 hover:opacity-100 inline-flex items-center gap-1 cursor-pointer transition-opacity"
                  >
                    <RotateCcw size={11} />
                    <span>Redraw</span>
                  </button>
                </div>
              </div>

              <OracleSelfWritingText
                as="p"
                revealKey={reading.id}
                immediate
                text={reading.omen}
                baseWordDelayMs={26}
                maxDurationMs={1400}
                className="font-serif italic text-[17px] sm:text-lg leading-relaxed"
              />

              <div
                className={`rounded-xl border px-3.5 py-3 space-y-1 ${
                  isSharedReader
                    ? 'border-[#E5E0D8] bg-white'
                    : 'border-nous-border/70 bg-white/75 dark:bg-white/[0.03]'
                }`}
              >
                <span className="block font-mono text-[9px] uppercase tracking-[0.18em] opacity-65">
                  Edition Prompt Seed · {reading.suggestedTone} · {reading.materialNote}
                </span>
                <p className="font-sans text-[13px] leading-relaxed">
                  {reading.editorialSeed}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                <button
                  type="button"
                  data-testid="fortune-slip-seed-studio-btn"
                  onClick={handleSeedClick}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#141413] text-white dark:bg-[#FAF8F5] dark:text-[#141413] hover:opacity-90 font-sans text-xs font-medium inline-flex items-center gap-2 transition-opacity cursor-pointer whitespace-nowrap"
                >
                  {seededSuccess ? <Check size={14} /> : <ArrowRight size={14} />}
                  <span>
                    {seededSuccess
                      ? 'Seeded in Studio'
                      : isSharedReader
                      ? 'Compose This Edition in 60s'
                      : 'Seed Studio Prompt'}
                  </span>
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-2.5">
              <span className="block font-mono text-[10px] uppercase tracking-[0.2em] text-[#8B1E24] dark:text-[#E89494] font-semibold">
                Oracle Provenance · Curling Fortune Slip
              </span>
              <h3 className="font-serif italic text-2xl sm:text-[26px] leading-snug text-balance">
                Not sure what edition to compose next?
              </h3>
              <p
                className={`font-sans text-[13px] leading-relaxed max-w-lg ${
                  isSharedReader ? 'text-[#57534E]' : 'text-nous-subtle'
                }`}
              >
                Press and hold the cellophane fish on the left to warm a fortune slip. Its curl reveals a poetic reading and a ready-to-compose zine prompt you can launch in under a minute.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default FortuneSlipRitual;
