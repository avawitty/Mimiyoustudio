import type { SalonStoryboardShot } from '../services/salonStoryboardStore';

export interface StoryboardTimelineSegment {
  index: number;
  shot: SalonStoryboardShot;
  startSec: number;
  endSec: number;
  durationSec: number;
}

export interface StoryboardPlaybackTimeline {
  segments: StoryboardTimelineSegment[];
  totalDurationSec: number;
}

export interface ActiveStoryboardFrameState {
  shotIndex: number;
  shot: SalonStoryboardShot | null;
  shotElapsedSec: number;
  shotProgress: number;
  clampedTimeSec: number;
}

export type PreviewAspectRatio = '16:9' | '9:16' | '1:1';

export interface PreviewAspectFrameSpec {
  id: PreviewAspectRatio;
  shortLabel: string;
  descriptor: string;
  label: string;
  frameClassName: string;
  stageClassName: string;
}

export const PREVIEW_ASPECT_RATIO_OPTIONS: readonly PreviewAspectFrameSpec[] = [
  {
    id: '16:9',
    shortLabel: '16:9',
    descriptor: 'Cinematic',
    label: '16:9 Cinematic',
    frameClassName: 'aspect-video',
    stageClassName: 'bg-[#070706]',
  },
  {
    id: '9:16',
    shortLabel: '9:16',
    descriptor: 'Vertical',
    label: '9:16 Vertical',
    frameClassName: 'max-w-[290px] sm:max-w-[330px] aspect-[9/16] rounded-lg ring-1 ring-white/15 shadow-2xl',
    stageClassName: 'bg-[#121210] py-3 sm:py-5 px-3',
  },
  {
    id: '1:1',
    shortLabel: '1:1',
    descriptor: 'Square',
    label: '1:1 Square',
    frameClassName: 'max-w-[380px] sm:max-w-[460px] aspect-square rounded-lg ring-1 ring-white/15 shadow-2xl',
    stageClassName: 'bg-[#121210] py-3 sm:py-5 px-3',
  },
] as const;

export function getPreviewAspectFrameSpec(ratio: PreviewAspectRatio): PreviewAspectFrameSpec {
  return (
    PREVIEW_ASPECT_RATIO_OPTIONS.find((opt) => opt.id === ratio) ||
    PREVIEW_ASPECT_RATIO_OPTIONS[0]
  );
}

export interface PreviewFrameDimensions {
  width: number;
  height: number;
}

export function computePreviewFrameDimensions(
  ratio: PreviewAspectRatio,
  stageWidth: number
): PreviewFrameDimensions | null {
  if (!Number.isFinite(stageWidth) || stageWidth <= 0) return null;
  const safeStage = Math.round(stageWidth);

  if (ratio === '9:16') {
    const cap = safeStage >= 640 ? 330 : 280;
    const width = Math.max(160, Math.min(safeStage - 24, cap));
    return {
      width,
      height: Math.round((width * 16) / 9),
    };
  }

  if (ratio === '1:1') {
    const cap = safeStage >= 640 ? 460 : 340;
    const width = Math.max(160, Math.min(safeStage - 24, cap));
    return {
      width,
      height: width,
    };
  }

  return {
    width: safeStage,
    height: Math.round((safeStage * 9) / 16),
  };
}

export interface CinematicSnapshotLike {
  id: string;
  capturedAt: number;
  aspectRatio: PreviewAspectRatio;
  sourceMode: 'video' | 'storyboard';
  timecodeSec: number;
  timecodeLabel: string;
  cropToFill: boolean;
  cinemaMatte: boolean;
  showCaptions: boolean;
  showFramingGuides: boolean;
  shotIndex?: number;
  shotLabel?: string;
  sceneBeat?: string;
  cameraNote?: string;
  frameImageUrl?: string;
  storyboardId?: string;
}

export function appendCinematicSnapshot<T extends CinematicSnapshotLike>(
  existing: readonly T[] | undefined,
  next: T,
  maxSnapshots = 12
): T[] {
  const list = Array.isArray(existing) ? existing.filter((item) => item && item.id !== next.id) : [];
  return [next, ...list].slice(0, Math.max(1, maxSnapshots));
}

export function removeCinematicSnapshot<T extends { id: string }>(
  existing: readonly T[] | undefined,
  snapshotId: string
): T[] {
  if (!Array.isArray(existing)) return [];
  return existing.filter((item) => item && item.id !== snapshotId);
}

export interface CameraMotionVector {
  startScale: number;
  endScale: number;
  startX: number;
  endX: number;
  startY: number;
  endY: number;
}

export function buildStoryboardPlaybackTimeline(
  shots: SalonStoryboardShot[]
): StoryboardPlaybackTimeline {
  const segments: StoryboardTimelineSegment[] = [];
  let cursor = 0;

  for (let i = 0; i < shots.length; i++) {
    const shot = shots[i];
    const durationSec = Math.max(1, Math.min(30, Number(shot.durationSec) || 3));
    segments.push({
      index: i,
      shot,
      startSec: cursor,
      endSec: cursor + durationSec,
      durationSec,
    });
    cursor += durationSec;
  }

  return {
    segments,
    totalDurationSec: cursor,
  };
}

export function resolveStoryboardShotAtTime(
  timeline: StoryboardPlaybackTimeline,
  currentTimeSec: number
): ActiveStoryboardFrameState {
  if (timeline.segments.length === 0 || timeline.totalDurationSec <= 0) {
    return {
      shotIndex: 0,
      shot: null,
      shotElapsedSec: 0,
      shotProgress: 0,
      clampedTimeSec: 0,
    };
  }

  const clampedTimeSec = Math.max(0, Math.min(timeline.totalDurationSec, currentTimeSec));

  for (let i = 0; i < timeline.segments.length; i++) {
    const seg = timeline.segments[i];
    const isLast = i === timeline.segments.length - 1;
    if (clampedTimeSec < seg.endSec || isLast) {
      const shotElapsedSec = Math.max(0, Math.min(seg.durationSec, clampedTimeSec - seg.startSec));
      const shotProgress = seg.durationSec > 0 ? Math.min(1, shotElapsedSec / seg.durationSec) : 0;
      return {
        shotIndex: seg.index,
        shot: seg.shot,
        shotElapsedSec,
        shotProgress,
        clampedTimeSec,
      };
    }
  }

  const last = timeline.segments[timeline.segments.length - 1];
  return {
    shotIndex: last.index,
    shot: last.shot,
    shotElapsedSec: last.durationSec,
    shotProgress: 1,
    clampedTimeSec: timeline.totalDurationSec,
  };
}

export function formatCinemaTimecode(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function computeCameraMotionVector(
  cameraNote: string | undefined,
  shotIndex: number
): CameraMotionVector {
  const note = String(cameraNote || '').toLowerCase();

  if (/\b(static|still|locked|tripod|freeze)\b/.test(note)) {
    return { startScale: 1, endScale: 1, startX: 0, endX: 0, startY: 0, endY: 0 };
  }
  if (/\b(pull[\s-]?back|zoom[\s-]?out|reveal|wide)\b/.test(note)) {
    return { startScale: 1.09, endScale: 1.01, startX: 0, endX: 0, startY: 0, endY: 0 };
  }
  if (/\b(pan[\s-]?left|track[\s-]?left)\b/.test(note)) {
    return { startScale: 1.08, endScale: 1.08, startX: 2.4, endX: -2.4, startY: 0, endY: 0 };
  }
  if (/\b(pan[\s-]?right|track[\s-]?right)\b/.test(note)) {
    return { startScale: 1.08, endScale: 1.08, startX: -2.4, endX: 2.4, startY: 0, endY: 0 };
  }
  if (/\b(tilt[\s-]?up|rise|crane[\s-]?up)\b/.test(note)) {
    return { startScale: 1.08, endScale: 1.08, startX: 0, endX: 0, startY: 2.2, endY: -2.2 };
  }
  if (/\b(tilt[\s-]?down|descend|drop)\b/.test(note)) {
    return { startScale: 1.08, endScale: 1.08, startX: 0, endX: 0, startY: -2.2, endY: 2.2 };
  }
  if (/\b(push[\s-]?in|dolly|zoom[\s-]?in|close)\b/.test(note)) {
    return { startScale: 1.01, endScale: 1.09, startX: 0, endX: 0, startY: 0, endY: 0 };
  }

  const dir = shotIndex % 2 === 0 ? 1 : -1;
  return {
    startScale: 1.02,
    endScale: 1.08,
    startX: -1.1 * dir,
    endX: 1.1 * dir,
    startY: 0.4 * dir,
    endY: -0.4 * dir,
  };
}
