import {
  MaterialId,
  MaterialPreset,
  Mode,
  ModePreference,
  PaletteDefinition,
} from "./types";
import {
  LEGACY_PALETTE_MIGRATION,
  PALETTE_BY_ID,
  porcelainPalette,
} from "../palettes";
import { MATERIAL_PRESETS } from "../tokens/materials";

export function resolveMode(preference: ModePreference): Mode {
  if (preference !== "system") return preference;
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "light";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function resolvePaletteId(idOrName?: string | null): string {
  if (!idOrName) return porcelainPalette.id;
  const normalized = idOrName.trim().toLowerCase();
  const migrated = LEGACY_PALETTE_MIGRATION[normalized];
  if (migrated && PALETTE_BY_ID[migrated]) {
    return migrated;
  }
  if (PALETTE_BY_ID[normalized]) {
    return normalized;
  }
  return porcelainPalette.id;
}

export function resolvePalette(idOrName?: string | null): PaletteDefinition {
  const id = resolvePaletteId(idOrName);
  return PALETTE_BY_ID[id] || porcelainPalette;
}

export function resolveMaterial(
  palette: PaletteDefinition,
  mode: Mode,
  overrideId?: MaterialId
): MaterialPreset {
  if (overrideId && MATERIAL_PRESETS[overrideId]) {
    return MATERIAL_PRESETS[overrideId];
  }
  return palette[mode].material;
}

/**
 * WCAG relative luminance and contrast ratio calculator for programmatic verification.
 */
export function getRelativeLuminance(hex: string): number {
  const clean = hex.replace("#", "").trim();
  const rHex = clean.length === 3 ? clean[0] + clean[0] : clean.slice(0, 2);
  const gHex = clean.length === 3 ? clean[1] + clean[1] : clean.slice(2, 4);
  const bHex = clean.length === 3 ? clean[2] + clean[2] : clean.slice(4, 6);

  const srgb = [
    parseInt(rHex, 16) / 255,
    parseInt(gHex, 16) / 255,
    parseInt(bHex, 16) / 255,
  ];

  const [r, g, b] = srgb.map((c) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  );

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = getRelativeLuminance(hexA);
  const lumB = getRelativeLuminance(hexB);
  const brightest = Math.max(lumA, lumB);
  const darkest = Math.min(lumA, lumB);
  return (brightest + 0.05) / (darkest + 0.05);
}
