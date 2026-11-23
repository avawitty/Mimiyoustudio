import { PaletteDefinition } from "../theme/types";
import { MATERIAL_PRESETS } from "../tokens/materials";

export const porcelainPalette: PaletteDefinition = {
  id: "porcelain",
  name: "Porcelain",
  group: "core",
  subtitle: "Clean porcelain white, powder blue, espresso",
  description: "Pristine clean white ground for archival materials, powder blue highlights, and deep espresso ink.",
  swatches: ["#FFFFFF", "#CFE1E2", "#E6E4E2", "#171413", "#8D7775"],
  light: {
    colors: {
      canvas: "#FFFFFF",
      surface: "#F7F7F8",
      surfaceRaised: "#FFFFFF",
      foreground: "#171413",
      foregroundMuted: "#635B58",
      border: "#E6E4E2",
      accent: "#171413",
      onAccent: "#FFFFFF",
      selection: "#DDE8E9",
      focus: "#171413",
    },
    material: MATERIAL_PRESETS["paper-fine"],
  },
  dark: {
    colors: {
      canvas: "#000000",
      surface: "#0D0C0D",
      surfaceRaised: "#1A1819",
      foreground: "#F5F5F7",
      foregroundMuted: "#A49F9D",
      border: "#262324",
      accent: "#CFE1E2",
      onAccent: "#000000",
      selection: "#262324",
      focus: "#CFE1E2",
    },
    material: MATERIAL_PRESETS["lead-grain"],
  },
};
