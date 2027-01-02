import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Check,
  Clapperboard,
  Film,
  FolderPlus,
  Image as ImageIcon,
  Layers,
  Loader2,
  MessageSquare,
  Play,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { CinematicFrameSnapshot, ZineMetadata } from '../types';
import type { StandaloneReferenceItem } from '../utils/standaloneImageCompiler';
import {
  TRAILER_DIRECTOR_PRESETS,
  extractZineTrailerFrames,
  type TrailerDirectorPresetId,
} from '../utils/zineTrailerDirector';
import { isMotionVideoUrl } from './LivingMotionCover';
import { resolvePlayableTrailerUrl } from '../services/geminiService';
import { releaseCanvasMemory } from '../utils/mobileRuntime';
import {
  buildStoryboardFromZine,
  compileStoryboardTreatmentBrief,
  createStoryboardId,
  normalizeStoryboardRecord,
  storyboardShotsToTrailerFrames,
  type SalonStoryboardRecord,
  type SalonStoryboardShot,
} from '../services/salonStoryboardStore';
import type { InitialTrailerStoryboardSeed } from './ZineTrailerModal';
import { SalonCinematicPreviewPlayer } from './SalonCinematicPreviewPlayer';
import { QuickActionToolbar } from './QuickActionToolbar';

export interface SalonTrailerStoryboardSuiteProps {
  uid: string;
  mode: 'trailers' | 'storyboards';
  zines: ZineMetadata[];
  isLoadingZines?: boolean;
  storyboards: SalonStoryboardRecord[];
  archiveCatalog: StandaloneReferenceItem[];
  onSaveStoryboard: (board: SalonStoryboardRecord) => Promise<SalonStoryboardRecord[]>;
  onDeleteStoryboard: (storyboardId: string) => Promise<SalonStoryboardRecord[]>;
  onOpenTrailerDirector: (
    zine: ZineMetadata,
    seed?: InitialTrailerStoryboardSeed | null,
    storyboardId?: string
  ) => void;
  onToggleLivingCover: (zine: ZineMetadata, enabled: boolean) => Promise<void>;
  onSaveCinematicSnapshot?: (zine: ZineMetadata, snapshot: CinematicFrameSnapshot) => Promise<void>;
  onDeleteCinematicSnapshot?: (zine: ZineMetadata, snapshotId: string) => Promise<void>;
  onSwitchMode: (nextMode: 'trailers' | 'storyboards') => void;
  onCritiqueInDialogue: (promptText: string) => void;
  onExportToStudio: (brief: string) => void;
  onNotify: (message: string) => void;
}

type TrailerFilter = 'all' | 'with_trailer' | 'ready_to_direct';

async function compressUploadImageForStoryboard(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve(null);
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) {
        resolve(null);
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(rawUrl);
      img.onload = () => {
        const w = img.naturalWidth || 800;
        const h = img.naturalHeight || 600;
        const maxEdge = 900;
        const scale = Math.min(1, maxEdge / Math.max(w, h));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(w * scale));
        canvas.height = Math.max(1, Math.round(h * scale));
        try {
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          let out = canvas.toDataURL('image/webp', 0.84);
          if (!out.startsWith('data:image/webp')) {
            out = canvas.toDataURL('image/jpeg', 0.85);
          }
          resolve(out.length < rawUrl.length ? out : rawUrl);
        } catch {
          resolve(rawUrl);
        } finally {
          releaseCanvasMemory(canvas);
        }
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

function getZineCoverThumb(zine: ZineMetadata): string | null {
  return (
    zine.coverImageUrl ||
    zine.content?.coverMediaUrl ||
    zine.mediaBindings?.coverPlateUrl ||
    zine.mediaBindings?.specimenStillUrl ||
    zine.content?.pages?.[0]?.originalMediaUrl ||
    null
  );
}

function buildSyntheticZineForStoryboard(
  board: SalonStoryboardRecord,
  uid: string
): ZineMetadata {
  return {
    id: board.zineId || `storyboard_host_${board.id}`,
    title: board.zineTitle || board.title || 'Storyboard Reel',
    subtitle: board.logline || undefined,
    tone: 'Chic' as any,
    timestamp: board.updatedAt || Date.now(),
    userId: uid,
    coverImageUrl: board.shots[0]?.url || undefined,
    mediaBindings: {
      posterAspectRatio: board.aspectRatio,
      trailerOrAudioUrl: board.trailerUrl,
      livingCoverEnabled: true,
    },
    content: {
      title: board.zineTitle || board.title || 'Storyboard Reel',
      oracular_mirror: board.logline || 'Curatorial storyboard sequence.',
      pages: board.shots.map((shot, idx) => ({
        pageNumber: idx + 1,
        headline: shot.label,
        subhead: shot.cameraNote,
        bodyCopy: shot.sceneBeat,
        imagePrompt: shot.sceneBeat,
        originalMediaUrl: shot.url,
        layoutType: 'full-bleed',
      })),
    } as any,
  } as ZineMetadata;
}

export const SalonTrailerStoryboardSuite: React.FC<SalonTrailerStoryboardSuiteProps> = ({
  uid,
  mode,
  zines,
  isLoadingZines = false,
  storyboards,
  archiveCatalog,
  onSaveStoryboard,
  onDeleteStoryboard,
  onOpenTrailerDirector,
  onToggleLivingCover,
  onSaveCinematicSnapshot,
  onDeleteCinematicSnapshot,
  onSwitchMode,
  onCritiqueInDialogue,
  onExportToStudio,
  onNotify,
}) => {
  // ---------------- TRAILERS SUITE STATE ----------------
  const [trailerFilter, setTrailerFilter] = useState<TrailerFilter>('all');
  const [screenedZineId, setScreenedZineId] = useState<string | null>(null);
  const [resolvedVideoUrl, setResolvedVideoUrl] = useState<string | null>(null);
  const [isResolvingVideo, setIsResolvingVideo] = useState(false);
  const [videoResolveError, setVideoResolveError] = useState<string | null>(null);
  const [togglingCoverId, setTogglingCoverId] = useState<string | null>(null);

  const zinesWithTrailers = useMemo(
    () => zines.filter((z) => isMotionVideoUrl(z.mediaBindings?.trailerOrAudioUrl)),
    [zines]
  );

  const filteredZines = useMemo(() => {
    if (trailerFilter === 'with_trailer') {
      return zinesWithTrailers;
    }
    if (trailerFilter === 'ready_to_direct') {
      return zines.filter((z) => !isMotionVideoUrl(z.mediaBindings?.trailerOrAudioUrl));
    }
    return zines;
  }, [zines, zinesWithTrailers, trailerFilter]);

  const activeScreenedZine = useMemo(() => {
    if (screenedZineId) {
      const found = zines.find((z) => z.id === screenedZineId);
      if (found) return found;
    }
    return zinesWithTrailers[0] || zines[0] || null;
  }, [zines, zinesWithTrailers, screenedZineId]);

  const activeTrailerRawUrl = activeScreenedZine?.mediaBindings?.trailerOrAudioUrl || null;
  const activeHasTrailer = isMotionVideoUrl(activeTrailerRawUrl);

  // Resolve authenticated trailer media streams cleanly and revoke blob URLs on unmount/switch
  useEffect(() => {
    let cancelled = false;
    let ownedBlobUrl: string | null = null;

    if (!activeTrailerRawUrl || !isMotionVideoUrl(activeTrailerRawUrl)) {
      setResolvedVideoUrl(null);
      setVideoResolveError(null);
      setIsResolvingVideo(false);
      return;
    }

    if (
      activeTrailerRawUrl.startsWith('blob:') ||
      (!activeTrailerRawUrl.startsWith('data:') &&
        !/\/api\/gemini\/zine-trailer\/[^/]+\/media/i.test(activeTrailerRawUrl))
    ) {
      setResolvedVideoUrl(activeTrailerRawUrl);
      setVideoResolveError(null);
      setIsResolvingVideo(false);
      return;
    }

    setIsResolvingVideo(true);
    setVideoResolveError(null);
    void resolvePlayableTrailerUrl(activeTrailerRawUrl)
      .then((playable) => {
        if (cancelled) {
          if (playable.startsWith('blob:')) URL.revokeObjectURL(playable);
          return;
        }
        if (playable.startsWith('blob:')) ownedBlobUrl = playable;
        setResolvedVideoUrl(playable);
      })
      .catch(() => {
        if (!cancelled) {
          setResolvedVideoUrl(null);
          setVideoResolveError('Trailer stream requires an active session or needs to be re-rendered.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsResolvingVideo(false);
      });

    return () => {
      cancelled = true;
      if (ownedBlobUrl) URL.revokeObjectURL(ownedBlobUrl);
    };
  }, [activeTrailerRawUrl]);

  // ---------------- STORYBOARD VAULT STATE ----------------
  const [selectedStoryboardId, setSelectedStoryboardId] = useState<string | null>(
    () => storyboards[0]?.id || null
  );
  const [draftBoard, setDraftBoard] = useState<SalonStoryboardRecord>(() => {
    if (storyboards[0]) return storyboards[0];
    return normalizeStoryboardRecord(
      {
        id: createStoryboardId(),
        title: 'New Edition Storyboard',
        aspectRatio: '16:9',
        directorPresetId: 'archival_monograph',
        logline: '',
        shots: [],
      },
      uid
    );
  });
  const [hasUnsavedBoard, setHasUnsavedBoard] = useState(false);
  const [isSavingBoard, setIsSavingBoard] = useState(false);
  const [savedBoardOk, setSavedBoardOk] = useState(false);
  const [showArchivePicker, setShowArchivePicker] = useState(false);
  const [treatmentOverride, setTreatmentOverride] = useState(false);
  const [activePreviewShotIdx, setActivePreviewShotIdx] = useState<number>(0);
  const [seekToShotSignal, setSeekToShotSignal] = useState<{ shotIndex: number; nonce: number } | null>(null);
  const uploadShotInputRef = useRef<HTMLInputElement | null>(null);
  const [resolvedBoardVideoUrl, setResolvedBoardVideoUrl] = useState<string | null>(null);

  useEffect(() => {
    const raw = draftBoard.trailerUrl;
    let cancelled = false;
    let ownedBlobUrl: string | null = null;
    if (!raw || !isMotionVideoUrl(raw)) {
      setResolvedBoardVideoUrl(null);
      return;
    }
    if (
      raw.startsWith('blob:') ||
      (!raw.startsWith('data:') && !/\/api\/gemini\/zine-trailer\/[^/]+\/media/i.test(raw))
    ) {
      setResolvedBoardVideoUrl(raw);
      return;
    }
    void resolvePlayableTrailerUrl(raw)
      .then((playable) => {
        if (cancelled) {
          if (playable.startsWith('blob:')) URL.revokeObjectURL(playable);
          return;
        }
        if (playable.startsWith('blob:')) ownedBlobUrl = playable;
        setResolvedBoardVideoUrl(playable);
      })
      .catch(() => {
        if (!cancelled) setResolvedBoardVideoUrl(null);
      });
    return () => {
      cancelled = true;
      if (ownedBlobUrl) URL.revokeObjectURL(ownedBlobUrl);
    };
  }, [draftBoard.trailerUrl]);

  // Sync draft when storyboards hydrate for the first time and user hasn't started editing
  useEffect(() => {
    if (!hasUnsavedBoard && storyboards.length > 0 && !selectedStoryboardId) {
      setSelectedStoryboardId(storyboards[0].id);
      setDraftBoard(storyboards[0]);
      setTreatmentOverride(Boolean(storyboards[0].treatmentBrief));
    }
  }, [storyboards, selectedStoryboardId, hasUnsavedBoard]);

  const totalStoryboardSeconds = useMemo(
    () => draftBoard.shots.reduce((sum, s) => sum + (s.durationSec || 2), 0),
    [draftBoard.shots]
  );

  const compiledBrief = useMemo(
    () => compileStoryboardTreatmentBrief(draftBoard),
    [draftBoard]
  );

  const effectiveTreatmentBrief = treatmentOverride
    ? draftBoard.treatmentBrief || compiledBrief
    : compiledBrief;

  const patchDraftBoard = (updater: (prev: SalonStoryboardRecord) => SalonStoryboardRecord) => {
    setDraftBoard((prev) => updater(prev));
    setHasUnsavedBoard(true);
    setSavedBoardOk(false);
  };

  const handleSelectSavedBoard = (board: SalonStoryboardRecord) => {
    setSelectedStoryboardId(board.id);
    setDraftBoard(board);
    setTreatmentOverride(Boolean(board.treatmentBrief));
    setHasUnsavedBoard(false);
    setSavedBoardOk(false);
    setActivePreviewShotIdx(0);
    setSeekToShotSignal(null);
  };

  const handleCreateBlankBoard = () => {
    const fresh = normalizeStoryboardRecord(
      {
        id: createStoryboardId(),
        title: `Storyboard ${storyboards.length + 1}`,
        aspectRatio: '16:9',
        directorPresetId: 'archival_monograph',
        logline: '',
        shots: [],
      },
      uid
    );
    setSelectedStoryboardId(fresh.id);
    setDraftBoard(fresh);
    setTreatmentOverride(false);
    setHasUnsavedBoard(true);
    setSavedBoardOk(false);
  };

  const handleSeedStoryboardFromZine = (zine: ZineMetadata, switchToStoryboards = false) => {
    const existingForZine = storyboards.find((b) => b.zineId === zine.id);
    if (existingForZine) {
      handleSelectSavedBoard(existingForZine);
      if (switchToStoryboards) onSwitchMode('storyboards');
      onNotify(`Loaded saved storyboard for “${zine.title || 'Edition'}”.`);
      return;
    }
    const built = buildStoryboardFromZine(zine, uid);
    setSelectedStoryboardId(built.id);
    setDraftBoard(built);
    setTreatmentOverride(false);
    setHasUnsavedBoard(true);
    setSavedBoardOk(false);
    if (switchToStoryboards) onSwitchMode('storyboards');
    onNotify(
      built.shots.length > 0
        ? `Seeded ${built.shots.length} storyboard shots from “${zine.title || 'Edition'}”. Save to store in Vault.`
        : `Created storyboard draft for “${zine.title || 'Edition'}”. Add archive frames or upload stills below.`
    );
  };

  const handleAddArchiveItemAsShot = (item: StandaloneReferenceItem) => {
    const url = item.imageUrl?.trim();
    if (!url) return;
    patchDraftBoard((prev) => {
      if (prev.shots.length >= 12) return prev;
      const nextShot: SalonStoryboardShot = {
        id: `shot_${Date.now().toString(36)}_${prev.shots.length}`,
        label: item.title.slice(0, 48) || `Shot ${String(prev.shots.length + 1).padStart(2, '0')}`,
        url,
        sceneBeat:
          item.summary?.slice(0, 200) ||
          item.subtitle?.slice(0, 200) ||
          `Reference frame from ${item.sourceCollection}`,
        cameraNote: 'Slow measured push-in across focal texture',
        durationSec: 3,
        sourceKind: 'archive',
      };
      return { ...prev, shots: [...prev.shots, nextShot] };
    });
  };

  const handleUploadShotImage = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('Please upload a PNG, JPEG, or WebP image for storyboard frames.');
      return;
    }
    const compressed = await compressUploadImageForStoryboard(file);
    if (!compressed) {
      onNotify('Could not read uploaded image.');
      return;
    }
    patchDraftBoard((prev) => {
      if (prev.shots.length >= 12) return prev;
      const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 40);
      const nextShot: SalonStoryboardShot = {
        id: `shot_${Date.now().toString(36)}_${prev.shots.length}`,
        label: cleanName || `Shot ${String(prev.shots.length + 1).padStart(2, '0')}`,
        url: compressed,
        sceneBeat: 'Uploaded visual reference frame',
        cameraNote: 'Gentle parallax drift',
        durationSec: 3,
        sourceKind: 'upload',
      };
      return { ...prev, shots: [...prev.shots, nextShot] };
    });
  };

  const handlePullLinkedZinePlates = () => {
    if (!draftBoard.zineId) return;
    const linked = zines.find((z) => z.id === draftBoard.zineId);
    if (!linked) return;
    const extracted = extractZineTrailerFrames(linked);
    if (extracted.length === 0) {
      onNotify('This edition has no developed raster plates yet — add archive or uploaded frames.');
      return;
    }
    patchDraftBoard((prev) => {
      const existingUrls = new Set(prev.shots.map((s) => s.url));
      const added: SalonStoryboardShot[] = [];
      for (const frame of extracted) {
        if (existingUrls.has(frame.url) || prev.shots.length + added.length >= 12) continue;
        added.push({
          id: `shot_${Date.now().toString(36)}_${added.length}`,
          label: frame.label,
          url: frame.url,
          sceneBeat: frame.caption || frame.label,
          cameraNote: 'Measured 35mm dolly glide',
          durationSec: 3,
          sourceKind: 'zine_plate',
        });
      }
      return { ...prev, shots: [...prev.shots, ...added] };
    });
  };

  const handleMoveShot = (idx: number, direction: -1 | 1) => {
    patchDraftBoard((prev) => {
      const target = idx + direction;
      if (target < 0 || target >= prev.shots.length) return prev;
      const copy = [...prev.shots];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return { ...prev, shots: copy };
    });
  };

  const handleUpdateShot = (idx: number, patch: Partial<SalonStoryboardShot>) => {
    patchDraftBoard((prev) => ({
      ...prev,
      shots: prev.shots.map((shot, i) => (i === idx ? { ...shot, ...patch } : shot)),
    }));
  };

  const handleRemoveShot = (idx: number) => {
    patchDraftBoard((prev) => ({
      ...prev,
      shots: prev.shots.filter((_, i) => i !== idx),
    }));
  };

  const handlePersistBoard = async () => {
    setIsSavingBoard(true);
    try {
      const toSave: SalonStoryboardRecord = {
        ...draftBoard,
        treatmentBrief: effectiveTreatmentBrief,
        updatedAt: Date.now(),
      };
      const updatedList = await onSaveStoryboard(toSave);
      const saved = updatedList.find((b) => b.id === toSave.id) || toSave;
      setSelectedStoryboardId(saved.id);
      setDraftBoard(saved);
      setHasUnsavedBoard(false);
      setSavedBoardOk(true);
      onNotify(`Saved storyboard “${saved.title}” to the Salon Storyboard Vault.`);
    } catch {
      onNotify('Could not save storyboard right now. Keep this tab open and retry.');
    } finally {
      setIsSavingBoard(false);
    }
  };

  const handleDeleteCurrentBoard = async () => {
    const deletingId = draftBoard.id;
    const remaining = await onDeleteStoryboard(deletingId);
    if (remaining.length > 0) {
      handleSelectSavedBoard(remaining[0]);
    } else {
      handleCreateBlankBoard();
      setHasUnsavedBoard(false);
    }
    onNotify('Removed storyboard from the Vault.');
  };

  const handleDirectFromStoryboard = async () => {
    const currentToUse: SalonStoryboardRecord = {
      ...draftBoard,
      treatmentBrief: effectiveTreatmentBrief,
    };
    if (hasUnsavedBoard) {
      await handlePersistBoard();
    }
    const linkedZine =
      (currentToUse.zineId ? zines.find((z) => z.id === currentToUse.zineId) : null) ||
      buildSyntheticZineForStoryboard(currentToUse, uid);

    onOpenTrailerDirector(
      linkedZine,
      {
        title: currentToUse.title,
        frames: storyboardShotsToTrailerFrames(currentToUse.shots),
        aspectRatio: currentToUse.aspectRatio,
        presetId: currentToUse.directorPresetId,
        treatmentPrompt: effectiveTreatmentBrief,
      },
      currentToUse.id
    );
  };

  // ============================================================================
  // MODE 01: TRAILERS SUITE (SCREENING ROOM + ARCHIVE REEL LIBRARY)
  // ============================================================================
  if (mode === 'trailers') {
    const screenedCover = activeScreenedZine ? getZineCoverThumb(activeScreenedZine) : null;
    const screenedTitle =
      activeScreenedZine?.title || activeScreenedZine?.content?.title || 'Untitled Edition';
    const screenedRatio =
      activeScreenedZine?.mediaBindings?.posterAspectRatio === '9:16' ? '9:16' : '16:9';
    const livingCoverOn = activeScreenedZine?.mediaBindings?.livingCoverEnabled !== false;
    const linkedStoryboards = activeScreenedZine
      ? storyboards.filter((b) => b.zineId === activeScreenedZine.id)
      : [];
    const primaryLinkedBoard = linkedStoryboards[0] || null;
    const screenedStoryboardShots: SalonStoryboardShot[] =
      primaryLinkedBoard && primaryLinkedBoard.shots.length > 0
        ? primaryLinkedBoard.shots
        : activeScreenedZine
        ? extractZineTrailerFrames(activeScreenedZine).map((frame, idx) => ({
            id: `plate_preview_${activeScreenedZine.id}_${idx}`,
            label: frame.label || `Plate ${String(idx + 1).padStart(2, '0')}`,
            url: frame.url,
            sceneBeat:
              frame.caption ||
              activeScreenedZine.subtitle ||
              activeScreenedZine.content?.oracular_mirror ||
              'Archival editorial plate',
            cameraNote: idx === 0 ? 'Slow opening push-in' : 'Measured 35mm archival drift',
            durationSec: 3,
            sourceKind: 'zine_plate' as const,
          }))
        : [];

    return (
      <div
        data-testid="salon-trailers-suite"
        className="p-4 sm:p-6 space-y-6 min-w-0"
      >
        {/* Suite Overview Strip (Unboxed Metadata, Zero Pills) */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-nous-border/70">
          <div className="space-y-1 min-w-0">
            <h3 className="font-serif text-xl sm:text-2xl italic text-nous-text leading-tight">
              Edition Trailers Suite
            </h3>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-nous-subtle font-mono tabular-nums">
              <span>{zinesWithTrailers.length} rendered {zinesWithTrailers.length === 1 ? 'trailer' : 'trailers'}</span>
              <span aria-hidden="true">·</span>
              <span>{zines.length} archive {zines.length === 1 ? 'edition' : 'editions'}</span>
              <span aria-hidden="true">·</span>
              <span>{storyboards.length} saved {storyboards.length === 1 ? 'storyboard' : 'storyboards'}</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onSwitchMode('storyboards')}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-nous-border bg-nous-base text-xs font-medium text-nous-text hover:border-[#0D7A53] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Clapperboard size={14} />
              <span>Open Storyboard Vault</span>
            </button>
          </div>
        </div>

        {/* Featured Cinema Screening Theater & Storyboard Preview Wrapper */}
        {activeScreenedZine ? (
          <SalonCinematicPreviewPlayer
            key={activeScreenedZine.id}
            title={screenedTitle}
            subtitle={
              activeScreenedZine.subtitle ||
              activeScreenedZine.content?.oracular_mirror ||
              'Direct a cinema trailer grounded in this edition’s plates and storyboard.'
            }
            aspectRatio={screenedRatio}
            videoUrl={activeHasTrailer ? resolvedVideoUrl : null}
            posterUrl={screenedCover}
            isLoadingVideo={isResolvingVideo}
            videoError={videoResolveError}
            storyboardShots={screenedStoryboardShots}
            storyboardLabel={
              primaryLinkedBoard?.title
                ? `Storyboard · ${primaryLinkedBoard.title}`
                : 'Edition Storyboard Preview'
            }
            defaultSource={activeHasTrailer && !videoResolveError ? 'video' : 'storyboard'}
            storyboardId={primaryLinkedBoard?.id}
            savedSnapshots={activeScreenedZine.mediaBindings?.cinematicBookmarks || []}
            onSaveSnapshot={
              onSaveCinematicSnapshot
                ? (snapshot) => onSaveCinematicSnapshot(activeScreenedZine, snapshot)
                : undefined
            }
            onDeleteSnapshot={
              onDeleteCinematicSnapshot
                ? (snapshotId) => onDeleteCinematicSnapshot(activeScreenedZine, snapshotId)
                : undefined
            }
            primaryAction={{
              label: activeHasTrailer ? 'Direct New Cut' : 'Direct Edition Trailer',
              onClick: () => onOpenTrailerDirector(activeScreenedZine),
            }}
            secondaryAction={{
              label: linkedStoryboards.length > 0 ? 'Open Storyboard' : 'Build Storyboard',
              onClick: () => handleSeedStoryboardFromZine(activeScreenedZine, true),
            }}
            footerSlot={
              <div className="px-4 sm:px-5 py-3.5 border-t border-white/10 bg-[#171615] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="font-serif text-base sm:text-lg text-white truncate">
                    {screenedTitle}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-white/65 tabular-nums">
                    <span>
                      {activeHasTrailer
                        ? `Trailer Attached · ${screenedRatio}`
                        : screenedStoryboardShots.length > 0
                        ? `Storyboard Animatic · ${screenedStoryboardShots.length} shots`
                        : 'No Trailer Cut Yet'}
                    </span>
                    {activeHasTrailer && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{livingCoverOn ? 'Living Cover On' : 'Static Cover'}</span>
                      </>
                    )}
                    {linkedStoryboards.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{linkedStoryboards.length} linked storyboard</span>
                      </>
                    )}
                  </div>
                  {videoResolveError && (
                    <p className="text-[11px] text-amber-300/90 pt-0.5">{videoResolveError}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    data-testid="salon-screen-direct-trailer-btn"
                    onClick={() => onOpenTrailerDirector(activeScreenedZine)}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0D7A53] hover:bg-[#0A6242] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Film size={13} />
                    <span>{activeHasTrailer ? 'Direct / Cut' : 'Direct Trailer'}</span>
                  </button>
                  {activeHasTrailer && (
                    <button
                      type="button"
                      disabled={togglingCoverId === activeScreenedZine.id}
                      onClick={async () => {
                        setTogglingCoverId(activeScreenedZine.id);
                        try {
                          await onToggleLivingCover(activeScreenedZine, !livingCoverOn);
                        } finally {
                          setTogglingCoverId(null);
                        }
                      }}
                      className="min-h-[44px] px-3 py-2 rounded-xl border border-white/20 hover:border-white/45 text-white/90 text-xs font-medium cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      {livingCoverOn ? 'Living Cover: On' : 'Living Cover: Off'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleSeedStoryboardFromZine(activeScreenedZine, true)}
                    className="min-h-[44px] px-3 py-2 rounded-xl border border-white/20 hover:border-white/45 text-white/90 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Clapperboard size={13} />
                    <span>Storyboard</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onCritiqueInDialogue(
                        `Critique the pacing, opening shot, and visual rhythm for the trailer of "${screenedTitle}". Premise: ${
                          activeScreenedZine.subtitle ||
                          activeScreenedZine.content?.oracular_mirror ||
                          'Archival editorial edition.'
                        }`
                      )
                    }
                    className="min-h-[44px] px-3 py-2 rounded-xl border border-white/20 hover:border-white/45 text-white/80 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <MessageSquare size={13} />
                    <span>Critique</span>
                  </button>
                </div>
              </div>
            }
          />
        ) : (
          <div className="rounded-2xl border border-nous-border/75 bg-nous-base p-6 text-center space-y-3">
            <Film size={24} className="mx-auto text-nous-subtle" />
            <div className="space-y-1">
              <p className="font-serif text-lg text-nous-text">No Editions in Archive Yet</p>
              <p className="text-xs text-nous-subtle max-w-md mx-auto leading-relaxed">
                {isLoadingZines
                  ? 'Loading your saved editions…'
                  : 'Create a zine in Studio or start a standalone storyboard in the Storyboard Vault to direct your first trailer.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSwitchMode('storyboards')}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0D7A53] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} />
              <span>Start a Storyboard</span>
            </button>
          </div>
        )}

        {/* Filter Controls for Edition Reels */}
        {zines.length > 0 && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <h4 className="font-serif text-lg italic text-nous-text">
                Archive Editions &amp; Trailer Reels
              </h4>
              <div
                role="group"
                aria-label="Filter editions by trailer status"
                className="flex items-center gap-1 p-1 rounded-xl bg-nous-base border border-nous-border overflow-x-auto no-scrollbar"
              >
                {(
                  [
                    { id: 'all', label: `All (${zines.length})` },
                    { id: 'with_trailer', label: `Trailers (${zinesWithTrailers.length})` },
                    {
                      id: 'ready_to_direct',
                      label: `Needs Cut (${Math.max(0, zines.length - zinesWithTrailers.length)})`,
                    },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTrailerFilter(item.id)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      trailerFilter === item.id
                        ? 'bg-nous-text text-nous-base'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredZines.length === 0 ? (
              <div className="rounded-2xl border border-nous-border/70 bg-nous-base/60 p-5 text-xs text-nous-subtle text-center">
                No editions match this filter yet. Select an edition from All to direct its trailer.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {filteredZines.map((zine) => {
                  const hasTrailer = isMotionVideoUrl(zine.mediaBindings?.trailerOrAudioUrl);
                  const cover = getZineCoverThumb(zine);
                  const isSelected = activeScreenedZine?.id === zine.id;
                  const title = zine.title || zine.content?.title || 'Untitled Edition';
                  const plateCount = extractZineTrailerFrames(zine).length;
                  const sbCount = storyboards.filter((b) => b.zineId === zine.id).length;

                  return (
                    <article
                      key={zine.id}
                      data-testid={`salon-trailer-edition-card-${zine.id}`}
                      className={`rounded-2xl border p-3.5 flex flex-col justify-between gap-3 transition-colors min-w-0 ${
                        isSelected
                          ? 'border-[#0D7A53] bg-[#0D7A53]/5'
                          : 'border-nous-border/80 bg-nous-base/65 hover:border-nous-text/35'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => setScreenedZineId(zine.id)}
                          aria-label={`Select ${title} on screening stage`}
                          className="relative w-20 h-24 rounded-xl overflow-hidden bg-stone-900 border border-nous-border/60 shrink-0 cursor-pointer group"
                        >
                          {cover ? (
                            <img
                              src={cover}
                              alt={title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-white/40">
                              <BookOpen size={16} />
                            </div>
                          )}
                          {hasTrailer && (
                            <span className="absolute inset-0 bg-black/35 flex items-center justify-center text-white group-hover:bg-black/20 transition-colors">
                              <Play size={16} className="fill-current" />
                            </span>
                          )}
                        </button>

                        <div className="min-w-0 flex-1 space-y-1">
                          <h5 className="font-serif text-base text-nous-text leading-snug line-clamp-2">
                            {title}
                          </h5>
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-mono text-nous-subtle tabular-nums">
                            <span className={hasTrailer ? 'text-[#0D7A53] dark:text-emerald-400 font-semibold' : ''}>
                              {hasTrailer ? 'Trailer Ready' : 'No Cut Yet'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{plateCount} {plateCount === 1 ? 'plate' : 'plates'}</span>
                            {sbCount > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{sbCount} board</span>
                              </>
                            )}
                          </div>
                          {zine.subtitle && (
                            <p className="text-xs text-nous-subtle line-clamp-2 leading-relaxed">
                              {zine.subtitle}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-nous-border/50">
                        <button
                          type="button"
                          onClick={() => setScreenedZineId(zine.id)}
                          className="min-h-[40px] flex-1 px-3 py-1.5 rounded-xl border border-nous-border bg-nous-surface text-xs font-medium text-nous-text hover:border-[#0D7A53] cursor-pointer whitespace-nowrap"
                        >
                          {hasTrailer ? 'Screen Reel' : 'Preview Slate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenTrailerDirector(zine)}
                          className="min-h-[40px] flex-1 px-3 py-1.5 rounded-xl bg-nous-text text-nous-base text-xs font-medium hover:opacity-90 cursor-pointer whitespace-nowrap"
                        >
                          {hasTrailer ? 'New Cut' : 'Direct Trailer'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSeedStoryboardFromZine(zine, true)}
                          aria-label={`Open storyboard for ${title}`}
                          className="min-h-[40px] min-w-[40px] px-2.5 py-1.5 rounded-xl border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text hover:border-[#0D7A53] inline-flex items-center justify-center cursor-pointer"
                          title="Build or open storyboard"
                        >
                          <Clapperboard size={14} />
                        </button>
                      </div>
                      <QuickActionToolbar
                        itemId={`salon-edition-${zine.id}`}
                        title={title}
                        shareUrl={
                          typeof window !== 'undefined'
                            ? `${window.location.origin}${zine.slug ? `/z/${zine.slug}` : `/?zine=${encodeURIComponent(zine.id)}`}`
                            : `https://mimi.you${zine.slug ? `/z/${zine.slug}` : `/?zine=${encodeURIComponent(zine.id)}`}`
                        }
                        shareText={zine.subtitle || zine.abstract || undefined}
                        userId={uid}
                        imageUrl={cover || undefined}
                        tags={['salon', 'trailer']}
                        compact
                        showCopyLink={false}
                        data-testid={`salon-edition-quick-actions-${zine.id}`}
                      />
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ============================================================================
  // MODE 02: STORYBOARD VAULT (SEQUENCE EDITOR + SHOT TABLE + TRAILER HANDOFF)
  // ============================================================================
  const linkedZineObj = draftBoard.zineId
    ? zines.find((z) => z.id === draftBoard.zineId) || null
    : null;

  return (
    <div
      data-testid="salon-storyboard-vault"
      className="p-4 sm:p-6 space-y-6 min-w-0"
    >
      {/* Vault Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-nous-border/70">
        <div className="space-y-1 min-w-0">
          <h3 className="font-serif text-xl sm:text-2xl italic text-nous-text leading-tight">
            Storyboard Vault
          </h3>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-nous-subtle font-mono tabular-nums">
            <span>{storyboards.length} saved {storyboards.length === 1 ? 'board' : 'boards'}</span>
            <span aria-hidden="true">·</span>
            <span>{draftBoard.shots.length} shots in active sequence</span>
            <span aria-hidden="true">·</span>
            <span>{totalStoryboardSeconds}s runtime</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="salon-storyboard-new-btn"
            onClick={handleCreateBlankBoard}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-nous-border bg-nous-base text-xs font-medium text-nous-text hover:border-[#0D7A53] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus size={14} />
            <span>New Board</span>
          </button>
          {zines.length > 0 && (
            <select
              aria-label="Import storyboard from a zine"
              value=""
              onChange={(e) => {
                const found = zines.find((z) => z.id === e.target.value);
                if (found) handleSeedStoryboardFromZine(found, false);
              }}
              className="min-h-[44px] max-w-[220px] px-3 py-2 rounded-xl border border-nous-border bg-nous-base text-xs text-nous-text focus:outline-none focus:border-[#0D7A53]"
            >
              <option value="">Import from Zine…</option>
              {zines.map((z) => (
                <option key={z.id} value={z.id}>
                  {(z.title || z.content?.title || 'Untitled').slice(0, 44)}
                </option>
              ))}
            </select>
          )}
          <QuickActionToolbar
            itemId={`salon-storyboard-${draftBoard.id}`}
            title={draftBoard.title || 'Untitled Storyboard'}
            shareUrl={
              typeof window !== 'undefined'
                ? `${window.location.origin}/?storyboard=${encodeURIComponent(draftBoard.id)}`
                : `https://mimi.you/?storyboard=${encodeURIComponent(draftBoard.id)}`
            }
            shareText={
              draftBoard.logline ||
              `${draftBoard.shots.length} shots · ${totalStoryboardSeconds}s sequence`
            }
            userId={uid}
            imageUrl={draftBoard.shots[0]?.url || undefined}
            tags={['salon', 'storyboard']}
            compact
            showCopyLink={false}
            data-testid="salon-storyboard-quick-actions"
          />
        </div>
      </div>

      {/* Saved Storyboards Horizontal Shelf */}
      {storyboards.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-medium text-nous-subtle">Saved Storyboards</div>
          <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
            {storyboards.map((board) => {
              const active = board.id === draftBoard.id;
              const thumb = board.shots[0]?.url || null;
              const runtime = board.shots.reduce((acc, s) => acc + (s.durationSec || 2), 0);
              return (
                <button
                  key={board.id}
                  type="button"
                  data-testid={`salon-saved-storyboard-${board.id}`}
                  onClick={() => handleSelectSavedBoard(board)}
                  className={`min-w-[200px] max-w-[230px] shrink-0 rounded-2xl border p-2.5 text-left transition-colors cursor-pointer flex items-center gap-2.5 ${
                    active
                      ? 'border-[#0D7A53] bg-[#0D7A53]/8'
                      : 'border-nous-border/75 bg-nous-base hover:border-nous-text/35'
                  }`}
                >
                  <div className="w-12 h-14 rounded-lg overflow-hidden bg-stone-900 border border-nous-border/50 shrink-0 flex items-center justify-center">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={board.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Clapperboard size={15} className="text-white/50" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-xs font-medium text-nous-text truncate">{board.title}</div>
                    <div className="text-[11px] font-mono text-nous-subtle tabular-nums truncate">
                      {board.shots.length} shots · {runtime}s · {board.aspectRatio}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Live Cinematic Storyboard Playback Preview */}
      <SalonCinematicPreviewPlayer
        key={`board_preview_${draftBoard.id}`}
        title={draftBoard.title || 'Untitled Storyboard'}
        subtitle={draftBoard.logline || undefined}
        aspectRatio={draftBoard.aspectRatio}
        videoUrl={resolvedBoardVideoUrl}
        posterUrl={draftBoard.shots[0]?.url || (linkedZineObj ? getZineCoverThumb(linkedZineObj) : null)}
        storyboardShots={draftBoard.shots}
        storyboardLabel={draftBoard.title || 'Storyboard Animatic'}
        defaultSource="storyboard"
        seekToShotSignal={seekToShotSignal}
        onActiveShotChange={setActivePreviewShotIdx}
        storyboardId={draftBoard.id}
        savedSnapshots={
          (linkedZineObj || activeScreenedZine || zines[0])?.mediaBindings?.cinematicBookmarks || []
        }
        onSaveSnapshot={
          onSaveCinematicSnapshot && (linkedZineObj || activeScreenedZine || zines[0])
            ? (snapshot) =>
                onSaveCinematicSnapshot(
                  (linkedZineObj || activeScreenedZine || zines[0])!,
                  snapshot
                )
            : undefined
        }
        onDeleteSnapshot={
          onDeleteCinematicSnapshot && (linkedZineObj || activeScreenedZine || zines[0])
            ? (snapshotId) =>
                onDeleteCinematicSnapshot(
                  (linkedZineObj || activeScreenedZine || zines[0])!,
                  snapshotId
                )
            : undefined
        }
        emptyHeadline="Cinematic Storyboard Preview"
        emptyDescription="Add frames from your archive, pull linked zine plates, or upload stills below to preview your sequence with timed camera motion."
      />

      {/* Storyboard Metadata Form */}
      <div className="rounded-2xl border border-nous-border/80 bg-nous-base/60 p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label className="space-y-1.5 block min-w-0">
            <span className="text-xs font-medium text-nous-subtle">Storyboard Title</span>
            <input
              type="text"
              data-testid="salon-storyboard-title-input"
              value={draftBoard.title}
              onChange={(e) => patchDraftBoard((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="e.g. Monumental Custody — Opening Reel"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-nous-border bg-nous-surface text-base sm:text-sm text-nous-text focus:outline-none focus:border-[#0D7A53]"
            />
          </label>

          <label className="space-y-1.5 block min-w-0">
            <span className="text-xs font-medium text-nous-subtle">Linked Zine Edition</span>
            <select
              value={draftBoard.zineId || ''}
              onChange={(e) => {
                const chosen = zines.find((z) => z.id === e.target.value);
                patchDraftBoard((prev) => ({
                  ...prev,
                  zineId: chosen?.id,
                  zineTitle: chosen ? chosen.title || chosen.content?.title : undefined,
                }));
              }}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-nous-border bg-nous-surface text-base sm:text-sm text-nous-text focus:outline-none focus:border-[#0D7A53]"
            >
              <option value="">Standalone Storyboard (Unlinked)</option>
              {zines.map((z) => (
                <option key={z.id} value={z.id}>
                  {(z.title || z.content?.title || 'Untitled').slice(0, 52)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-nous-subtle block">Director Grammar</span>
            <div className="grid grid-cols-2 gap-1.5">
              {TRAILER_DIRECTOR_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    patchDraftBoard((prev) => ({ ...prev, directorPresetId: preset.id }))
                  }
                  className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer truncate ${
                    draftBoard.directorPresetId === preset.id
                      ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                      : 'border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {preset.shortLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-nous-subtle block">Cinema Framing</span>
            <div className="grid grid-cols-2 gap-2">
              {(['16:9', '9:16'] as const).map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  onClick={() => patchDraftBoard((prev) => ({ ...prev, aspectRatio: ratio }))}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-mono transition-colors cursor-pointer ${
                    draftBoard.aspectRatio === ratio
                      ? 'border-[#0D7A53] bg-[#0D7A53] text-white font-semibold'
                      : 'border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {ratio === '16:9' ? '16:9 Widescreen' : '9:16 Vertical'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <label className="space-y-1.5 block">
          <span className="text-xs font-medium text-nous-subtle">Logline &amp; Emotional Arc</span>
          <textarea
            value={draftBoard.logline}
            onChange={(e) => patchDraftBoard((prev) => ({ ...prev, logline: e.target.value }))}
            rows={2}
            placeholder="Describe the narrative progression, mood shift, or closing image for this trailer..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-nous-border bg-nous-surface font-serif text-base sm:text-sm text-nous-text focus:outline-none focus:border-[#0D7A53] resize-y"
          />
        </label>
      </div>

      {/* Shot Sequence Toolbar & Cards */}
      <div className="space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="space-y-0.5">
            <h4 className="font-serif text-lg italic text-nous-text">Shot Sequence</h4>
            <p className="text-xs text-nous-subtle">
              Up to 12 frames stored here; top 6 condition the Trailer Director.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={uploadShotInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                void handleUploadShotImage(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => uploadShotInputRef.current?.click()}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-nous-border bg-nous-base text-xs font-medium text-nous-text hover:border-[#0D7A53] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Upload size={13} />
              <span>Upload Frame</span>
            </button>
            <button
              type="button"
              onClick={() => setShowArchivePicker((v) => !v)}
              className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                showArchivePicker
                  ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                  : 'border-nous-border bg-nous-base text-nous-text hover:border-[#0D7A53]'
              }`}
            >
              <FolderPlus size={13} />
              <span>Add from Archive</span>
            </button>
            {linkedZineObj && (
              <button
                type="button"
                onClick={handlePullLinkedZinePlates}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-nous-border bg-nous-base text-xs font-medium text-nous-text hover:border-[#0D7A53] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Layers size={13} />
                <span>Pull Zine Plates</span>
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Archive Frame Picker */}
        {showArchivePicker && (
          <div className="rounded-2xl border border-nous-border bg-nous-base p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-nous-text">
                Tap any archive specimen or plate to append to this storyboard
              </span>
              <button
                type="button"
                onClick={() => setShowArchivePicker(false)}
                className="min-h-[36px] px-2.5 text-xs text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                Close
              </button>
            </div>
            {archiveCatalog.filter((item) => Boolean(item.imageUrl)).length === 0 ? (
              <p className="text-xs text-nous-subtle">
                No visual specimens found in your archive yet. Upload a frame directly instead.
              </p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 max-h-56 overflow-y-auto pr-1">
                {archiveCatalog
                  .filter((item) => Boolean(item.imageUrl))
                  .slice(0, 20)
                  .map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleAddArchiveItemAsShot(item)}
                      className="group relative aspect-[4/5] rounded-xl overflow-hidden border border-nous-border/70 hover:border-[#0D7A53] cursor-pointer text-left"
                    >
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-x-0 bottom-0 p-1.5 bg-gradient-to-t from-black/85 to-transparent">
                        <span className="text-[10px] text-white line-clamp-1">{item.title}</span>
                      </div>
                    </button>
                  ))}
              </div>
            )}
          </div>
        )}

        {/* Shot Cards */}
        {draftBoard.shots.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-nous-border bg-nous-base/40 p-6 text-center space-y-2">
            <ImageIcon size={20} className="mx-auto text-nous-subtle" />
            <p className="text-sm font-serif text-nous-text">No storyboard shots yet</p>
            <p className="text-xs text-nous-subtle max-w-md mx-auto">
              Import plates from a saved zine, pick visual specimens from your Archive, or upload reference frames to compose your shot-by-shot trailer blueprint.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {draftBoard.shots.map((shot, idx) => (
              <div
                key={shot.id}
                data-testid={`salon-storyboard-shot-${idx}`}
                className={`rounded-2xl border p-3.5 space-y-3 min-w-0 transition-colors ${
                  activePreviewShotIdx === idx
                    ? 'border-[#0D7A53] bg-[#0D7A53]/5'
                    : 'border-nous-border/80 bg-nous-base'
                }`}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setSeekToShotSignal((prev) => ({
                        shotIndex: idx,
                        nonce: (prev?.nonce || 0) + 1,
                      }))
                    }
                    title={`Preview Shot ${String(idx + 1).padStart(2, '0')} in cinema player`}
                    aria-label={`Preview shot ${idx + 1} in cinema player`}
                    className="group relative w-24 h-20 rounded-xl overflow-hidden bg-stone-900 border border-nous-border/60 shrink-0 cursor-pointer"
                  >
                    <img
                      src={shot.url}
                      alt={shot.label}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/75 text-[10px] font-mono text-white tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="absolute inset-0 bg-black/0 group-hover:bg-black/30 flex items-center justify-center transition-colors">
                      <Play size={14} className="text-white opacity-0 group-hover:opacity-100 fill-current transition-opacity" />
                    </span>
                  </button>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <input
                      type="text"
                      aria-label={`Shot ${idx + 1} label`}
                      value={shot.label}
                      onChange={(e) => handleUpdateShot(idx, { label: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-nous-border bg-nous-surface text-xs font-medium text-nous-text focus:outline-none focus:border-[#0D7A53]"
                    />
                    <div className="flex items-center justify-between gap-1.5">
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-mono text-nous-subtle">
                        <span>Sec</span>
                        <input
                          type="number"
                          min={1}
                          max={30}
                          value={shot.durationSec}
                          onChange={(e) =>
                            handleUpdateShot(idx, {
                              durationSec: Math.max(1, Math.min(30, Number(e.target.value) || 2)),
                            })
                          }
                          className="w-14 px-2 py-1 rounded-lg border border-nous-border bg-nous-surface text-xs text-nous-text tabular-nums"
                        />
                      </label>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveShot(idx, -1)}
                          aria-label={`Move shot ${idx + 1} earlier`}
                          className="min-h-[36px] min-w-[36px] rounded-lg border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text disabled:opacity-35 inline-flex items-center justify-center cursor-pointer"
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === draftBoard.shots.length - 1}
                          onClick={() => handleMoveShot(idx, 1)}
                          aria-label={`Move shot ${idx + 1} later`}
                          className="min-h-[36px] min-w-[36px] rounded-lg border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text disabled:opacity-35 inline-flex items-center justify-center cursor-pointer"
                        >
                          <ArrowDown size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveShot(idx)}
                          aria-label={`Remove shot ${idx + 1}`}
                          className="min-h-[36px] min-w-[36px] rounded-lg border border-nous-border bg-nous-surface text-nous-subtle hover:text-red-600 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <input
                    type="text"
                    aria-label={`Shot ${idx + 1} scene beat`}
                    value={shot.sceneBeat}
                    onChange={(e) => handleUpdateShot(idx, { sceneBeat: e.target.value })}
                    placeholder="Scene beat / visual action..."
                    className="w-full px-2.5 py-2 rounded-lg border border-nous-border bg-nous-surface text-xs text-nous-text focus:outline-none focus:border-[#0D7A53]"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      aria-label={`Shot ${idx + 1} camera note`}
                      value={shot.cameraNote}
                      onChange={(e) => handleUpdateShot(idx, { cameraNote: e.target.value })}
                      placeholder="Camera movement (e.g. slow dolly)"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-nous-border bg-nous-surface text-xs text-nous-text focus:outline-none focus:border-[#0D7A53]"
                    />
                    <input
                      type="text"
                      aria-label={`Shot ${idx + 1} audio cue`}
                      value={shot.audioCue || ''}
                      onChange={(e) => handleUpdateShot(idx, { audioCue: e.target.value })}
                      placeholder="Sound cue (optional)"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-nous-border bg-nous-surface text-xs text-nous-text focus:outline-none focus:border-[#0D7A53]"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Compiled Director's Treatment Brief */}
      <div className="rounded-2xl border border-nous-border/80 bg-nous-base/60 p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-nous-text">Director&apos;s Treatment Brief</span>
          {treatmentOverride && (
            <button
              type="button"
              onClick={() => {
                setTreatmentOverride(false);
                patchDraftBoard((prev) => ({ ...prev, treatmentBrief: undefined }));
              }}
              className="text-xs text-[#0D7A53] dark:text-emerald-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw size={11} />
              <span>Recompile from shots</span>
            </button>
          )}
        </div>
        <textarea
          value={effectiveTreatmentBrief}
          onChange={(e) => {
            setTreatmentOverride(true);
            patchDraftBoard((prev) => ({ ...prev, treatmentBrief: e.target.value }));
          }}
          rows={4}
          className="w-full px-3.5 py-2.5 rounded-xl border border-nous-border bg-nous-surface text-xs leading-relaxed text-nous-text focus:outline-none focus:border-[#0D7A53] resize-y"
        />
      </div>

      {/* Primary Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-nous-border/70">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="salon-storyboard-save-btn"
            disabled={isSavingBoard}
            onClick={() => void handlePersistBoard()}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-nous-text text-nous-base text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {isSavingBoard ? (
              <Loader2 size={14} className="animate-spin" />
            ) : savedBoardOk ? (
              <Check size={14} />
            ) : (
              <Save size={14} />
            )}
            <span>{savedBoardOk ? 'Saved to Vault' : 'Save Storyboard'}</span>
          </button>

          <button
            type="button"
            data-testid="salon-storyboard-direct-trailer-btn"
            onClick={() => void handleDirectFromStoryboard()}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0D7A53] hover:bg-[#0A6242] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Sparkles size={14} />
            <span>Direct Trailer</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onCritiqueInDialogue(
                `Review this storyboard for "${draftBoard.title}" and suggest tighter shot pacing or stronger visual transitions:\n\n${effectiveTreatmentBrief}`
              )
            }
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-nous-border bg-nous-base text-xs font-medium text-nous-text hover:border-[#0D7A53] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <MessageSquare size={13} />
            <span>Critique in Dialogue</span>
          </button>

          <button
            type="button"
            onClick={() => onExportToStudio(effectiveTreatmentBrief)}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-nous-border bg-nous-base text-xs font-medium text-nous-text hover:border-[#0D7A53] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ArrowRight size={13} />
            <span>Send to Studio</span>
          </button>
        </div>

        {storyboards.some((b) => b.id === draftBoard.id) && (
          <button
            type="button"
            onClick={() => void handleDeleteCurrentBoard()}
            className="min-h-[44px] px-3 py-2 rounded-xl border border-nous-border bg-nous-base text-xs text-nous-subtle hover:text-red-600 hover:border-red-300 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Trash2 size={13} />
            <span>Delete</span>
          </button>
        )}
      </div>
    </div>
  );
};
