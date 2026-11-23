import { PaletteDefinition } from "../theme/types";
import { MATERIAL_PRESETS } from "../tokens/materials";

export const winterSkyPalette: PaletteDefinition = {
  id: "winter-sky",
  name: "Winter Sky",
  group: "extended",
  subtitle: "Glacial blue, cloud milk, tarnished gold",
  description: "Crisp atmospheric study of cloud milk, glacial mineral blue, deep slate ink, and tarnished brass.",
  swatches: ["#F4F6F7", "#BCCCD3", "#6B8694", "#1E2930", "#9E845C"],
  light: {
    colors: {
      canvas: "#F4F6F7",
      surface: "#E8ECEE",
      surfaceRaised: "#FFFFFF",
      foreground: "#1E2930",
      foregroundMuted: "#4A5D68",
      border: "#CFD9DE",
      accent: "#2E4352",
      onAccent: "#F4F6F7",
      selection: "#BCCCD3",
      focus: "#2E4352",
    },
    material: MATERIAL_PRESETS["paper-fine"],
  },
  dark: {
    colors: {
      canvas: "#10161B",
      surface: "#182128",
      surfaceRaised: "#222E38",
      foreground: "#F4F6F7",
      foregroundMuted: "#B4C4CC",
      border: "#2E3E4A",
      accent: "#BCCCD3",
      onAccent: "#10161B",
      selection: "#263844",
      focus: "#BCCCD3",
    },
    material: MATERIAL_PRESETS["lead-grain"],
  },
};
