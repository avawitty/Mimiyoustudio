import React, { useEffect, useState } from 'react';
import {
  CanonicalDestinationInput,
  DESTINATION_REGISTRY_EVENT,
  DestinationKind,
  DestinationRelationRecord,
  DestinationState,
  getDestinationGlyph,
  getDestinationRecords,
  getDestinationState,
  getOpenDeskDestinationRecords,
  getPocketDestinationRecords,
  hydrateDestinationRegistryFromCloud,
  toggleDestinationRecord,
} from '../utils/destinationRegistry';

export const DestinationGlyph: React.FC<{
  kind: DestinationKind;
  active?: boolean;
  className?: string;
}> = ({ kind, active = false, className = '' }) => (
  <span
    aria-hidden="true"
    className={`unicode-glyph inline-block select-none ${className}`}
  >
    {getDestinationGlyph(kind, active)}
  </span>
);

/**
 * Live hook tracking Pocket (♡/♥) and Open Desk (♧/♣) state for a single canonical object.
 */
export function useDestinationState(
  uid: string,
  canonicalObjectId: string,
  sourceChamber?: CanonicalDestinationInput['sourceChamber']
): DestinationState {
  const safeUid = uid || 'ghost_user';
  const [state, setState] = useState<DestinationState>(() =>
    getDestinationState(safeUid, canonicalObjectId, sourceChamber)
  );

  useEffect(() => {
    setState(getDestinationState(safeUid, canonicalObjectId, sourceChamber));
  }, [safeUid, canonicalObjectId, sourceChamber]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleSync = (event: Event) => {
      const detail = (event as CustomEvent<{ uid?: string }>).detail;
      if (detail?.uid && detail.uid !== safeUid) return;
      setState(getDestinationState(safeUid, canonicalObjectId, sourceChamber));
    };
    window.addEventListener(DESTINATION_REGISTRY_EVENT, handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener(DESTINATION_REGISTRY_EVENT, handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, [safeUid, canonicalObjectId, sourceChamber]);

  return state;
}

/**
 * Live hook tracking the user's full Pocket (♥) and Open Desk (♣) collections across chambers.
 */
export function useDestinationRegistry(uid: string): {
  allRecords: DestinationRelationRecord[];
  pocketRecords: DestinationRelationRecord[];
  openDeskRecords: DestinationRelationRecord[];
} {
  const safeUid = uid || 'ghost_user';
  const [tick, setTick] = useState(0);

  useEffect(() => {
    void hydrateDestinationRegistryFromCloud(safeUid);
  }, [safeUid]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleSync = (event: Event) => {
      const detail = (event as CustomEvent<{ uid?: string }>).detail;
      if (detail?.uid && detail.uid !== safeUid) return;
      setTick((t) => t + 1);
    };
    window.addEventListener(DESTINATION_REGISTRY_EVENT, handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener(DESTINATION_REGISTRY_EVENT, handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, [safeUid]);

  void tick;
  return {
    allRecords: getDestinationRecords(safeUid),
    pocketRecords: getPocketDestinationRecords(safeUid),
    openDeskRecords: getOpenDeskDestinationRecords(safeUid),
  };
}

export interface DestinationControlsProps
  extends Partial<CanonicalDestinationInput> {
  uid?: string;
  item?: CanonicalDestinationInput;
  /** Alias for excerpt when passing flat props */
  summary?: string;
  /**
   * - `overlay`: Restrained corner overlay native to artwork, plates, and covers.
   *   Always accessible on mobile without hover; deepens on hover/focus/active on desktop.
   * - `inline`: Quiet editorial controls for reference cards, drawers, and headers.
   */
  variant?: 'overlay' | 'inline';
  /** Corner placement when variant === 'overlay' */
  position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
  /** Show text labels beside ♡ / ♧ (only applies to inline variant) */
  showLabels?: boolean;
  /** Compact size for dense metadata strips */
  size?: 'sm' | 'md';
  /** Show only one destination if desired (defaults to both ♡ and ♧) */
  only?: DestinationKind;
  /** Optional dark-surface tone for dark cards / overlays */
  surfaceTone?: 'auto' | 'dark';
  className?: string;
  onChange?: (destination: DestinationKind, record: DestinationRelationRecord) => void;
  onStateChange?: (state: DestinationState) => void;
}

export const DestinationControls: React.FC<DestinationControlsProps> = ({
  uid,
  item: itemProp,
  canonicalObjectId,
  sourceType,
  sourceChamber,
  title,
  subtitle,
  excerpt,
  summary,
  imageUrl,
  editionId,
  editionTitle,
  plateNumber,
  plateHeadline,
  sourceVersion,
  tags,
  visibility,
  publicationAuthorized,
  pocketItemType,
  metadata,
  variant = 'overlay',
  position = 'top-right',
  showLabels = false,
  size = 'md',
  only,
  surfaceTone = 'auto',
  className = '',
  onChange,
  onStateChange,
}) => {
  const safeUid = uid || 'ghost_user';
  const item: CanonicalDestinationInput = itemProp || {
    canonicalObjectId: canonicalObjectId || 'unknown_object',
    sourceType: sourceType || 'pocket_item',
    sourceChamber: sourceChamber || 'studio',
    title: title || 'Untitled Reference',
    subtitle,
    excerpt: excerpt ?? summary,
    imageUrl,
    editionId,
    editionTitle,
    plateNumber,
    plateHeadline,
    sourceVersion,
    tags,
    visibility,
    publicationAuthorized,
    pocketItemType,
    metadata,
  };
  const state = useDestinationState(safeUid, item.canonicalObjectId, item.sourceChamber);

  const handleToggle = (e: React.MouseEvent, destination: DestinationKind) => {
    e.preventDefault();
    e.stopPropagation();
    const updated = toggleDestinationRecord(safeUid, item, destination);
    onChange?.(destination, updated);
    onStateChange?.({
      inPocket: updated.inPocket,
      inOpenDesk: updated.inOpenDesk,
      record: updated,
    });
  };

  const hasAnyActive = state.inPocket || state.inOpenDesk;

  if (variant === 'overlay') {
    const positionClass = {
      'top-right': 'top-2.5 right-2.5',
      'top-left': 'top-2.5 left-2.5',
      'bottom-right': 'bottom-2.5 right-2.5',
      'bottom-left': 'bottom-2.5 left-2.5',
    }[position];

    const btnSize =
      size === 'sm'
        ? 'min-w-[34px] min-h-[34px] text-[15px]'
        : 'min-w-[38px] min-h-[38px] text-[17px]';

    return (
      <div
        data-testid="destination-controls-overlay"
        data-canonical-id={item.canonicalObjectId}
        onClick={(e) => e.stopPropagation()}
        className={`absolute ${positionClass} z-20 inline-flex items-center gap-1 p-0.5 rounded-xl bg-black/55 backdrop-blur-sm border border-white/15 shadow-sm transition-opacity duration-200 ${
          hasAnyActive
            ? 'opacity-100'
            : 'opacity-95 sm:opacity-65 sm:group-hover:opacity-100 sm:focus-within:opacity-100'
        } ${className}`}
      >
        {(!only || only === 'pocket') && (
          <button
            type="button"
            data-testid="destination-pocket-toggle"
            aria-pressed={state.inPocket}
            aria-label={
              state.inPocket
                ? `Saved to Pocket — remove ${item.title} from Pocket`
                : `Save ${item.title} to Pocket`
            }
            title={state.inPocket ? 'Pocket (saved) — tap to remove' : 'Pocket — save for future reference'}
            onClick={(e) => handleToggle(e, 'pocket')}
            className={`${btnSize} rounded-lg flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${
              state.inPocket
                ? 'bg-white/95 text-[#141413]'
                : 'text-white/85 hover:text-white hover:bg-white/12'
            }`}
          >
            <DestinationGlyph kind="pocket" active={state.inPocket} />
          </button>
        )}

        {(!only || only === 'open_desk') && (
          <button
            type="button"
            data-testid="destination-open-desk-toggle"
            aria-pressed={state.inOpenDesk}
            aria-label={
              state.inOpenDesk
                ? `Active on Open Desk — remove ${item.title} from Open Desk`
                : `Send ${item.title} to Open Desk`
            }
            title={
              state.inOpenDesk
                ? 'Open Desk (active) — tap to remove'
                : 'Open Desk — activate for Studio work'
            }
            onClick={(e) => handleToggle(e, 'open_desk')}
            className={`${btnSize} rounded-lg flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${
              state.inOpenDesk
                ? 'bg-[#109E6C] text-white'
                : 'text-white/85 hover:text-white hover:bg-white/12'
            }`}
          >
            <DestinationGlyph kind="open_desk" active={state.inOpenDesk} />
          </button>
        )}
      </div>
    );
  }

  // Inline variant — restrained monochrome gallery buttons
  const isDarkSurface = surfaceTone === 'dark';
  const btnPadding = showLabels
    ? size === 'sm'
      ? 'min-h-[34px] px-2.5 py-1 gap-1.5'
      : 'min-h-[40px] px-3 py-1.5 gap-1.5'
    : size === 'sm'
    ? 'min-w-[34px] min-h-[34px] px-1.5'
    : 'min-w-[40px] min-h-[40px] px-2';

  const glyphSize = size === 'sm' ? 'text-[15px]' : 'text-[17px]';

  const pocketClasses = state.inPocket
    ? isDarkSurface
      ? 'border-white/50 bg-white text-[#141413]'
      : 'border-nous-text bg-nous-text text-nous-base'
    : isDarkSurface
    ? 'border-white/15 bg-white/5 text-zinc-200 hover:border-white/40 hover:text-white'
    : 'border-nous-border bg-nous-base/80 text-nous-subtle hover:border-nous-text hover:text-nous-text';

  const deskClasses = state.inOpenDesk
    ? 'border-[#109E6C] bg-[#109E6C]/15 text-[#0D7A53] dark:text-emerald-300'
    : isDarkSurface
    ? 'border-white/15 bg-white/5 text-zinc-200 hover:border-emerald-400/60 hover:text-white'
    : 'border-nous-border bg-nous-base/80 text-nous-subtle hover:border-[#109E6C] hover:text-[#0D7A53] dark:hover:text-emerald-300';

  return (
    <div
      data-testid="destination-controls-inline"
      data-canonical-id={item.canonicalObjectId}
      onClick={(e) => e.stopPropagation()}
      className={`inline-flex items-center gap-1.5 shrink-0 ${className}`}
    >
      {(!only || only === 'pocket') && (
        <button
          type="button"
          data-testid="destination-pocket-toggle"
          aria-pressed={state.inPocket}
          aria-label={
            state.inPocket
              ? `Saved to Pocket — remove ${item.title} from Pocket`
              : `Save ${item.title} to Pocket`
          }
          title={state.inPocket ? 'Pocket (saved) — tap to remove' : 'Pocket — save for future reference'}
          onClick={(e) => handleToggle(e, 'pocket')}
          className={`${btnPadding} rounded-xl border inline-flex items-center justify-center transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C] ${pocketClasses}`}
        >
          <DestinationGlyph kind="pocket" active={state.inPocket} className={glyphSize} />
          {showLabels && (
            <span className="font-mono text-[10px] uppercase tracking-wider">
              Pocket
            </span>
          )}
        </button>
      )}

      {(!only || only === 'open_desk') && (
        <button
          type="button"
          data-testid="destination-open-desk-toggle"
          aria-pressed={state.inOpenDesk}
          aria-label={
            state.inOpenDesk
              ? `Active on Open Desk — remove ${item.title} from Open Desk`
              : `Send ${item.title} to Open Desk`
          }
          title={
            state.inOpenDesk
              ? 'Open Desk (active) — tap to remove'
              : 'Open Desk — activate for Studio work'
          }
          onClick={(e) => handleToggle(e, 'open_desk')}
          className={`${btnPadding} rounded-xl border inline-flex items-center justify-center transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C] ${deskClasses}`}
        >
          <DestinationGlyph kind="open_desk" active={state.inOpenDesk} className={glyphSize} />
          {showLabels && (
            <span className="font-mono text-[10px] uppercase tracking-wider">
              Open Desk
            </span>
          )}
        </button>
      )}
    </div>
  );
};
