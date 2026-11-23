import { PaletteDefinition } from "../theme/types";
import { porcelainPalette } from "./porcelain";
import { atelierPalette } from "./atelier";
import { voidPalette } from "./void";
import { tabloidBloodPalette } from "./tabloid-blood";
import { wildBerryPalette } from "./wild-berry";
import { winterSkyPalette } from "./winter-sky";
import { orchidStudyPalette } from "./orchid-study";
import { oxidePalette } from "./oxide";
import { stonePalette } from "./stone";

export const CORE_PALETTES: PaletteDefinition[] = [
  porcelainPalette,
  atelierPalette,
  voidPalette,
  tabloidBloodPalette,
];

export const EXTENDED_PALETTES: PaletteDefinition[] = [
  wildBerryPalette,
  winterSkyPalette,
  orchidStudyPalette,
  oxidePalette,
  stonePalette,
];

export const ALL_PALETTES: PaletteDefinition[] = [
  ...CORE_PALETTES,
  ...EXTENDED_PALETTES,
];

export const PALETTE_BY_ID: Record<string, PaletteDefinition> = Object.fromEntries(
  ALL_PALETTES.map((p) => [p.id, p])
);

/**
 * Legacy palette migration table:
 * - "moss" was retired as a standalone palette; its botanical green lives inside "orchid-study"
 * - "blush" maps to "wild-berry"
 * - "lifestyle" maps to "atelier"
 */
export const LEGACY_PALETTE_MIGRATION: Record<string, string> = {
  porcelain: "porcelain",
  atelier: "atelier",
  void: "void",
  "tabloid blood": "tabloid-blood",
  "tabloid-blood": "tabloid-blood",
  "wild berry": "wild-berry",
  "wild-berry": "wild-berry",
  blush: "wild-berry",
  "winter sky": "winter-sky",
  "winter-sky": "winter-sky",
  "orchid study": "orchid-study",
  "orchid-study": "orchid-study",
  moss: "orchid-study",
  oxide: "oxide",
  stone: "stone",
  lifestyle: "atelier",
};

export {
  porcelainPalette,
  atelierPalette,
  voidPalette,
  tabloidBloodPalette,
  wildBerryPalette,
  winterSkyPalette,
  orchidStudyPalette,
  oxidePalette,
  stonePalette,
};
