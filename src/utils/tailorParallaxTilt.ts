import type React from 'react';

export interface ParallaxTiltState {
  /** Normalized horizontal pointer offset from card center (-1..1). */
  px: number;
  /** Normalized vertical pointer offset from card center (-1..1). */
  py: number;
  /** Distance from card center (0..1) used to scale depth shadow and halo. */
  depth: number;
  /** 3D X-axis rotation in degrees (tilts top/bottom edges toward pointer). */
  rotateX: number;
  /** 3D Y-axis rotation in degrees (tilts left/right edges toward pointer). */
  rotateY: number;
  /** Specular highlight X percentage (0..100). */
  glareX: number;
  /** Specular highlight Y percentage (0..100). */
  glareY: number;
  /** Horizontal cast shadow offset in px (shifts opposite the pointer). */
  shadowX: number;
  /** Vertical cast shadow offset in px (shifts opposite the pointer). */
  shadowY: number;
  /** Dynamic shadow blur radius in px scaled with pointer distance. */
  shadowBlur: number;
}

const MAX_DEFAULT_TILT_X = 6.5;
const MAX_DEFAULT_TILT_Y = 7.2;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round2(value: number): number {
  const rounded = Math.round(value * 100) / 100;
  return rounded === 0 ? 0 : rounded;
}

/**
 * Computes aspect-aware 3D parallax tilt angles, specular highlight coordinates,
 * and directional depth shadow offsets from pointer coordinates relative to a card.
 */
export function computeParallaxTiltState(
  clientX: number,
  clientY: number,
  rect: Pick<DOMRectReadOnly, 'left' | 'top' | 'width' | 'height'>
): ParallaxTiltState {
  const width = rect.width;
  const height = rect.height;
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return {
      px: 0,
      py: 0,
      depth: 0,
      rotateX: 0,
      rotateY: 0,
      glareX: 50,
      glareY: 50,
      shadowX: 0,
      shadowY: 12,
      shadowBlur: 24,
    };
  }

  const rawX = ((clientX - rect.left) / width) * 2 - 1;
  const rawY = ((clientY - rect.top) / height) * 2 - 1;
  const px = clamp(rawX, -1, 1);
  const py = clamp(rawY, -1, 1);
  const depth = clamp(Math.hypot(px, py) / Math.SQRT2, 0, 1);

  // Dampen tilt smoothly for wide horizontal list rows (e.g., Proof Archive) so copy stays crisp.
  const aspect = width / height;
  const aspectDamp = aspect >= 2.6 ? 0.48 : aspect >= 1.8 ? 0.72 : 1;

  const rotateX = round2(-py * MAX_DEFAULT_TILT_X * aspectDamp);
  const rotateY = round2(px * MAX_DEFAULT_TILT_Y * aspectDamp);
  const glareX = round2(((px + 1) / 2) * 100);
  const glareY = round2(((py + 1) / 2) * 100);
  const shadowX = round2(-px * 14 * aspectDamp);
  const shadowY = round2(12 - py * 10 * aspectDamp + depth * 6);
  const shadowBlur = round2(28 + depth * 18);

  return {
    px: round2(px),
    py: round2(py),
    depth: round2(depth),
    rotateX,
    rotateY,
    glareX,
    glareY,
    shadowX,
    shadowY,
    shadowBlur,
  };
}

const activeCardByGrid = new WeakMap<HTMLElement, HTMLElement>();
const rafByGrid = new WeakMap<HTMLElement, number>();

function isReducedMotionPreferred(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function resetCardTilt(card: HTMLElement): void {
  delete card.dataset.tilting;
  card.style.removeProperty('--tilt-px');
  card.style.removeProperty('--tilt-py');
  card.style.removeProperty('--tilt-depth');
  card.style.removeProperty('--tilt-rx');
  card.style.removeProperty('--tilt-ry');
  card.style.removeProperty('--tilt-gx');
  card.style.removeProperty('--tilt-gy');
  card.style.removeProperty('--tilt-sx');
  card.style.removeProperty('--tilt-sy');
  card.style.removeProperty('--tilt-sblur');
}

function applyCardTilt(card: HTMLElement, state: ParallaxTiltState): void {
  card.dataset.tilting = 'true';
  card.style.setProperty('--tilt-px', String(state.px));
  card.style.setProperty('--tilt-py', String(state.py));
  card.style.setProperty('--tilt-depth', String(state.depth));
  card.style.setProperty('--tilt-rx', `${state.rotateX}deg`);
  card.style.setProperty('--tilt-ry', `${state.rotateY}deg`);
  card.style.setProperty('--tilt-gx', `${state.glareX}%`);
  card.style.setProperty('--tilt-gy', `${state.glareY}%`);
  card.style.setProperty('--tilt-sx', `${state.shadowX}px`);
  card.style.setProperty('--tilt-sy', `${state.shadowY}px`);
  card.style.setProperty('--tilt-sblur', `${state.shadowBlur}px`);
}

/**
 * Zero-rerender pointer move handler mounted on `.tailor-chamber-grid` containers.
 * Drives multi-layered parallax tilt, border specular sweep, badge drift, and
 * directional depth shadow scaling via CSS custom properties in rAF.
 */
export function handleTailorTiltPointerMove(
  event: React.PointerEvent<HTMLElement>
): void {
  if (event.pointerType === 'touch' || isReducedMotionPreferred()) return;
  const grid = event.currentTarget;
  const target = event.target as HTMLElement | null;
  const card = target?.closest?.('.tailor-luminous-card') as HTMLElement | null;

  const previous = activeCardByGrid.get(grid);
  if (!card || !grid.contains(card)) {
    if (previous) {
      resetCardTilt(previous);
      activeCardByGrid.delete(grid);
    }
    return;
  }

  if (previous && previous !== card) {
    resetCardTilt(previous);
  }
  activeCardByGrid.set(grid, card);

  const existingRaf = rafByGrid.get(grid);
  if (existingRaf !== undefined) {
    window.cancelAnimationFrame(existingRaf);
  }

  const clientX = event.clientX;
  const clientY = event.clientY;
  const rafId = window.requestAnimationFrame(() => {
    rafByGrid.delete(grid);
    const rect = card.getBoundingClientRect();
    applyCardTilt(card, computeParallaxTiltState(clientX, clientY, rect));
  });
  rafByGrid.set(grid, rafId);
}

/**
 * Resets any active card tilt cleanly when the pointer leaves a `.tailor-chamber-grid`.
 */
export function handleTailorTiltPointerLeave(
  event: React.PointerEvent<HTMLElement>
): void {
  const grid = event.currentTarget;
  const existingRaf = rafByGrid.get(grid);
  if (existingRaf !== undefined) {
    window.cancelAnimationFrame(existingRaf);
    rafByGrid.delete(grid);
  }
  const previous = activeCardByGrid.get(grid);
  if (previous) {
    resetCardTilt(previous);
    activeCardByGrid.delete(grid);
  }
}
