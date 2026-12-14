import React, { useState, useRef, useEffect } from 'react';
import {
  AnnotationType,
  StickyNoteColor,
  ZineAnnotation,
  PocketItem,
  SpecimenRecord,
} from '../types';
import { saveStickyNote } from '../services/publication';
import { getLocalPocket, getLocalSpecimens } from '../services/localArchive';
import { globalAudioSession } from '../utils/audioSessionController';
import {
  X,
  Mic,
  Square,
  Upload,
  Image as ImageIcon,
  Quote,
  Trash2,
  Check,
  AlertCircle,
  Radio,
  Music,
  FolderArchive,
  Link,
  Search,
} from 'lucide-react';

interface InlineStickyNoteComposerProps {
  isOpen: boolean;
  onClose: () => void;
  zineId: string;
  zineTitle?: string;
  zineCoverImageUrl?: string;
  zineSlug?: string;
  authorHandle?: string;
  pageIndex?: number;
  initialQuote?: string;
  initialMediaAnchor?: {
    id: string;
    label: string;
  };
  onCreated?: (annotation: ZineAnnotation) => void;
}

const COLOR_OPTIONS: Array<{ id: StickyNoteColor; label: string; swatch: string; bg: string }> = [
  { id: 'amber', label: 'Amber Post-it', swatch: 'bg-[#FDE047]', bg: 'bg-[#FEF9C3]' },
  { id: 'bone', label: 'Archival Bone', swatch: 'bg-[#E7E5E4]', bg: 'bg-[#FAF7F2]' },
  { id: 'rose', label: 'Blush Slip', swatch: 'bg-[#FECACA]', bg: 'bg-[#FEE2E2]' },
  { id: 'sage', label: 'Sage Botanical', swatch: 'bg-[#BBF7D0]', bg: 'bg-[#DCFCE7]' },
  { id: 'slate', label: 'Letterpress Slate', swatch: 'bg-[#CBD5E1]', bg: 'bg-[#F1F5F9]' },
];

const ANNOTATION_TYPES: Array<{
  id: AnnotationType;
  label: string;
  symbol: string;
  description: string;
}> = [
  { id: 'annotation', label: 'Annotation', symbol: '§', description: 'Editorial marginalia or observation' },
  { id: 'counterpoint', label: 'Counterpoint', symbol: '∷', description: 'Dialectical tension or divergent critique' },
  { id: 'reference', label: 'Reference', symbol: '⁂', description: 'Citation, lineage, or historical anchor' },
  { id: 'question', label: 'Question', symbol: '?', description: 'Emerging inquiry or provocation' },
  { id: 'appreciation', label: 'Appreciation', symbol: '✦', description: 'Resonance, endorsement, or nod' },
];

export const InlineStickyNoteComposer: React.FC<InlineStickyNoteComposerProps> = ({
  isOpen,
  onClose,
  zineId,
  zineTitle,
  zineCoverImageUrl,
  zineSlug,
  authorHandle = 'subject_01',
  pageIndex,
  initialQuote,
  initialMediaAnchor,
  onCreated,
}) => {
  const [content, setContent] = useState('');
  const [selectedType, setSelectedType] = useState<AnnotationType>('annotation');
  const [selectedColor, setSelectedColor] = useState<StickyNoteColor>('amber');
  const [targetQuote, setTargetQuote] = useState(initialQuote || '');
  const [visibility, setVisibility] = useState<'public' | 'clique' | 'private'>('public');
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Audio Selection Mode: 'mic' | 'suno' | 'archive'
  const [audioMode, setAudioMode] = useState<'mic' | 'suno' | 'archive'>('mic');
  const [sunoUrl, setSunoUrl] = useState('');
  const [sunoTitle, setSunoTitle] = useState('');

  // Media Selection Mode: 'upload' | 'archive'
  const [mediaMode, setMediaMode] = useState<'upload' | 'archive'>('upload');

  // Media Attachment state
  const [attachedImage, setAttachedImage] = useState<{
    url: string;
    name: string;
    sourceType: 'upload' | 'archive';
    originTitle?: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Local Archive Picker Items
  const [archiveSearch, setArchiveSearch] = useState('');
  const [archivePocketItems, setArchivePocketItems] = useState<PocketItem[]>([]);
  const [archiveSpecimens, setArchiveSpecimens] = useState<SpecimenRecord[]>([]);

  // Voice Memo recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [voiceMemo, setVoiceMemo] = useState<{
    url: string;
    duration: number;
    title?: string;
    sourceType: 'mic' | 'suno' | 'archive';
  } | null>(null);
  const [recordingError, setRecordingError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<number | null>(null);

  // Load Archive Items on open
  useEffect(() => {
    if (isOpen) {
      const pocket = getLocalPocket();
      const specimens = getLocalSpecimens();
      setArchivePocketItems(pocket);
      setArchiveSpecimens(specimens);
    }
  }, [isOpen]);

  // Sync initial props
  useEffect(() => {
    if (initialQuote !== undefined) {
      setTargetQuote(initialQuote);
    }
  }, [initialQuote]);

  // Clean up recording on unmount or close
  useEffect(() => {
    return () => {
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
      globalAudioSession.releaseExternalLock('inline_sticky_note');
    };
  }, []);

  if (!isOpen) return null;

  // -------------------------------------------------------------------------
  // Voice Memo Handler
  // -------------------------------------------------------------------------
  const startRecording = async () => {
    setRecordingError(null);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setRecordingError('Audio recording is not supported in this browser.');
        return;
      }

      const acquired = globalAudioSession.acquireExternalLock(
        'inline_sticky_note',
        'voice_note',
        'app_media_recorder',
        'journal'
      );
      if (!acquired) {
        setRecordingError(
          globalAudioSession.getState().errorMessage ||
            'Another microphone capture session is already active.'
        );
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];

      let mimeType = 'audio/webm';
      if (typeof MediaRecorder.isTypeSupported === 'function') {
        if (MediaRecorder.isTypeSupported('audio/webm')) mimeType = 'audio/webm';
        else if (MediaRecorder.isTypeSupported('audio/mp4')) mimeType = 'audio/mp4';
        else if (MediaRecorder.isTypeSupported('audio/ogg')) mimeType = 'audio/ogg';
      }

      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        globalAudioSession.releaseExternalLock('inline_sticky_note');

        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64Audio = reader.result as string;
          setVoiceMemo({
            url: base64Audio,
            duration: recordingSeconds,
            title: `Voice Memo (${recordingSeconds}s)`,
            sourceType: 'mic',
          });
        };
        reader.readAsDataURL(audioBlob);
      };

      recorder.start(100);
      setIsRecording(true);
      setRecordingSeconds(0);

      recordingTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err: any) {
      globalAudioSession.releaseExternalLock('inline_sticky_note', 'error');
      console.warn('Microphone access denied or error:', err);
      setRecordingError(
        err.name === 'NotAllowedError'
          ? 'Microphone permission was denied in your browser.'
          : 'Could not access microphone.'
      );
    }
  };

  const stopRecording = () => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    } else {
      globalAudioSession.releaseExternalLock('inline_sticky_note');
    }
    setIsRecording(false);
  };

  const cancelRecording = () => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    } else {
      globalAudioSession.releaseExternalLock('inline_sticky_note');
    }
    setIsRecording(false);
    audioChunksRef.current = [];
    setRecordingSeconds(0);
  };

  // -------------------------------------------------------------------------
  // Suno Link Handler
  // -------------------------------------------------------------------------
  const handleAttachSunoLink = () => {
    if (!sunoUrl.trim()) return;
    setVoiceMemo({
      url: sunoUrl.trim(),
      duration: 164, // ~2m44s default
      title: sunoTitle.trim() || 'Suno Audio Track // Solitairia',
      sourceType: 'suno',
    });
    setSunoUrl('');
    setSunoTitle('');
  };

  // -------------------------------------------------------------------------
  // Media Image Upload Handler
  // -------------------------------------------------------------------------
  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please upload an image file (PNG, JPG, WebP, GIF)');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setAttachedImage({
        url: reader.result as string,
        name: file.name,
        sourceType: 'upload',
        originTitle: 'Device Upload',
      });
    };
    reader.readAsDataURL(file);
  };

  // -------------------------------------------------------------------------
  // Select Asset from Local Archive (Pocket / Specimens)
  // -------------------------------------------------------------------------
  const handleSelectArchiveAsset = (item: {
    url: string;
    name: string;
    originTitle: string;
  }) => {
    setAttachedImage({
      url: item.url,
      name: item.name,
      sourceType: 'archive',
      originTitle: item.originTitle,
    });
  };

  // -------------------------------------------------------------------------
  // Submit Handler
  // -------------------------------------------------------------------------
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    if (!content.trim() && !voiceMemo && !attachedImage) {
      setSaveError('Add a note, image, or voice memo before pinning.');
      return;
    }

    setIsSaving(true);
    setSaveError(null);

    const targetType = initialMediaAnchor
      ? 'media'
      : targetQuote.trim()
      ? 'text'
      : 'general';

    try {
      const result = await saveStickyNote({
        zineId,
        zineTitle: zineTitle?.trim() || undefined,
        zineCoverImageUrl: zineCoverImageUrl?.trim() || undefined,
        zineSlug: zineSlug?.trim() || undefined,
        pageIndex,
        targetQuote: targetQuote.trim() || undefined,
        authorHandle,
        type: selectedType,
        content: content.trim(),
        visibility,
        targetType,
        mediaAnchorId: initialMediaAnchor?.id,
        mediaLabel: initialMediaAnchor?.label,
        stickyColor: selectedColor,
        voiceMemoUrl: voiceMemo?.url,
        voiceMemoDuration: voiceMemo?.duration,
        audioUrl: voiceMemo?.url,
        audioTitle: voiceMemo?.title,
        audioSourceType: voiceMemo?.sourceType,
        attachedImageUrl: attachedImage?.url,
        attachedImageName: attachedImage?.name,
        mediaSourceType: attachedImage?.sourceType,
        mediaOriginTitle: attachedImage?.originTitle,
      });

      if (!result.savedLocally && !result.savedToCloud) {
        setSaveError('Unable to save this sticky note right now. Please try again.');
        return;
      }

      if (onCreated) {
        onCreated(result.annotation);
      }

      setContent('');
      setVoiceMemo(null);
      setAttachedImage(null);
      setTargetQuote('');
      setSaveError(null);
      onClose();
    } catch (err) {
      setSaveError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not save sticky note. Please try again.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // Filter local archive assets
  const filteredPocketAssets = archivePocketItems.filter((item) => {
    const img = item.content.imageUrl || item.content.coverImageUrl;
    if (!img) return false;
    if (!archiveSearch.trim()) return true;
    const q = archiveSearch.toLowerCase();
    return (
      (item.content.plateHeadline || '').toLowerCase().includes(q) ||
      (item.content.zineTitle || '').toLowerCase().includes(q) ||
      (item.type || '').toLowerCase().includes(q)
    );
  });

  const filteredSpecimens = archiveSpecimens.filter((spec) => {
    if (!spec.imageUrl) return false;
    if (!archiveSearch.trim()) return true;
    const q = archiveSearch.toLowerCase();
    return (
      (spec.title || '').toLowerCase().includes(q) ||
      (spec.category || '').toLowerCase().includes(q) ||
      (spec.notes || spec.description || '').toLowerCase().includes(q)
    );
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl bg-nous-surface border border-nous-border rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-nous-border bg-[#FBF9F5] dark:bg-white/[0.02]">
          <div className="flex items-center gap-2.5">
            <span className="text-xl">📌</span>
            <div>
              <h3 className="font-serif italic text-lg text-nous-text font-semibold leading-tight">
                Pin Sticky Note Marginalia
              </h3>
              <p className="font-mono text-[9px] uppercase tracking-widest text-nous-subtle">
                Issue {zineId} · @{authorHandle} · Page {pageIndex !== undefined ? `0${pageIndex + 1}` : 'Cover'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-nous-subtle hover:text-nous-text hover:bg-nous-border/50 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Body Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto flex-1">
          {/* Target Anchor Preview (Text Quote or Media Anchor) */}
          {initialMediaAnchor && (
            <div className="p-3 rounded-xl bg-[#E6F7F0] border border-[#109E6C]/30 text-[#0D7A53] flex items-center justify-between text-xs font-mono">
              <span className="flex items-center gap-1.5">
                <ImageIcon size={14} />
                <span>Anchored to Media: {initialMediaAnchor.label}</span>
              </span>
            </div>
          )}

          {targetQuote && (
            <div className="p-3.5 rounded-xl bg-[#F7F5EE] dark:bg-white/[0.03] border border-nous-border/70 space-y-1.5">
              <div className="flex items-center justify-between text-[9px] font-mono uppercase tracking-wider text-nous-subtle">
                <span className="flex items-center gap-1">
                  <Quote size={10} className="text-[#109E6C]" />
                  <span>Passage Anchor</span>
                </span>
                <button
                  type="button"
                  onClick={() => setTargetQuote('')}
                  className="text-nous-subtle hover:text-nous-text text-[9px] uppercase underline"
                >
                  Detach Quote
                </button>
              </div>
              <p className="font-serif italic text-sm text-nous-text line-clamp-3">
                “{targetQuote}”
              </p>
            </div>
          )}

          {/* Sticky Note Color Palette */}
          <div>
            <label className="block font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-subtle mb-2">
              Note Paper Texture & Color
            </label>
            <div className="grid grid-cols-5 gap-2">
              {COLOR_OPTIONS.map((col) => {
                const isSelected = selectedColor === col.id;
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => setSelectedColor(col.id)}
                    className={`p-2.5 rounded-xl border text-left transition-all flex flex-col items-center gap-1.5 cursor-pointer ${
                      isSelected
                        ? 'border-nous-text ring-2 ring-nous-text/20 shadow-sm'
                        : 'border-nous-border hover:border-nous-text/50'
                    } ${col.bg}`}
                  >
                    <div className={`w-5 h-5 rounded-full border border-black/15 ${col.swatch} flex items-center justify-center`}>
                      {isSelected && <Check size={11} className="text-black" />}
                    </div>
                    <span className="text-[9px] font-mono text-center text-zinc-800 leading-tight">
                      {col.label.split(' ')[0]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Annotation Register / Dialectic Type */}
          <div>
            <label className="block font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-subtle mb-2">
              Editorial Register
            </label>
            <div className="flex flex-wrap gap-1.5">
              {ANNOTATION_TYPES.map((t) => {
                const isSelected = selectedType === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedType(t.id)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-mono flex items-center gap-1.5 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-nous-text text-nous-base border-nous-text font-semibold'
                        : 'bg-nous-surface text-nous-subtle border-nous-border hover:border-nous-text/60'
                    }`}
                  >
                    <span>{t.symbol}</span>
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Note Textarea */}
          <div>
            <label className="block font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-subtle mb-2">
              Marginalia Observation & Commentary
            </label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Record your marginalia, aesthetic tension, critique, or inquiry..."
              rows={3}
              className="w-full p-3.5 rounded-xl border border-nous-border bg-white dark:bg-zinc-900 font-sans text-sm text-nous-text placeholder:text-nous-subtle/60 focus:outline-none focus:border-nous-text transition-colors resize-none"
            />
          </div>

          {/* DUAL MULTIMODAL CONTROLS: AUDIO (MIC/SUNO/ARCHIVE) & MEDIA (UPLOAD/LOCAL ARCHIVE) */}
          <div className="pt-2 border-t border-nous-border space-y-4">
            <span className="block font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#109E6C] font-bold">
              Multimodal Badges & Evidence
            </span>

            {/* 1. AUDIO SECTION: Microphone vs. Suno / Link vs. Archive */}
            <div className="p-3.5 rounded-xl border border-nous-border bg-nous-surface/60 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-nous-border/50 pb-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[9.5px] uppercase tracking-wider text-nous-text font-bold flex items-center gap-1.5">
                    <Music size={12} className="text-[#109E6C]" />
                    <span>Audio & Sonic Note</span>
                  </span>
                  {voiceMemo && (
                    <span className="px-2 py-0.5 rounded-full bg-[#E6F7F0] text-[#0D7A53] font-mono text-[8px] uppercase tracking-widest font-bold">
                      ATTACHED: {voiceMemo.title || 'AUDIO'}
                    </span>
                  )}
                </div>

                {voiceMemo ? (
                  <button
                    type="button"
                    onClick={() => setVoiceMemo(null)}
                    className="text-red-600 hover:text-red-700 font-mono text-[8.5px] uppercase flex items-center gap-0.5 cursor-pointer"
                  >
                    <Trash2 size={10} />
                    <span>Detach Audio</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1 text-[9px] font-mono">
                    <button
                      type="button"
                      onClick={() => setAudioMode('mic')}
                      className={`px-2 py-0.5 rounded transition-colors ${
                        audioMode === 'mic'
                          ? 'bg-nous-text text-nous-base font-semibold'
                          : 'text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      Microphone
                    </button>
                    <button
                      type="button"
                      onClick={() => setAudioMode('suno')}
                      className={`px-2 py-0.5 rounded transition-colors ${
                        audioMode === 'suno'
                          ? 'bg-nous-text text-nous-base font-semibold'
                          : 'text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      Suno / Track Link
                    </button>
                  </div>
                )}
              </div>

              {/* Mode A: Device Microphone Recording */}
              {!voiceMemo && audioMode === 'mic' && (
                <div>
                  {!isRecording ? (
                    <button
                      type="button"
                      onClick={startRecording}
                      className="w-full py-2.5 px-3 rounded-lg border border-dashed border-nous-border hover:border-[#109E6C] hover:bg-[#109E6C]/5 text-nous-text text-xs font-mono flex items-center justify-center gap-2 transition-all cursor-pointer"
                    >
                      <Mic size={14} className="text-[#109E6C]" />
                      <span>Record Device Microphone Memo</span>
                    </button>
                  ) : (
                    <div className="flex items-center justify-between p-2.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse" />
                        <span className="font-mono text-xs text-red-700 dark:text-red-300 font-bold tabular-nums">
                          REC {formatTimer(recordingSeconds)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={cancelRecording}
                          className="px-2 py-1 text-[9px] font-mono text-nous-subtle hover:text-nous-text"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={stopRecording}
                          className="px-2.5 py-1 rounded bg-red-600 text-white font-mono text-[10px] uppercase font-bold flex items-center gap-1 hover:bg-red-700 transition-colors"
                        >
                          <Square size={10} />
                          <span>Stop & Attach</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {recordingError && (
                    <div className="text-[10px] text-red-600 flex items-center gap-1 pt-1">
                      <AlertCircle size={10} />
                      <span>{recordingError}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Mode B: Suno / External Audio Link (e.g. https://suno.com/s/7nSPBjNEJNm0KVy0) */}
              {!voiceMemo && audioMode === 'suno' && (
                <div className="space-y-2">
                  <div className="grid sm:grid-cols-2 gap-2">
                    <input
                      type="url"
                      placeholder="https://suno.com/s/... or audio URL"
                      value={sunoUrl}
                      onChange={(e) => setSunoUrl(e.target.value)}
                      className="px-3 py-1.5 rounded-lg border border-nous-border bg-white dark:bg-zinc-900 font-mono text-xs text-nous-text placeholder:text-nous-subtle/50"
                    />
                    <input
                      type="text"
                      placeholder="Track title (e.g. Solitairia Ambient)"
                      value={sunoTitle}
                      onChange={(e) => setSunoTitle(e.target.value)}
                      className="px-3 py-1.5 rounded-lg border border-nous-border bg-white dark:bg-zinc-900 font-mono text-xs text-nous-text placeholder:text-nous-subtle/50"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        setSunoUrl('https://suno.com/s/7nSPBjNEJNm0KVy0');
                        setSunoTitle('Suno // Solitairia Ambient');
                      }}
                      className="text-[9px] font-mono text-[#109E6C] hover:underline"
                    >
                      Use Suno sample (Solitairia)
                    </button>
                    <button
                      type="button"
                      onClick={handleAttachSunoLink}
                      disabled={!sunoUrl.trim()}
                      className="px-3 py-1 rounded-md bg-[#109E6C] text-white font-mono text-[9px] uppercase tracking-wider font-semibold disabled:opacity-40"
                    >
                      Attach Suno Link
                    </button>
                  </div>
                </div>
              )}

              {/* Attached Audio Preview */}
              {voiceMemo && (
                <div className="p-2 rounded-lg border border-nous-border bg-white dark:bg-zinc-900 space-y-1.5">
                  <div className="flex items-center justify-between text-[9px] font-mono text-nous-subtle uppercase">
                    <span className="flex items-center gap-1 text-[#109E6C] font-semibold">
                      <Radio size={10} />
                      <span>{voiceMemo.title || 'Sonic Attachment'}</span>
                    </span>
                    <span>{voiceMemo.sourceType === 'suno' ? 'SUNO TRACK' : 'DEVICE MEMO'}</span>
                  </div>
                  {voiceMemo.sourceType === 'suno' ? (
                    <div className="flex items-center justify-between text-xs font-mono text-nous-text bg-nous-surface p-2 rounded border border-nous-border">
                      <span className="truncate max-w-[320px]">{voiceMemo.url}</span>
                      <a
                        href={voiceMemo.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#109E6C] hover:underline shrink-0 text-[10px]"
                      >
                        Open ↗
                      </a>
                    </div>
                  ) : (
                    <audio src={voiceMemo.url} controls className="w-full h-8" />
                  )}
                </div>
              )}
            </div>

            {/* 2. MEDIA SECTION: Upload from Device vs. Select from User's Local Archive */}
            <div className="p-3.5 rounded-xl border border-nous-border bg-nous-surface/60 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-nous-border/50 pb-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[9.5px] uppercase tracking-wider text-nous-text font-bold flex items-center gap-1.5">
                    <ImageIcon size={12} className="text-[#109E6C]" />
                    <span>Media Specimen Asset</span>
                  </span>
                  {attachedImage && (
                    <span className="px-2 py-0.5 rounded-full bg-[#E6F7F0] text-[#0D7A53] font-mono text-[8px] uppercase tracking-widest font-bold">
                      {attachedImage.sourceType === 'archive' ? 'FROM LOCAL ARCHIVE' : 'UPLOADED'}
                    </span>
                  )}
                </div>

                {attachedImage ? (
                  <button
                    type="button"
                    onClick={() => setAttachedImage(null)}
                    className="text-red-600 hover:text-red-700 font-mono text-[8.5px] uppercase flex items-center gap-0.5 cursor-pointer"
                  >
                    <Trash2 size={10} />
                    <span>Detach Media</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1 text-[9px] font-mono">
                    <button
                      type="button"
                      onClick={() => setMediaMode('upload')}
                      className={`px-2 py-0.5 rounded transition-colors ${
                        mediaMode === 'upload'
                          ? 'bg-nous-text text-nous-base font-semibold'
                          : 'text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      Device Upload
                    </button>
                    <button
                      type="button"
                      onClick={() => setMediaMode('archive')}
                      className={`px-2 py-0.5 rounded transition-colors ${
                        mediaMode === 'archive'
                          ? 'bg-nous-text text-nous-base font-semibold'
                          : 'text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      Local Archive ({filteredPocketAssets.length + filteredSpecimens.length})
                    </button>
                  </div>
                )}
              </div>

              {/* Upload Mode */}
              {!attachedImage && mediaMode === 'upload' && (
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-2.5 px-3 rounded-lg border border-dashed border-nous-border hover:border-[#109E6C] hover:bg-[#109E6C]/5 text-nous-text text-xs font-mono flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <Upload size={14} className="text-[#109E6C]" />
                    <span>Upload Image from Device (PNG / JPG)</span>
                  </button>
                </div>
              )}

              {/* Local Archive Picker Mode */}
              {!attachedImage && mediaMode === 'archive' && (
                <div className="space-y-2">
                  <div className="relative">
                    <Search size={12} className="absolute left-2.5 top-2.5 text-nous-subtle" />
                    <input
                      type="text"
                      placeholder="Search Pocket Plates & Registered Specimens..."
                      value={archiveSearch}
                      onChange={(e) => setArchiveSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-nous-border bg-white dark:bg-zinc-900 font-mono text-xs text-nous-text placeholder:text-nous-subtle/50"
                    />
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto p-1 border border-nous-border/60 rounded-xl bg-nous-surface">
                    {filteredPocketAssets.slice(0, 12).map((item) => {
                      const img = item.content.imageUrl || item.content.coverImageUrl!;
                      return (
                        <div
                          key={item.id}
                          onClick={() =>
                            handleSelectArchiveAsset({
                              url: img,
                              name: item.content.plateHeadline || item.content.zineTitle || 'Pocket Plate',
                              originTitle: `Pocket Plate: ${item.content.plateHeadline || item.content.zineTitle || 'Archive Item'}`,
                            })
                          }
                          className="group relative rounded-lg overflow-hidden border border-nous-border bg-black/5 aspect-square cursor-pointer hover:border-[#109E6C] hover:scale-102 transition-all"
                          title={`Select ${item.content.plateHeadline || 'Pocket Plate'}`}
                        >
                          <img src={img} alt="Archive preview" className="w-full h-full object-cover" />
                          <div className="absolute inset-x-0 bottom-0 bg-black/70 p-1 text-[8px] font-mono text-white truncate opacity-0 group-hover:opacity-100 transition-opacity">
                            {item.content.plateHeadline || item.content.zineTitle || 'Pocket'}
                          </div>
                        </div>
                      );
                    })}

                    {filteredSpecimens.slice(0, 8).map((spec) => (
                      <div
                        key={spec.id}
                        onClick={() =>
                          handleSelectArchiveAsset({
                            url: spec.imageUrl!,
                            name: spec.title,
                            originTitle: `Specimen: ${spec.title}`,
                          })
                        }
                        className="group relative rounded-lg overflow-hidden border border-nous-border bg-black/5 aspect-square cursor-pointer hover:border-[#109E6C] hover:scale-102 transition-all"
                        title={`Select Specimen ${spec.title}`}
                      >
                        <img src={spec.imageUrl} alt={spec.title} className="w-full h-full object-cover" />
                        <div className="absolute inset-x-0 bottom-0 bg-black/70 p-1 text-[8px] font-mono text-white truncate opacity-0 group-hover:opacity-100 transition-opacity">
                          {spec.title}
                        </div>
                      </div>
                    ))}

                    {filteredPocketAssets.length === 0 && filteredSpecimens.length === 0 && (
                      <div className="col-span-full py-4 text-center font-mono text-[10px] text-nous-subtle">
                        No archive items matched. Deposit plates or specimens into Pocket first.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Selected Media Preview */}
              {attachedImage && (
                <div className="flex items-center gap-3 p-2 rounded-lg border border-nous-border bg-white dark:bg-zinc-900">
                  <img
                    src={attachedImage.url}
                    alt={attachedImage.name}
                    className="w-12 h-12 rounded object-cover border border-nous-border shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-mono text-[10px] text-nous-text font-bold truncate">
                      {attachedImage.originTitle || attachedImage.name}
                    </p>
                    <span className="text-[8.5px] font-mono text-[#0D7A53] uppercase block">
                      {attachedImage.sourceType === 'archive'
                        ? 'Linked from Local Archive'
                        : 'Ready to attach from device'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {saveError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-800 dark:text-rose-200"
            >
              <AlertCircle size={14} className="shrink-0 mt-0.5" />
              <span>{saveError}</span>
            </div>
          )}

          {/* Visibility & Footer Actions */}
          <div className="pt-3 border-t border-nous-border flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                Visibility:
              </span>
              <div className="flex items-center gap-1">
                {(['public', 'clique', 'private'] as const).map((vis) => (
                  <button
                    key={vis}
                    type="button"
                    onClick={() => setVisibility(vis)}
                    className={`px-2.5 py-1 rounded text-[9.5px] font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                      visibility === vis
                        ? 'bg-nous-text text-nous-base font-semibold'
                        : 'bg-nous-surface text-nous-subtle border border-nous-border hover:border-nous-text/50'
                    }`}
                  >
                    {vis}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSaving}
                className="px-4 py-2 rounded-xl border border-nous-border text-nous-subtle hover:text-nous-text font-mono text-xs uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving || (!content.trim() && !voiceMemo && !attachedImage)}
                className="px-5 py-2 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] disabled:opacity-40 text-white font-mono text-xs font-semibold uppercase tracking-wider shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <span>{isSaving ? 'Saving…' : 'Pin Sticky Note'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
