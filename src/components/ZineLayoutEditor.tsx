import React, { useState, useEffect, useRef } from 'react';
import { ZinePage, EditorElement, EditorElementStyle, ToneTag } from '../types';
import {
  Type,
  Box,
  X,
  Check,
  Trash2,
  Image as ImageIcon,
  Italic,
  Bold,
} from 'lucide-react';
import { getAspectRatioForTone } from '../utils/zineLogic';

interface ZineLayoutEditorProps {
  page: ZinePage;
  tone: ToneTag;
  onSave: (elements: EditorElement[]) => void;
  onCancel: () => void;
}

const initializeElements = (page: ZinePage): EditorElement[] => {
  if (page.customLayout?.elements && page.customLayout.elements.length > 0) {
    return page.customLayout.elements;
  }
  const els: EditorElement[] = [];
  if (page.originalMediaUrl) {
    els.push({
      id: 'el_img_1',
      type: 'image',
      content: page.originalMediaUrl,
      style: {
        top: 8,
        left: 10,
        width: 80,
        height: 55,
        zIndex: 1,
        opacity: 1,
        objectFit: 'cover',
      },
    });
  }
  if (page.headline) {
    els.push({
      id: 'el_txt_1',
      type: 'text',
      content: page.headline,
      style: {
        top: 68,
        left: 10,
        width: 80,
        zIndex: 10,
        fontSize: 1.75,
        fontFamily: 'serif',
        color: '#1C1917',
        textAlign: 'left',
        fontStyle: 'italic',
        opacity: 1,
        rotation: 0,
        lineHeight: 1.2,
      },
    });
  }
  return els;
};

export const ZineLayoutEditor: React.FC<ZineLayoutEditorProps> = ({
  page,
  tone,
  onSave,
  onCancel,
}) => {
  const [elements, setElements] = useState<EditorElement[]>(() => initializeElements(page));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const imageUploadRef = useRef<HTMLInputElement>(null);

  const [ratioW, ratioH] = getAspectRatioForTone(tone).split(':').map(Number);

  useEffect(() => {
    setElements(initializeElements(page));
  }, [page]);

  const addElement = (type: 'text' | 'image' | 'box', content: string) => {
    const id = `el_${Date.now()}`;
    const newEl: EditorElement = {
      id,
      type,
      content: content || (type === 'text' ? 'New Archival Note' : ''),
      style: {
        top: 20,
        left: 15,
        width: 70,
        height: type === 'box' ? 30 : undefined,
        zIndex: elements.length + 5,
        fontSize: 1.25,
        fontFamily: 'serif',
        color: '#1C1917',
        backgroundColor: type === 'box' ? '#EBE6DF' : undefined,
        opacity: 1,
        rotation: 0,
        lineHeight: 1.4,
      },
    };
    setElements((prev) => [...prev, newEl]);
    setSelectedId(id);
  };

  const updateStyle = (patch: Partial<EditorElementStyle>) => {
    if (!selectedId) return;
    setElements((prev) =>
      prev.map((el) => (el.id === selectedId ? { ...el, style: { ...el.style, ...patch } } : el))
    );
  };

  const selectedElement = elements.find((e) => e.id === selectedId);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Spread Layout Editor"
      className="fixed inset-0 z-50 bg-nous-base text-nous-text flex flex-col lg:flex-row overflow-hidden"
    >
      <div className="flex-1 flex flex-col">
        <div className="h-14 border-b border-nous-border px-6 flex justify-between items-center bg-nous-surface">
          <h2 className="font-serif text-xl italic">Spread Layout Editor</h2>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-1.5 border border-nous-border text-xs font-sans uppercase tracking-wider flex items-center gap-1.5"
            >
              <X size={14} />
              <span>Cancel</span>
            </button>
            <button
              type="button"
              onClick={() => onSave(elements)}
              className="px-4 py-1.5 bg-nous-text text-nous-base text-xs font-sans uppercase tracking-wider flex items-center gap-1.5"
            >
              <Check size={14} />
              <span>Save Spread</span>
            </button>
          </div>
        </div>

        <div className="flex-1 flex items-center justify-center p-6 bg-nous-surface/40 overflow-auto">
          <div
            onClick={() => setSelectedId(null)}
            className="relative bg-[#FBF9F5] border border-nous-border shadow-sm w-full max-w-md"
            style={{ aspectRatio: `${ratioW}/${ratioH}` }}
          >
            {elements.map((el) => (
              <div
                key={el.id}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedId(el.id);
                }}
                className={`absolute cursor-pointer ${
                  selectedId === el.id ? 'ring-2 ring-nous-text' : ''
                }`}
                style={{
                  top: `${el.style.top}%`,
                  left: `${el.style.left}%`,
                  width: `${el.style.width}%`,
                  height: el.style.height ? `${el.style.height}%` : 'auto',
                  opacity: el.style.opacity ?? 1,
                }}
              >
                {el.type === 'image' && el.content?.trim() && (
                  <img
                    src={el.content.trim()}
                    alt="Spread element"
                    className="w-full h-full object-cover"
                  />
                )}
                {el.type === 'box' && (
                  <div
                    className="w-full h-full border border-stone-300"
                    style={{ backgroundColor: el.style.backgroundColor || '#EBE6DF' }}
                  />
                )}
                {el.type === 'text' && (
                  <div
                    className="p-2 break-words"
                    style={{
                      fontSize: `${el.style.fontSize || 1.2}rem`,
                      fontFamily: el.style.fontFamily,
                      color: el.style.color || '#1C1917',
                      fontStyle: el.style.fontStyle,
                      fontWeight: el.style.fontWeight,
                    }}
                  >
                    {el.content}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <aside className="w-full lg:w-80 border-t lg:border-t-0 lg:border-l border-nous-border bg-nous-base p-6 space-y-6 overflow-y-auto">
        <div className="space-y-3">
          <h3 className="font-sans text-xs uppercase tracking-widest text-nous-subtle">
            Add Spread Element
          </h3>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => addElement('text', 'Editorial Caption')}
              className="p-3 border border-nous-border hover:border-nous-text flex flex-col items-center gap-1.5 text-xs font-sans"
            >
              <Type size={16} />
              <span>Text</span>
            </button>
            <button
              type="button"
              onClick={() => addElement('box', '')}
              className="p-3 border border-nous-border hover:border-nous-text flex flex-col items-center gap-1.5 text-xs font-sans"
            >
              <Box size={16} />
              <span>Frame</span>
            </button>
            <button
              type="button"
              onClick={() => imageUploadRef.current?.click()}
              className="p-3 border border-nous-border hover:border-nous-text flex flex-col items-center gap-1.5 text-xs font-sans"
            >
              <ImageIcon size={16} />
              <span>Image</span>
            </button>
          </div>
        </div>

        {selectedElement && (
          <div className="space-y-4 pt-4 border-t border-nous-border">
            <div className="flex items-center justify-between">
              <span className="font-sans text-xs uppercase tracking-wider font-medium">
                Selected {selectedElement.type}
              </span>
              <button
                type="button"
                aria-label="Delete Selected Element"
                onClick={() => {
                  setElements(elements.filter((e) => e.id !== selectedId));
                  setSelectedId(null);
                }}
                className="p-1.5 text-nous-subtle hover:text-red-600"
              >
                <Trash2 size={15} />
              </button>
            </div>

            {selectedElement.type === 'text' && (
              <div className="space-y-3">
                <textarea
                  value={selectedElement.content}
                  onChange={(e) =>
                    setElements(
                      elements.map((el) =>
                        el.id === selectedId ? { ...el, content: e.target.value } : el
                      )
                    )
                  }
                  rows={3}
                  className="w-full bg-nous-surface border border-nous-border p-3 font-serif text-base"
                />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateStyle({
                        fontStyle:
                          selectedElement.style.fontStyle === 'italic' ? 'normal' : 'italic',
                      })
                    }
                    className="py-2 border border-nous-border flex justify-center items-center gap-1 text-xs"
                  >
                    <Italic size={14} />
                    <span>Italic</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateStyle({
                        fontWeight: selectedElement.style.fontWeight === '900' ? '400' : '900',
                      })
                    }
                    className="py-2 border border-nous-border flex justify-center items-center gap-1 text-xs"
                  >
                    <Bold size={14} />
                    <span>Weight</span>
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <label className="block font-sans text-xs text-nous-subtle">
                Vertical Offset ({Math.round(selectedElement.style.top)}%)
              </label>
              <input
                type="range"
                min="0"
                max="85"
                value={selectedElement.style.top}
                onChange={(e) => updateStyle({ top: Number(e.target.value) })}
                className="w-full accent-nous-text"
              />
            </div>

            <div className="space-y-2">
              <label className="block font-sans text-xs text-nous-subtle">
                Opacity ({(selectedElement.style.opacity ?? 1).toFixed(1)})
              </label>
              <input
                type="range"
                min="0.2"
                max="1"
                step="0.1"
                value={selectedElement.style.opacity ?? 1}
                onChange={(e) => updateStyle({ opacity: parseFloat(e.target.value) })}
                className="w-full accent-nous-text"
              />
            </div>
          </div>
        )}

        <input
          type="file"
          ref={imageUploadRef}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              const reader = new FileReader();
              reader.onload = (ev) => addElement('image', ev.target?.result as string);
              reader.readAsDataURL(file);
            }
          }}
          accept="image/*"
          className="hidden"
        />
      </aside>
    </div>
  );
};
