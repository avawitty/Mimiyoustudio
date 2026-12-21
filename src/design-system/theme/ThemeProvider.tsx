import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  HexColor,
  MaterialId,
  MaterialPreset,
  Mode,
  ModePreference,
  PaletteDefinition,
  ThemeSwatchProvenance,
  UserAppearance,
} from "./types";
import {
  ALL_PALETTES,
  CORE_PALETTES,
  EXTENDED_PALETTES,
} from "../palettes";
import { SELECTABLE_MATERIALS } from "../tokens/materials";
import {
  resolveMaterial,
  resolveMode,
  resolvePalette,
  resolvePaletteId,
} from "./resolveTheme";
import { applyPalette as applyPaletteToDom } from "./applyTheme";

export function computeReadableOnAccent(hex: string): HexColor {
  const clean = hex.replace(/^#/, "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return "#FFFFFF";
  }
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  const luminance =
    0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return luminance > 0.36 ? "#141413" : "#FFFFFF";
}

function normalizeHexColor(hex: string): HexColor | null {
  const raw = hex.trim();
  const prefixed = raw.startsWith("#") ? raw : `#${raw}`;
  if (/^#[0-9a-fA-F]{6}$/.test(prefixed)) {
    return prefixed.toUpperCase() as HexColor;
  }
  if (/^#[0-9a-fA-F]{3}$/.test(prefixed)) {
    const expanded = `#${prefixed[1]}${prefixed[1]}${prefixed[2]}${prefixed[2]}${prefixed[3]}${prefixed[3]}`;
    return expanded.toUpperCase() as HexColor;
  }
  return null;
}

/**
 * Backward-compatible legacy Palette shape used by existing Mimi Studio components
 */
export interface LegacyPalette {
  id: string;
  name: string;
  group: "core" | "extended";
  subtitle: string;
  description: string;
  base: string;
  surface: string;
  text: string;
  subtle: string;
  accent: string;
  border: string;
  isDark: boolean;
  swatches: [string, string, string, string, string];
  definition: PaletteDefinition;
}

export function toLegacyPalette(
  definition: PaletteDefinition,
  mode: Mode,
  accentOverride?: ThemeSwatchProvenance
): LegacyPalette {
  const active = definition[mode].colors;
  return {
    id: definition.id,
    name: definition.name,
    group: definition.group,
    subtitle: definition.subtitle,
    description: definition.description,
    base: active.canvas,
    surface: active.surface,
    text: active.foreground,
    subtle: active.foregroundMuted,
    accent: accentOverride?.hex ?? active.accent,
    border: active.border,
    isDark: mode === "dark",
    swatches: definition.swatches,
    definition,
  };
}

const APPEARANCE_STORAGE_KEY = "mimi_chromatic_appearance_v2";
const LEGACY_PALETTE_KEY = "mimi_palette";
const LEGACY_THEME_KEY = "mimi_theme";

function loadInitialAppearance(): UserAppearance {
  if (typeof window === "undefined") {
    return {
      paletteId: "porcelain",
      modePreference: "light",
    };
  }

  try {
    const raw = window.localStorage.getItem(APPEARANCE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserAppearance>;
      const paletteId = resolvePaletteId(parsed.paletteId);
      const modePreference: ModePreference =
        parsed.modePreference === "dark" ||
        parsed.modePreference === "light" ||
        parsed.modePreference === "system"
          ? parsed.modePreference
          : "light";
      const validOverride =
        parsed.accentOverride &&
        typeof parsed.accentOverride.swatchId === "string" &&
        typeof parsed.accentOverride.hex === "string" &&
        normalizeHexColor(parsed.accentOverride.hex)
          ? {
              ...parsed.accentOverride,
              hex: normalizeHexColor(parsed.accentOverride.hex)!,
              onAccent:
                normalizeHexColor(parsed.accentOverride.onAccent) ??
                computeReadableOnAccent(parsed.accentOverride.hex),
            }
          : undefined;
      return {
        paletteId,
        modePreference,
        materialOverrideId: parsed.materialOverrideId,
        accentOverride: validOverride,
      };
    }
  } catch {
    // ignore storage read error
  }

  // Migrate from v1 storage if present
  const legacyPaletteName = window.localStorage.getItem(LEGACY_PALETTE_KEY);
  const legacyTheme = window.localStorage.getItem(LEGACY_THEME_KEY);
  const migratedPaletteId = resolvePaletteId(legacyPaletteName);
  const migratedMode: ModePreference =
    legacyTheme === "dark" ? "dark" : "light";

  return {
    paletteId: migratedPaletteId,
    modePreference: migratedMode,
  };
}

export interface SwatchAccentInput {
  id: string;
  name: string;
  hex: string;
  family?: string;
  source: "tailor" | "brand" | "palette";
}

export interface ThemeContextType {
  // New Chromatic System API
  appearance: UserAppearance;
  setAppearance: React.Dispatch<React.SetStateAction<UserAppearance>>;
  paletteDefinition: PaletteDefinition;
  resolvedMode: Mode;
  modePreference: ModePreference;
  setModePreference: (pref: ModePreference) => void;
  setPaletteById: (idOrName: string) => void;
  activeMaterial: MaterialPreset;
  materialOverrideId?: MaterialId;
  setMaterialOverrideId: (materialId?: MaterialId) => void;
  accentOverride?: ThemeSwatchProvenance;
  applySwatchAccent: (swatch: SwatchAccentInput) => ThemeSwatchProvenance | null;
  clearAccentOverride: () => void;
  applyDayPorcelainPairing: () => void;
  applyNightLeadGrainPairing: () => void;
  corePalettes: PaletteDefinition[];
  extendedPalettes: PaletteDefinition[];
  allPalettes: PaletteDefinition[];
  availableMaterials: MaterialPreset[];

  // Legacy-compatible API for existing components
  theme: Mode;
  currentPalette: LegacyPalette;
  toggleTheme: () => void;
  applyPalette: (paletteOrName: LegacyPalette | PaletteDefinition | string) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [appearance, setAppearance] = useState<UserAppearance>(
    loadInitialAppearance
  );
  const [systemMode, setSystemMode] = useState<Mode>(() =>
    resolveMode("system")
  );

  // Listen for OS prefers-color-scheme changes when in "system" mode
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = () => {
      setSystemMode(media.matches ? "dark" : "light");
    };
    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  }, []);

  const resolvedMode: Mode =
    appearance.modePreference === "system"
      ? systemMode
      : appearance.modePreference;

  const paletteDefinition = useMemo(
    () => resolvePalette(appearance.paletteId),
    [appearance.paletteId]
  );

  const activeMaterial = useMemo(
    () =>
      resolveMaterial(
        paletteDefinition,
        resolvedMode,
        appearance.materialOverrideId
      ),
    [paletteDefinition, resolvedMode, appearance.materialOverrideId]
  );

  const currentPalette = useMemo(
    () => toLegacyPalette(paletteDefinition, resolvedMode, appearance.accentOverride),
    [paletteDefinition, resolvedMode, appearance.accentOverride]
  );

  // Sync DOM attributes & CSS variables and persist UserAppearance
  useEffect(() => {
    applyPaletteToDom(
      paletteDefinition,
      resolvedMode,
      appearance.materialOverrideId,
      appearance.accentOverride
    );
    try {
      window.localStorage.setItem(
        APPEARANCE_STORAGE_KEY,
        JSON.stringify(appearance)
      );
      window.localStorage.setItem(LEGACY_PALETTE_KEY, paletteDefinition.name);
      window.localStorage.setItem(LEGACY_THEME_KEY, resolvedMode);
    } catch {
      // ignore storage write error
    }
  }, [paletteDefinition, resolvedMode, appearance]);

  const setModePreference = (modePreference: ModePreference) => {
    setAppearance((prev) => ({
      ...prev,
      modePreference,
    }));
  };

  const setPaletteById = (idOrName: string) => {
    const resolvedId = resolvePaletteId(idOrName);
    setAppearance((prev) => {
      if (prev.paletteId === resolvedId && !prev.accentOverride) {
        return prev;
      }
      return {
        ...prev,
        paletteId: resolvedId,
        accentOverride: undefined,
      };
    });
  };

  const setMaterialOverrideId = (materialOverrideId?: MaterialId) => {
    setAppearance((prev) => ({
      ...prev,
      materialOverrideId,
    }));
  };

  const applySwatchAccent = (
    swatch: SwatchAccentInput
  ): ThemeSwatchProvenance | null => {
    const normalized = normalizeHexColor(swatch.hex);
    if (!normalized) return null;
    const provenance: ThemeSwatchProvenance = {
      hex: normalized,
      onAccent: computeReadableOnAccent(normalized),
      swatchId: swatch.id,
      swatchName: swatch.name,
      family: swatch.family,
      source: swatch.source,
      appliedAt: Date.now(),
    };
    setAppearance((prev) => ({
      ...prev,
      accentOverride: provenance,
    }));
    return provenance;
  };

  const clearAccentOverride = () => {
    setAppearance((prev) => ({
      ...prev,
      accentOverride: undefined,
    }));
  };

  const applyDayPorcelainPairing = () => {
    setAppearance({
      paletteId: "porcelain",
      modePreference: "light",
      materialOverrideId: "paper-fine",
      accentOverride: undefined,
    });
  };

  const applyNightLeadGrainPairing = () => {
    setAppearance((prev) => ({
      paletteId: prev.paletteId || "porcelain",
      modePreference: "dark",
      materialOverrideId: "lead-grain",
      accentOverride: prev.accentOverride,
    }));
  };

  const toggleTheme = () => {
    setAppearance((prev) => {
      const current =
        prev.modePreference === "system" ? systemMode : prev.modePreference;
      const nextMode: Mode = current === "light" ? "dark" : "light";
      return {
        ...prev,
        modePreference: nextMode,
      };
    });
  };

  const applyPaletteCompat = (
    paletteOrName: LegacyPalette | PaletteDefinition | string
  ) => {
    if (typeof paletteOrName === "string") {
      setPaletteById(paletteOrName);
      return;
    }
    setPaletteById(paletteOrName.id || paletteOrName.name);
  };

  const value: ThemeContextType = {
    appearance,
    setAppearance,
    paletteDefinition,
    resolvedMode,
    modePreference: appearance.modePreference,
    setModePreference,
    setPaletteById,
    activeMaterial,
    materialOverrideId: appearance.materialOverrideId,
    setMaterialOverrideId,
    accentOverride: appearance.accentOverride,
    applySwatchAccent,
    clearAccentOverride,
    applyDayPorcelainPairing,
    applyNightLeadGrainPairing,
    corePalettes: CORE_PALETTES,
    extendedPalettes: EXTENDED_PALETTES,
    allPalettes: ALL_PALETTES,
    availableMaterials: SELECTABLE_MATERIALS,
    theme: resolvedMode,
    currentPalette,
    toggleTheme,
    applyPalette: applyPaletteCompat,
  };

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
};

export const useOptionalTheme = (): ThemeContextType | undefined => {
  return useContext(ThemeContext);
};
