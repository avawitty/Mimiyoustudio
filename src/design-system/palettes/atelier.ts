import { PaletteDefinition } from "../theme/types";
import { MATERIAL_PRESETS } from "../tokens/materials";

export const atelierPalette: PaletteDefinition = {
  id: "atelier",
  name: "Atelier",
  group: "core",
  subtitle: "Warm linen, plaster, umber, raw timber",
  description: "Tactile studio worktable built from raw linen, travertine plaster, warm taupe, and deep umber.",
  swatches: ["#F4EFE6", "#DDD2C4", "#C5B4A2", "#241E1B", "#6E5245"],
  light: {
    colors: {
      canvas: "#F4EFE6",
      surface: "#EAE2D6",
      surfaceRaised: "#FAF6F0",
      foreground: "#241E1B",
      foregroundMuted: "#5E524B",
      border: "#DDD2C4",
      accent: "#6E5245",
      onAccent: "#FAF6F0",
      selection: "#DDD2C4",
      focus: "#6E5245",
    },
    material: MATERIAL_PRESETS["canvas-fine"],
  },
  dark: {
    colors: {
      canvas: "#151210",
      surface: "#201B18",
      surfaceRaised: "#2B2521",
      foreground: "#F4EFE6",
      foregroundMuted: "#C5B4A2",
      border: "#38302B",
      accent: "#D9C3B0",
      onAccent: "#151210",
      selection: "#38302B",
      focus: "#D9C3B0",
    },
    material: MATERIAL_PRESETS["lead-grain"],
  },
};
