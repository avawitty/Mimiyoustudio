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
          <div className="inline-flex items-center gap-1.5 text-[#0D7A53] font-mono text-[10px] font-semibold uppercase tracking-[0.16em]">
            <UserCheck size={12} />
            <span>Doll Passport · 60-Second Setup</span>
          </div>
          <h3 className="font-serif italic text-xl sm:text-2xl text-[#141413] leading-snug">
            Put your face into the Omni Loop scenes
          </h3>
          <p className="font-sans text-xs sm:text-sm text-[#524E48] leading-relaxed max-w-xl">
            Upload a private base portrait once, then tap <strong className="font-medium text-[#141413]">Use Doll Passport</strong> on any green-tagged plate. Everything stays private until you choose to export or publish.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss Doll Passport setup prompt"
          className="w-8 h-8 rounded-full text-[#6E6A63] hover:text-[#141413] hover:bg-[#FAF8F5] flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <X size={15} />
        </button>
      </div>

      {uploadSuccess && (
        <div className="rounded-xl bg-[#0D7A53]/10 border border-[#0D7A53]/25 px-3.5 py-2.5 font-sans text-xs text-[#0D7A53] flex items-center gap-2">
          <Sparkles size={13} className="shrink-0" />
          <span>{uploadSuccess}</span>
        </div>
      )}

      {uploadError && (
        <div className="rounded-xl bg-[#8B1E24]/5 border border-[#8B1E24]/25 px-3.5 py-2.5 font-sans text-xs text-[#8B1E24]">
          {uploadError}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4 pt-1">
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
          className="min-h-[42px] px-5 rounded-xl bg-[#0D7A53] hover:bg-[#0A6242] text-white font-sans text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
        >
          {isUploading ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
          <span>{isUploading ? 'Saving Portrait…' : 'Upload Base Portrait'}</span>
        </button>

        {onOpenDollPassport && (
          <button
            type="button"
            onClick={onOpenDollPassport}
            className="font-sans text-xs font-medium text-[#524E48] hover:text-[#141413] underline underline-offset-4 inline-flex items-center gap-1 transition-colors cursor-pointer"
          >
            <span>Open full passport</span>
            <ArrowRight size={12} />
          </button>
        )}
      </div>
    </section>
  );
};
