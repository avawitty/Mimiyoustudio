import { PaletteDefinition } from "../theme/types";
import { MATERIAL_PRESETS } from "../tokens/materials";

export const voidPalette: PaletteDefinition = {
  id: "void",
  name: "Void",
  group: "core",
  subtitle: "Lead grain, smoked pewter, bone white",
  description: "Textured charcoal ground with silver-halide photographic grain, smoked pewter rules, and bone-white ink.",
  swatches: ["#000000", "#161619", "#403D42", "#F5F5F5", "#A3A3A8"],
  light: {
    colors: {
      canvas: "#F5F4F2",
      surface: "#EAE8E4",
      surfaceRaised: "#FFFFFF",
      foreground: "#141416",
      foregroundMuted: "#56534F",
      border: "#D5D2CC",
      accent: "#1C1B1E",
      onAccent: "#F5F4F2",
      selection: "#DCD9D2",
      focus: "#1C1B1E",
    },
    material: MATERIAL_PRESETS["paper-fine"],
  },
  dark: {
    colors: {
      canvas: "#000000",
      surface: "#0B0B0D",
      surfaceRaised: "#161619",
      foreground: "#F5F5F5",
      foregroundMuted: "#A3A3A8",
      border: "#242428",
      accent: "#F5F5F5",
      onAccent: "#000000",
      selection: "#242428",
      focus: "#F5F5F5",
    },
    material: MATERIAL_PRESETS["lead-grain"],
  },
};
