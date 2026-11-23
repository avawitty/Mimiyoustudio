import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  MaterialId,
  MaterialPreset,
  Mode,
  ModePreference,
  PaletteDefinition,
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
  mode: Mode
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
    accent: active.accent,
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
      return {
        paletteId,
        modePreference,
        materialOverrideId: parsed.materialOverrideId,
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
    () => toLegacyPalette(paletteDefinition, resolvedMode),
    [paletteDefinition, resolvedMode]
  );

  // Sync DOM attributes & CSS variables and persist UserAppearance
  useEffect(() => {
    applyPaletteToDom(
      paletteDefinition,
      resolvedMode,
      appearance.materialOverrideId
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
    setAppearance((prev) => ({
      ...prev,
      paletteId: resolvedId,
    }));
  };

  const setMaterialOverrideId = (materialOverrideId?: MaterialId) => {
    setAppearance((prev) => ({
      ...prev,
      materialOverrideId,
    }));
  };

  const applyDayPorcelainPairing = () => {
    setAppearance({
      paletteId: "porcelain",
      modePreference: "light",
      materialOverrideId: "paper-fine",
    });
  };

  const applyNightLeadGrainPairing = () => {
    setAppearance((prev) => ({
      paletteId: prev.paletteId || "porcelain",
      modePreference: "dark",
      materialOverrideId: "lead-grain",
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
