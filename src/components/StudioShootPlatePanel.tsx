import React, { useRef, useState } from 'react';
import {
  BookmarkPlus,
  Camera,
  Check,
  Download,
  Film,
  Loader2,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { PocketItem, TreatmentRecipe } from '../types';
import { generateEditorialVideo } from '../services/geminiService';
import { saveCompletePocketItem } from '../services/workspaceRecords';
import { StandaloneImageStudio } from './StandaloneImageStudio';

interface StudioShootPlatePanelProps {
  uid: string;
  activeTreatment: TreatmentRecipe | null;
  availableTreatments: TreatmentRecipe[];
  onSelectTreatment: (recipe: TreatmentRecipe | null) => void;
  onBackToCompose: () => void;
}

export const StudioShootPlatePanel: React.FC<StudioShootPlatePanelProps> = ({
  uid,
  activeTreatment,
  availableTreatments,
  onSelectTreatment,
  onBackToCompose,
}) => {
  const [plateKind, setPlateKind] = useState<'still' | 'motion'>('still');

  // Motion plate (Veo) state
  const [motionPrompt, setMotionPrompt] = useState('');
  const [motionAspect, setMotionAspect] = useState<'16:9' | '9:16'>('16:9');
  const [startFrame, setStartFrame] = useState<{
    url: string;
    name: string;
    data: string;
    mimeType: string;
  } | null>(null);
  const [isGeneratingMotion, setIsGeneratingMotion] = useState(false);
  const [motionVideoUrl, setMotionVideoUrl] = useState<string | null>(null);
  const [motionError, setMotionError] = useState<string | null>(null);
  const [savedMotionToPocket, setSavedMotionToPocket] = useState(false);
  const frameInputRef = useRef<HTMLInputElement>(null);

  const handleStartFrameSelected = async (file: File) => {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Could not read starting frame'));
      reader.readAsDataURL(file);
    });
    const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
    setStartFrame({
      url: dataUrl,
      name: file.name || 'Starting frame',
      data: base64,
      mimeType: file.type || 'image/jpeg',
    });
  };

  const handleGenerateMotionPlate = async () => {
    if (!motionPrompt.trim() && !startFrame) return;
    setIsGeneratingMotion(true);
    setMotionError(null);
    setSavedMotionToPocket(false);
    try {
      const lookNote = activeTreatment
        ? ` Visual look: ${activeTreatment.name}${
            activeTreatment.editorialCommentary
              ? ` — ${activeTreatment.editorialCommentary}`
              : ''
          }.`
        : '';
      const composedPrompt = `${motionPrompt.trim() || 'Slow editorial camera study of the subject.'}${lookNote}`;

      const result = await generateEditorialVideo({
        prompt: composedPrompt,
        aspectRatio: motionAspect,
        ...(startFrame
          ? {
              imageBase64: startFrame.data,
              mimeType: startFrame.mimeType,
            }
          : {}),
      });
      if (!result) {
        throw new Error('Could not render a motion plate right now.');
      }
      setMotionVideoUrl(result);
    } catch (err: any) {
      setMotionError(err?.message || 'Motion plate generation did not complete.');
    } finally {
      setIsGeneratingMotion(false);
    }
  };

  const handleSaveMotionToPocket = async () => {
    if (!motionVideoUrl) return;
    const now = Date.now();
    const item: PocketItem = {
      id: `pocket_studio_motion_${now}`,
      userId: uid,
      source: 'studio_motion_plate',
      type: 'video',
      savedAt: now,
      content: {
        videoUrl: motionVideoUrl,
        posterImageUrl: startFrame?.url,
        prompt: motionPrompt.trim() || 'Motion plate',
        aspectRatio: motionAspect,
        fileName: activeTreatment
          ? `Motion plate · ${activeTreatment.name}`
          : 'Motion plate',
        sourceChamber: 'studio',
        tags: ['studio', 'motion-plate'],
      },
    };
    await saveCompletePocketItem(uid, item);
    setSavedMotionToPocket(true);
  };

  return (
    <div className="space-y-5 pt-1">
      {/* Compact Shoot-a-Plate Bar: Still vs Motion + Active Darkroom Look */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-nous-border/50">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-md border border-nous-border bg-[#FAF8F5] dark:bg-stone-900 p-0.5">
            <button
              type="button"
              onClick={() => setPlateKind('still')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-sans transition-colors cursor-pointer whitespace-nowrap ${
                plateKind === 'still'
                  ? 'bg-[#141413] text-white dark:bg-[#F4F1EA] dark:text-[#141413]'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              <Camera size={12} />
              <span>Still plate</span>
            </button>
            <button
              type="button"
              onClick={() => setPlateKind('motion')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-sans transition-colors cursor-pointer whitespace-nowrap ${
                plateKind === 'motion'
                  ? 'bg-[#141413] text-white dark:bg-[#F4F1EA] dark:text-[#141413]'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              <Film size={12} />
              <span>Motion plate</span>
            </button>
          </div>

          {/* Active Darkroom Look binding */}
          <div className="flex items-center gap-1.5 text-xs">
            <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
              Look:
            </span>
            <select
              aria-label="Darkroom look for plate"
              value={activeTreatment?.id || ''}
              onChange={(e) => {
                const chosen = availableTreatments.find((t) => t.id === e.target.value) || null;
                onSelectTreatment(chosen);
              }}
              className="rounded-md border border-nous-border bg-white dark:bg-stone-900 px-2.5 py-1 text-xs font-sans text-nous-text focus:outline-none focus:border-[#109E6C] cursor-pointer"
            >
              <option value="">None (neutral)</option>
              {activeTreatment &&
                !availableTreatments.some((t) => t.id === activeTreatment.id) && (
                  <option value={activeTreatment.id}>{activeTreatment.name}</option>
                )}
              {availableTreatments.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={onBackToCompose}
          className="text-xs font-sans text-nous-subtle hover:text-nous-text cursor-pointer whitespace-nowrap"
        >
          Back to Compose edition
        </button>
      </div>

      {/* Still Plate Mode */}
      {plateKind === 'still' && (
        <StandaloneImageStudio
          uid={uid}
          variant="darkroom"
          initialTreatmentId={activeTreatment?.id || null}
        />
      )}

      {/* Motion Plate Mode */}
      {plateKind === 'motion' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="studio-motion-prompt"
                className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle block"
              >
                Motion direction
              </label>
              <textarea
                id="studio-motion-prompt"
                rows={4}
                value={motionPrompt}
                onChange={(e) => setMotionPrompt(e.target.value)}
                placeholder="Describe the camera movement, light shift, and atmosphere for this single motion plate…"
                className="w-full rounded-md border border-nous-border bg-[#FAF8F5] dark:bg-stone-900/70 px-3 py-2.5 text-sm font-sans text-nous-text focus:outline-none focus:border-[#109E6C] resize-none"
              />
            </div>

            {/* Optional starting still frame */}
            <div className="space-y-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle block">
                Starting frame (optional)
              </span>
              <input
                ref={frameInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleStartFrameSelected(file);
                  e.target.value = '';
                }}
              />
              {startFrame ? (
                <div className="flex items-center gap-3 p-2.5 rounded-md border border-nous-border bg-[#FAF8F5] dark:bg-stone-900/70">
                  <img
                    src={startFrame.url}
                    alt={startFrame.name}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded object-cover shrink-0"
                  />
                  <span className="text-xs font-sans text-nous-text truncate flex-1">
                    {startFrame.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setStartFrame(null)}
                    aria-label="Remove starting frame"
                    className="p-1 text-nous-subtle hover:text-rose-600 cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => frameInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-dashed border-nous-border text-xs font-sans text-nous-subtle hover:border-[#109E6C] hover:text-nous-text cursor-pointer"
                >
                  <Upload size={13} />
                  <span>Attach starting still</span>
                </button>
              )}
            </div>

            {/* Aspect ratio */}
            <div className="flex items-center justify-between gap-3">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
                Frame ratio
              </span>
              <div className="inline-flex items-center rounded-md border border-nous-border p-0.5">
                {(['16:9', '9:16'] as const).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setMotionAspect(ratio)}
                    className={`px-3 py-1 rounded text-xs font-mono cursor-pointer ${
                      motionAspect === ratio
                        ? 'bg-[#141413] text-white dark:bg-[#F4F1EA] dark:text-[#141413]'
                        : 'text-nous-subtle'
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
            </div>

            {motionError && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{motionError}</p>
            )}

            <button
              type="button"
              disabled={isGeneratingMotion || (!motionPrompt.trim() && !startFrame)}
              onClick={handleGenerateMotionPlate}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#109E6C] text-white text-xs font-sans font-medium hover:bg-[#0D8A5E] transition-colors cursor-pointer disabled:opacity-40"
            >
              {isGeneratingMotion ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Sparkles size={14} />
              )}
              <span>{isGeneratingMotion ? 'Shooting motion plate…' : 'Shoot motion plate'}</span>
            </button>
          </div>

          {/* Motion Preview Stage */}
          <div className="lg:col-span-7 space-y-3">
            <div className="rounded-lg border border-nous-border bg-[#ECEAE4] dark:bg-[#0D0C0B] min-h-[340px] flex items-center justify-center overflow-hidden p-4">
              {motionVideoUrl ? (
                <video
                  src={motionVideoUrl}
                  controls
                  autoPlay
                  loop
                  playsInline
                  className="max-h-[460px] w-full rounded object-contain"
                />
              ) : (
                <p className="text-sm text-nous-subtle text-center max-w-xs">
                  {isGeneratingMotion
                    ? 'Rendering your motion plate…'
                    : 'Your motion plate will play here without creating a full edition.'}
                </p>
              )}
            </div>

            {motionVideoUrl && (
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={savedMotionToPocket}
                  onClick={handleSaveMotionToPocket}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-nous-border bg-white dark:bg-stone-900 text-xs font-sans text-nous-text hover:border-[#109E6C] cursor-pointer disabled:opacity-60"
                >
                  {savedMotionToPocket ? (
                    <Check size={13} className="text-[#109E6C]" />
                  ) : (
                    <BookmarkPlus size={13} />
                  )}
                  <span>{savedMotionToPocket ? 'Saved to Pocket' : 'Save motion to Pocket'}</span>
                </button>
                <a
                  href={motionVideoUrl}
                  download="studio-motion-plate.mp4"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#141413] text-white dark:bg-[#F4F1EA] dark:text-[#141413] text-xs font-sans font-medium hover:opacity-90"
                >
                  <Download size={13} />
                  <span>Download MP4</span>
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
