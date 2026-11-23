import { ColorRoles } from "../theme/types";

export const SEMANTIC_CSS_VARIABLES: Record<keyof ColorRoles, `--color-${string}`> = {
  canvas: "--color-canvas",
  surface: "--color-surface",
  surfaceRaised: "--color-surface-raised",
  foreground: "--color-foreground",
  foregroundMuted: "--color-foreground-muted",
  border: "--color-border",
  accent: "--color-accent",
  onAccent: "--color-on-accent",
  selection: "--color-selection",
  focus: "--color-focus",
};

/**
 * Legacy CSS variable bridge so existing Mimi Studio components
 * (`bg-nous-base`, `bg-nous-surface`, `text-nous-text`, `text-nous-subtle`,
 * `text-nous-accent`, `border-nous-border`) automatically respond to the
 * Chromatic System without breaking layout or contrast.
 */
export const LEGACY_NOUS_CSS_VARIABLES = {
  base: "--nous-base",
  surface: "--nous-surface",
  warmPanel: "--warm-panel",
  text: "--nous-text",
  subtle: "--nous-subtle",
  accent: "--nous-accent",
  border: "--nous-border",
} as const;
