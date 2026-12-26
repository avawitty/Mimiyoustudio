import React, { useEffect, useRef, useState } from 'react';
import { ImageOff, Loader2 } from 'lucide-react';
import {
  isHeicOrHeifCandidate,
  repairStoredImageSource,
} from '../utils/imageNormalization';

interface ResilientImageProps
  extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string | null;
  fileName?: string;
  mimeType?: string;
  fallbackLabel?: string;
  onRepaired?: (repaired: {
    dataUrl: string;
    mimeType: string;
    aspectRatio?: string;
  }) => void;
}

// Session-scoped cache so converted HEIC thumbnails render instantaneously across re-renders
const repairedSourceCache = new Map<string, string>();
const inflightRepairs = new Map<
  string,
  Promise<{ dataUrl: string; mimeType: string; aspectRatio?: string; repaired: boolean } | null>
>();

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  fileName,
  mimeType,
  alt = '',
  className = '',
  fallbackLabel = 'Media unavailable',
  onRepaired,
  onError,
  ...rest
}) => {
  const rawSrc = typeof src === 'string' ? src.trim() : '';
  const cacheKey = rawSrc ? `${rawSrc.slice(0, 128)}::${rawSrc.length}::${fileName || ''}` : '';

  const [resolvedSrc, setResolvedSrc] = useState<string>(() => {
    if (!rawSrc) return '';
    return repairedSourceCache.get(cacheKey) || rawSrc;
  });
  const [status, setStatus] = useState<'ready' | 'repairing' | 'broken'>(() =>
    rawSrc ? 'ready' : 'broken'
  );
  const attemptedRepairRef = useRef(false);
  const onRepairedRef = useRef(onRepaired);
  onRepairedRef.current = onRepaired;

  const runRepair = async (sourceToRepair: string, key: string) => {
    if (!sourceToRepair) {
      setStatus('broken');
      return;
    }
    const cached = repairedSourceCache.get(key);
    if (cached) {
      setResolvedSrc(cached);
      setStatus('ready');
      return;
    }

    setStatus('repairing');
    try {
      let promise = inflightRepairs.get(key);
      if (!promise) {
        promise = repairStoredImageSource(sourceToRepair, fileName);
        inflightRepairs.set(key, promise);
      }
      const repaired = await promise;
      inflightRepairs.delete(key);

      if (repaired?.dataUrl) {
        repairedSourceCache.set(key, repaired.dataUrl);
        setResolvedSrc(repaired.dataUrl);
        setStatus('ready');
        onRepairedRef.current?.({
          dataUrl: repaired.dataUrl,
          mimeType: repaired.mimeType,
          aspectRatio: repaired.aspectRatio,
        });
      } else {
        setStatus('broken');
      }
    } catch {
      inflightRepairs.delete(key);
      setStatus('broken');
    }
  };

  useEffect(() => {
    attemptedRepairRef.current = false;
    if (!rawSrc) {
      setResolvedSrc('');
      setStatus('broken');
      return;
    }

    const cached = repairedSourceCache.get(cacheKey);
    if (cached) {
      setResolvedSrc(cached);
      setStatus('ready');
      return;
    }

    // Proactively transcode HEIC/HEIF or octet-stream data URLs on desktop browsers
    const needsProactiveRepair =
      isHeicOrHeifCandidate({ fileName, mimeType, url: rawSrc }) ||
      rawSrc.startsWith('data:application/octet-stream') ||
      rawSrc.startsWith('data:binary/octet-stream') ||
      (rawSrc.startsWith('data:video/mp4') && Boolean(fileName && /\.(heic|heif)$/i.test(fileName)));

    if (needsProactiveRepair) {
      attemptedRepairRef.current = true;
      void runRepair(rawSrc, cacheKey);
    } else {
      setResolvedSrc(rawSrc);
      setStatus('ready');
    }
  }, [rawSrc, cacheKey, fileName, mimeType]);

  if (!rawSrc || !resolvedSrc || status === 'broken') {
    return (
      <div className="w-full h-full p-4 flex flex-col items-center justify-center text-center gap-1.5 text-nous-subtle bg-nous-panel">
        <ImageOff size={18} aria-hidden="true" />
        <span className="block font-mono text-[10px] leading-snug">
          {fallbackLabel}
        </span>
      </div>
    );
  }

  if (status === 'repairing') {
    return (
      <div className="w-full h-full p-4 flex flex-col items-center justify-center text-center gap-1.5 text-nous-subtle bg-nous-panel">
        <Loader2 size={16} className="animate-spin text-[#0D7A53]" aria-hidden="true" />
        <span className="block font-mono text-[10px] leading-snug">
          Preparing preview…
        </span>
      </div>
    );
  }

  return (
    <img
      {...rest}
      src={resolvedSrc || undefined}
      alt={alt}
      referrerPolicy={rest.referrerPolicy || 'no-referrer'}
      className={className}
      onError={(event) => {
        if (!attemptedRepairRef.current && rawSrc) {
          attemptedRepairRef.current = true;
          void runRepair(rawSrc, cacheKey);
          return;
        }
        setStatus('broken');
        onError?.(event);
      }}
    />
  );
};
