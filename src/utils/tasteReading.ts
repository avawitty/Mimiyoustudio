import type {
  CustomChromaticTheme,
  TailorCalibrationInput,
  TasteReadingFoundryPreview,
  TasteReadingProfile,
  UserProfile,
} from '../types';
import { getLocalFoundryPresets } from '../services/foundryLocalCache';
import { renderFoundryPlateDataUri, type FoundryPlatePreset } from './foundryPlateEngine';
import { compileHouseStyleLanes, describeHexAsPlainColor } from './tailorHouseStyle';

export interface CuratedSharePaletteOption {
  id: string;
  label: string;
  source: 'issue_calibration' | 'house_swatches' | 'custom_theme';
  description: string;
  swatches: Array<{ role: 'ground' | 'surface' | 'ink' | 'accent'; label: string; hex: string }>;
}

const HEX_PATTERN = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function normalizeHex(raw: unknown, fallback = '#1C1917'): string {
  const s = String(raw || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(s)) {
    const [, r, g, b] = s;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback;
}

function isValidHex(raw: unknown): raw is string {
  return typeof raw === 'string' && HEX_PATTERN.test(raw.trim());
}

function isSafeSvgDataUri(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  return (
    trimmed.startsWith('data:image/svg+xml') &&
    trimmed.length < 48_000 &&
    !/<script/i.test(trimmed) &&
    !/javascript:/i.test(trimmed)
  );
}

function hexLuminance(hex: string): number {
  const clean = normalizeHex(hex).slice(1);
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function hexSaturation(hex: string): number {
  const clean = normalizeHex(hex).slice(1);
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) return 0;
  const d = max - min;
  const l = (max + min) / 2;
  return l > 0.5 ? d / (2 - max - min) : d / (max + min);
}

/**
 * Derives 4 distinct semantic swatch roles (ground, surface, ink, accent) from any
 * flat array of hexes (such as Tailor House Swatches).
 */
export function deriveFourSwatchRoles(
  rawHexes: string[]
): Array<{ role: 'ground' | 'surface' | 'ink' | 'accent'; label: string; hex: string }> {
  const valid = Array.from(new Set(rawHexes.filter(isValidHex).map((h) => normalizeHex(h))));
  if (valid.length === 0) {
    return [
      { role: 'ground', label: 'Warm Paper', hex: '#FAF8F4' },
      { role: 'surface', label: 'Soft Stone', hex: '#EBE6DF' },
      { role: 'ink', label: 'Carbon Ink', hex: '#141413' },
      { role: 'accent', label: 'Verdigris', hex: '#109E6C' },
    ];
  }

  const byLumDesc = [...valid].sort((a, b) => hexLuminance(b) - hexLuminance(a));
  const ground = byLumDesc[0];
  const ink = byLumDesc[byLumDesc.length - 1] !== ground ? byLumDesc[byLumDesc.length - 1] : '#141413';

  const remaining = valid.filter((h) => h !== ground && h !== ink);
  const bySatDesc = [...remaining].sort((a, b) => hexSaturation(b) - hexSaturation(a));
  const accent = bySatDesc[0] || '#109E6C';
  const surfaceCandidates = remaining.filter((h) => h !== accent);
  const surface =
    surfaceCandidates.sort((a, b) => hexLuminance(b) - hexLuminance(a))[0] || '#EBE6DF';

  return [
    { role: 'ground', label: describeHexAsPlainColor(ground) || 'Ground', hex: ground },
    { role: 'surface', label: describeHexAsPlainColor(surface) || 'Surface', hex: surface },
    { role: 'ink', label: describeHexAsPlainColor(ink) || 'Ink', hex: ink },
    { role: 'accent', label: describeHexAsPlainColor(accent) || 'Accent', hex: accent },
  ];
}

/**
 * Lists the curated branding palettes available in TailorChamber's opt-in share toggle:
 * 1. Editorial Calibration (4+1 auto-derived per issue)
 * 2. House Swatches (the creator's personal Tailor palette)
 * 3. Any saved CustomChromaticTheme in the creator's library
 */
export function resolveSharePaletteOptions(
  calibration?: TailorCalibrationInput | null,
  customThemes: CustomChromaticTheme[] = []
): CuratedSharePaletteOption[] {
  const options: CuratedSharePaletteOption[] = [
    {
      id: 'issue_calibration',
      label: 'Issue Calibration (4+1)',
      source: 'issue_calibration',
      description: 'Adapts four chromatic registers and one primary typeface directly to each issue brief.',
      swatches: [
        { role: 'ground', label: 'Warm paper', hex: '#FAF8F4' },
        { role: 'surface', label: 'Linen rule', hex: '#EBE6DF' },
        { role: 'ink', label: 'Carbon ink', hex: '#141413' },
        { role: 'accent', label: 'Verdigris', hex: '#109E6C' },
      ],
    },
    {
      id: 'house_swatches',
      label: 'House Swatches',
      source: 'house_swatches',
      description: 'Leads with your reusable Tailor house palette across every shared issue.',
      swatches: deriveFourSwatchRoles(calibration?.chromatics?.favoriteColors || []),
    },
  ];

  for (const theme of customThemes) {
    if (!theme?.id || !theme.roles) continue;
    options.push({
      id: theme.id,
      label: theme.name || 'Saved Palette',
      source: 'custom_theme',
      description: theme.description || 'Saved curated branding palette from your library.',
      swatches: [
        { role: 'ground', label: describeHexAsPlainColor(theme.roles.background) || 'Ground', hex: normalizeHex(theme.roles.background, '#FAF8F4') },
        { role: 'surface', label: describeHexAsPlainColor(theme.roles.neutral) || 'Neutral', hex: normalizeHex(theme.roles.neutral, '#EBE6DF') },
        { role: 'ink', label: describeHexAsPlainColor(theme.roles.foreground) || 'Ink', hex: normalizeHex(theme.roles.foreground, '#141413') },
        { role: 'accent', label: describeHexAsPlainColor(theme.roles.accent) || 'Accent', hex: normalizeHex(theme.roles.accent, '#109E6C') },
      ],
    });
  }

  return options;
}

export function buildTasteReadingDefaults(): TasteReadingProfile {
  return {
    enabled: false,
    includePromptBlock: false,
    includeAsZinePlateByDefault: false,
    showOnHandshakeCard: true,
    showOnStand: true,
    includedInPublication: true,
    houseSwatches: [
      { hex: '#FAF8F4', label: 'warm off-white' },
      { hex: '#EBE6DF', label: 'pale sand' },
      { hex: '#141413', label: 'deep charcoal' },
      { hex: '#109E6C', label: 'muted emerald' },
    ],
    foundryPlate: null,
  };
}

function buildFoundryPreviewFromPreset(
  preset: FoundryPlatePreset | null | undefined,
  handle?: string,
  displayName?: string
): TasteReadingFoundryPreview | null {
  if (!preset) return null;
  let previewSvgDataUri: string | undefined;
  try {
    const uri = renderFoundryPlateDataUri(preset, {
      role: 'interior',
      title: preset.name || 'House Plate',
      subtitle: preset.repertoire?.archetype?.replace(/_/g, ' ') || 'Foundry specimen',
      authorName: displayName || (handle ? `@${handle}` : 'Mimi Studio'),
      accountHandle: handle ? `@${handle.replace(/^@+/, '')}` : '@curator',
      editionNumber: 'TASTE PLATE',
      plateNumber: 1,
      totalPlates: 1,
    });
    if (isSafeSvgDataUri(uri)) {
      previewSvgDataUri = uri;
    }
  } catch {
    previewSvgDataUri = undefined;
  }

  return {
    presetId: preset.id,
    name: preset.name || 'House Plate',
    archetype: String(preset.repertoire?.archetype || 'archival').replace(/_/g, ' '),
    typographyStyle: String(preset.composition?.typographyStyle || 'editorial_serif').replace(/_/g, ' '),
    backgroundHex: normalizeHex(preset.surface?.backgroundHex, '#FAF8F4'),
    inkHex: normalizeHex(preset.surface?.inkHex, '#141413'),
    accentHex: normalizeHex(preset.surface?.accentHex, '#109E6C'),
    ...(previewSvgDataUri ? { previewSvgDataUri } : {}),
  };
}

export function buildTasteReadingSnapshot(params: {
  uid?: string | null;
  profile?: Partial<UserProfile> | null;
  calibration?: TailorCalibrationInput | null;
  existing?: Partial<TasteReadingProfile> | null;
  foundryPreset?: FoundryPlatePreset | null;
}): TasteReadingProfile {
  const { uid, profile, calibration, existing } = params;
  const enabled = existing?.enabled ?? profile?.tasteReadingProfile?.enabled ?? false;
  const includePromptBlock =
    existing?.includePromptBlock ?? profile?.tasteReadingProfile?.includePromptBlock ?? false;
  const includeAsZinePlateByDefault =
    existing?.includeAsZinePlateByDefault ??
    profile?.tasteReadingProfile?.includeAsZinePlateByDefault ??
    false;
  const showOnHandshakeCard =
    existing?.showOnHandshakeCard ?? profile?.tasteReadingProfile?.showOnHandshakeCard ?? true;
  const showOnStand =
    existing?.showOnStand ?? profile?.tasteReadingProfile?.showOnStand ?? true;

  const rawColors = (calibration?.chromatics?.favoriteColors || []).filter(isValidHex);
  const swatchSource =
    rawColors.length > 0
      ? rawColors.slice(0, 4)
      : existing?.houseSwatches?.length
      ? existing.houseSwatches.map((s) => s.hex).filter(isValidHex).slice(0, 4)
      : ['#FAF8F4', '#EBE6DF', '#141413', '#109E6C'];

  const houseSwatches = Array.from(new Set(swatchSource.map((h) => normalizeHex(h)))).slice(0, 4).map(
    (hex) => ({
      hex,
      label: describeHexAsPlainColor(hex) || hex,
    })
  );

  const registerParts = [
    ...(calibration?.narrativeRegister || []).slice(0, 2),
    calibration?.tonePreference,
  ]
    .map((v) => String(v || '').trim())
    .filter(Boolean);
  const registerLabel =
    existing?.registerLabel?.trim() ||
    (registerParts.length > 0 ? Array.from(new Set(registerParts)).slice(0, 2).join(' · ') : 'Editorial · Archival');

  const intentSummary = (calibration?.editorialIntent || '').trim();
  const profileBio = (profile?.tasteProfile?.inspirations || '').trim();
  const vocabTail = (calibration?.visualVocabulary || []).slice(0, 3).filter(Boolean).join(', ');
  const fallbackSummary = vocabTail
    ? `Gravitates toward ${vocabTail.toLowerCase()}.`
    : 'Quiet editorial sensibility anchored by restrained paper, tactile ink, and deliberate pacing.';

  const rawSummary =
    existing?.tasteSummary?.trim() ||
    intentSummary ||
    profileBio ||
    profile?.tasteReadingProfile?.tasteSummary?.trim() ||
    fallbackSummary;
  const tasteSummary = rawSummary.length > 260 ? `${rawSummary.slice(0, 257).trim()}…` : rawSummary;

  const lanes = compileHouseStyleLanes(calibration);
  const resolvedHandle = String(
    existing?.curatorHandle || profile?.handle || 'curator'
  ).replace(/^@+/, '');
  const resolvedDisplayName = String(
    existing?.displayName || profile?.displayName || `@${resolvedHandle}`
  );

  let chosenPreset = params.foundryPreset || null;
  if (!chosenPreset && typeof window !== 'undefined') {
    const presets = getLocalFoundryPresets(uid);
    chosenPreset = presets.find((p) => p.isDefault) || presets[0] || null;
  }
  const foundryPlate =
    buildFoundryPreviewFromPreset(chosenPreset, resolvedHandle, resolvedDisplayName) ||
    existing?.foundryPlate ||
    profile?.tasteReadingProfile?.foundryPlate ||
    null;

  return {
    enabled,
    includePromptBlock,
    includeAsZinePlateByDefault,
    showOnHandshakeCard,
    showOnStand,
    includedInPublication: existing?.includedInPublication ?? true,
    tasteSummary,
    registerLabel,
    curatorHandle: resolvedHandle,
    displayName: resolvedDisplayName,
    houseSwatches,
    ...(includePromptBlock && lanes.fullPrompt.trim()
      ? { tailorPromptBlock: lanes.fullPrompt.trim().slice(0, 1800) }
      : includePromptBlock && existing?.tailorPromptBlock?.trim()
      ? { tailorPromptBlock: existing.tailorPromptBlock.trim().slice(0, 1800) }
      : {}),
    foundryPlate,
    updatedAt: Date.now(),
  };
}

/**
 * Strict Public Aperture sanitizer for an attached Taste Reading plate.
 * - Returns undefined when the creator has not opted in (enabled !== true) or hid it for the edition.
 * - Explicitly strips tailorPromptBlock unless includePromptBlock === true.
 */
export function sanitizeTasteReadingForPublication(
  raw: unknown
): TasteReadingProfile | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const plate = raw as Partial<TasteReadingProfile>;
  if (plate.enabled !== true) return undefined;
  if (plate.includedInPublication === false) return undefined;

  const swatches = Array.isArray(plate.houseSwatches)
    ? plate.houseSwatches
        .filter((s) => s && isValidHex(s.hex))
        .slice(0, 5)
        .map((s) => ({
          hex: normalizeHex(s.hex),
          ...(s.label ? { label: String(s.label).trim().slice(0, 40) } : {}),
        }))
    : [];

  const fp = plate.foundryPlate;
  const sanitizedFoundry: TasteReadingFoundryPreview | null =
    fp && typeof fp === 'object' && fp.name
      ? {
          presetId: String(fp.presetId || 'default'),
          name: String(fp.name).trim().slice(0, 80),
          archetype: String(fp.archetype || 'archival').trim().slice(0, 60),
          typographyStyle: String(fp.typographyStyle || 'editorial serif').trim().slice(0, 60),
          backgroundHex: normalizeHex(fp.backgroundHex, '#FAF8F4'),
          inkHex: normalizeHex(fp.inkHex, '#141413'),
          accentHex: normalizeHex(fp.accentHex, '#109E6C'),
          ...(isSafeSvgDataUri(fp.previewSvgDataUri)
            ? { previewSvgDataUri: fp.previewSvgDataUri }
            : {}),
        }
      : null;

  const allowPromptBlock = plate.includePromptBlock === true;
  const sanitizedPrompt =
    allowPromptBlock && typeof plate.tailorPromptBlock === 'string' && plate.tailorPromptBlock.trim()
      ? plate.tailorPromptBlock.trim().slice(0, 1800)
      : undefined;

  return {
    enabled: true,
    includePromptBlock: allowPromptBlock,
    includeAsZinePlateByDefault: Boolean(plate.includeAsZinePlateByDefault),
    showOnHandshakeCard: plate.showOnHandshakeCard !== false,
    showOnStand: plate.showOnStand !== false,
    includedInPublication: true,
    ...(plate.tasteSummary ? { tasteSummary: String(plate.tasteSummary).trim().slice(0, 280) } : {}),
    ...(plate.registerLabel ? { registerLabel: String(plate.registerLabel).trim().slice(0, 80) } : {}),
    ...(plate.curatorHandle
      ? { curatorHandle: String(plate.curatorHandle).replace(/^@+/, '').trim().slice(0, 48) }
      : {}),
    ...(plate.displayName ? { displayName: String(plate.displayName).trim().slice(0, 80) } : {}),
    houseSwatches: swatches,
    ...(sanitizedPrompt ? { tailorPromptBlock: sanitizedPrompt } : {}),
    foundryPlate: sanitizedFoundry,
    ...(typeof plate.updatedAt === 'number' ? { updatedAt: plate.updatedAt } : {}),
  };
}

/**
 * Compact, privacy-safe sanitizer for publishing the opted-in Taste Reading & Handshake card
 * onto a creator's public Stand (`public_stands/{handleKey}`, 40KB Firestore payload limit).
 */
export function sanitizeTasteReadingForStand(
  raw: unknown,
  options?: { includeSvg?: boolean }
): TasteReadingProfile | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const plate = raw as Partial<TasteReadingProfile>;
  if (plate.enabled !== true) return undefined;
  if (plate.showOnStand === false) return undefined;

  const base = sanitizeTasteReadingForPublication({
    ...plate,
    includedInPublication: true,
  });
  if (!base) return undefined;

  const includeSvg = options?.includeSvg !== false;
  if (base.foundryPlate && (!includeSvg || (base.foundryPlate.previewSvgDataUri?.length || 0) > 20_000)) {
    const { previewSvgDataUri: _omitted, ...compactFoundry } = base.foundryPlate;
    return {
      ...base,
      foundryPlate: compactFoundry,
    };
  }
  return base;
}

export function isPublishableTasteReadingPlate(
  plate?: Partial<TasteReadingProfile> | null
): plate is TasteReadingProfile {
  return Boolean(plate && plate.enabled === true && plate.includedInPublication !== false);
}
