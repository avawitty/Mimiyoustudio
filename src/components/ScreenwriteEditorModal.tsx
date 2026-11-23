import React, { useState, useEffect } from 'react';
import { ScreenwritePlate } from '../types';
import { X, Save, Plus, Trash2 } from 'lucide-react';

interface ScreenwriteEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  plate: ScreenwritePlate;
  zineTitle: string;
  onSavePlate: (updatedPlate: ScreenwritePlate, note: string) => void;
}

export const ScreenwriteEditorModal: React.FC<ScreenwriteEditorModalProps> = ({
  isOpen,
  onClose,
  plate,
  zineTitle,
  onSavePlate,
}) => {
  const [sceneHeading, setSceneHeading] = useState(plate.sceneHeading || '');
  const [setting, setSetting] = useState(plate.setting || '');
  const [action, setAction] = useState(plate.action || '');
  const [sensoryAtmosphere, setSensoryAtmosphere] = useState(
    plate.sensoryAtmosphere || ''
  );
  const [dialogue, setDialogue] = useState(plate.dialogue || []);
  const [revisionNote, setRevisionNote] = useState('Screenwrite revision');

  useEffect(() => {
    if (isOpen) {
      setSceneHeading(plate.sceneHeading || '');
      setSetting(plate.setting || '');
      setAction(plate.action || '');
      setSensoryAtmosphere(plate.sensoryAtmosphere || '');
      setDialogue(Array.isArray(plate.dialogue) ? plate.dialogue.map((d) => ({ ...d })) : []);
      setRevisionNote('Screenwrite revision');
    }
  }, [isOpen, plate]);

  if (!isOpen) return null;

  const handleDialogueChange = (
    idx: number,
    field: 'character' | 'parenthetical' | 'line',
    val: string
  ) => {
    setDialogue((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: val } : item))
    );
  };

  const handleAddDialogue = () => {
    setDialogue((prev) => [
      ...prev,
      { character: 'MIMI_001', parenthetical: '', line: '' },
    ]);
  };

  const handleRemoveDialogue = (idx: number) => {
    setDialogue((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = () => {
    const cleanedDialogue = dialogue
      .map((d) => ({
        character: d.character.trim() || 'VOICE',
        parenthetical: d.parenthetical?.trim() || undefined,
        line: d.line.trim(),
      }))
      .filter((d) => d.line.length > 0);

    onSavePlate(
      {
        ...plate,
        sceneHeading: sceneHeading.trim() || plate.sceneHeading,
        setting: setting.trim(),
        action: action.trim(),
        sensoryAtmosphere: sensoryAtmosphere.trim(),
        dialogue: cleanedDialogue,
      },
      revisionNote.trim() || 'Screenwrite revision'
    );
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Edit Screenwrite Plate"
      data-testid="screenwrite-editor-modal"
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-nous-border bg-[#FAF8F5] dark:bg-[#141413] text-nous-text shadow-2xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-nous-border pb-4">
          <div>
            <span className="block font-mono text-[10px] uppercase tracking-[0.26em] text-[#0D7A53] font-bold">
              PLATE 02 // SCREENWRITE EDITOR
            </span>
            <h3 className="font-serif italic text-2xl text-nous-text mt-1">
              {zineTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Screenwrite editor"
            className="p-2 rounded-full border border-nous-border hover:border-nous-text transition-colors"
          >
            <X size={15} />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle mb-1">
              Scene Heading
            </label>
            <input
              type="text"
              value={sceneHeading}
              onChange={(e) => setSceneHeading(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-nous-border bg-white dark:bg-white/5 text-sm font-mono"
            />
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle mb-1">
              Setting & Atmosphere
            </label>
            <textarea
              rows={2}
              value={setting}
              onChange={(e) => setSetting(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-nous-border bg-white dark:bg-white/5 text-sm font-sans"
            />
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle mb-1">
              Stage Action & Blocking
            </label>
            <textarea
              rows={3}
              value={action}
              onChange={(e) => setAction(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-nous-border bg-white dark:bg-white/5 text-sm font-serif"
            />
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle mb-1">
              Sensory / Acoustic Cue
            </label>
            <input
              type="text"
              value={sensoryAtmosphere}
              onChange={(e) => setSensoryAtmosphere(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-nous-border bg-white dark:bg-white/5 text-sm font-mono"
            />
          </div>

          <div className="space-y-2.5 pt-2 border-t border-nous-border/70">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle">
                Dialogue Lines
              </span>
              <button
                type="button"
                onClick={handleAddDialogue}
                className="px-2.5 py-1 rounded-full border border-nous-border text-[10px] font-mono uppercase tracking-wider flex items-center gap-1 hover:border-nous-text"
              >
                <Plus size={11} />
                <span>Add Line</span>
              </button>
            </div>
            {dialogue.map((item, idx) => (
              <div
                key={idx}
                className="p-3 rounded-2xl border border-nous-border bg-white/70 dark:bg-white/[0.03] space-y-2"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="CHARACTER"
                    value={item.character}
                    onChange={(e) =>
                      handleDialogueChange(idx, 'character', e.target.value)
                    }
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-nous-border bg-transparent text-xs font-mono uppercase"
                  />
                  <input
                    type="text"
                    placeholder="Parenthetical (optional)"
                    value={item.parenthetical || ''}
                    onChange={(e) =>
                      handleDialogueChange(idx, 'parenthetical', e.target.value)
                    }
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-nous-border bg-transparent text-xs italic"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveDialogue(idx)}
                    aria-label={`Remove dialogue line ${idx + 1}`}
                    className="p-1.5 rounded-lg text-nous-subtle hover:text-red-500"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
                <textarea
                  rows={2}
                  placeholder="Spoken line..."
                  value={item.line}
                  onChange={(e) =>
                    handleDialogueChange(idx, 'line', e.target.value)
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-nous-border bg-transparent text-sm font-serif"
                />
              </div>
            ))}
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle mb-1">
              Checkpoint Note
            </label>
            <input
              type="text"
              value={revisionNote}
              onChange={(e) => setRevisionNote(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-nous-border bg-white dark:bg-white/5 text-xs font-mono"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-nous-border">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full border border-nous-border font-mono text-[10px] uppercase tracking-[0.18em] hover:border-nous-text"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-5 py-2 rounded-full bg-nous-text text-nous-base font-mono text-[10px] uppercase tracking-[0.18em] flex items-center gap-1.5 hover:opacity-90"
          >
            <Save size={12} />
            <span>Save Screenwrite</span>
          </button>
        </div>
      </div>
    </div>
  );
};
