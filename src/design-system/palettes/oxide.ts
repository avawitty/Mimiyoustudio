import { PaletteDefinition } from "../theme/types";
import { MATERIAL_PRESETS } from "../tokens/materials";

export const oxidePalette: PaletteDefinition = {
  id: "oxide",
  name: "Oxide",
  group: "extended",
  subtitle: "Terracotta red, sunbaked clay, iron",
  description: "Earth-mineral pigment study combining warm chalk, sunbaked terracotta, red iron oxide, and roasted umber.",
  swatches: ["#F4ECE6", "#D6C5B8", "#C9856B", "#8E3429", "#271916"],
  light: {
    colors: {
      canvas: "#F4ECE6",
      surface: "#E8DDD4",
      surfaceRaised: "#FAF5F0",
      foreground: "#271916",
      foregroundMuted: "#634B45",
      border: "#D6C5B8",
      accent: "#8E3429",
      onAccent: "#FAF5F0",
      selection: "#E5C8BC",
      focus: "#8E3429",
    },
    material: MATERIAL_PRESETS["canvas-fine"],
  },
  dark: {
    colors: {
      canvas: "#160F0D",
      surface: "#221714",
      surfaceRaised: "#2E201C",
      foreground: "#F4ECE6",
      foregroundMuted: "#D1BDB2",
      border: "#402C26",
      accent: "#E09A80",
      onAccent: "#160F0D",
      selection: "#42211B",
      focus: "#E09A80",
    },
    material: MATERIAL_PRESETS["lead-grain"],
  },
};
