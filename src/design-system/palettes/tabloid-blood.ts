import { PaletteDefinition } from "../theme/types";
import { MATERIAL_PRESETS } from "../tokens/materials";

export const tabloidBloodPalette: PaletteDefinition = {
  id: "tabloid-blood",
  name: "Tabloid Blood",
  group: "core",
  subtitle: "Oxblood lacquer, newsprint bone, crimson",
  description: "High-drama editorial contrast pairing aged newsprint bone with oxblood lacquer and press-ink crimson.",
  swatches: ["#130D0E", "#661419", "#B8292F", "#F4ECE8", "#C8B8B2"],
  light: {
    colors: {
      canvas: "#F6F1EA",
      surface: "#EDE5DA",
      surfaceRaised: "#FBF8F4",
      foreground: "#1C1414",
      foregroundMuted: "#5E4B4B",
      border: "#DDD1C3",
      accent: "#8B1E22",
      onAccent: "#FBF8F4",
      selection: "#F1D4D6",
      focus: "#8B1E22",
    },
    material: MATERIAL_PRESETS["paper-fine"],
  },
  dark: {
    colors: {
      canvas: "#130D0E",
      surface: "#1D1315",
      surfaceRaised: "#281A1D",
      foreground: "#F4ECE8",
      foregroundMuted: "#C8B8B2",
      border: "#3D2428",
      accent: "#E06C72",
      onAccent: "#130D0E",
      selection: "#4A181D",
      focus: "#E06C72",
    },
    material: MATERIAL_PRESETS["lead-grain"],
  },
};
