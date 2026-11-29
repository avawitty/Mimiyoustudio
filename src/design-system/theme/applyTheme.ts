import { MaterialId, Mode, PaletteDefinition, ThemeSwatchProvenance } from "./types";
import { resolveMaterial } from "./resolveTheme";

export function applyPalette(
  palette: PaletteDefinition,
  mode: Mode,
  materialOverrideId?: MaterialId,
  accentOverride?: ThemeSwatchProvenance
): void {
  if (typeof document === "undefined") return;

  const root = document.documentElement;
  const active = palette[mode];
  const material = resolveMaterial(palette, mode, materialOverrideId);

  const effectiveAccent = accentOverride?.hex ?? active.colors.accent;
  const effectiveOnAccent = accentOverride?.onAccent ?? active.colors.onAccent;
  const effectiveFocus = accentOverride?.hex ?? active.colors.focus;

  root.dataset.palette = palette.id;
  root.dataset.theme = mode;
  root.dataset.material = material.id;
  if (accentOverride?.swatchId) {
    root.dataset.accentSwatchId = accentOverride.swatchId;
    root.dataset.accentSwatchName = accentOverride.swatchName;
  } else {
    delete root.dataset.accentSwatchId;
    delete root.dataset.accentSwatchName;
  }

  if (mode === "dark") {
    root.classList.add("dark");
    root.classList.remove("light");
  } else {
    root.classList.add("light");
    root.classList.remove("dark");
  }

  // Semantic Chromatic System CSS variables
  root.style.setProperty("--color-canvas", active.colors.canvas);
  root.style.setProperty("--color-surface", active.colors.surface);
  root.style.setProperty("--color-surface-raised", active.colors.surfaceRaised);
  root.style.setProperty("--color-foreground", active.colors.foreground);
  root.style.setProperty("--color-foreground-muted", active.colors.foregroundMuted);
  root.style.setProperty("--color-border", active.colors.border);
  root.style.setProperty("--color-accent", effectiveAccent);
  root.style.setProperty("--color-on-accent", effectiveOnAccent);
  root.style.setProperty("--color-selection", active.colors.selection);
  root.style.setProperty("--color-focus", effectiveFocus);

  // Material surface treatment CSS variables
  root.style.setProperty("--material-opacity", String(material.textureOpacity));
  root.style.setProperty("--material-blend", material.blendMode ?? "normal");
  root.style.setProperty("--material-size", material.backgroundSize ?? "320px 320px");

  // Bridge to existing Mimi Studio `--nous-*` variables so all workspace panels,
  // cards, typography, and borders reflect the active Chromatic System seamlessly.
  root.style.setProperty("--nous-base", active.colors.canvas);
  root.style.setProperty("--nous-surface", active.colors.surface);
  root.style.setProperty("--warm-panel", active.colors.surfaceRaised);
  root.style.setProperty("--nous-text", active.colors.foreground);
  root.style.setProperty("--nous-subtle", active.colors.foregroundMuted);
  root.style.setProperty("--nous-accent", effectiveAccent);
  root.style.setProperty("--nous-border", active.colors.border);

  // Dynamic Paper Component State variables derived from ThemeContext
  const paperBg = mode === "dark" ? "#121110" : "#FFFFFF";
  const paperGrainOpacity = mode === "dark" ? "0.14" : "0.08";
  const paperGrainBlend = mode === "dark" ? "soft-light" : "multiply";

  root.style.setProperty("--paper-bg", paperBg);
  root.style.setProperty("--paper-grain-opacity", paperGrainOpacity);
  root.style.setProperty("--paper-grain-blend", paperGrainBlend);
}
