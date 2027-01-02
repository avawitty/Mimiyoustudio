import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Clapperboard,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Subtitles,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import { isConstrainedMobileBrowser } from '../utils/mobileRuntime';
import { ZineMetadata } from '../types';
import {
  compileZineTrailerPrompt,
  extractZineTrailerFrames,
  prepareFrameForTrailerUpload,
  TRAILER_DIRECTOR_PRESETS,
  TrailerDirectorPresetId,
  ZineStoryboardFrame,
} from '../utils/zineTrailerDirector';
import {
  pollZineTrailerStatus,
  resolvePlayableTrailerUrl,
  startZineTrailerGeneration,
} from '../services/geminiService';
import {
  ProAtelierBadge,
  ProAtelierUnlockPrompt,
  useProAtelierAccess,
} from './ProAtelierCue';
import { useUser } from '../contexts/UserContext';
import { isCloudUser, uploadPublicTrailerToStorage } from '../services/firebase';
import { dispatchStudioCreditsUpdated, StudioCreditsChip } from './StudioCreditsChip';

export interface RenderedTrailerCut {
  id: string;
  interactionId: string;
  label: string;
  playableUrl: string;
  rawVideoUrl: string;
  mimeType: string;
  aspectRatio: '16:9' | '9:16';
  duration: string;
  resolution: '720p' | '1080p';
  presetId: TrailerDirectorPresetId;
  conditionedFrames: number;
  prompt: string;
  createdAt: number;
  isBlobUrl: boolean;
  /** Durable Firebase Storage public HTTPS URL once uploaded */
  publicVideoUrl?: string;
}

export interface InitialTrailerStoryboardSeed {
  title?: string;
  frames?: ZineStoryboardFrame[];
  aspectRatio?: '16:9' | '9:16';
  presetId?: TrailerDirectorPresetId;
  treatmentPrompt?: string;
}

interface ZineTrailerModalProps {
  isOpen: boolean;
  onClose: () => void;
  zine: ZineMetadata;
  initialStoryboard?: InitialTrailerStoryboardSeed | null;
  onSaveTrailer?: (cut: RenderedTrailerCut, options?: { enableLivingCover?: boolean }) => void;
}

type RenderPhase = 'idle' | 'preparing' | 'rendering' | 'mastering';

const DURATION_OPTIONS: Array<'6s' | '10s' | '15s'> = ['6s', '10s', '15s'];
const RESOLUTION_OPTIONS: Array<'720p' | '1080p'> = ['720p', '1080p'];

function formatElapsed(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function slugifyFilename(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'mimi-zine-edition'
  );
}

export const ZineTrailerModal: React.FC<ZineTrailerModalProps> = ({
  isOpen,
  onClose,
  zine,
  initialStoryboard = null,
  onSaveTrailer,
}) => {
  const { user } = useUser();
  const { hasAtelierAccess, openUnlockModal } = useProAtelierAccess();
  const allFrames = useMemo(() => {
    const extracted = extractZineTrailerFrames(zine);
    if (!initialStoryboard?.frames || initialStoryboard.frames.length === 0) {
      return extracted;
    }
    const seenUrls = new Set<string>();
    const merged: ZineStoryboardFrame[] = [];
    for (const f of [...initialStoryboard.frames, ...extracted]) {
      if (!f?.url || seenUrls.has(f.url)) continue;
      seenUrls.add(f.url);
      merged.push(f);
    }
    return merged.slice(0, 12);
  }, [zine, initialStoryboard]);
  const [selectedFrameIds, setSelectedFrameIds] = useState<string[]>([]);
  const [presetId, setPresetId] = useState<TrailerDirectorPresetId>(
    initialStoryboard?.presetId || 'archival_monograph'
  );
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>(
    initialStoryboard?.aspectRatio || '16:9'
  );
  const [duration, setDuration] = useState<'6s' | '10s' | '15s'>('10s');
  const [resolution, setResolution] = useState<'720p' | '1080p'>('720p');
  const [treatmentPrompt, setTreatmentPrompt] = useState<string>('');
  const [promptDirty, setPromptDirty] = useState(false);

  const [renderPhase, setRenderPhase] = useState<RenderPhase>('idle');
  const [renderStageNote, setRenderStageNote] = useState<string>('');
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  const [cuts, setCuts] = useState<RenderedTrailerCut[]>([]);
  const [activeCutId, setActiveCutId] = useState<string | null>(null);
  const [showTitleOverlay, setShowTitleOverlay] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [enableLivingCover, setEnableLivingCover] = useState<boolean>(
    zine.mediaBindings?.livingCoverEnabled ?? true
  );
  const [savedCutId, setSavedCutId] = useState<string | null>(null);
  const [isSavingToCloud, setIsSavingToCloud] = useState<boolean>(false);
  const [isDownloadingMp4, setIsDownloadingMp4] = useState<boolean>(false);
  const [mp4SaveNotice, setMp4SaveNotice] = useState<string | null>(null);
  const [shareReadyCutId, setShareReadyCutId] = useState<string | null>(null);

  // Multi-turn directorial refinement & extension
  const [continuityNote, setContinuityNote] = useState<string>('');
  const [continuityMode, setContinuityMode] = useState<'extend' | 'refine'>('extend');

  const cancelledRef = useRef<boolean>(false);
  const pollTimerRef = useRef<number | null>(null);
  const elapsedTimerRef = useRef<number | null>(null);
  const blobUrlsRef = useRef<Set<string>>(new Set());
  const cutFilesRef = useRef<Map<string, File>>(new Map());
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const editionTitle = (zine.title || zine.content?.title || 'Untitled Edition').trim();
  const editionSubtitle = (
    zine.subtitle ||
    zine.content?.editorialThesis?.conceptualTension ||
    zine.content?.editorialThesis?.subject ||
    zine.abstract ||
    ''
  ).trim();
  const editionCode = (zine.content?.episodeCode || zine.content?.issueFraction || '').trim();
  const authorCredit = (zine.authorCredit || zine.userHandle || 'MIMI.YOU').trim();

  // Initialize selected storyboard frames (up to 6) whenever the edition or seeded storyboard changes
  useEffect(() => {
    if (initialStoryboard?.frames && initialStoryboard.frames.length > 0) {
      setSelectedFrameIds(initialStoryboard.frames.slice(0, 6).map((f) => f.id));
    } else {
      setSelectedFrameIds(allFrames.slice(0, 6).map((f) => f.id));
    }
    if (initialStoryboard?.presetId) {
      setPresetId(initialStoryboard.presetId);
    }
    if (initialStoryboard?.aspectRatio) {
      setAspectRatio(initialStoryboard.aspectRatio);
    }
    if (initialStoryboard?.treatmentPrompt?.trim()) {
      setTreatmentPrompt(initialStoryboard.treatmentPrompt.trim());
      setPromptDirty(true);
    } else {
      setPromptDirty(false);
    }
    setErrorMessage(null);
    setErrorCode(null);
  }, [zine.id, allFrames, initialStoryboard]);

  const selectedFrames: ZineStoryboardFrame[] = useMemo(() => {
    const idSet = new Set(selectedFrameIds);
    return allFrames.filter((f) => idSet.has(f.id)).slice(0, 6);
  }, [allFrames, selectedFrameIds]);

  // Auto-compile director's treatment unless user has manually edited it
  useEffect(() => {
    if (promptDirty) return;
    setTreatmentPrompt(
      compileZineTrailerPrompt({
        zine,
        presetId,
        aspectRatio,
        selectedFrames,
      })
    );
  }, [zine, presetId, aspectRatio, selectedFrames, promptDirty]);

  // Escape key closes modal when not actively locked
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const clearTimers = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (elapsedTimerRef.current !== null) {
      window.clearInterval(elapsedTimerRef.current);
      elapsedTimerRef.current = null;
    }
  }, []);

  // Revoke any object URLs and clear timers on unmount
  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      clearTimers();
      blobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      blobUrlsRef.current.clear();
      cutFilesRef.current.clear();
    };
  }, [clearTimers]);

  const activeCut = useMemo(
    () => cuts.find((c) => c.id === activeCutId) || cuts[0] || null,
    [cuts, activeCutId]
  );

  const coverPreviewUrl = selectedFrames[0]?.url || allFrames[0]?.url || null;
  const isBusy = renderPhase !== 'idle';

  const toggleFrameSelection = (frameId: string) => {
    if (isBusy) return;
    setSelectedFrameIds((prev) => {
      if (prev.includes(frameId)) {
        return prev.filter((id) => id !== frameId);
      }
      if (prev.length >= 6) {
        return [...prev.slice(1), frameId];
      }
      return [...prev, frameId];
    });
  };

  const handleRecompileTreatment = () => {
    setPromptDirty(false);
    setTreatmentPrompt(
      compileZineTrailerPrompt({
        zine,
        presetId,
        aspectRatio,
        selectedFrames,
      })
    );
  };

  const finalizeRenderedCut = useCallback(
    async (params: {
      interactionId: string;
      rawVideoUrl: string;
      mimeType: string;
      cutAspectRatio: '16:9' | '9:16';
      cutDuration: string;
      cutResolution: '720p' | '1080p';
      conditionedFrames: number;
      promptUsed: string;
      modeLabel: string;
    }) => {
      setRenderPhase('mastering');
      setRenderStageNote('Mastering playback reel…');

      const playableUrl = await resolvePlayableTrailerUrl(params.rawVideoUrl);
      if (cancelledRef.current) {
        if (playableUrl.startsWith('blob:')) URL.revokeObjectURL(playableUrl);
        return;
      }

      const isBlobUrl = playableUrl.startsWith('blob:');
      if (isBlobUrl) {
        blobUrlsRef.current.add(playableUrl);
      }

      const cutId = `cut_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const normalizedMime = params.mimeType && /^video\//i.test(params.mimeType)
        ? params.mimeType
        : 'video/mp4';

      // Pre-cache a typed File synchronously in memory so mobile Save MP4 can invoke
      // navigator.share({ files }) inside the original tap gesture without an async fetch.
      try {
        const blobResp = await fetch(playableUrl);
        if (blobResp.ok) {
          const rawBlob = await blobResp.blob();
          const typedBlob =
            rawBlob.type === normalizedMime
              ? rawBlob
              : new Blob([rawBlob], { type: normalizedMime });
          const filename = `${slugifyFilename(editionTitle)}-${params.modeLabel
            .toLowerCase()
            .replace(/\s+/g, '-')}.mp4`;
          if (typeof File !== 'undefined') {
            cutFilesRef.current.set(
              cutId,
              new File([typedBlob], filename, { type: normalizedMime })
            );
          }
        }
      } catch {
        // Non-fatal: download handler can still fetch or fall back to direct anchor download
      }

      if (cancelledRef.current) {
        cutFilesRef.current.delete(cutId);
        if (isBlobUrl) URL.revokeObjectURL(playableUrl);
        return;
      }

      const nextCut: RenderedTrailerCut = {
        id: cutId,
        interactionId: params.interactionId,
        label: params.modeLabel,
        playableUrl,
        rawVideoUrl: params.rawVideoUrl,
        mimeType: normalizedMime,
        aspectRatio: params.cutAspectRatio,
        duration: params.cutDuration,
        resolution: params.cutResolution,
        presetId,
        conditionedFrames: params.conditionedFrames,
        prompt: params.promptUsed,
        createdAt: Date.now(),
        isBlobUrl,
      };

      setCuts((prev) => [nextCut, ...prev]);
      setActiveCutId(nextCut.id);
      setShareReadyCutId(null);
      setMp4SaveNotice(null);
      setPlaybackError(null);
      setRenderPhase('idle');
      setRenderStageNote('');
      clearTimers();
      dispatchStudioCreditsUpdated();
    },
    [clearTimers, editionTitle, presetId]
  );

  const runTrailerProduction = useCallback(
    async (opts: {
      mode: 'generate' | 'extend' | 'refine';
      promptText: string;
      previousInteractionId?: string;
      overrideDuration?: string;
    }) => {
      if (isBusy) return;
      const cleanPrompt = opts.promptText.trim();
      if (!cleanPrompt) {
        setErrorMessage('Enter a directorial treatment before rendering the trailer.');
        return;
      }

      cancelledRef.current = false;
      clearTimers();
      setErrorMessage(null);
      setErrorCode(null);
      setElapsedSec(0);
      setRenderPhase('preparing');
      setRenderStageNote(
        opts.mode === 'generate'
          ? selectedFrames.length > 0
            ? `Conditioning ${selectedFrames.length} edition ${selectedFrames.length === 1 ? 'plate' : 'plates'}…`
            : 'Compiling editorial cinema treatment…'
          : opts.mode === 'extend'
          ? 'Connecting to previous cut for sequence extension…'
          : 'Applying directorial revision to active cut…'
      );

      const startedAt = Date.now();
      elapsedTimerRef.current = window.setInterval(() => {
        setElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
      }, 1000);

      try {
        let preparedRefs: Array<{ dataUrl?: string; url?: string; label?: string }> = [];
        if (opts.mode === 'generate' && selectedFrames.length > 0) {
          const cappedFrames = selectedFrames.slice(0, 6);
          const batchSize = isConstrainedMobileBrowser() ? 2 : 6;
          const results: Array<{ dataUrl?: string; url?: string; label: string } | null> = [];
          for (let i = 0; i < cappedFrames.length; i += batchSize) {
            if (cancelledRef.current) return;
            const batch = await Promise.all(
              cappedFrames.slice(i, i + batchSize).map((frame) => prepareFrameForTrailerUpload(frame))
            );
            results.push(...batch);
          }
          preparedRefs = results.filter(
            (item): item is { dataUrl?: string; url?: string; label: string } => Boolean(item)
          );
        }

        if (cancelledRef.current) return;

        setRenderPhase('rendering');
        setRenderStageNote(
          opts.mode === 'extend'
            ? 'Rendering extended trailer sequence with Omni Flash…'
            : opts.mode === 'refine'
            ? 'Re-grading & refining trailer cut with Omni Flash…'
            : 'Directing & synthesizing cinematic trailer with Omni Flash…'
        );

        const targetDuration = opts.overrideDuration || duration;
        const job = await startZineTrailerGeneration({
          prompt: cleanPrompt,
          aspectRatio,
          duration: targetDuration,
          resolution,
          referenceImages: preparedRefs,
          previousInteractionId: opts.previousInteractionId,
          mode: opts.mode,
        });

        dispatchStudioCreditsUpdated();
        if (cancelledRef.current) return;

        const cutCount = cuts.length + 1;
        const modeLabel =
          opts.mode === 'extend'
            ? `Extended Cut ${String(cutCount).padStart(2, '0')}`
            : opts.mode === 'refine'
            ? `Director's Cut ${String(cutCount).padStart(2, '0')}`
            : `Take ${String(cutCount).padStart(2, '0')}`;

        if (job.status === 'completed') {
          if (!job.videoUrl) {
            throw new Error('Trailer render completed without a video stream. Please retry.');
          }
          await finalizeRenderedCut({
            interactionId: job.interactionId,
            rawVideoUrl: job.videoUrl,
            mimeType: job.mimeType || 'video/mp4',
            cutAspectRatio: job.aspectRatio || aspectRatio,
            cutDuration: job.duration || targetDuration,
            cutResolution: job.resolution || resolution,
            conditionedFrames: job.conditionedFrames ?? preparedRefs.length,
            promptUsed: cleanPrompt,
            modeLabel,
          });
          if (opts.mode !== 'generate') setContinuityNote('');
          return;
        }

        if (
          job.status === 'failed' ||
          job.status === 'cancelled' ||
          job.status === 'incomplete' ||
          job.status === 'budget_exceeded'
        ) {
          throw new Error(job.error || 'Video trailer rendering failed upstream.');
        }

        if (!job.interactionId) {
          throw new Error('Server did not return a render job identifier.');
        }

        // Poll GET /api/gemini/zine-trailer/:id until completed or failed (up to 6 minutes)
        const maxPollMs = 360_000;
        const pollStartedAt = Date.now();
        let consecutiveTransientErrors = 0;

        const pollLoop = async () => {
          if (cancelledRef.current) return;
          if (Date.now() - pollStartedAt > maxPollMs) {
            clearTimers();
            setRenderPhase('idle');
            setErrorMessage(
              'Trailer rendering timed out after 6 minutes. Please retry with a shorter duration or fewer plates.'
            );
            return;
          }

          try {
            const statusResp = await pollZineTrailerStatus(job.interactionId);
            if (cancelledRef.current) return;
            consecutiveTransientErrors = 0;

            if (statusResp.status === 'completed') {
              if (!statusResp.videoUrl) {
                clearTimers();
                setRenderPhase('idle');
                setErrorMessage('Trailer render completed without a video stream. Please retry.');
                return;
              }
              await finalizeRenderedCut({
                interactionId: statusResp.interactionId || job.interactionId,
                rawVideoUrl: statusResp.videoUrl,
                mimeType: statusResp.mimeType || 'video/mp4',
                cutAspectRatio: statusResp.aspectRatio || aspectRatio,
                cutDuration: statusResp.duration || targetDuration,
                cutResolution: statusResp.resolution || resolution,
                conditionedFrames: job.conditionedFrames ?? preparedRefs.length,
                promptUsed: cleanPrompt,
                modeLabel,
              });
              if (opts.mode !== 'generate') setContinuityNote('');
              return;
            }

            if (
              statusResp.status === 'failed' ||
              statusResp.status === 'cancelled' ||
              statusResp.status === 'incomplete' ||
              statusResp.status === 'budget_exceeded'
            ) {
              clearTimers();
              setRenderPhase('idle');
              setErrorMessage(statusResp.error || 'Trailer synthesis did not complete.');
              return;
            }

            const elapsed = Math.floor((Date.now() - startedAt) / 1000);
            if (elapsed > 45) {
              setRenderStageNote('Compositing motion, lighting & soundscape…');
            } else if (elapsed > 20) {
              setRenderStageNote('Synthesizing cinematic frames & transitions…');
            }

            pollTimerRef.current = window.setTimeout(() => {
              void pollLoop();
            }, 4000);
          } catch (pollErr: any) {
            if (cancelledRef.current) return;
            const errStatus = Number(pollErr?.status || 0);
            const isFatal = errStatus === 401 || errStatus === 403 || errStatus === 404;
            if (!isFatal && consecutiveTransientErrors < 3) {
              consecutiveTransientErrors += 1;
              setRenderStageNote(
                `Reconnecting to render status (${consecutiveTransientErrors}/3)…`
              );
              const backoffMs = 4000 + consecutiveTransientErrors * 2000;
              pollTimerRef.current = window.setTimeout(() => {
                void pollLoop();
              }, backoffMs);
              return;
            }
            clearTimers();
            setRenderPhase('idle');
            setErrorCode(pollErr?.code ? String(pollErr.code) : null);
            setErrorMessage(pollErr?.message || 'Lost connection while checking trailer render.');
          }
        };

        pollTimerRef.current = window.setTimeout(() => {
          void pollLoop();
        }, 4000);
      } catch (err: any) {
        if (cancelledRef.current) return;
        clearTimers();
        setRenderPhase('idle');
        setRenderStageNote('');
        setErrorCode(err?.code ? String(err.code) : null);
        setErrorMessage(err?.message || 'Unable to generate edition trailer.');
        dispatchStudioCreditsUpdated();
      }
    },
    [
      aspectRatio,
      clearTimers,
      cuts.length,
      duration,
      finalizeRenderedCut,
      isBusy,
      resolution,
      selectedFrames,
    ]
  );

  const handleCancelRender = () => {
    cancelledRef.current = true;
    clearTimers();
    setRenderPhase('idle');
    setRenderStageNote('');
  };

  const triggerAnchorDownload = useCallback((url: string, filename: string) => {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = 'noopener';
    anchor.target = '_self';
    document.body.appendChild(anchor);
    anchor.click();
    window.setTimeout(() => {
      if (anchor.parentNode) anchor.parentNode.removeChild(anchor);
    }, 250);
  }, []);

  const flashMp4Notice = useCallback((msg: string) => {
    setMp4SaveNotice(msg);
    window.setTimeout(() => {
      setMp4SaveNotice((prev) => (prev === msg ? null : prev));
    }, 3600);
  }, []);

  const canShareVideoFile = useCallback((file: File): boolean => {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      return false;
    }
    if (typeof navigator.canShare !== 'function') {
      return true;
    }
    try {
      return navigator.canShare({ files: [file] });
    } catch {
      return false;
    }
  }, []);

  const handleDownloadActiveCut = () => {
    if (!activeCut || isDownloadingMp4) return;
    const filename = `${slugifyFilename(editionTitle)}-${activeCut.label
      .toLowerCase()
      .replace(/\s+/g, '-')}.mp4`;
    const normalizedMime = activeCut.mimeType && /^video\//i.test(activeCut.mimeType)
      ? activeCut.mimeType
      : 'video/mp4';
    const mobile = isConstrainedMobileBrowser();
    const cachedFile = cutFilesRef.current.get(activeCut.id) || null;

    // 1. Synchronous native mobile Share Sheet ("Save Video" / "Save to Files") while tap gesture is active
    if (mobile && cachedFile && canShareVideoFile(cachedFile)) {
      setShareReadyCutId(null);
      navigator
        .share({ files: [cachedFile] })
        .then(() => {
          flashMp4Notice('MP4 ready in share sheet.');
        })
        .catch((err: any) => {
          if (err?.name === 'AbortError') return;
          // If Web Share is blocked (e.g. iframe policy), fall back to direct blob download
          triggerAnchorDownload(activeCut.playableUrl, filename);
          flashMp4Notice('Started MP4 download.');
        });
      return;
    }

    // 2. Desktop / non-share browsers with an existing local blob URL
    if (!mobile && activeCut.isBlobUrl) {
      triggerAnchorDownload(activeCut.playableUrl, filename);
      flashMp4Notice('Saved MP4 download.');
      return;
    }

    // 3. Fallback when file isn't cached yet (prepare typed File first, then download or prompt one-tap share)
    setIsDownloadingMp4(true);
    setErrorMessage(null);
    void (async () => {
      try {
        const res = await fetch(activeCut.playableUrl);
        if (!res.ok) {
          throw new Error('Could not prepare the MP4 file for saving.');
        }
        const rawBlob = await res.blob();
        const typedBlob =
          rawBlob.type === normalizedMime
            ? rawBlob
            : new Blob([rawBlob], { type: normalizedMime });

        if (typeof File !== 'undefined') {
          const preparedFile = new File([typedBlob], filename, { type: normalizedMime });
          cutFilesRef.current.set(activeCut.id, preparedFile);
          if (mobile && canShareVideoFile(preparedFile)) {
            // Preserve the user gesture by asking for one fresh tap so iOS Safari opens Save Video reliably
            setShareReadyCutId(activeCut.id);
            flashMp4Notice('MP4 ready — tap Share MP4 to save to Photos or Files.');
            return;
          }
        }

        const freshUrl = URL.createObjectURL(typedBlob);
        blobUrlsRef.current.add(freshUrl);
        triggerAnchorDownload(freshUrl, filename);
        flashMp4Notice('Started MP4 download.');
        // Delay revocation so iOS Safari / Android Chrome finish reading the blob
        window.setTimeout(() => {
          if (blobUrlsRef.current.has(freshUrl)) {
            URL.revokeObjectURL(freshUrl);
            blobUrlsRef.current.delete(freshUrl);
          }
        }, 60_000);
      } catch (err: any) {
        setErrorMessage(
          err?.message || 'Could not save the MP4 trailer on this device. Please try again.'
        );
      } finally {
        setIsDownloadingMp4(false);
      }
    })();
  };

  const handleSaveActiveCut = () => {
    if (!activeCut || !onSaveTrailer || isSavingToCloud) return;
    void (async () => {
      let cutToSave: RenderedTrailerCut = activeCut;
      const shouldUploadPublic =
        !activeCut.publicVideoUrl &&
        Boolean(user?.uid && isCloudUser(user.uid));

      if (shouldUploadPublic && user?.uid) {
        setIsSavingToCloud(true);
        setMp4SaveNotice('Uploading MP4 to public archive…');
        try {
          let videoBlob: Blob | File | null = cutFilesRef.current.get(activeCut.id) || null;
          if (!videoBlob) {
            const sourceUrl = activeCut.playableUrl || activeCut.rawVideoUrl;
            const resp = await fetch(sourceUrl);
            if (resp.ok) {
              const rawBlob = await resp.blob();
              videoBlob =
                rawBlob.type && /^video\//i.test(rawBlob.type)
                  ? rawBlob
                  : new Blob([rawBlob], { type: activeCut.mimeType || 'video/mp4' });
            }
          }
          if (videoBlob) {
            const publicUrl = await uploadPublicTrailerToStorage(
              user.uid,
              zine.id,
              videoBlob,
              `${slugifyFilename(editionTitle)}-${slugifyFilename(activeCut.label)}.mp4`
            );
            if (publicUrl) {
              cutToSave = {
                ...activeCut,
                rawVideoUrl: publicUrl,
                publicVideoUrl: publicUrl,
              };
              setCuts((prev) =>
                prev.map((c) => (c.id === activeCut.id ? cutToSave : c))
              );
              flashMp4Notice('Saved to public storage for permanent playback.');
            } else {
              flashMp4Notice('Attached using session stream (cloud upload skipped).');
            }
          } else {
            flashMp4Notice('Attached using session stream.');
          }
        } catch (err) {
          console.warn('[Trailer Storage] Public upload failed; falling back to session stream:', err);
          flashMp4Notice('Saved to edition (session stream fallback).');
        } finally {
          setIsSavingToCloud(false);
        }
      }

      onSaveTrailer(cutToSave, { enableLivingCover });
      setSavedCutId(activeCut.id);
      window.setTimeout(() => setSavedCutId(null), 3000);
    })();
  };

  const handleRunContinuity = () => {
    if (!activeCut?.interactionId) return;
    const defaultContinuation =
      continuityMode === 'extend'
        ? `Continue seamlessly from the final frame of the "${editionTitle}" edition trailer into a lingering epilogue tableau, gently pulling back to reveal the atmosphere and resting on an evocative final composition.`
        : `Refine the previous cut with richer 35mm tonal depth, more deliberate camera movement, and heightened tactile atmosphere matching "${editionTitle}".`;
    void runTrailerProduction({
      mode: continuityMode,
      promptText: continuityNote.trim() || defaultContinuation,
      previousInteractionId: activeCut.interactionId,
      overrideDuration: continuityMode === 'extend' ? '8s' : undefined,
    });
  };

  const renderCategoryDivider = (params: {
    index?: string;
    category: string;
    heading?: string;
    meta?: React.ReactNode;
    action?: React.ReactNode;
    htmlFor?: string;
  }) => (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2.5">
        {params.index && (
          <span className="font-mono text-[10px] tabular-nums tracking-[0.14em] text-[#D5A3C5] shrink-0">
            {params.index}
          </span>
        )}
        <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-white/55 shrink-0">
          {params.category}
        </span>
        <span className="h-px flex-1 bg-white/12" aria-hidden="true" />
        {params.meta && (
          <span className="font-mono text-[9.5px] tabular-nums text-white/50 shrink-0">
            {params.meta}
          </span>
        )}
        {params.action && <div className="shrink-0">{params.action}</div>}
      </div>
      {params.heading &&
        (params.htmlFor ? (
          <label
            htmlFor={params.htmlFor}
            className="block font-serif text-[17px] leading-snug text-[#FAF8F5] tracking-[0.01em]"
          >
            {params.heading}
          </label>
        ) : (
          <h3 className="font-serif text-[17px] leading-snug text-[#FAF8F5] tracking-[0.01em]">
            {params.heading}
          </h3>
        ))}
    </div>
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[240] bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 lg:p-6 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Cinematic Edition Trailer Studio"
      data-testid="zine-trailer-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isBusy) onClose();
      }}
    >
      <div className="w-full max-w-6xl h-[94dvh] sm:h-auto sm:max-h-[92dvh] bg-[#121111] text-[#F4F0E8] border-t sm:border border-white/15 shadow-2xl flex flex-col overflow-hidden rounded-t-2xl sm:rounded-sm">
        {/* Top Screening Room Header */}
        <header className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0 bg-[#0D0C0C]">
          <div className="min-w-0 flex items-center gap-3">
            <div className="w-9 h-9 rounded-sm bg-[#5C3A52]/35 border border-[#D5A3C5]/25 flex items-center justify-center shrink-0 text-[#E5C6DC]">
              <Clapperboard size={16} />
            </div>
            <div className="min-w-0">
              <div className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#D5A3C5] flex flex-wrap items-center gap-2">
                <span>Edition Screening Room</span>
                {editionCode && (
                  <>
                    <span className="opacity-40" aria-hidden="true">·</span>
                    <span className="truncate">{editionCode}</span>
                  </>
                )}
                <span className="opacity-40" aria-hidden="true">·</span>
                <ProAtelierBadge unlocked={hasAtelierAccess} surface="dark" />
              </div>
              <h2 className="font-serif text-lg sm:text-xl leading-tight truncate text-[#FAF8F5]">
                {editionTitle}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <StudioCreditsChip
              surface="dark"
              onClick={() => openUnlockModal('plans')}
              data-testid="trailer-studio-credits-chip"
            />
            {activeCut && (
              <button
                type="button"
                disabled={isDownloadingMp4}
                onClick={handleDownloadActiveCut}
                className="min-h-[40px] px-3 sm:px-3.5 py-2 bg-[#FAF8F5] hover:bg-white disabled:opacity-65 text-[#141413] font-mono text-[10px] uppercase tracking-[0.16em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                data-testid="trailer-download-btn"
              >
                {isDownloadingMp4 ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Download size={13} />
                )}
                <span className="hidden sm:inline">
                  {isDownloadingMp4
                    ? 'Preparing…'
                    : shareReadyCutId === activeCut.id
                    ? 'Share MP4'
                    : 'Download .mp4'}
                </span>
                <span className="sm:hidden">
                  {isDownloadingMp4
                    ? 'Saving…'
                    : shareReadyCutId === activeCut.id
                    ? 'Share MP4'
                    : 'Save MP4'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Edition Screening Room"
              className="w-10 h-10 inline-flex items-center justify-center rounded-sm border border-white/12 hover:border-white/35 text-white/75 hover:text-white transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </header>

        {/* Main Split Layout: Cinema Screening Stage (Left) + Director's Desk (Right) */}
        <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[minmax(0,1.35fr)_minmax(340px,0.95fr)] overflow-y-auto lg:overflow-hidden">
          {/* LEFT: Cinema Screening Stage */}
          <section className="flex flex-col bg-[#080808] lg:border-r border-white/10 lg:overflow-y-auto">
            <div className="p-4 sm:p-6 flex-1 flex flex-col justify-center space-y-5">
              {/* Stage Category Header */}
              {renderCategoryDivider({
                category: 'Screening Theater',
                meta: `${activeCut?.aspectRatio || aspectRatio} · ${activeCut?.duration || duration} · ${activeCut?.resolution || resolution}`,
              })}

              {/* Letterbox Viewport */}
              <div
                className={`relative mx-auto w-full overflow-hidden border border-white/12 bg-black transition-all ${
                  (activeCut?.aspectRatio || aspectRatio) === '9:16'
                    ? 'max-w-[320px] sm:max-w-[340px] aspect-[9/16]'
                    : 'aspect-video'
                }`}
              >
                {/* 1. Rendered Video Playback */}
                {activeCut?.playableUrl?.trim() && !isBusy ? (
                  <>
                    <video
                      ref={(node) => {
                        videoRef.current = node;
                        if (node) {
                          node.defaultMuted = isMuted;
                          node.muted = isMuted;
                          node.setAttribute('webkit-playsinline', 'true');
                        }
                      }}
                      key={activeCut.id}
                      src={activeCut.playableUrl.trim()}
                      poster={coverPreviewUrl || undefined}
                      controls
                      playsInline
                      muted={isMuted}
                      loop
                      autoPlay
                      preload="metadata"
                      onError={() =>
                        setPlaybackError(
                          'This mobile browser could not decode the trailer stream. Tap Download/MP4 to save or play it directly.'
                        )
                      }
                      onCanPlay={() => setPlaybackError(null)}
                      className="w-full h-full object-contain bg-black"
                      data-testid="zine-trailer-video"
                    />
                    {playbackError && (
                      <div className="absolute inset-0 bg-black/85 flex flex-col items-center justify-center p-5 text-center gap-3 z-20">
                        <AlertCircle size={20} className="text-amber-300" />
                        <p className="text-xs text-white/85 max-w-xs leading-relaxed">
                          {playbackError}
                        </p>
                        <button
                          type="button"
                          disabled={isDownloadingMp4}
                          onClick={handleDownloadActiveCut}
                          className="min-h-[40px] px-4 py-2 bg-[#FAF8F5] disabled:opacity-65 text-[#141413] font-mono text-[10px] uppercase tracking-[0.14em] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {isDownloadingMp4 ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <Download size={13} />
                          )}
                          <span>
                            {isDownloadingMp4
                              ? 'Preparing…'
                              : shareReadyCutId === activeCut.id
                              ? 'Share MP4'
                              : 'Save MP4'}
                          </span>
                        </button>
                      </div>
                    )}
                    {showTitleOverlay && (
                      <div className="pointer-events-none absolute inset-x-0 top-0 p-4 sm:p-5 bg-gradient-to-b from-black/80 via-black/35 to-transparent flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#E5C6DC]/90">
                            {editionCode || 'MIMI.YOU MONOGRAPH'} · Trailer
                          </div>
                          <div className="font-serif text-base sm:text-xl text-white/95 leading-tight truncate mt-0.5">
                            {editionTitle}
                          </div>
                        </div>
                        <div className="font-mono text-[9px] tabular-nums uppercase tracking-[0.16em] text-white/75 shrink-0 pt-0.5">
                          {activeCut.duration} · {activeCut.resolution}
                        </div>
                      </div>
                    )}
                  </>
                ) : isBusy ? (
                  /* 2. Active Synthesis Progress Slate */
                  <div className="relative w-full h-full flex flex-col items-center justify-center p-6 text-center overflow-hidden">
                    {coverPreviewUrl && (
                      <img
                        src={coverPreviewUrl}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover opacity-20 blur-md scale-105"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black via-black/70 to-black/60" />

                    <div className="relative z-10 max-w-md space-y-4">
                      <div className="w-12 h-12 mx-auto rounded-full border border-[#D5A3C5]/40 bg-[#5C3A52]/25 flex items-center justify-center">
                        <Loader2 size={22} className="animate-spin text-[#E5C6DC]" />
                      </div>
                      <div className="space-y-1.5">
                        <div className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#D5A3C5]">
                          {renderPhase === 'preparing'
                            ? '01 · Preparing Storyboard'
                            : renderPhase === 'mastering'
                            ? '03 · Mastering Playback Reel'
                            : '02 · Rendering Cinema Frames'}
                        </div>
                        <h3 className="font-serif text-xl sm:text-2xl text-white">
                          {renderStageNote || 'Synthesizing cinematic trailer…'}
                        </h3>
                        <p className="text-xs text-white/65 leading-relaxed">
                          Video rendering typically completes in 45–120 seconds.
                          {selectedFrames.length > 0 &&
                            ` Grounded in ${selectedFrames.length} edition ${
                              selectedFrames.length === 1 ? 'plate' : 'plates'
                            }.`}
                        </p>
                      </div>

                      <div className="flex items-center justify-center gap-4 pt-1">
                        <span className="font-mono text-[11px] tabular-nums tracking-[0.16em] text-white/80">
                          Elapsed {formatElapsed(elapsedSec)}
                        </span>
                        <span className="h-3.5 w-px bg-white/20" aria-hidden="true" />
                        <button
                          type="button"
                          onClick={handleCancelRender}
                          className="min-h-[38px] px-3.5 py-1.5 border border-white/20 hover:border-white/50 text-white/80 hover:text-white font-mono text-[10px] uppercase tracking-[0.16em] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* 3. Pre-Screening Atmospheric Slate */
                  <div className="relative w-full h-full flex flex-col justify-between p-5 sm:p-7 overflow-hidden">
                    {coverPreviewUrl ? (
                      <img
                        src={coverPreviewUrl}
                        alt={editionTitle}
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover opacity-45 scale-[1.02]"
                      />
                    ) : (
                      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,rgba(92,58,82,0.45),rgba(10,10,10,1)_72%)]" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black via-black/45 to-black/60" />

                    <div className="relative z-10 flex items-center justify-between gap-3 text-[9.5px] font-mono uppercase tracking-[0.2em]">
                      <span className="text-[#E5C6DC] tabular-nums">
                        {aspectRatio} · {duration} · {resolution}
                      </span>
                      <span className="text-white/75 tabular-nums">
                        {selectedFrames.length > 0
                          ? `${selectedFrames.length} Storyboard ${selectedFrames.length === 1 ? 'Plate' : 'Plates'}`
                          : 'Text-Directed Cinema'}
                      </span>
                    </div>

                    <div className="relative z-10 space-y-3 max-w-xl">
                      <div className="space-y-1">
                        <div className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-white/70">
                          {authorCredit} · {zine.tone || 'Archival Edition'}
                        </div>
                        <h3 className="font-serif text-2xl sm:text-4xl text-white leading-[1.08] tracking-tight text-balance">
                          {editionTitle}
                        </h3>
                        {editionSubtitle && (
                          <p className="text-xs sm:text-sm text-white/80 line-clamp-2 leading-relaxed pt-0.5">
                            {editionSubtitle}
                          </p>
                        )}
                      </div>

                      <div className="pt-1 flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            void runTrailerProduction({
                              mode: 'generate',
                              promptText: treatmentPrompt,
                            });
                          }}
                          data-testid="trailer-generate-primary-btn"
                          className="min-h-[44px] px-5 py-2.5 bg-[#FAF8F5] hover:bg-white text-[#141413] font-mono text-[10.5px] font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Play size={13} className="fill-current" />
                          <span>Render Trailer</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Unified Pro Atelier Unlock Prompt when locked */}
              {!hasAtelierAccess && !isBusy && (
                <ProAtelierUnlockPrompt
                  featureName="Cinematic Edition Trailers"
                  description="Direct atmospheric video trailers conditioned on your zine plates with Atelier ($14/mo), or connect your own paid Gemini API key."
                  surface="dark"
                  onOpenPlans={() => openUnlockModal('plans')}
                  onOpenByok={() => openUnlockModal('byok')}
                  testId="trailer-pro-atelier-unlock"
                />
              )}

              {/* Screening Controls Module */}
              {activeCut && !isBusy && (
                <div className="space-y-3 pt-1">
                  {renderCategoryDivider({
                    category: 'Screening Controls',
                    meta: `${activeCut.label} · ${
                      activeCut.conditionedFrames > 0
                        ? `${activeCut.conditionedFrames} plates`
                        : 'text cut'
                    }`,
                  })}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isDownloadingMp4}
                      onClick={handleDownloadActiveCut}
                      data-testid="trailer-controls-save-mp4-btn"
                      className="sm:hidden min-h-[40px] px-3.5 py-2 border border-white/25 bg-[#FAF8F5] text-[#141413] disabled:opacity-65 font-mono text-[9.5px] font-semibold uppercase tracking-[0.15em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {isDownloadingMp4 ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <Download size={13} />
                      )}
                      <span>
                        {isDownloadingMp4
                          ? 'Preparing…'
                          : shareReadyCutId === activeCut.id
                          ? 'Share MP4'
                          : 'Save MP4'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsMuted((prev) => {
                        const next = !prev;
                        if (videoRef.current) {
                          videoRef.current.defaultMuted = next;
                          videoRef.current.muted = next;
                          if (!next) void videoRef.current.play().catch(() => {});
                        }
                        return next;
                      })}
                      data-testid="trailer-mute-toggle"
                      className={`min-h-[38px] px-3 py-1.5 border font-mono text-[9.5px] uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                        !isMuted
                          ? 'border-[#D5A3C5]/50 text-[#F4E6F0]'
                          : 'border-white/10 text-white/60 hover:text-white/90 hover:border-white/25'
                      }`}
                    >
                      {isMuted ? <VolumeX size={12} /> : <Volume2 size={12} />}
                      <span>{isMuted ? 'Muted' : 'Sound'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowTitleOverlay((v) => !v)}
                      className={`min-h-[38px] px-3 py-1.5 border font-mono text-[9.5px] uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                        showTitleOverlay
                          ? 'border-[#D5A3C5]/50 text-[#F4E6F0]'
                          : 'border-white/10 text-white/60 hover:text-white/90 hover:border-white/25'
                      }`}
                    >
                      <Subtitles size={12} />
                      <span>Title</span>
                    </button>

                    {onSaveTrailer && (
                      <>
                        <button
                          type="button"
                          onClick={() => setEnableLivingCover((v) => !v)}
                          data-testid="trailer-living-cover-toggle"
                          className={`min-h-[38px] px-3 py-1.5 border font-mono text-[9.5px] uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                            enableLivingCover
                              ? 'border-emerald-400/45 text-emerald-200'
                              : 'border-white/10 text-white/60 hover:text-white/90 hover:border-white/25'
                          }`}
                        >
                          <Sparkles size={12} />
                          <span>Living Cover</span>
                        </button>

                        <button
                          type="button"
                          disabled={isSavingToCloud}
                          onClick={handleSaveActiveCut}
                          data-testid="trailer-attach-edition-btn"
                          className="min-h-[38px] px-3.5 py-1.5 border border-[#FAF8F5] bg-[#FAF8F5] hover:bg-white disabled:opacity-65 text-[#141413] font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap sm:ml-auto"
                        >
                          {isSavingToCloud ? (
                            <>
                              <Loader2 size={12} className="animate-spin" />
                              <span>Uploading MP4…</span>
                            </>
                          ) : savedCutId === activeCut.id ? (
                            <>
                              <Check size={12} className="text-[#0D7A53]" />
                              <span>
                                {enableLivingCover ? 'Saved Living Cover' : 'Attached'}
                              </span>
                            </>
                          ) : (
                            <>
                              <Film size={12} />
                              <span>
                                {enableLivingCover ? 'Set as Living Cover' : 'Attach to Edition'}
                              </span>
                            </>
                          )}
                        </button>
                      </>
                    )}
                  </div>
                  {mp4SaveNotice && (
                    <p
                      role="status"
                      aria-live="polite"
                      className="text-[11px] font-mono text-emerald-300/95 tracking-[0.04em]"
                    >
                      {mp4SaveNotice}
                    </p>
                  )}
                </div>
              )}

              {/* Session Cut Reel Module */}
              {cuts.length > 1 && (
                <div className="space-y-2.5 pt-1">
                  {renderCategoryDivider({
                    category: 'Screening Reel',
                    meta: `${cuts.length} cuts`,
                  })}
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {cuts.map((cut) => {
                      const isSelected = cut.id === activeCut?.id;
                      return (
                        <button
                          key={cut.id}
                          type="button"
                          onClick={() => setActiveCutId(cut.id)}
                          className={`min-h-[44px] px-3.5 py-2 border text-left shrink-0 transition-colors cursor-pointer ${
                            isSelected
                              ? 'border-[#D5A3C5] bg-[#5C3A52]/35 text-white'
                              : 'border-white/12 bg-white/[0.02] text-white/70 hover:text-white hover:border-white/30'
                          }`}
                        >
                          <div className="font-mono text-[9.5px] uppercase tracking-[0.14em] whitespace-nowrap">
                            {cut.label}
                          </div>
                          <div className="font-mono text-[8.5px] tabular-nums text-white/55 mt-0.5 whitespace-nowrap">
                            {cut.aspectRatio} · {cut.duration} · {cut.resolution}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Post-Production Continuity Module */}
              {activeCut && !isBusy && (
                <div className="space-y-3 pt-1">
                  {renderCategoryDivider({
                    category: 'Post-Production Continuity',
                    heading: 'Extend or Refine Active Cut',
                    action: (
                      <div className="inline-flex border border-white/15 p-0.5 bg-black/40">
                        <button
                          type="button"
                          onClick={() => setContinuityMode('extend')}
                          className={`px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap ${
                            continuityMode === 'extend'
                              ? 'bg-[#FAF8F5] text-[#141413] font-semibold'
                              : 'text-white/65 hover:text-white'
                          }`}
                        >
                          Extend +8s
                        </button>
                        <button
                          type="button"
                          onClick={() => setContinuityMode('refine')}
                          className={`px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap ${
                            continuityMode === 'refine'
                              ? 'bg-[#FAF8F5] text-[#141413] font-semibold'
                              : 'text-white/65 hover:text-white'
                          }`}
                        >
                          Refine Cut
                        </button>
                      </div>
                    ),
                  })}

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={continuityNote}
                      onChange={(e) => setContinuityNote(e.target.value)}
                      placeholder={
                        continuityMode === 'extend'
                          ? 'Describe the next shot (or leave blank for an atmospheric epilogue pull-back)…'
                          : 'Describe lighting, pacing, or camera adjustments for this cut…'
                      }
                      className="flex-1 min-h-[42px] px-3 py-2 bg-black/60 border border-white/15 focus:border-[#D5A3C5] outline-none text-xs text-white placeholder:text-white/40"
                    />
                    <button
                      type="button"
                      onClick={handleRunContinuity}
                      className="min-h-[42px] px-4 py-2 bg-[#5C3A52] hover:bg-[#704764] text-white font-mono text-[10px] uppercase tracking-[0.15em] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      {continuityMode === 'extend' ? <Plus size={13} /> : <Wand2 size={13} />}
                      <span>{continuityMode === 'extend' ? 'Extend Sequence' : 'Apply Revision'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Real Upstream Error Banner */}
              {errorMessage && (
                <div
                  className="p-3.5 bg-red-950/50 border border-red-400/35 text-red-100 flex items-start gap-2.5 text-xs leading-relaxed"
                  role="alert"
                >
                  <AlertCircle size={15} className="text-red-300 shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0 space-y-2.5">
                    <p>{errorMessage}</p>
                    {errorCode &&
                      [
                        'TIER_UPGRADE_OR_BYOK_REQUIRED',
                        'INTRO_ALLOWANCE_EXHAUSTED',
                        'MONTHLY_BUDGET_EXHAUSTED',
                        'DAILY_BUDGET_EXHAUSTED',
                      ].includes(errorCode) && (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openUnlockModal('plans')}
                            className="min-h-[34px] px-3 py-1 bg-[#FAF8F5] hover:bg-white text-[#141413] font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] cursor-pointer whitespace-nowrap"
                          >
                            Plans & Credits
                          </button>
                          <button
                            type="button"
                            onClick={() => openUnlockModal('byok')}
                            className="min-h-[34px] px-3 py-1 border border-white/30 hover:border-white text-white font-mono text-[9.5px] uppercase tracking-[0.14em] cursor-pointer whitespace-nowrap"
                          >
                            Use BYOK Key
                          </button>
                        </div>
                      )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMessage(null);
                      setErrorCode(null);
                    }}
                    aria-label="Dismiss error"
                    className="text-red-200/70 hover:text-white shrink-0 cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* RIGHT: Director's Desk Controls (Modular Categories with Editorial Hairline Dividers) */}
          <aside className="p-4 sm:p-5 lg:p-6 bg-[#141313] lg:overflow-y-auto space-y-6">
            {/* Module 01: Direction & Aesthetic */}
            <div className="space-y-3">
              {renderCategoryDivider({
                index: '01',
                category: 'Direction',
                heading: 'Cinematography & Mood',
              })}
              <div className="grid grid-cols-2 gap-2">
                {TRAILER_DIRECTOR_PRESETS.map((preset) => {
                  const active = preset.id === presetId;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setPresetId(preset.id);
                        setPromptDirty(false);
                      }}
                      className={`p-3 text-left border transition-colors cursor-pointer disabled:opacity-50 ${
                        active
                          ? 'border-[#D5A3C5] bg-[#5C3A52]/25 text-white'
                          : 'border-white/10 bg-white/[0.02] text-white/75 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      <div className="font-mono text-[9.5px] uppercase tracking-[0.14em] font-semibold">
                        {preset.shortLabel}
                      </div>
                      <p className="text-[11px] text-white/60 leading-snug mt-1 line-clamp-2">
                        {preset.tagline}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Module 02: Format & Mastering Specification */}
            <div className="space-y-3">
              {renderCategoryDivider({
                index: '02',
                category: 'Specification',
                heading: 'Format & Master Settings',
                meta: `${aspectRatio} · ${duration} · ${resolution}`,
              })}
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="block font-mono text-[9px] uppercase tracking-[0.18em] text-white/55">
                    Frame Ratio
                  </label>
                  <div className="grid grid-cols-2 gap-1">
                    {(['16:9', '9:16'] as const).map((ratio) => (
                      <button
                        key={ratio}
                        type="button"
                        disabled={isBusy}
                        onClick={() => setAspectRatio(ratio)}
                        className={`min-h-[40px] px-2 py-1.5 border font-mono text-[10px] tabular-nums uppercase tracking-[0.12em] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                          aspectRatio === ratio
                            ? 'border-[#FAF8F5] bg-[#FAF8F5] text-[#141413] font-semibold'
                            : 'border-white/15 text-white/70 hover:border-white/35'
                        }`}
                      >
                        {ratio}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block font-mono text-[9px] uppercase tracking-[0.18em] text-white/55">
                    Duration
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {DURATION_OPTIONS.map((dur) => (
                      <button
                        key={dur}
                        type="button"
                        disabled={isBusy}
                        onClick={() => setDuration(dur)}
                        className={`min-h-[40px] px-1.5 py-1.5 border font-mono text-[10px] tabular-nums uppercase tracking-[0.1em] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                          duration === dur
                            ? 'border-[#FAF8F5] bg-[#FAF8F5] text-[#141413] font-semibold'
                            : 'border-white/15 text-white/70 hover:border-white/35'
                        }`}
                      >
                        {dur}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block font-mono text-[9px] uppercase tracking-[0.18em] text-white/55">
                    Master
                  </label>
                  <div className="grid grid-cols-2 gap-1">
                    {RESOLUTION_OPTIONS.map((resOpt) => (
                      <button
                        key={resOpt}
                        type="button"
                        disabled={isBusy}
                        onClick={() => setResolution(resOpt)}
                        className={`min-h-[40px] px-2 py-1.5 border font-mono text-[10px] tabular-nums uppercase tracking-[0.1em] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                          resolution === resOpt
                            ? 'border-[#FAF8F5] bg-[#FAF8F5] text-[#141413] font-semibold'
                            : 'border-white/15 text-white/70 hover:border-white/35'
                        }`}
                      >
                        {resOpt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Module 03: Visual Reference Storyboard */}
            <div className="space-y-3">
              {renderCategoryDivider({
                index: '03',
                category: 'Visual Reference',
                heading: 'Edition Storyboard Plates',
                meta: `${selectedFrames.length} / 6 selected`,
              })}

              {allFrames.length > 0 ? (
                <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-3 gap-2">
                  {allFrames.map((frame) => {
                    const isSelected = selectedFrameIds.includes(frame.id);
                    const orderIdx = selectedFrameIds.indexOf(frame.id);
                    return (
                      <button
                        key={frame.id}
                        type="button"
                        disabled={isBusy}
                        onClick={() => toggleFrameSelection(frame.id)}
                        title={frame.caption || frame.label}
                        className={`group relative aspect-[4/3] overflow-hidden border transition-all cursor-pointer disabled:opacity-50 ${
                          isSelected
                            ? 'border-[#D5A3C5] ring-1 ring-[#D5A3C5]/60'
                            : 'border-white/12 opacity-55 hover:opacity-90'
                        }`}
                      >
                        <img
                          src={frame.url}
                          alt={frame.label}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-x-0 bottom-0 px-1.5 py-1 bg-gradient-to-t from-black/85 to-transparent flex items-center justify-between gap-1">
                          <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-white truncate">
                            {frame.label}
                          </span>
                          {isSelected && (
                            <span className="w-4 h-4 rounded-full bg-[#D5A3C5] text-[#141413] font-mono text-[8.5px] tabular-nums font-bold inline-flex items-center justify-center shrink-0">
                              {orderIdx + 1}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="p-3 border border-white/10 bg-white/[0.02] text-[11px] text-white/60 leading-relaxed flex items-start gap-2">
                  <ImageIcon size={14} className="text-white/40 shrink-0 mt-0.5" />
                  <span>
                    No photographic plates developed on this edition yet — the trailer will be directed from your edition&apos;s thesis, palette, and prose.
                  </span>
                </div>
              )}
            </div>

            {/* Module 04: Script & Notes */}
            <div className="space-y-3">
              {renderCategoryDivider({
                index: '04',
                category: 'Script & Notes',
                heading: "Director's Treatment Brief",
                htmlFor: 'zine-trailer-treatment',
                action: promptDirty ? (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleRecompileTreatment}
                    className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#D5A3C5] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw size={10} />
                    <span>Reset</span>
                  </button>
                ) : undefined,
              })}
              <textarea
                id="zine-trailer-treatment"
                value={treatmentPrompt}
                onChange={(e) => {
                  setTreatmentPrompt(e.target.value);
                  setPromptDirty(true);
                }}
                disabled={isBusy}
                rows={5}
                className="w-full p-3 bg-black/55 border border-white/15 focus:border-[#D5A3C5] outline-none text-xs leading-relaxed text-white/90 resize-y disabled:opacity-60"
              />
            </div>

            {/* Production Action Footer */}
            <div className="pt-4 border-t border-white/12 pb-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  void runTrailerProduction({
                    mode: 'generate',
                    promptText: treatmentPrompt,
                  });
                }}
                data-testid="trailer-render-submit-btn"
                className="w-full min-h-[46px] px-4 py-3 bg-[#FAF8F5] hover:bg-white disabled:opacity-50 text-[#141413] font-mono text-[10.5px] font-semibold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                {isBusy ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span className="tabular-nums">Rendering Trailer ({formatElapsed(elapsedSec)})</span>
                  </>
                ) : activeCut ? (
                  <>
                    <RefreshCw size={13} />
                    <span className="tabular-nums">Render New Cut ({duration} · {aspectRatio})</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={13} />
                    <span className="tabular-nums">Render Edition Trailer ({duration} · {aspectRatio})</span>
                  </>
                )}
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
