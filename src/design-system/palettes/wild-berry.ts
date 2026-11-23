import { PaletteDefinition } from "../theme/types";
import { MATERIAL_PRESETS } from "../tokens/materials";

export const wildBerryPalette: PaletteDefinition = {
  id: "wild-berry",
  name: "Wild Berry",
  group: "extended",
  subtitle: "Black cherry, petal pink, silk blush",
  description: "Deep cherry wine and bruised plum balanced against pale silk petal blush and dark garnet ink.",
  swatches: ["#4A091C", "#7A1F34", "#E8C3CE", "#F7EFF2", "#27141B"],
  light: {
    colors: {
      canvas: "#F7EFF2",
      surface: "#EFE3E8",
      surfaceRaised: "#FCF8FA",
      foreground: "#27141B",
      foregroundMuted: "#634650",
      border: "#DFC8D1",
      accent: "#7A1F34",
      onAccent: "#FCF8FA",
      selection: "#E8C3CE",
      focus: "#7A1F34",
    },
    material: MATERIAL_PRESETS["paper-fine"],
  },
  dark: {
    colors: {
      canvas: "#140B0F",
      surface: "#211118",
      surfaceRaised: "#2D1821",
      foreground: "#F7EFF2",
      foregroundMuted: "#D9B8C2",
      border: "#42222F",
      accent: "#E8C3CE",
      onAccent: "#140B0F",
      selection: "#4A091C",
      focus: "#E8C3CE",
    },
    material: MATERIAL_PRESETS["lead-grain"],
  },
};
