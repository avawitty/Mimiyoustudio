export const PILL_SLIDE_DISTANCE_PX = 96;
export const PILL_SLIDE_THRESHOLD_RATIO = 0.28;
export const PILL_DRAG_TAP_SLOP_PX = 6;

/**
 * Computes normalized pill open progress [0..1] while dragging the slide handle.
 * Positive delta drags rightward to open; negative delta drags leftward to retract.
 */
export function computePillDragProgress(
  startExpanded: boolean,
  deltaX: number,
  distancePx = PILL_SLIDE_DISTANCE_PX
): number {
  const safeDistance = Math.max(1, distancePx);
  const base = startExpanded ? 1 : 0;
  const next = base + deltaX / safeDistance;
  return Math.max(0, Math.min(1, next));
}

/**
 * Computes the subtle elastic visual offset of the slide handle during drag.
 */
export function computeHandleRubberOffset(
  startExpanded: boolean,
  deltaX: number
): number {
  if (!startExpanded && deltaX > 0) {
    return Math.min(28, deltaX * 0.26);
  }
  if (startExpanded && deltaX < 0) {
    return Math.max(-28, deltaX * 0.26);
  }
  // Gentle resistance when pushing past closed/open boundary
  const clamped = Math.max(-18, Math.min(18, deltaX * 0.14));
  return clamped;
}

/**
 * Determines final expanded state on pointer release based on drag delta and velocity.
 */
export function resolvePillReleaseState(
  startExpanded: boolean,
  deltaX: number,
  velocityPxPerMs = 0,
  distancePx = PILL_SLIDE_DISTANCE_PX
): boolean {
  const thresholdPx = distancePx * PILL_SLIDE_THRESHOLD_RATIO;
  if (!startExpanded) {
    return deltaX >= thresholdPx || velocityPxPerMs >= 0.35;
  }
  return !(deltaX <= -thresholdPx || velocityPxPerMs <= -0.35);
}
