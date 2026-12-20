import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight, Check, Copy, X } from 'lucide-react';
import type { ZineMetadata } from '../types';
import { buildZineExecutiveSummary } from '../utils/zineExecutiveSummary';
import { BridgedVersionBadge } from './BridgedVersionBadge';
import { FortuneFishSeal, OracleSelfWritingText } from './OracleReveal';

interface ZineExecutiveSummaryDrawerProps {
  zine: ZineMetadata;
  isOpen: boolean;
  onClose: () => void;
  onJumpToAct?: (pageIndex: number) => void;
  variant?: 'workspace' | 'reader';
  drawerId?: string;
}

export const ZineExecutiveSummaryDrawer: React.FC<ZineExecutiveSummaryDrawerProps> = ({
  zine,
  isOpen,
  onClose,
  onJumpToAct,
  variant = 'workspace',
  drawerId = 'zine-executive-summary-drawer',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [copied, setCopied] = useState(false);

  const summary = useMemo(() => buildZineExecutiveSummary(zine), [zine]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleCopyBrief = async () => {
    try {
      await navigator.clipboard.writeText(summary.plainTextBrief);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const isReader = variant === 'reader';
  const expandEase: [number, number, number, number] = [0.22, 1, 0.36, 1];
  const collapseEase: [number, number, number, number] = [0.4, 0, 0.2, 1];

  return (
    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.section
          key="zine-executive-summary-height-envelope"
          id={drawerId}
          data-testid="zine-executive-summary-drawer"
          aria-label="Zine Executive Summary"
          initial={prefersReducedMotion ? { height: 'auto', opacity: 1 } : { height: 0, opacity: 0 }}
          animate={{
            height: 'auto',
            opacity: 1,
            transition: prefersReducedMotion
              ? { duration: 0 }
              : {
                  height: { duration: 0.38, ease: expandEase },
                  opacity: { duration: 0.22, ease: 'easeOut' },
                },
          }}
          exit={
            prefersReducedMotion
              ? { opacity: 0, transition: { duration: 0 } }
              : {
                  height: 0,
                  opacity: 0,
                  transition: {
                    height: { duration: 0.3, ease: collapseEase },
                    opacity: { duration: 0.18, ease: 'easeIn' },
                  },
                }
          }
          style={{ willChange: prefersReducedMotion ? undefined : 'height, opacity' }}
          className={`overflow-hidden origin-top ${isReader ? '' : 'rounded-b-2xl'}`}
        >
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: -10 }}
            animate={{
              opacity: 1,
              y: 0,
              transition: prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.28, delay: 0.04, ease: expandEase },
            }}
            exit={
              prefersReducedMotion
                ? { opacity: 0, transition: { duration: 0 } }
                : {
                    opacity: 0,
                    y: -8,
                    transition: { duration: 0.18, ease: collapseEase },
                  }
            }
            className={`border-t ${
              isReader
                ? 'border-neutral-200 bg-white text-[#141413]'
                : 'border-nous-border/75 bg-[#FCFBF9] dark:bg-[#141312] text-nous-text rounded-b-2xl'
            }`}
          >
            <div
              className={`${
                isReader ? 'max-w-[1400px] mx-auto py-5' : 'px-4 sm:px-6 py-5'
              } max-h-[70vh] overflow-y-auto space-y-5`}
            >
            {/* Top Hairline Meta Strip */}
            <div
              className={`flex flex-wrap items-center justify-between gap-2 pb-3 border-b ${
                isReader ? 'border-neutral-200' : 'border-nous-border/60'
              }`}
            >
              <div className="flex flex-wrap items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.2em]">
                <span className={`inline-flex items-center gap-1.5 font-semibold ${isReader ? 'text-[#8B1E24]' : 'text-[#8B1E24] dark:text-[#E89494]'}`}>
                  <FortuneFishSeal size={12} />
                  <span>Oracle Provenance · Edition Reading</span>
                </span>
                <span aria-hidden="true" className="opacity-35">
                  ·
                </span>
                <span className={`tabular-nums ${isReader ? 'text-neutral-500' : 'text-nous-subtle'}`}>
                  NO.{summary.issueNumeral} · {summary.metrics.plateCount}{' '}
                  {summary.metrics.plateCount === 1 ? 'Plate' : 'Plates'} ·{' '}
                  {summary.metrics.wordCount.toLocaleString()} words · ~
                  {summary.metrics.estimatedReadMinutes} min
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="zine-executive-summary-copy-btn"
                  onClick={() => void handleCopyBrief()}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                    isReader
                      ? 'border-neutral-200 text-neutral-700 hover:border-[#141413] hover:text-[#141413]'
                      : 'border-nous-border text-nous-subtle hover:border-nous-text hover:text-nous-text'
                  }`}
                >
                  {copied ? <Check size={11} className="text-[#0D7A53]" /> : <Copy size={11} />}
                  <span>{copied ? 'Copied brief' : 'Copy brief'}</span>
                </button>
                <button
                  type="button"
                  data-testid="zine-executive-summary-close-btn"
                  onClick={onClose}
                  aria-label="Collapse executive summary"
                  className={`inline-flex items-center justify-center h-7 w-7 rounded-lg border transition-colors cursor-pointer ${
                    isReader
                      ? 'border-neutral-200 text-neutral-600 hover:border-[#141413] hover:text-[#141413]'
                      : 'border-nous-border text-nous-subtle hover:border-nous-text hover:text-nous-text'
                  }`}
                >
                  <X size={13} />
                </button>
              </div>
            </div>

            {/* Bridged Continuum Lineage (when forked/bridged from prior edition) */}
            {summary.continuumBridge && (
              <BridgedVersionBadge
                lineage={summary.continuumBridge}
                variant={isReader ? 'reader' : 'workspace'}
              />
            )}

            {/* Two-Column Editorial Brief Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7">
              {/* Left Column: Core Thesis, Key Signals & Closing Question */}
              <div className="lg:col-span-7 space-y-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <h3 className="font-serif text-xl sm:text-2xl font-normal leading-snug">
                      {summary.title}
                    </h3>
                    <span
                      className={`font-mono text-[9.5px] uppercase tracking-[0.16em] ${
                        isReader ? 'text-neutral-500' : 'text-nous-subtle'
                      }`}
                    >
                      {summary.registerLine}
                    </span>
                  </div>
                  <OracleSelfWritingText
                    as="p"
                    data-testid="zine-executive-summary-thesis"
                    revealKey={`summary-${zine.id}-${isOpen ? 'open' : 'closed'}`}
                    immediate
                    text={summary.coreThesis}
                    baseWordDelayMs={26}
                    maxDurationMs={1600}
                    initialDelayMs={110}
                    className={`font-serif text-[15px] sm:text-[15.5px] leading-[1.68] ${
                      isReader ? 'text-neutral-800' : 'text-nous-text/90'
                    }`}
                  />
                </div>

                {summary.keyTakeaways.length > 0 && (
                  <div className="space-y-2">
                    <span
                      className={`block font-mono text-[9px] uppercase tracking-[0.2em] ${
                        isReader ? 'text-neutral-500' : 'text-nous-subtle'
                      }`}
                    >
                      Key Movements
                    </span>
                    <ul className="space-y-1.5">
                      {summary.keyTakeaways.map((point, idx) => (
                        <li
                          key={`takeaway-${idx}`}
                          className="flex items-start gap-2.5 text-[12.5px] leading-relaxed"
                        >
                          <span className="font-mono text-[9.5px] text-[#0D7A53] dark:text-emerald-300 mt-0.5 tabular-nums shrink-0">
                            0{idx + 1}
                          </span>
                          <span className={isReader ? 'text-neutral-700' : 'text-nous-text/85'}>
                            {point}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {summary.closingProvocation && (
                  <div
                    className={`border-l-2 pl-3.5 py-0.5 ${
                      isReader ? 'border-[#141413]/30' : 'border-[#5C3A52]/50'
                    }`}
                  >
                    <span
                      className={`block font-mono text-[9px] uppercase tracking-[0.2em] mb-0.5 ${
                        isReader ? 'text-neutral-500' : 'text-nous-subtle'
                      }`}
                    >
                      Closing Provocation
                    </span>
                    <p
                      className={`font-serif italic text-[14px] leading-relaxed ${
                        isReader ? 'text-neutral-700' : 'text-nous-subtle'
                      }`}
                    >
                      {summary.closingProvocation}
                    </p>
                  </div>
                )}

                {summary.motifsAndTags.length > 0 && (
                  <p
                    className={`font-mono text-[9.5px] uppercase tracking-[0.16em] pt-1 ${
                      isReader ? 'text-neutral-500' : 'text-nous-subtle'
                    }`}
                  >
                    {summary.motifsAndTags.join('  ·  ')}
                  </p>
                )}
              </div>

              {/* Right Column: Construct Architecture / Act-by-Act Outline */}
              <div
                className={`lg:col-span-5 lg:border-l lg:pl-6 space-y-3 ${
                  isReader ? 'lg:border-neutral-200' : 'lg:border-nous-border/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-mono text-[9px] uppercase tracking-[0.2em] ${
                      isReader ? 'text-neutral-500' : 'text-nous-subtle'
                    }`}
                  >
                    Construct Architecture
                  </span>
                  <span
                    className={`font-mono text-[9px] uppercase tracking-[0.14em] tabular-nums ${
                      isReader ? 'text-neutral-400' : 'text-nous-subtle/80'
                    }`}
                  >
                    {[
                      summary.metrics.hasSemioticPlate ? 'Semiotics' : null,
                      summary.metrics.hasCelestialPlate ? 'Fortune Reading' : null,
                      summary.metrics.hasAudioScore ? 'Audio' : null,
                      summary.metrics.referenceCount > 0
                        ? `${summary.metrics.referenceCount} refs`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Text & Plates'}
                  </span>
                </div>

                {summary.actOutline.length > 0 ? (
                  <div className="space-y-2">
                    {summary.actOutline.map((act) => {
                      const contentNode = (
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-baseline gap-2">
                              <span className="font-mono text-[9.5px] text-[#0D7A53] dark:text-emerald-300 tabular-nums shrink-0">
                                {act.actNumber}
                              </span>
                              <span className="font-serif text-[14px] font-medium truncate">
                                {act.headline}
                              </span>
                            </div>
                            <p
                              className={`text-[11.5px] leading-snug line-clamp-2 ${
                                isReader ? 'text-neutral-600' : 'text-nous-subtle'
                              }`}
                            >
                              {act.brief}
                            </p>
                          </div>
                          {onJumpToAct && (
                            <ArrowUpRight
                              size={12}
                              className={`shrink-0 mt-1 opacity-60 group-hover:opacity-100 ${
                                isReader ? 'text-[#141413]' : 'text-nous-text'
                              }`}
                            />
                          )}
                        </div>
                      );

                      if (onJumpToAct) {
                        return (
                          <button
                            key={`act-outline-${act.index}`}
                            type="button"
                            data-testid={`zine-summary-jump-act-${act.index}`}
                            onClick={() => {
                              onJumpToAct(act.index);
                              onClose();
                            }}
                            className={`group w-full text-left rounded-xl border px-3 py-2.5 transition-colors cursor-pointer ${
                              isReader
                                ? 'border-neutral-200/90 hover:border-[#141413] hover:bg-neutral-50'
                                : 'border-nous-border/70 bg-nous-surface/70 hover:border-[#0D7A53]'
                            }`}
                          >
                            {contentNode}
                          </button>
                        );
                      }

                      return (
                        <div
                          key={`act-outline-${act.index}`}
                          className={`rounded-xl border px-3 py-2.5 ${
                            isReader
                              ? 'border-neutral-200/90 bg-neutral-50/50'
                              : 'border-nous-border/70 bg-nous-surface/60'
                          }`}
                        >
                          {contentNode}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p
                    className={`text-xs leading-relaxed ${
                      isReader ? 'text-neutral-500' : 'text-nous-subtle'
                    }`}
                  >
                    Single-spread monograph construct.
                  </p>
                )}
              </div>
            </div>
          </div>
          </motion.div>
        </motion.section>
      )}
    </AnimatePresence>
  );
};
