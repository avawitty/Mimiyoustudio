import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Check, Copy, Download } from 'lucide-react';
import { TAILOR_SPRING } from '../EditorialPlateMotion';

interface TailorCardActionBarProps {
  profileName: string;
  onClone: () => void;
  onExportDna: () => void;
  testIdPrefix?: string;
  compact?: boolean;
  className?: string;
}

/**
 * Quiet archival inline action bar placed inside `.tailor-chamber-grid` profile
 * card headers with one-click 'Clone Profile' and 'Export DNA' actions.
 */
export const TailorCardActionBar: React.FC<TailorCardActionBarProps> = ({
  profileName,
  onClone,
  onExportDna,
  testIdPrefix,
  compact = false,
  className = '',
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [feedback, setFeedback] = useState<'cloned' | 'exported' | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const flashFeedback = (kind: 'cloned' | 'exported') => {
    setFeedback(kind);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setFeedback((prev) => (prev === kind ? null : prev));
    }, 1800);
  };

  const stopEvent = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const handleClone = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    onClone();
    flashFeedback('cloned');
  };

  const handleExport = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    onExportDna();
    flashFeedback('exported');
  };

  const isCloned = feedback === 'cloned';
  const isExported = feedback === 'exported';

  const buttonSizing = compact
    ? 'px-1.5 py-0.5 text-[8.5px] gap-1'
    : 'px-2 py-0.5 text-[9px] gap-1';

  return (
    <div
      role="group"
      aria-label={`Profile actions for ${profileName}`}
      data-testid={testIdPrefix ? `${testIdPrefix}-bar` : undefined}
      onClick={stopEvent}
      onPointerDown={stopEvent}
      onKeyDown={stopEvent}
      className={`inline-flex flex-wrap items-center gap-1 pt-1.5 mt-1.5 border-t border-nous-border/60 w-full ${className}`}
    >
      <motion.button
        type="button"
        whileHover={prefersReducedMotion ? undefined : { y: -0.5 }}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
        transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
        data-testid={testIdPrefix ? `${testIdPrefix}-clone` : undefined}
        aria-label={`Clone profile ${profileName}`}
        onClick={handleClone}
        className={`inline-flex items-center rounded-md border font-mono uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${buttonSizing} ${
          isCloned
            ? 'border-[#109E6C] bg-[#E6F7F0] dark:bg-emerald-950/60 text-[#0D7A53] dark:text-emerald-300'
            : 'border-nous-border/90 bg-[#FAF8F4]/90 dark:bg-zinc-900/75 text-nous-text/80 hover:border-[#109E6C]/70 hover:text-[#0D7A53] dark:hover:text-emerald-300 hover:bg-[#E6F7F0]/40 dark:hover:bg-emerald-950/35'
        }`}
      >
        {isCloned ? (
          <Check size={compact ? 9 : 10} className="shrink-0" />
        ) : (
          <Copy size={compact ? 9 : 10} className="shrink-0" />
        )}
        <span>{isCloned ? 'Cloned' : 'Clone Profile'}</span>
      </motion.button>

      <motion.button
        type="button"
        whileHover={prefersReducedMotion ? undefined : { y: -0.5 }}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
        transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
        data-testid={testIdPrefix ? `${testIdPrefix}-export-dna` : undefined}
        aria-label={`Export DNA for ${profileName}`}
        onClick={handleExport}
        className={`inline-flex items-center rounded-md border font-mono uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${buttonSizing} ${
          isExported
            ? 'border-[#109E6C] bg-[#E6F7F0] dark:bg-emerald-950/60 text-[#0D7A53] dark:text-emerald-300'
            : 'border-nous-border/90 bg-[#FAF8F4]/90 dark:bg-zinc-900/75 text-nous-text/80 hover:border-[#109E6C]/70 hover:text-[#0D7A53] dark:hover:text-emerald-300 hover:bg-[#E6F7F0]/40 dark:hover:bg-emerald-950/35'
        }`}
      >
        {isExported ? (
          <Check size={compact ? 9 : 10} className="shrink-0" />
        ) : (
          <Download size={compact ? 9 : 10} className="shrink-0" />
        )}
        <span>{isExported ? 'Exported' : 'Export DNA'}</span>
      </motion.button>
    </div>
  );
};
