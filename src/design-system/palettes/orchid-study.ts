import { PaletteDefinition } from "../theme/types";
import { MATERIAL_PRESETS } from "../tokens/materials";

export const orchidStudyPalette: PaletteDefinition = {
  id: "orchid-study",
  name: "Orchid Study",
  group: "extended",
  subtitle: "Dusty orchid, botanical moss, plum shadow",
  description: "Pressed botanical study pairing dusty orchid petals and herbarium moss green against deep plum shadow.",
  swatches: ["#F6F2F4", "#D8BDC8", "#9A7485", "#4B5D4E", "#281E24"],
  light: {
    colors: {
      canvas: "#F6F2F4",
      surface: "#ECE4E8",
      surfaceRaised: "#FCF9FB",
      foreground: "#281E24",
      foregroundMuted: "#5E4C56",
      border: "#D8C8D0",
      accent: "#4B5D4E",
      onAccent: "#FCF9FB",
      selection: "#D8BDC8",
      focus: "#4B5D4E",
    },
    material: MATERIAL_PRESETS["paper-fine"],
  },
  dark: {
    colors: {
      canvas: "#141013",
      surface: "#1E181C",
      surfaceRaised: "#292126",
      foreground: "#F6F2F4",
      foregroundMuted: "#CBB8C1",
      border: "#3B2F37",
      accent: "#D8BDC8",
      onAccent: "#141013",
      selection: "#362730",
      focus: "#D8BDC8",
    },
    material: MATERIAL_PRESETS["lead-grain"],
  },
};
