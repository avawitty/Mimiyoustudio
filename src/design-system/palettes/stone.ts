import { PaletteDefinition } from "../theme/types";
import { MATERIAL_PRESETS } from "../tokens/materials";

export const stonePalette: PaletteDefinition = {
  id: "stone",
  name: "Stone",
  group: "extended",
  subtitle: "Travertine, warm greige, basalt",
  description: "Architectural monolith palette of honed Roman travertine, warm mineral greige, and carved basalt.",
  swatches: ["#EFECE7", "#D4CEC5", "#A59E95", "#6A635C", "#23211E"],
  light: {
    colors: {
      canvas: "#EFECE7",
      surface: "#E5E0D9",
      surfaceRaised: "#F7F5F0",
      foreground: "#23211E",
      foregroundMuted: "#57524C",
      border: "#D4CEC5",
      accent: "#4E4944",
      onAccent: "#F7F5F0",
      selection: "#D4CEC5",
      focus: "#4E4944",
    },
    material: MATERIAL_PRESETS["paper-fine"],
  },
  dark: {
    colors: {
      canvas: "#141312",
      surface: "#1D1C1A",
      surfaceRaised: "#272523",
      foreground: "#EFECE7",
      foregroundMuted: "#B8B2A8",
      border: "#363330",
      accent: "#D4CEC5",
      onAccent: "#141312",
      selection: "#363330",
      focus: "#D4CEC5",
    },
    material: MATERIAL_PRESETS["lead-grain"],
  },
};
