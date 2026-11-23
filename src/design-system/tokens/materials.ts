import { MaterialId, MaterialPreset } from "../theme/types";

export const MATERIAL_PRESETS: Record<MaterialId, MaterialPreset> = {
  "lead-grain": {
    id: "lead-grain",
    name: "Lead Grain",
    subtitle: "Charcoal photographic silver halide grain",
    textureUrl: "/textures/lead-grain.webp",
    textureOpacity: 0.06,
    blendMode: "soft-light",
    backgroundSize: "320px 320px",
  },
  "paper-fine": {
    id: "paper-fine",
    name: "Uncoated Paper",
    subtitle: "Warm archival cotton rag stock",
    textureUrl: "/textures/uncoated-paper.webp",
    textureOpacity: 0.04,
    blendMode: "multiply",
    backgroundSize: "320px 320px",
  },
  "uncoated-paper": {
    id: "uncoated-paper",
    name: "Uncoated Paper",
    subtitle: "Warm archival cotton rag stock",
    textureUrl: "/textures/uncoated-paper.webp",
    textureOpacity: 0.04,
    blendMode: "multiply",
    backgroundSize: "320px 320px",
  },
  "canvas-fine": {
    id: "canvas-fine",
    name: "Fine Canvas",
    subtitle: "Linen studio weave & worktable cloth",
    textureUrl: "/textures/canvas-fine.webp",
    textureOpacity: 0.05,
    blendMode: "multiply",
    backgroundSize: "320px 320px",
  },
  lacquer: {
    id: "lacquer",
    name: "Lacquer",
    subtitle: "High-density calendered gloss plate",
    textureOpacity: 0,
    blendMode: "normal",
  },
  clean: {
    id: "clean",
    name: "Uncoated Pigment",
    subtitle: "Pure matte chromatic surface",
    textureOpacity: 0,
    blendMode: "normal",
  },
};

export const SELECTABLE_MATERIALS: MaterialPreset[] = [
  MATERIAL_PRESETS["paper-fine"],
  MATERIAL_PRESETS["lead-grain"],
  MATERIAL_PRESETS["canvas-fine"],
  MATERIAL_PRESETS["lacquer"],
  MATERIAL_PRESETS["clean"],
];
