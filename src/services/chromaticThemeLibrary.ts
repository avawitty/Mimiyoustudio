import type {
  ChromaticAdherenceMode,
  ChromaticThemeReference,
  ChromaticThemeSourceKind,
  CustomChromaticTheme,
  CustomChromaticThemeRoles,
  TailorCalibrationInput,
} from '../types';
import { formatCanonicalRef } from '../utils/canonicalEntityRef';
import { safeStorageSet } from './localArchive';
import { readSavedState, writeSavedState } from './userStatePersistence';

export const MIMI_CHROMATIC_THEMES_UPDATED_EVENT = 'mimi:chromatic-themes-updated';

const CHROMATIC_THEMES_KEY = (uid: string) => `mimi_chromatic_themes_v1_${uid}`;

const DEFAULT_ROLES: CustomChromaticThemeRoles = {
  primary: '#1C1917',
  secondary: '#44403E',
  neutral: '#D8D3CA',
  accent: '#109E6C',
  background: '#F9F7F2',
  foreground: '#1C1917',
};

function sanitizeHex(raw: unknown, fallback: string): string {
  const s = String(raw || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(s)) {
    const [, r, g, b] = s;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback;
}

export function normalizeThemeRoles(
  roles?: Partial<CustomChromaticThemeRoles> | null
): CustomChromaticThemeRoles {
  return {
    primary: sanitizeHex(roles?.primary, DEFAULT_ROLES.primary),
    secondary: sanitizeHex(roles?.secondary, DEFAULT_ROLES.secondary),
    neutral: sanitizeHex(roles?.neutral, DEFAULT_ROLES.neutral),
    accent: sanitizeHex(roles?.accent, DEFAULT_ROLES.accent),
    background: sanitizeHex(roles?.background, DEFAULT_ROLES.background),
    foreground: sanitizeHex(roles?.foreground, DEFAULT_ROLES.foreground),
  };
}

export function listCustomChromaticThemes(uid: string = 'ghost_user'): CustomChromaticTheme[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CHROMATIC_THEMES_KEY(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is CustomChromaticTheme => Boolean(item && typeof item.id === 'string'))
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch {
    return [];
  }
}

export async function hydrateCustomChromaticThemes(
  uid: string = 'ghost_user'
): Promise<CustomChromaticTheme[]> {
  const local = listCustomChromaticThemes(uid);
  try {
    const saved = await readSavedState<CustomChromaticTheme[]>(uid, 'chromatic_themes');
    if (saved?.payload && Array.isArray(saved.payload) && saved.payload.length > 0) {
      const mergedMap = new Map<string, CustomChromaticTheme>();
      for (const t of local) mergedMap.set(t.id, t);
      for (const t of saved.payload) {
        const existing = mergedMap.get(t.id);
        if (!existing || (t.updatedAt || 0) >= (existing.updatedAt || 0)) {
          mergedMap.set(t.id, t);
        }
      }
      const merged = Array.from(mergedMap.values()).sort(
        (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)
      );
      safeStorageSet(CHROMATIC_THEMES_KEY(uid), JSON.stringify(merged));
      return merged;
    }
  } catch {
    // Retain local cache when IndexedDB is unavailable
  }
  return local;
}

export function getCustomChromaticTheme(
  uid: string,
  themeId?: string | null
): CustomChromaticTheme | null {
  if (!themeId) return null;
  const cleanId = themeId.trim();
  if (!cleanId) return null;
  return listCustomChromaticThemes(uid).find((t) => t.id === cleanId) || null;
}

export function resolveChromaticThemeRef(
  uid: string,
  ref?: ChromaticThemeReference | null,
  availableThemes?: CustomChromaticTheme[]
): CustomChromaticTheme | null {
  if (!ref?.themeId) return null;
  const pool = availableThemes || listCustomChromaticThemes(uid);
  const found = pool.find((t) => t.id === ref.themeId);
  if (!found) return null;
  return ref.adherenceMode && ref.adherenceMode !== found.adherenceMode
    ? { ...found, adherenceMode: ref.adherenceMode }
    : found;
}

export interface SaveChromaticThemeInput {
  id?: string;
  name: string;
  description?: string;
  adherenceMode: ChromaticAdherenceMode;
  roles: Partial<CustomChromaticThemeRoles>;
  chromaticRelationships?: string;
  tonalAtmosphere?: string;
  contrastNotes?: string;
  saturationNotes?: string;
  gradientDirection?: string;
  contextualApplication?: string;
  sourceKind: ChromaticThemeSourceKind;
  sourceProvenance?: string;
  creatorReviewed: boolean;
}

/**
 * Persists a versioned, independently addressable CustomChromaticTheme.
 * Requires explicit `creatorReviewed: true` so derived or AI-generated drafts are never silently persisted.
 */
export function saveCustomChromaticTheme(
  uid: string,
  input: SaveChromaticThemeInput,
  now: number = Date.now()
): { theme: CustomChromaticTheme; themes: CustomChromaticTheme[] } {
  if (!input.creatorReviewed) {
    throw new Error('Custom chromatic themes require creator review before persistence.');
  }
  const cleanName = String(input.name || '').trim();
  if (!cleanName) {
    throw new Error('Provide a name for this chromatic theme.');
  }

  const existingList = listCustomChromaticThemes(uid);
  const existing = input.id ? existingList.find((t) => t.id === input.id) : undefined;
  const id =
    existing?.id ||
    input.id ||
    `ctheme_${cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 22)}_${now.toString(36).slice(-4)}`;
  const version = existing ? existing.version + 1 : 1;
  const canonicalRef = formatCanonicalRef({
    entityType: 'chromatic_theme',
    id,
    version,
  });

  const cleanOpt = (val?: string) => {
    const t = String(val || '').trim();
    return t ? t : undefined;
  };

  const theme: CustomChromaticTheme = {
    id,
    canonicalRef,
    ownerId: uid,
    version,
    name: cleanName,
    description: cleanOpt(input.description),
    adherenceMode: input.adherenceMode === 'strict' ? 'strict' : 'interpretive',
    roles: normalizeThemeRoles(input.roles),
    chromaticRelationships: cleanOpt(input.chromaticRelationships),
    tonalAtmosphere: cleanOpt(input.tonalAtmosphere),
    contrastNotes: cleanOpt(input.contrastNotes),
    saturationNotes: cleanOpt(input.saturationNotes),
    gradientDirection: cleanOpt(input.gradientDirection),
    contextualApplication: cleanOpt(input.contextualApplication),
    sourceKind: input.sourceKind || 'manual',
    sourceProvenance: cleanOpt(input.sourceProvenance),
    creatorReviewed: true,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  const next = [theme, ...existingList.filter((t) => t.id !== id)];
  safeStorageSet(CHROMATIC_THEMES_KEY(uid), JSON.stringify(next));
  void writeSavedState(uid, 'chromatic_themes', next, version, false).catch(() => {});

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(MIMI_CHROMATIC_THEMES_UPDATED_EVENT, { detail: { uid, theme, themes: next } })
    );
  }
  return { theme, themes: next };
}

export function deleteCustomChromaticTheme(
  uid: string,
  themeId: string
): CustomChromaticTheme[] {
  const next = listCustomChromaticThemes(uid).filter((t) => t.id !== themeId);
  safeStorageSet(CHROMATIC_THEMES_KEY(uid), JSON.stringify(next));
  void writeSavedState(uid, 'chromatic_themes', next, Date.now(), false).catch(() => {});
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(MIMI_CHROMATIC_THEMES_UPDATED_EVENT, { detail: { uid, themes: next } })
    );
  }
  return next;
}

export function createChromaticThemeRef(
  theme: CustomChromaticTheme,
  adherenceOverride?: ChromaticAdherenceMode
): ChromaticThemeReference {
  return {
    themeId: theme.id,
    canonicalRef: theme.canonicalRef,
    version: theme.version,
    adherenceMode: adherenceOverride || theme.adherenceMode,
  };
}

// -----------------------------------------------------------------------------
// Color math utilities for visual-reference derivation & Tailor intelligence
// -----------------------------------------------------------------------------

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = sanitizeHex(hex, '#1C1917').slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function relativeLuminance({ r, g, b }: { r: number; g: number; b: number }): number {
  const norm = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * norm[0] + 0.7152 * norm[1] + 0.0722 * norm[2];
}

function rgbSaturation({ r, g, b }: { r: number; g: number; b: number }): number {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  if (max === min) return 0;
  const l = (max + min) / 2;
  return (max - min) / (1 - Math.abs(2 * l - 1));
}

function rgbWarmth({ r, g, b }: { r: number; g: number; b: number }): number {
  return (r - b) / 255;
}

/**
 * Derives an editable, unpersisted CustomChromaticTheme draft from an uploaded visual reference image
 * using client-side pixel quantization into 6 semantic roles (creator must review before saving).
 */
export async function deriveChromaticThemeDraftFromImage(
  file: File
): Promise<Omit<SaveChromaticThemeInput, 'creatorReviewed'> & { creatorReviewed: false }> {
  const baseName = (file.name || 'Visual Study').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const fallbackDraft: Omit<SaveChromaticThemeInput, 'creatorReviewed'> & {
    creatorReviewed: false;
  } = {
    name: `${baseName || 'Reference'} Chromatic Study`,
    adherenceMode: 'interpretive',
    roles: { ...DEFAULT_ROLES },
    chromaticRelationships: 'Derived tonal balance anchored by paper-light ground and ink foreground.',
    tonalAtmosphere: 'Measured archival daylight',
    sourceKind: 'visual_reference',
    sourceProvenance: `Derived from visual reference "${file.name}"`,
    creatorReviewed: false,
  };

  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return fallbackDraft;
  }

  let dataUrl = '';
  try {
    const { normalizeUploadedImageFile } = await import('../utils/imageNormalization');
    const normalized = await normalizeUploadedImageFile(file, {
      maxEdge: 640,
      quality: 0.82,
      maxBytes: 400_000,
    });
    dataUrl = normalized.dataUrl;
  } catch {
    dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onerror = () => resolve('');
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.readAsDataURL(file);
    });
  }

  if (!dataUrl) {
    return fallbackDraft;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onerror = () => resolve(fallbackDraft);
    img.onload = () => {
        try {
          const size = 48;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(fallbackDraft);
            return;
          }
          ctx.drawImage(img, 0, 0, size, size);
          const pixels = ctx.getImageData(0, 0, size, size).data;

          // Quantize into 24-level RGB buckets
          const buckets = new Map<string, { r: number; g: number; b: number; count: number }>();
          for (let i = 0; i < pixels.length; i += 4) {
            const a = pixels[i + 3];
            if (a < 128) continue;
            const r = pixels[i];
            const g = pixels[i + 1];
            const b = pixels[i + 2];
            const key = `${r >> 5}_${g >> 5}_${b >> 5}`;
            const cur = buckets.get(key) || { r: 0, g: 0, b: 0, count: 0 };
            cur.r += r;
            cur.g += g;
            cur.b += b;
            cur.count += 1;
            buckets.set(key, cur);
          }

          const swatches = Array.from(buckets.values())
            .filter((b) => b.count >= 4)
            .map((b) => {
              const rgb = {
                r: b.r / b.count,
                g: b.g / b.count,
                b: b.b / b.count,
              };
              return {
                hex: rgbToHex(rgb.r, rgb.g, rgb.b),
                lum: relativeLuminance(rgb),
                sat: rgbSaturation(rgb),
                warmth: rgbWarmth(rgb),
                count: b.count,
              };
            })
            .sort((a, b) => b.count - a.count);

          if (swatches.length === 0) {
            resolve(fallbackDraft);
            return;
          }

          const byLum = [...swatches].sort((a, b) => b.lum - a.lum);
          const bySat = [...swatches].sort((a, b) => b.sat - a.sat);
          const byMidNeutral = [...swatches].sort(
            (a, b) => a.sat + Math.abs(a.lum - 0.55) - (b.sat + Math.abs(b.lum - 0.55))
          );

          const lightest = byLum[0];
          const darkest = byLum[byLum.length - 1];
          const dominant = swatches[0];
          const isDarkImage = dominant.lum < 0.35;

          const background = isDarkImage ? darkest.hex : lightest.hex;
          const foreground = isDarkImage ? lightest.hex : darkest.hex;
          const accent = bySat[0]?.hex || DEFAULT_ROLES.accent;
          const primary =
            swatches.find((s) => s.hex !== background && s.hex !== accent)?.hex || dominant.hex;
          const secondary =
            swatches.find(
              (s) => s.hex !== background && s.hex !== accent && s.hex !== primary
            )?.hex ||
            byLum[Math.floor(byLum.length / 2)]?.hex ||
            DEFAULT_ROLES.secondary;
          const neutral = byMidNeutral[0]?.hex || DEFAULT_ROLES.neutral;

          const avgWarmth =
            swatches.slice(0, 6).reduce((s, x) => s + x.warmth, 0) /
            Math.max(1, Math.min(6, swatches.length));
          const avgSat =
            swatches.slice(0, 6).reduce((s, x) => s + x.sat, 0) /
            Math.max(1, Math.min(6, swatches.length));

          resolve({
            name: `${baseName || 'Reference'} Chromatic Study`,
            adherenceMode: 'interpretive',
            roles: {
              primary,
              secondary,
              neutral,
              accent,
              background,
              foreground,
            },
            chromaticRelationships: isDarkImage
              ? 'Low-key tonal ground lifted by luminous ink highlights and concentrated chromatic accent.'
              : 'High-key paper ground anchored by deep charcoal structure and restrained chromatic accent.',
            tonalAtmosphere:
              avgWarmth > 0.08
                ? 'Warm sunlit patina'
                : avgWarmth < -0.06
                  ? 'Cool mineral north-light'
                  : 'Balanced archival neutrality',
            contrastNotes:
              Math.abs(lightest.lum - darkest.lum) > 0.65
                ? 'High editorial contrast between ground and figure.'
                : 'Soft low-contrast tonal continuity.',
            saturationNotes:
              avgSat > 0.42
                ? 'Expressive chromatic saturation concentrated in focal accents.'
                : 'Muted, desaturating mineral pigment restraint.',
            contextualApplication:
              'Visual plates, editorial layouts, and atmospheric color grading.',
            sourceKind: 'visual_reference',
            sourceProvenance: `Extracted from visual reference "${file.name}"`,
            creatorReviewed: false,
          });
        } catch {
          resolve(fallbackDraft);
        }
      };
      img.src = dataUrl;
  });
}

/**
 * Generates an unpersisted CustomChromaticTheme draft using Tailor's current aesthetic intelligence
 * (Aura, Materiality, Cultural Lineage, Chromatic dials & approved swatches). Creator must review before saving.
 */
export function generateChromaticThemeDraftFromTailor(
  calibration: TailorCalibrationInput,
  seedHint?: string
): Omit<SaveChromaticThemeInput, 'creatorReviewed'> & { creatorReviewed: false } {
  const fav = (calibration.chromatics?.favoriteColors || []).map((c) => sanitizeHex(c, '#1C1917'));
  const contrast = calibration.chromatics?.contrast ?? 78;
  const warmth = calibration.chromatics?.warmth ?? 56;
  const saturation = calibration.chromatics?.saturation ?? 32;
  const aura = calibration.expressiveOntology?.aestheticAura;

  const analyzed = (fav.length > 0 ? fav : Object.values(DEFAULT_ROLES)).map((hex) => {
    const rgb = hexToRgb(hex);
    return { hex, lum: relativeLuminance(rgb), sat: rgbSaturation(rgb) };
  });

  const byLum = [...analyzed].sort((a, b) => b.lum - a.lum);
  const bySat = [...analyzed].sort((a, b) => b.sat - a.sat);
  const byNeutral = [...analyzed].sort(
    (a, b) => a.sat + Math.abs(a.lum - 0.62) - (b.sat + Math.abs(b.lum - 0.62))
  );

  const isNocturnal =
    (seedHint && /nocturn|night|obsidian|dark|shadow/i.test(seedHint)) ||
    Boolean(aura?.emotionalAtmosphere && /nocturn|obsidian|shadow/i.test(aura.emotionalAtmosphere));

  const background = isNocturnal
    ? byLum[byLum.length - 1]?.hex || '#141413'
    : byLum[0]?.hex || '#F9F7F2';
  const foreground = isNocturnal
    ? byLum[0]?.hex || '#F4F1EA'
    : byLum[byLum.length - 1]?.hex || '#1C1917';
  const accent = bySat[0]?.hex || '#109E6C';
  const primary =
    analyzed.find((s) => s.hex !== background && s.hex !== accent)?.hex || foreground;
  const secondary =
    analyzed.find(
      (s) => s.hex !== background && s.hex !== accent && s.hex !== primary
    )?.hex || '#57534E';
  const neutral = byNeutral[0]?.hex || '#D6D0C4';

  const leadMaterial = calibration.materiality?.[0] || 'Archival Paper';
  const leadRegister = calibration.narrativeRegister?.[0] || 'Editorial';
  const themeName = seedHint?.trim()
    ? `${seedHint.trim().slice(0, 34)}`
    : `${leadMaterial} · ${leadRegister}`;

  return {
    name: themeName,
    adherenceMode: 'interpretive',
    roles: {
      primary,
      secondary,
      neutral,
      accent,
      background,
      foreground,
    },
    chromaticRelationships:
      aura?.aestheticTensions && aura.aestheticTensions.length > 0
        ? `Holds tonal equilibrium across ${aura.aestheticTensions.slice(0, 2).join(' and ')} — ground stays quiet while ${accent} signals focal emphasis.`
        : `Quiet ${isNocturnal ? 'nocturnal' : 'archival'} ground (${background}) anchoring ${primary} typography and selective ${accent} inflection.`,
    tonalAtmosphere:
      aura?.emotionalAtmosphere?.trim() ||
      (warmth >= 60
        ? 'Warm tactile parchment & tungsten undertone'
        : warmth <= 40
          ? 'Cool mineral north-light & stone clarity'
          : 'Temperate gallery daylight'),
    contrastNotes:
      contrast >= 75
        ? `Crisp editorial contrast (${contrast}%) with decisive figure-ground separation.`
        : `Measured tonal contrast (${contrast}%) favoring atmospheric continuity.`,
    saturationNotes:
      saturation <= 35
        ? `Restrained pigment saturation (${saturation}%) — mineral neutrals carry 85%+ of surface area.`
        : `Deliberate chromatic density (${saturation}%) concentrated in primary and accent anchors.`,
    gradientDirection: isNocturnal
      ? `Subtle obsidian vertical wash (${background} → ${secondary}) without glossy neon sheen.`
      : `Gentle paper-to-limestone tonal transition (${background} → ${neutral}) with matte grain.`,
    contextualApplication:
      'Zine spreads, visual plates, Loom campaign art direction, and Brand Likeness chromatic conditioning.',
    sourceKind: 'tailor_intelligence',
    sourceProvenance: `Synthesized from Tailor Aesthetic Intelligence (${leadMaterial}, contrast ${contrast}%, warmth ${warmth}%, saturation ${saturation}%)`,
    creatorReviewed: false,
  };
}

/**
 * Compiles a Reusable CustomChromaticTheme into an actionable prompt directive
 * respecting either `strict` palette adherence or `interpretive` chromatic guidance.
 */
export function compileChromaticThemeDirective(
  theme?: CustomChromaticTheme | null,
  options?: { scopeLabel?: string; adherenceOverride?: ChromaticAdherenceMode }
): string {
  if (!theme) return '';
  const mode = options?.adherenceOverride || theme.adherenceMode || 'interpretive';
  const scope = options?.scopeLabel || 'CHROMATIC THEME';
  const { primary, secondary, neutral, accent, background, foreground } = theme.roles;

  const postureInstruction =
    mode === 'strict'
      ? `STRICT PALETTE ADHERENCE: Reproduce these exact semantic color roles faithfully — Background ${background}, Foreground ${foreground}, Primary ${primary}, Secondary ${secondary}, Neutral ${neutral}, Accent ${accent}.`
      : `INTERPRETIVE CHROMATIC GUIDANCE: Translate this theme's underlying luminance hierarchy, temperature, and tonal relationships (ground ${background}, ink ${foreground}, primary ${primary}, secondary ${secondary}, neutral ${neutral}, accent ${accent}) organically into the medium without requiring literal flat hex reproduction.`;

  const nuances = [
    theme.chromaticRelationships ? `Relationships: ${theme.chromaticRelationships}` : '',
    theme.tonalAtmosphere ? `Tonal Atmosphere: ${theme.tonalAtmosphere}` : '',
    theme.contrastNotes ? `Contrast: ${theme.contrastNotes}` : '',
    theme.saturationNotes ? `Saturation: ${theme.saturationNotes}` : '',
    theme.gradientDirection ? `Gradients: ${theme.gradientDirection}` : '',
    theme.contextualApplication ? `Context: ${theme.contextualApplication}` : '',
  ].filter(Boolean);

  return `[${scope} — "${theme.name}" (${theme.canonicalRef} · ${mode.toUpperCase()})]: ${postureInstruction}${
    nuances.length > 0 ? ` ${nuances.join(' · ')}.` : ''
  }`;
}
