import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Loader2, Sparkles, Upload, UserCheck, X } from 'lucide-react';
import { fetchCompleteDolls, saveCompleteDoll } from '../services/workspaceRecords';
import { attachUploadedImageToDollPassport } from '../utils/dollPassport';
import { normalizeUploadedImageFile } from '../utils/imageNormalization';
import type { DollRecord } from '../types';

const DISMISS_KEY_PREFIX = 'mimi_doll_passport_setup_dismissed_v1_';

interface FirstTimeDollPassportPromptProps {
  uid: string;
  onOpenDollPassport?: () => void;
  onPortraitReady?: (doll: DollRecord) => void;
  className?: string;
}

/**
 * Calm, rounded-white guided setup card shown to users who haven't added a
 * private base portrait photo to their Doll Passport yet.
 */
export const FirstTimeDollPassportPrompt: React.FC<FirstTimeDollPassportPromptProps> = ({
  uid,
  onOpenDollPassport,
  onPortraitReady,
  className = '',
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const dismissKey = `${DISMISS_KEY_PREFIX}${uid || 'guest'}`;
    try {
      if (window.localStorage.getItem(dismissKey) === '1') {
        setIsVisible(false);
        return;
      }
    } catch {
      // ignore storage errors
    }

    let cancelled = false;
    fetchCompleteDolls(uid)
      .then((list) => {
        if (cancelled) return;
        const hasAnyPhoto = list.some((d) =>
          Boolean(
            d.characterMeta?.userPhotoUrl ||
              d.canonicalPortraitUrl ||
              d.characterMeta?.profileImageUrl ||
              d.baseDollUrl
          )
        );
        setIsVisible(!hasAnyPhoto);
      })
      .catch(() => {
        if (!cancelled) setIsVisible(true);
      });

    return () => {
      cancelled = true;
    };
  }, [uid]);

  const handleDismiss = () => {
    setIsVisible(false);
    try {
      window.localStorage.setItem(`${DISMISS_KEY_PREFIX}${uid || 'guest'}`, '1');
    } catch {
      // ignore storage errors
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || isUploading) return;

    setIsUploading(true);
    setUploadError(null);
    setUploadSuccess(null);

    try {
      const normalized = await normalizeUploadedImageFile(file, {
        maxEdge: 1280,
        quality: 0.88,
        maxBytes: 420_000,
      });
      const attached = attachUploadedImageToDollPassport({
        dataUrl: normalized.dataUrl,
        fileName: normalized.fileName || file.name,
        uid,
        targetDoll: null,
        slotLabel: 'Base Doll Passport Portrait',
      });
      const privateDoll: DollRecord = {
        ...attached.doll,
        canonicalPortraitUrl: attached.doll.canonicalPortraitUrl || normalized.dataUrl,
        characterMeta: attached.doll.characterMeta
          ? {
              ...attached.doll.characterMeta,
              userPhotoUrl: normalized.dataUrl,
            }
          : undefined,
        visibility: 'private',
      };
      await saveCompleteDoll(uid, privateDoll);
      setUploadSuccess(`Saved privately as "${privateDoll.name}". Tap Use Doll Passport on any plate below.`);
      onPortraitReady?.(privateDoll);
      window.setTimeout(() => {
        setIsVisible(false);
      }, 2800);
    } catch {
      setUploadError('Could not read that image. Try a clear JPG, PNG, or WebP portrait.');
    } finally {
      setIsUploading(false);
    }
  };

  if (!isVisible) return null;

  return (
    <section
      data-testid="first-time-doll-passport-prompt"
      className={`rounded-[20px] bg-white border border-[#E5E0D8] shadow-[0_12px_36px_-22px_rgba(20,20,19,0.2)] p-5 sm:p-6 space-y-4 ${className}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#0D7A53]/10 text-[#0D7A53] px-2.5 py-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em]">
            <UserCheck size={11} />
            <span>Start Your Doll Passport</span>
          </div>
          <h3 className="font-serif italic text-xl sm:text-2xl text-[#141413] leading-snug">
            Put your face into the Omni Loop scenes
          </h3>
          <p className="font-sans text-xs sm:text-sm text-[#524E48] leading-relaxed max-w-2xl">
            Upload a private base portrait once. Every plate stays private to your account unless you export an optional share card.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss Doll Passport setup prompt"
          className="w-8 h-8 rounded-full border border-[#E5E0D8] bg-[#FAF8F5] hover:border-[#141413] flex items-center justify-center text-[#6E6A63] hover:text-[#141413] transition-colors cursor-pointer shrink-0"
        >
          <X size={14} />
        </button>
      </div>

      {/* 3 clean micro-steps */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="rounded-[14px] bg-[#FAF8F5] border border-[#ECE7DF] px-3.5 py-3 flex items-start gap-2.5">
          <span className="w-5 h-5 rounded-full bg-[#0D7A53] text-white font-mono text-[10px] font-semibold flex items-center justify-center shrink-0 mt-0.5">
            1
          </span>
          <div className="space-y-0.5 min-w-0">
            <div className="font-sans text-xs font-semibold text-[#141413]">Upload base portrait</div>
            <div className="font-sans text-[11px] text-[#6E6A63]">Stored privately on your passport.</div>
          </div>
        </div>
        <div className="rounded-[14px] bg-[#FAF8F5] border border-[#ECE7DF] px-3.5 py-3 flex items-start gap-2.5">
          <span className="w-5 h-5 rounded-full bg-[#141413] text-white font-mono text-[10px] font-semibold flex items-center justify-center shrink-0 mt-0.5">
            2
          </span>
          <div className="space-y-0.5 min-w-0">
            <div className="font-sans text-xs font-semibold text-[#141413]">Tap Use Doll Passport</div>
            <div className="font-sans text-[11px] text-[#6E6A63]">On any green-tagged Omni Loop plate.</div>
          </div>
        </div>
        <div className="rounded-[14px] bg-[#FAF8F5] border border-[#ECE7DF] px-3.5 py-3 flex items-start gap-2.5">
          <span className="w-5 h-5 rounded-full bg-[#141413] text-white font-mono text-[10px] font-semibold flex items-center justify-center shrink-0 mt-0.5">
            3
          </span>
          <div className="space-y-0.5 min-w-0">
            <div className="font-sans text-xs font-semibold text-[#141413]">Export optional share card</div>
            <div className="font-sans text-[11px] text-[#6E6A63]">Save private or share a 4:5 card.</div>
          </div>
        </div>
      </div>

      {uploadSuccess && (
        <div className="rounded-[12px] bg-[#0D7A53]/10 border border-[#0D7A53]/25 px-3.5 py-2.5 font-sans text-xs text-[#0D7A53] flex items-center gap-2">
          <Sparkles size={13} className="shrink-0" />
          <span>{uploadSuccess}</span>
        </div>
      )}

      {uploadError && (
        <div className="rounded-[12px] bg-[#8B1E24]/5 border border-[#8B1E24]/25 px-3.5 py-2.5 font-sans text-xs text-[#8B1E24]">
          {uploadError}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2.5">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,.heic,.heif"
          onChange={handleUpload}
          className="hidden"
          aria-label="Upload your private Doll Passport base portrait"
        />
        <button
          type="button"
          disabled={isUploading}
          data-testid="first-time-passport-upload-btn"
          onClick={() => fileInputRef.current?.click()}
          className="min-h-[40px] px-4 rounded-full bg-[#0D7A53] hover:bg-[#0A6242] text-white font-mono text-[10px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
        >
          {isUploading ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
          <span>{isUploading ? 'Saving Portrait…' : 'Upload Base Portrait'}</span>
        </button>

        {onOpenDollPassport && (
          <button
            type="button"
            onClick={onOpenDollPassport}
            className="min-h-[40px] px-4 rounded-full border border-[#D8D3CA] bg-white hover:border-[#141413] text-[#141413] font-mono text-[10px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>Open Doll Passport</span>
            <ArrowRight size={12} />
          </button>
        )}
      </div>
    </section>
  );
};
