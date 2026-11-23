export type Mode = "light" | "dark";
export type ModePreference = Mode | "system";

export type HexColor = `#${string}`;

export type ColorRoles = {
  canvas: HexColor;
  surface: HexColor;
  surfaceRaised: HexColor;
  foreground: HexColor;
  foregroundMuted: HexColor;
  border: HexColor;
  accent: HexColor;
  onAccent: HexColor;
  selection: HexColor;
  focus: HexColor;
};

export type MaterialId =
  | "lead-grain"
  | "paper-fine"
  | "uncoated-paper"
  | "canvas-fine"
  | "lacquer"
  | "clean";

export type MaterialPreset = {
  id: MaterialId;
  name: string;
  subtitle: string;
  textureUrl?: string;
  textureOpacity: number;
  blendMode?: "normal" | "multiply" | "soft-light" | "overlay";
  backgroundSize?: string;
};

export type PaletteMode = {
  colors: ColorRoles;
  material: MaterialPreset;
};

export type PaletteGroup = "core" | "extended";

export type PaletteDefinition = {
  id: string;
  name: string;
  group: PaletteGroup;
  subtitle: string;
  description: string;
  swatches: [HexColor, HexColor, HexColor, HexColor, HexColor];
  light: PaletteMode;
  dark: PaletteMode;
};

export type UserAppearance = {
  paletteId: string;
  modePreference: ModePreference;
  materialOverrideId?: MaterialId;
};
