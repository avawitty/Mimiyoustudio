import React from 'react';
import { X } from 'lucide-react';
import { MimiWordmark } from './MimiWordmark';

export const CuratorNote: React.FC<{ isOpen: boolean; onClose: () => void }> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="curator-note-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/50 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-2xl bg-nous-base text-nous-text border border-nous-border p-8 md:p-12 space-y-8 max-h-[85vh] overflow-y-auto">
        <div className="flex justify-between items-start border-b border-nous-border pb-6">
          <div className="flex items-center gap-4">
            <MimiWordmark height={36} className="text-nous-text shrink-0" />
            <div className="space-y-1">
              <p className="font-sans text-xs uppercase tracking-widest text-nous-subtle">
                Exhibition Catalogue · Orientation
              </p>
              <h2 id="curator-note-title" className="font-serif text-3xl md:text-4xl italic">
                Curator’s Note
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Curator's Note"
            className="p-2 text-nous-subtle hover:text-nous-text transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          <div className="space-y-6">
            <section className="space-y-2">
              <h3 className="font-sans text-xs uppercase tracking-widest font-semibold text-nous-text">
                01. Issue Curation
              </h3>
              <p className="font-serif text-lg leading-relaxed text-nous-subtle">
                The primary editorial workflow. Transmute raw journal entries, voice memos, photos,
                or video clips into a multi-page museum zine with tombstone metadata and chromatic
                analysis.
              </p>
            </section>

            <section className="space-y-2">
              <h3 className="font-sans text-xs uppercase tracking-widest font-semibold text-nous-text">
                02. Aesthetic Frequencies
              </h3>
              <p className="font-serif text-lg leading-relaxed text-nous-subtle">
                Tone filters (Chic, Academic, Romantic, Cryptic, Corporate, Unhinged) govern the
                issue’s prose cadence, aspect ratio, and visual composition.
              </p>
            </section>
          </div>

          <div className="space-y-6">
            <section className="space-y-2">
              <h3 className="font-sans text-xs uppercase tracking-widest font-semibold text-nous-text">
                03. Multimodal & Live Salon
              </h3>
              <p className="font-serif text-lg leading-relaxed text-nous-subtle">
                Generate studio plates across 8 aspect ratios and 1K–4K resolution, animate frames
                into cinema via Omni Flash, compose Lyria soundtracks, or converse with Mimi in the
                Salon.
              </p>
            </section>

            <section className="space-y-2">
              <h3 className="font-sans text-xs uppercase tracking-widest font-semibold text-nous-text">
                04. Cloud Archive & Ghost Mode
              </h3>
              <p className="font-serif text-lg leading-relaxed text-nous-subtle">
                Operate locally in Ghost Mode or sign in with Google in the Identity Vault to
                synchronize your issues, echoes, and Pocket fragments to Firestore.
              </p>
            </section>
          </div>
        </div>

        <div className="pt-6 border-t border-nous-border flex justify-between items-center">
          <p className="font-serif italic text-nous-subtle text-lg">
            “Restraint is a structural requirement.”
          </p>
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-nous-text text-nous-base font-sans text-xs uppercase tracking-widest font-medium hover:opacity-90 transition-opacity"
          >
            Return to Studio
          </button>
        </div>
      </div>
    </div>
  );
};
