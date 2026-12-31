import React, { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, Eye, EyeOff, Lock } from 'lucide-react';
import type { TasteReadingProfile } from '../types';

interface TasteReadingCardProps {
  reading: TasteReadingProfile;
  /**
   * 'plate': Collapsible added plate in a zine (matches Notes & Provenance drawer aesthetic).
   * 'handshake': Compact vertical card inside the Profile Handshake share surface.
   * 'preview': Always-expanded compact card for Tailor & Profile settings previews.
   */
  variant?: 'plate' | 'handshake' | 'preview';
  isReadingMode?: boolean;
  defaultExpanded?: boolean;
  /** Optional avatar & celestial line shown on the 'handshake' variant */
  avatarUrl?: string;
  celestialLine?: string;
  roleLine?: string;
  isSwan?: boolean;
  /** Issue-level visibility toggle (shown only in Studio plate mode) */
  onToggleIncludeInIssue?: (nextIncluded: boolean) => void;
  /** Optional extra footer actions (e.g. Copy Handshake Link / Share buttons) */
  footerSlot?: React.ReactNode;
  className?: string;
}

export const TasteReadingCard: React.FC<TasteReadingCardProps> = ({
  reading,
  variant = 'plate',
  isReadingMode = false,
  defaultExpanded = false,
  avatarUrl,
  celestialLine,
  roleLine,
  isSwan = false,
  onToggleIncludeInIssue,
  footerSlot,
  className = '',
}) => {
  const [expanded, setExpanded] = useState(variant === 'plate' ? defaultExpanded : true);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const handle = (reading.curatorHandle || 'curator').replace(/^@+/, '');
  const displayName = reading.displayName || `@${handle}`;
  const swatches = (reading.houseSwatches || []).slice(0, 4);
  const foundry = reading.foundryPlate || null;
  const promptText = reading.includePromptBlock ? reading.tailorPromptBlock?.trim() || '' : '';
  const isIncluded = reading.includedInPublication !== false;

  const handleCopyPrompt = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!promptText) return;
    try {
      await navigator.clipboard.writeText(promptText);
    } catch {
      // Clipboard fallback silently ignored
    }
    setCopiedPrompt(true);
    window.setTimeout(() => setCopiedPrompt(false), 2000);
  };

  const renderInnerRowContent = (compact = false) => (
    <div className={compact ? 'space-y-3' : 'space-y-4'}>
      {/* Profile on Taste */}
      {reading.tasteSummary && (
        <div className="space-y-1">
          <span className="block font-mono text-[8.5px] uppercase tracking-[0.16em] text-nous-subtle">
            Taste Profile
          </span>
          <p className="font-serif text-[13px] leading-relaxed text-nous-text">
            {reading.tasteSummary}
          </p>
        </div>
      )}

      {/* House Swatches + Foundry Plate side-by-side row on vertical card */}
      <div className={`grid gap-3 ${foundry ? 'grid-cols-1 sm:grid-cols-[1fr_auto]' : 'grid-cols-1'}`}>
        {/* House Swatches */}
        <div className="space-y-2 min-w-0">
          <span className="block font-mono text-[8.5px] uppercase tracking-[0.16em] text-nous-subtle">
            House Swatches · {swatches.length}
          </span>
          <div className={`grid gap-1.5 ${compact ? 'grid-cols-2' : 'grid-cols-2'}`}>
            {swatches.map((swatch, idx) => (
              <div
                key={`${swatch.hex}-${idx}`}
                className="flex items-center gap-2 rounded-lg border border-nous-border/75 bg-white/85 dark:bg-zinc-900/75 px-2 py-1.5 min-w-0"
              >
                <span
                  className="w-3.5 h-3.5 rounded-[3px] border border-black/15 dark:border-white/20 shrink-0"
                  style={{ backgroundColor: swatch.hex }}
                  aria-hidden="true"
                />
                <div className="min-w-0 leading-tight">
                  <span className="block font-mono text-[9.5px] text-nous-text tabular-nums truncate">
                    {swatch.hex}
                  </span>
                  {swatch.label && (
                    <span className="block font-mono text-[8px] text-nous-subtle truncate">
                      {swatch.label}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Foundry Plate specimen */}
        {foundry && (
          <div className="space-y-2 sm:w-[132px] shrink-0">
            <span className="block font-mono text-[8.5px] uppercase tracking-[0.16em] text-nous-subtle">
              Foundry Plate
            </span>
            <div
              className="rounded-lg border border-nous-border/75 overflow-hidden bg-white/85 dark:bg-zinc-900/75"
              title={`${foundry.name} · ${foundry.archetype}`}
            >
              {foundry.previewSvgDataUri ? (
                <div className="aspect-[3/4] w-full bg-[#F7F4EE] overflow-hidden">
                  <img
                    src={foundry.previewSvgDataUri}
                    alt={`${foundry.name} foundry plate`}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div
                  className="aspect-[3/4] w-full p-2.5 flex flex-col justify-between"
                  style={{
                    backgroundColor: foundry.backgroundHex,
                    color: foundry.inkHex,
                  }}
                >
                  <span className="font-mono text-[7px] uppercase tracking-[0.14em] opacity-70 truncate">
                    {foundry.archetype}
                  </span>
                  <span className="font-serif italic text-base leading-tight line-clamp-2">
                    Aa
                  </span>
                  <span
                    className="h-0.5 w-6 rounded-full"
                    style={{ backgroundColor: foundry.accentHex }}
                  />
                </div>
              )}
              <div className="px-2 py-1.5 border-t border-nous-border/60 leading-tight">
                <span className="block font-mono text-[8.5px] text-nous-text truncate">
                  {foundry.name}
                </span>
                <span className="block font-mono text-[7.5px] text-nous-subtle truncate capitalize">
                  {foundry.typographyStyle}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Tailor Prompt Block — strictly opt-in */}
      {promptText ? (
        <div className="pt-2.5 border-t border-nous-border/60 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-nous-subtle">
              Tailor Prompt Block
            </span>
            <button
              type="button"
              onClick={handleCopyPrompt}
              className="inline-flex items-center gap-1 font-mono text-[8.5px] uppercase tracking-[0.1em] text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
            >
              {copiedPrompt ? <Check size={10} className="text-[#109E6C]" /> : <Copy size={10} />}
              <span>{copiedPrompt ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <pre className="whitespace-pre-wrap rounded-lg border border-nous-border/70 bg-white/80 dark:bg-zinc-900/70 px-3 py-2.5 font-sans text-[11px] leading-relaxed text-nous-text max-h-40 overflow-y-auto">
            {promptText}
          </pre>
        </div>
      ) : (
        !isReadingMode &&
        variant !== 'handshake' && (
          <div className="pt-2 border-t border-nous-border/50 flex items-center gap-1.5 text-[10px] text-nous-subtle">
            <Lock size={11} className="shrink-0" />
            <span>Prompt block kept private (opt in under Taste Reading settings to share).</span>
          </div>
        )
      )}

      {/* Metadata footer mirroring Notes & Provenance */}
      <dl className="pt-2.5 border-t border-nous-border/60 grid grid-cols-2 gap-x-4 gap-y-1 text-[9.5px]">
        <div className="flex items-baseline justify-between gap-2">
          <dt className="font-mono uppercase tracking-[0.12em] text-nous-subtle">Curator</dt>
          <dd className="font-mono text-nous-text truncate">@{handle}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="font-mono uppercase tracking-[0.12em] text-nous-subtle">Register</dt>
          <dd className="text-nous-text truncate">{reading.registerLabel || 'Editorial'}</dd>
        </div>
      </dl>
    </div>
  );

  // HANDSHAKE VERTICAL SHARE CARD (Profile tab + IdentityShareModal)
  if (variant === 'handshake') {
    return (
      <div
        data-testid="taste-reading-handshake-card"
        className={`rounded-2xl border border-nous-border/80 bg-[#FAF8F4] dark:bg-stone-900/80 p-5 space-y-4 text-nous-text shadow-xs ${className}`}
      >
        <div className="flex items-center gap-3.5 border-b border-nous-border/60 pb-3.5">
          {avatarUrl && (
            <div className="w-12 h-12 rounded-xl overflow-hidden bg-nous-surface border border-nous-border shrink-0">
              <img
                src={avatarUrl}
                alt={`@${handle} portrait`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          )}
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center gap-1.5">
              <span className="font-serif italic text-lg text-nous-text leading-tight truncate">
                {displayName}
              </span>
              {isSwan && <span aria-label="Swan verified">🦢</span>}
            </div>
            <div className="font-mono text-[10px] text-nous-subtle truncate">
              @{handle}
              {celestialLine ? ` · ${celestialLine}` : ''}
            </div>
            {roleLine && (
              <div className="font-mono text-[9px] uppercase tracking-[0.1em] text-[#0D7A53] dark:text-[#109E6C] truncate">
                {roleLine}
              </div>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
            {swatches.map((s, i) => (
              <span
                key={`${s.hex}-${i}`}
                className="w-2.5 h-2.5 rounded-full border border-black/15 dark:border-white/20"
                style={{ backgroundColor: s.hex }}
              />
            ))}
          </div>
        </div>

        {renderInnerRowContent(true)}

        {footerSlot && (
          <div className="pt-3 border-t border-nous-border/60">{footerSlot}</div>
        )}
      </div>
    );
  }

  // INLINE PREVIEW CARD (TailorChamber & Profile settings)
  if (variant === 'preview') {
    return (
      <div
        data-testid="taste-reading-preview-card"
        className={`rounded-2xl border border-nous-border/80 bg-[#FAF8F4] dark:bg-stone-900/75 p-4 space-y-3 text-nous-text ${className}`}
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-nous-border/60">
          <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] font-semibold text-nous-text">
            Taste Reading · @{handle}
          </span>
          <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
            {swatches.map((s, i) => (
              <span
                key={`${s.hex}-${i}`}
                className="w-2.5 h-2.5 rounded-full border border-black/15 dark:border-white/20"
                style={{ backgroundColor: s.hex }}
              />
            ))}
          </div>
        </div>
        {renderInnerRowContent(true)}
      </div>
    );
  }

  // COLLAPSIBLE ADDED PLATE (Zine Reader & Studio — mirrors Notes & Provenance drawer)
  return (
    <section
      data-testid="taste-reading-plate"
      className={`rounded-2xl border border-nous-border/80 bg-[#FAF8F4] dark:bg-stone-900/75 overflow-hidden text-nous-text ${className}`}
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
          className="flex-1 min-w-0 flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] font-semibold text-nous-text">
                {expanded ? 'Hide Taste Reading' : 'Taste Reading'}
              </span>
              <span className="font-mono text-[9px] text-nous-subtle truncate">
                · {swatches.length} swatches · @{handle}
                {promptText ? ' · prompt shared' : ''}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="flex items-center gap-1" aria-hidden="true">
              {swatches.map((s, i) => (
                <span
                  key={`${s.hex}-${i}`}
                  className="w-2.5 h-2.5 rounded-full border border-black/15 dark:border-white/20"
                  style={{ backgroundColor: s.hex }}
                />
              ))}
            </div>
            {expanded ? (
              <ChevronUp size={14} className="text-nous-subtle group-hover:text-nous-text" />
            ) : (
              <ChevronDown size={14} className="text-nous-subtle group-hover:text-nous-text" />
            )}
          </div>
        </button>

        {!isReadingMode && onToggleIncludeInIssue && (
          <button
            type="button"
            onClick={() => onToggleIncludeInIssue(!isIncluded)}
            className={`px-2.5 py-1 rounded-lg border font-mono text-[8.5px] uppercase tracking-[0.1em] inline-flex items-center gap-1 shrink-0 transition-colors cursor-pointer ${
              isIncluded
                ? 'border-[#109E6C]/45 bg-[#109E6C]/10 text-[#0D7A53] dark:text-[#109E6C]'
                : 'border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text'
            }`}
          >
            {isIncluded ? <Eye size={10} /> : <EyeOff size={10} />}
            <span>{isIncluded ? 'Shown' : 'Hidden'}</span>
          </button>
        )}
      </div>

      {expanded && (
        <div className="px-4 pb-4 pt-3 border-t border-nous-border/60">
          {renderInnerRowContent(false)}
        </div>
      )}
    </section>
  );
};
