import React, { useState, useEffect } from 'react';
import { Anchor, AnchorType } from '../types';
import {
  getLocalAnchors,
  saveLocalAnchor,
  deleteLocalAnchor,
} from '../services/localArchive';
import {
  Anchor as AnchorIcon,
  Check,
  Plus,
  X,
  RefreshCw,
  Trash2,
  Unlink,
} from 'lucide-react';

interface AnchorsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeAnchorIds: string[];
  onToggleAnchor: (id: string) => void;
  onSetActiveAnchorIds?: (ids: string[]) => void;
  onAnchorsUpdated?: (anchors: Anchor[]) => void;
  uid?: string;
}

export const AnchorsDrawer: React.FC<AnchorsDrawerProps> = ({
  isOpen,
  onClose,
  activeAnchorIds,
  onToggleAnchor,
  onSetActiveAnchorIds,
  onAnchorsUpdated,
  uid = 'ghost_user',
}) => {
  const [anchors, setAnchors] = useState<Anchor[]>([]);
  const [newTagLabel, setNewTagLabel] = useState('');
  const [newTagType, setNewTagType] = useState<AnchorType>('mood');
  const [showAddForm, setShowAddForm] = useState(false);

  // In-place replacement state
  const [replacingId, setReplacingId] = useState<string | null>(null);
  const [replaceLabel, setReplaceLabel] = useState('');
  const [replaceType, setReplaceType] = useState<AnchorType>('mood');

  useEffect(() => {
    if (isOpen) {
      const loaded = getLocalAnchors(uid);
      setAnchors(loaded);
    }
  }, [isOpen, uid]);

  if (!isOpen) return null;

  const syncAnchors = (updated: Anchor[]) => {
    setAnchors(updated);
    onAnchorsUpdated?.(updated);
  };

  const handleCreateAnchor = (replaceAllActive: boolean = false) => {
    if (!newTagLabel.trim()) return;
    const now = Date.now();
    const newAnchor: Anchor = {
      id: `anchor_${now}`,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      anchorType: newTagType,
      label: newTagLabel.trim(),
      description: `Studio-defined ${newTagType.replace('_', ' ')} anchor.`,
      linkedZineIds: [],
      linkedAssetIds: [],
      usageCount: 1,
    };
    const updated = saveLocalAnchor(uid, newAnchor);
    syncAnchors(updated);
    if (replaceAllActive && onSetActiveAnchorIds) {
      onSetActiveAnchorIds([newAnchor.id]);
    } else {
      onToggleAnchor(newAnchor.id);
    }
    setNewTagLabel('');
    setShowAddForm(false);
  };

  const handleStartReplace = (anchor: Anchor, e: React.MouseEvent) => {
    e.stopPropagation();
    setReplacingId(anchor.id);
    setReplaceLabel(anchor.label);
    setReplaceType(anchor.anchorType);
  };

  const handleCommitReplace = (anchor: Anchor, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!replaceLabel.trim()) return;
    const replaced: Anchor = {
      ...anchor,
      label: replaceLabel.trim(),
      anchorType: replaceType,
      description: `Replaced ${replaceType.replace('_', ' ')} anchor from Studio.`,
      updatedAt: Date.now(),
    };
    const updated = saveLocalAnchor(uid, replaced);
    syncAnchors(updated);
    if (!activeAnchorIds.includes(anchor.id)) {
      onToggleAnchor(anchor.id);
    }
    setReplacingId(null);
  };

  const handleDeleteAnchor = (anchorId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = deleteLocalAnchor(uid, anchorId);
    syncAnchors(updated);
    if (activeAnchorIds.includes(anchorId)) {
      if (onSetActiveAnchorIds) {
        onSetActiveAnchorIds(activeAnchorIds.filter((id) => id !== anchorId));
      } else {
        onToggleAnchor(anchorId);
      }
    }
  };

  const handleUnbindAll = () => {
    if (onSetActiveAnchorIds) {
      onSetActiveAnchorIds([]);
    } else {
      activeAnchorIds.forEach((id) => onToggleAnchor(id));
    }
  };

  const handleBindAll = () => {
    if (onSetActiveAnchorIds) {
      onSetActiveAnchorIds(anchors.map((a) => a.id));
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="anchors-drawer-title"
      className="fixed inset-0 z-50 flex items-center justify-end bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-lg h-full bg-[#FAF8F5] text-[#141414] shadow-2xl border-l border-black/10 p-6 sm:p-8 flex flex-col justify-between animate-in slide-in-from-right duration-200 overflow-hidden">
        {/* Header */}
        <div className="space-y-4 border-b border-black/10 pb-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#141413] text-white font-mono text-[9px] uppercase tracking-[0.2em] font-semibold">
                <AnchorIcon size={11} className="text-[#109E6C]" />
                <span>THEMATIC ANCHORS</span>
              </span>
              <span
                className={`font-mono text-[9px] uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                  activeAnchorIds.length === 0
                    ? 'bg-amber-50 border-amber-300 text-amber-800 font-bold'
                    : 'bg-[#E6F7F0] border-[#109E6C]/40 text-[#0D7A53] font-bold'
                }`}
              >
                {activeAnchorIds.length === 0
                  ? 'UNBOUNDED (0 ACTIVE)'
                  : `${activeAnchorIds.length} BOUND`}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Anchors Drawer"
              className="w-8 h-8 rounded-full border border-black/10 flex items-center justify-center text-zinc-500 hover:text-black hover:border-black/30 transition-colors"
            >
              <X size={15} />
            </button>
          </div>

          <div>
            <h2 id="anchors-drawer-title" className="font-serif italic text-2xl sm:text-3xl text-[#141413]">
              Studio Anchor Control
            </h2>
            <p className="text-xs font-sans text-zinc-600 pt-0.5">
              Bind, replace, or unbind thematic anchors. Unbind all to let your raw Studio prompt generate completely unbounded.
            </p>
          </div>

          {/* Unbind All / Bind All Quick Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleUnbindAll}
              disabled={activeAnchorIds.length === 0}
              className={`flex-1 py-2 px-3 rounded-xl border font-mono text-[9.5px] uppercase tracking-[0.16em] font-semibold flex items-center justify-center gap-1.5 transition-all ${
                activeAnchorIds.length === 0
                  ? 'bg-zinc-100 border-black/10 text-zinc-400 cursor-default'
                  : 'bg-white border-black/20 text-[#141413] hover:border-black hover:bg-zinc-50 shadow-2xs'
              }`}
            >
              <Unlink size={11} />
              <span>Unbind All (Run Unbounded)</span>
            </button>
            <button
              type="button"
              onClick={handleBindAll}
              disabled={activeAnchorIds.length === anchors.length && anchors.length > 0}
              className="py-2 px-3.5 rounded-xl border border-black/15 bg-white text-zinc-700 hover:text-black hover:border-black/40 font-mono text-[9.5px] uppercase tracking-[0.16em] font-semibold transition-all"
            >
              Bind All ({anchors.length})
            </button>
          </div>

          {/* Quick Add / Replace Toggle */}
          <div>
            {!showAddForm ? (
              <button
                type="button"
                onClick={() => setShowAddForm(true)}
                className="w-full py-2.5 rounded-xl border border-dashed border-black/20 text-zinc-700 hover:border-[#109E6C] hover:text-[#0D7A53] font-sans text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-1.5 transition-all"
              >
                <Plus size={12} />
                <span>Create or Replace With New Anchor</span>
              </button>
            ) : (
              <div className="p-3.5 rounded-2xl bg-white border border-black/15 space-y-3 shadow-xs">
                <input
                  type="text"
                  value={newTagLabel}
                  onChange={(e) => setNewTagLabel(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreateAnchor(false);
                  }}
                  placeholder="e.g. Chrome Brutalism, Wet Asphalt, 16mm Bolex..."
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5] border border-black/10 font-serif italic text-sm text-zinc-900 focus:outline-none focus:border-[#109E6C]"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <select
                    value={newTagType}
                    onChange={(e) => setNewTagType(e.target.value as AnchorType)}
                    aria-label="New anchor category"
                    className="bg-transparent font-mono text-[9px] uppercase tracking-wider text-zinc-600 border border-black/10 rounded-lg px-2 py-1.5"
                  >
                    <option value="material">Material</option>
                    <option value="mood">Mood</option>
                    <option value="cultural_reference">Cultural Ref</option>
                    <option value="visual_motif">Visual Motif</option>
                    <option value="place">Place</option>
                  </select>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowAddForm(false)}
                      className="px-2.5 py-1 rounded-lg text-[9px] font-mono text-zinc-500 hover:text-black"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCreateAnchor(true)}
                      className="px-3 py-1.5 rounded-lg border border-[#109E6C] text-[#0D7A53] hover:bg-[#E6F7F0] text-[9px] font-sans font-semibold uppercase tracking-wider"
                      title="Replace all currently active anchors with this new anchor"
                    >
                      Replace Active
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCreateAnchor(false)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#141413] text-white text-[9px] font-sans font-semibold uppercase tracking-wider"
                    >
                      Add & Bind
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Anchors List */}
        <div className="flex-1 overflow-y-auto py-4 space-y-2.5">
          {anchors.length === 0 ? (
            <div className="p-8 text-center rounded-2xl border border-dashed border-black/15 space-y-2">
              <p className="font-serif italic text-base text-zinc-600">
                No anchors saved. Studio is running completely unbounded.
              </p>
            </div>
          ) : (
            anchors.map((anchor) => {
              const isActive = activeAnchorIds.includes(anchor.id);
              const isReplacing = replacingId === anchor.id;

              if (isReplacing) {
                return (
                  <div
                    key={anchor.id}
                    onClick={(e) => e.stopPropagation()}
                    className="p-4 rounded-2xl border-2 border-[#109E6C] bg-white space-y-3 shadow-md"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[8.5px] uppercase tracking-[0.2em] text-[#0D7A53] font-bold">
                        REPLACE ANCHOR IN-PLACE
                      </span>
                      <button
                        type="button"
                        onClick={() => setReplacingId(null)}
                        className="text-zinc-400 hover:text-black"
                      >
                        <X size={13} />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={replaceLabel}
                      onChange={(e) => setReplaceLabel(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleCommitReplace(anchor, e as any);
                      }}
                      autoFocus
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5] border border-black/15 font-serif italic text-base text-zinc-900 focus:outline-none focus:border-[#109E6C]"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <select
                        value={replaceType}
                        onChange={(e) => setReplaceType(e.target.value as AnchorType)}
                        aria-label="Replacement anchor category"
                        className="bg-transparent font-mono text-[9px] uppercase tracking-wider text-zinc-700 border border-black/15 rounded-lg px-2.5 py-1.5"
                      >
                        <option value="material">Material</option>
                        <option value="mood">Mood</option>
                        <option value="cultural_reference">Cultural Ref</option>
                        <option value="visual_motif">Visual Motif</option>
                        <option value="place">Place</option>
                      </select>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setReplacingId(null)}
                          className="px-3 py-1 rounded-lg text-[9px] font-mono text-zinc-500 hover:text-black"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleCommitReplace(anchor, e)}
                          className="px-4 py-1.5 rounded-lg bg-[#109E6C] text-white text-[9px] font-sans font-bold uppercase tracking-wider"
                        >
                          Save Replacement
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={anchor.id}
                  onClick={() => onToggleAnchor(anchor.id)}
                  className={`p-4 rounded-2xl border cursor-pointer transition-all flex items-center justify-between gap-3 group ${
                    isActive
                      ? 'bg-[#E6F7F0] border-[#109E6C] shadow-xs'
                      : 'bg-white border-black/10 hover:border-black/30 opacity-80 hover:opacity-100'
                  }`}
                >
                  <div className="space-y-0.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-[#E6F7F0] border border-[#109E6C]/35 font-mono text-[8.5px] font-bold text-[#0D7A53]">
                        {anchor.starTag || `*${anchor.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                      </span>
                      <span className="font-mono text-[8px] uppercase tracking-[0.24em] text-[#0D7A53] font-semibold">
                        {anchor.anchorType.replace('_', ' ').toUpperCase()}
                      </span>
                      {anchor.ledger && (
                        <span className="font-mono text-[7.5px] uppercase tracking-wider text-zinc-500">
                          · {anchor.ledger.ledgerId}
                        </span>
                      )}
                      <span className="font-mono text-[8px] uppercase tracking-wider text-zinc-400">
                        · {isActive ? 'BOUND' : 'UNBOUND'}
                      </span>
                    </div>
                    <h4 className="font-serif italic text-base text-zinc-900 leading-snug truncate">
                      {anchor.label}
                    </h4>
                    <p className="text-[10px] font-sans text-zinc-500 line-clamp-1">
                      {anchor.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => handleStartReplace(anchor, e)}
                      title={`Replace "${anchor.label}"`}
                      aria-label={`Replace ${anchor.label}`}
                      className="p-1.5 rounded-lg border border-black/10 bg-white/80 text-zinc-600 hover:text-[#0D7A53] hover:border-[#109E6C] transition-colors text-[9px] font-mono uppercase tracking-wider flex items-center gap-1"
                    >
                      <RefreshCw size={10} />
                      <span className="hidden sm:inline">Replace</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteAnchor(anchor.id, e)}
                      title={`Delete "${anchor.label}"`}
                      aria-label={`Delete ${anchor.label}`}
                      className="p-1.5 rounded-lg border border-black/10 bg-white/80 text-zinc-400 hover:text-red-600 hover:border-red-300 transition-colors"
                    >
                      <Trash2 size={11} />
                    </button>
                    <div
                      className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ml-1 ${
                        isActive
                          ? 'bg-[#109E6C] border-[#109E6C] text-white'
                          : 'border-black/20 text-transparent'
                      }`}
                    >
                      <Check size={11} />
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-black/10 flex items-center justify-between">
          <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-600">
            {activeAnchorIds.length === 0
              ? 'Unbounded mode — 0 anchors constraining Scribe'
              : `${activeAnchorIds.length} anchor${activeAnchorIds.length === 1 ? '' : 's'} bound for Scribe`}
          </span>

          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 rounded-full bg-[#141413] text-white font-sans text-[10px] font-semibold uppercase tracking-[0.18em]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
