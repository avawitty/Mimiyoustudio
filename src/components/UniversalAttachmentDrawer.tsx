import React, { useRef, useState, useEffect } from 'react';
import { X, Image as ImageIcon, Video, Mic, FileText, Link as LinkIcon, Bookmark, Upload, Volume2, Camera } from 'lucide-react';
import { getChamberAttachmentCategories, AttachmentCategoryKey, ChamberContext } from '../utils/attachmentLogic';
import { getChamberContract, formatChamberActionTooltip } from '../utils/chamberContract';
import { globalAudioSession, AudioSessionState } from '../utils/audioSessionController';

interface UniversalAttachmentDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  chamber?: ChamberContext;
  onSelectCategory?: (key: AttachmentCategoryKey) => void;
  onFileUpload: (files: FileList | File[]) => void;
  onOpenLinkModal: () => void;
  onOpenLibrary: () => void;
  onOpenVoiceRecorder: () => void;
  onOpenCameraCapture?: () => void;
}

export const UniversalAttachmentDrawer: React.FC<UniversalAttachmentDrawerProps> = ({
  isOpen,
  onClose,
  chamber = 'journal',
  onFileUpload,
  onOpenLinkModal,
  onOpenLibrary,
  onOpenVoiceRecorder,
  onOpenCameraCapture,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const activeAcceptRef = useRef<string>('*/*');
  const [activeCategory, setActiveCategory] = useState<AttachmentCategoryKey>('image');
  const [audioState, setAudioState] = useState<AudioSessionState>(globalAudioSession.getState());

  useEffect(() => {
    return globalAudioSession.subscribe((st) => setAudioState(st));
  }, []);

  if (!isOpen) return null;

  const mappedChamberId = chamber === 'darkroom' ? 'darkroom' : chamber === 'atelier' ? 'pocket' : 'studio';
  const chamberContract = getChamberContract('attachments', mappedChamberId);

  const categories = getChamberAttachmentCategories(chamber);

  const renderApertureGeometry = (cat: AttachmentCategoryKey) => {
    switch (cat) {
      case 'image':
        return (
          <svg className="w-5 h-5 text-[#109E6C]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
            <rect x="3" y="3" width="18" height="18" rx="4" />
            <circle cx="12" cy="12" r="4" />
            <path d="M12 3v5M12 16v5M3 12h5M16 12h5" strokeDasharray="1 1" />
          </svg>
        );
      case 'audio':
        return (
          <svg className="w-5 h-5 text-purple-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
            <circle cx="12" cy="12" r="9" />
            <path d="M8 12h8M10 9v6M14 8v8M6 10v4M18 10v4" />
          </svg>
        );
      case 'video':
        return (
          <svg className="w-5 h-5 text-blue-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
            <polygon points="5 3 19 12 5 21 5 3" />
            <circle cx="12" cy="12" r="10" strokeDasharray="2 2" />
          </svg>
        );
      case 'document':
        return (
          <svg className="w-5 h-5 text-amber-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="8" y1="13" x2="16" y2="13" />
            <line x1="8" y1="17" x2="14" y2="17" />
          </svg>
        );
      case 'link':
        return (
          <svg className="w-5 h-5 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
          </svg>
        );
      case 'library':
        return (
          <svg className="w-5 h-5 text-rose-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
            <rect x="4" y="4" width="16" height="16" rx="2" />
            <rect x="7" y="7" width="10" height="10" rx="1" />
            <circle cx="12" cy="12" r="2" />
          </svg>
        );
    }
  };

  const getCategoryIcon = (key: AttachmentCategoryKey) => {
    switch (key) {
      case 'image':
        return <ImageIcon size={18} className="text-[#109E6C]" />;
      case 'video':
        return <Video size={18} className="text-blue-500" />;
      case 'audio':
        return <Mic size={18} className="text-purple-500" />;
      case 'document':
        return <FileText size={18} className="text-amber-500" />;
      case 'link':
        return <LinkIcon size={18} className="text-emerald-600" />;
      case 'library':
        return <Bookmark size={18} className="text-rose-500" />;
    }
  };

  const handleCategoryClick = (key: AttachmentCategoryKey, acceptTypes?: string) => {
    setActiveCategory(key);
    if (key === 'link') {
      onClose();
      onOpenLinkModal();
    } else if (key === 'library') {
      onClose();
      onOpenLibrary();
    } else if (key === 'audio') {
      activeAcceptRef.current = acceptTypes || 'audio/*';
      if (fileInputRef.current) {
        fileInputRef.current.accept = activeAcceptRef.current;
        fileInputRef.current.click();
      }
    } else {
      activeAcceptRef.current = acceptTypes || '*/*';
      if (fileInputRef.current) {
        fileInputRef.current.accept = activeAcceptRef.current;
        fileInputRef.current.click();
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFileUpload(e.target.files);
      onClose();
    }
  };

  const handleStartSoundcheckRecording = async () => {
    const success = await globalAudioSession.startRecording('drawer_soundcheck_mic', 'voice_note');
    if (success) {
      onOpenVoiceRecorder();
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="＋ Add to composition"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200"
    >
      {/* Hidden universal file input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="w-full max-w-xl bg-white dark:bg-[#121110] paper-card rounded-3xl border border-nous-border shadow-2xl overflow-hidden animate-in slide-in-from-bottom-6 duration-200">
        {/* Common Aperture Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-nous-border bg-[#FAF8F5] dark:bg-stone-900/60">
          <div className="flex items-center gap-2.5">
            {/* Common Aperture Dynamic Geometric Mark */}
            <div
              className="p-1.5 rounded-xl bg-white dark:bg-stone-800 border border-nous-border flex items-center justify-center transition-all duration-300"
              title="Common Aperture — Dynamic Media Intake Surface"
            >
              {renderApertureGeometry(activeCategory)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-mono text-xs sm:text-sm font-bold uppercase tracking-[0.2em] text-nous-text">
                  Common Aperture Intake
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-[#109E6C]/15 border border-[#109E6C]/30 text-[#0D7A53] dark:text-emerald-300 font-mono text-[8.5px] uppercase font-bold">
                  {chamber}
                </span>
              </div>
              <p className="font-mono text-[9px] text-nous-subtle truncate max-w-xs" title={chamberContract.invariantMeaning}>
                {chamberContract.symbol} {chamberContract.name}: {chamberContract.invariantMeaning}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close attachment drawer"
            className="w-8 h-8 rounded-full border border-nous-border bg-white dark:bg-stone-800 flex items-center justify-center text-nous-subtle hover:text-nous-text hover:border-[#109E6C] transition-colors cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Soundcheck Active Status Banner if Recording */}
          {audioState.status === 'recording' && (
            <div className="p-3 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-between text-xs font-mono">
              <div className="flex items-center gap-2 text-red-600 dark:text-red-400 font-bold">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                <span>Soundcheck Active: Recording voice note...</span>
              </div>
              <button
                type="button"
                onClick={() => globalAudioSession.stopRecording()}
                className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-[10px] font-bold uppercase tracking-wider"
              >
                Stop & Attach
              </button>
            </div>
          )}

          {/* Quick Drop Zone */}
          <div
            onClick={() => {
              activeAcceptRef.current = '*/*';
              if (fileInputRef.current) {
                fileInputRef.current.accept = '*/*';
                fileInputRef.current.click();
              }
            }}
            title={formatChamberActionTooltip('attachments', mappedChamberId)}
            className="p-5 rounded-2xl border border-dashed border-[#109E6C]/50 bg-[#E6F7F0]/30 dark:bg-emerald-950/20 hover:border-[#109E6C] transition-all flex flex-col items-center justify-center text-center cursor-pointer group"
          >
            <Upload size={22} className="text-[#109E6C] group-hover:scale-110 transition-transform mb-1.5" />
            <span className="font-serif italic text-sm text-nous-text font-semibold">
              Drop files or tap to upload specimen
            </span>
            <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle mt-0.5">
              Images, audio notes, video, documents, or link pins
            </span>
          </div>

          {/* Category Grid */}
          <div className="space-y-2">
            <span className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-nous-subtle block px-1">
              Typed Aperture Intake Categories
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {categories.map((cat) => (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => handleCategoryClick(cat.key, cat.acceptTypes)}
                  onMouseEnter={() => setActiveCategory(cat.key)}
                  className={`p-3.5 rounded-2xl border text-left transition-all flex items-start gap-3 cursor-pointer group ${
                    activeCategory === cat.key
                      ? 'bg-white dark:bg-stone-900 border-[#109E6C] ring-1 ring-[#109E6C]/30 shadow-2xs'
                      : cat.isPrimary
                      ? 'bg-white dark:bg-stone-900 border-nous-border hover:border-[#109E6C]'
                      : 'bg-[#FAF8F5]/60 dark:bg-stone-950/40 border-nous-border/60 hover:border-nous-border'
                  }`}
                >
                  <div className="p-2 rounded-xl bg-[#FAF8F5] dark:bg-stone-800 border border-nous-border shrink-0 group-hover:scale-105 transition-transform">
                    {getCategoryIcon(cat.key)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-nous-text group-hover:text-[#109E6C] transition-colors">
                        {cat.label}
                      </span>
                      {cat.isPrimary && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#109E6C]" title="Primary in this chamber" />
                      )}
                    </div>
                    <p className="font-sans text-[11px] text-nous-subtle mt-0.5 leading-snug line-clamp-2">
                      {cat.description}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Direct Actions Footer */}
          <div className="pt-2 border-t border-nous-border/60 flex flex-wrap items-center justify-between gap-2 font-mono text-[9px] text-nous-subtle">
            <span title={chamberContract.resultingState}>RESULT: {chamberContract.badgeLabel}</span>
            <div className="flex items-center gap-3">
              {onOpenCameraCapture && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCameraCapture();
                  }}
                  className="text-nous-text font-bold hover:text-[#109E6C] hover:underline cursor-pointer flex items-center gap-1"
                >
                  <Camera size={11} />
                  <span>Camera Capture</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleStartSoundcheckRecording}
                className="text-[#0D7A53] dark:text-emerald-400 font-bold hover:underline cursor-pointer flex items-center gap-1"
              >
                <Mic size={11} />
                <span>Soundcheck Mic Capture</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

