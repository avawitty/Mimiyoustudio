import React from 'react';
import { ReferenceBinding } from '../types';
import { User, Sparkles, X, Sliders, Tag, Plus } from 'lucide-react';

interface StudioReferenceTrayProps {
  bindings: ReferenceBinding[];
  onRemoveBinding: (id: string) => void;
  onOpenPicker: () => void;
}

export const StudioReferenceTray: React.FC<StudioReferenceTrayProps> = ({
  bindings,
  onRemoveBinding,
  onOpenPicker,
}) => {
  return (
    <div className="w-full space-y-2 p-3.5 sm:p-4 rounded-2xl border border-nous-border bg-nous-surface shadow-2xs">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#109E6C] animate-pulse" />
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-nous-text">
            STUDIO / ACTIVE REFERENCE CONTEXT
          </span>
          <span className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] font-bold">
            ({bindings.length} BOUND)
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenPicker}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-nous-panel hover:bg-nous-border/50 text-nous-text border border-nous-border font-mono text-[9.5px] font-bold uppercase tracking-wider transition-colors"
        >
          <Plus size={11} className="text-[#109E6C]" />
          <span>+ BIND FROM POCKET</span>
        </button>
      </div>

      {bindings.length === 0 ? (
        <div className="py-3 text-center border border-dashed border-nous-border rounded-xl">
          <p className="font-serif italic text-xs text-nous-subtle">
            No creative references bound yet. Click <span className="font-mono text-[10px] uppercase font-bold text-[#109E6C]">+ BIND FROM POCKET</span> to assign character identities or specimens to this zine issue.
          </p>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2 pt-1">
          {bindings.map((b) => (
            <div
              key={b.id}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-nous-border bg-nous-panel text-nous-text font-sans text-xs shadow-2xs group"
            >
              {b.previewUrl ? (
                <img
                  src={b.previewUrl}
                  alt={b.objectName}
                  className="w-5 h-5 rounded-full object-cover border border-nous-border shrink-0"
                />
              ) : (
                <User size={13} className="text-[#109E6C] shrink-0" />
              )}

              <span className="font-serif italic text-sm font-semibold">
                {b.objectName}
              </span>

              {/* Roles Badge */}
              <div className="flex items-center gap-1 pl-1 border-l border-nous-border/80">
                {b.roles.map((r) => (
                  <span
                    key={r}
                    className="px-1.5 py-0.2 rounded bg-[#E6F7F0] dark:bg-emerald-950/60 text-[#0D7A53] dark:text-emerald-300 font-mono text-[8.5px] uppercase font-bold tracking-wider"
                  >
                    {r}
                  </span>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onRemoveBinding(b.id)}
                aria-label={`Remove reference binding for ${b.objectName}`}
                className="p-0.5 rounded-full text-nous-subtle hover:text-red-600 hover:bg-black/5 transition-colors ml-1"
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
