import { ALL_PALETTES } from "../design-system/palettes";
import {
  LegacyPalette,
  ThemeContextType,
  ThemeProvider,
  toLegacyPalette,
  useOptionalTheme,
  useTheme,
} from "../design-system/theme/ThemeProvider";

export type Palette = LegacyPalette;

/**
 * Chromatic System palette catalog (Core 4: Porcelain, Atelier, Void, Tabloid Blood;
 * Extended 5: Wild Berry, Winter Sky, Orchid Study, Oxide, Stone).
 * Note: "Moss" has been retired as a standalone palette and lives inside "Orchid Study".
 */
export const PALETTES: Palette[] = ALL_PALETTES.map((definition) =>
  toLegacyPalette(
    definition,
    definition.id === "void" || definition.id === "tabloid-blood"
      ? "dark"
      : "light"
  )
);

export { ThemeProvider, useOptionalTheme, useTheme };
export type { ThemeContextType };
