import {
  DollClothingTone,
  DollFinish,
  MimiCharacter,
  SimulationIntensity,
} from '../types';

export const CANONICAL_FOUNDER_BASE_DOLL_URL = '/assets/aistudio/IMG_1857_42cc1508.jpeg';
export const CANONICAL_FOUNDER_CODE_DOLL_URL = '/assets/aistudio/IMG_5217_86e5678e.png';

export type OnboardingAvatarMode = 'monogram' | 'portrait' | 'doll';
export type PortraitOpticalFinish = 'natural' | 'porcelain_bisque' | 'silver_halide';

export interface MonogramPaletteColors {
  base: string;
  text: string;
  accent?: string;
}

/**
 * Extracts 1-2 clean uppercase initials from an editorial handle.
 * Examples:
 *  - "margaux_v" -> "MV"
 *  - "subject_95b6" -> "S9"
 *  - "@atelier-noir" -> "AN"
 *  - "ava" -> "A"
 */
export function extractEditorialMonogramLetters(handle: string): string {
  const cleaned = (handle || '').trim().replace(/^@+/, '');
  if (!cleaned) return 'M';

  const tokens = cleaned
    .split(/[\s._-]+/)
    .map((part) => part.replace(/[^a-zA-Z0-9]/g, ''))
    .filter(Boolean);

  if (tokens.length >= 2) {
    return `${tokens[0][0]}${tokens[1][0]}`.toUpperCase();
  }

  const single = tokens[0] || '';
  if (!single) return 'M';
  return single.slice(0, 1).toUpperCase();
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Builds a lightweight (<1KB), deterministic archival SVG monogram data URI
 * calibrated to the user's selected Paper & Ink palette.
 */
export function buildEditorialMonogramDataUrl(
  handle: string,
  palette: MonogramPaletteColors
): string {
  const initials = escapeXml(extractEditorialMonogramLetters(handle));
  const bg = escapeXml(palette.base || '#FAF8F5');
  const fg = escapeXml(palette.text || '#141413');
  const accent = escapeXml(palette.accent || fg);
  const fontSize = initials.length > 1 ? 42 : 48;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120" role="img" aria-label="Monogram ${initials}">
  <rect width="120" height="120" rx="60" fill="${bg}"/>
  <circle cx="60" cy="60" r="53" fill="none" stroke="${fg}" stroke-opacity="0.2" stroke-width="1"/>
  <circle cx="60" cy="60" r="47" fill="none" stroke="${accent}" stroke-opacity="0.32" stroke-width="0.75" stroke-dasharray="2 3"/>
  <text x="60" y="62" text-anchor="middle" dominant-baseline="central" fill="${fg}" font-family="Cormorant Garamond, Georgia, serif" font-style="italic" font-weight="600" font-size="${fontSize}" letter-spacing="1">${initials}</text>
</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Strictly checks whether an image reference is the curated founder preset.
 * Custom user photos (data URLs, blob URLs, or other URLs) return false.
 */
export function isFounderCanonicalAsset(imageSource?: string | null): boolean {
  if (!imageSource) return false;
  const trimmed = imageSource.trim();
  return (
    trimmed === CANONICAL_FOUNDER_BASE_DOLL_URL ||
    trimmed === CANONICAL_FOUNDER_CODE_DOLL_URL
  );
}

/**
 * Builds the Stage 1 Base Doll prompt without injecting founder-specific hair or beauty-mark
 * traits onto custom user portraits.
 */
export function buildBaseDollPrompt(params: {
  finish?: string;
  clothingTone?: string;
  adjustments?: string;
  isFounderPreset?: boolean;
}): string {
  const finishDescriptions: Record<string, string> = {
    porcelain: 'smooth satin bisque porcelain sculpt with delicate hand-painted blush',
    opalescent: 'mother-of-pearl iridescent sheen with luminous mineral highlights',
    resin: 'contemporary atelier matte resin with sculptural architectural precision',
  };

  const toneDescriptions: Record<string, string> = {
    ivory: 'warm ivory strapless ballerina bustier with fine couture seams',
    ballet_blush: 'muted ballet rose silk bodice with soft petal tones',
    taupe: 'architectural travertine taupe mineral bodice with structured lines',
  };

  const finishText = finishDescriptions[params.finish || 'porcelain'] || finishDescriptions.porcelain;
  const toneText = toneDescriptions[params.clothingTone || 'ivory'] || toneDescriptions.ivory;

  const likenessMandate = params.isFounderPreset
    ? `- Faithfully preserve the subject's precise facial anatomy, jawline, nose shape, almond eye gaze, lip contour, and skin undertone.
- Preserve the subject's exact shoulder-length brunette bob haircut with subtle highlights and center parting.
- Preserve the distinctive beauty mark on the right cheek.`
    : `- Faithfully preserve the uploaded subject's own exact facial anatomy, jawline, nose bridge, eye shape, brow line, lip contour, and natural skin undertone.
- Preserve the uploaded subject's own hairstyle, hair texture, parting, and distinctive personal features from the input photograph without substituting another person's traits.`;

  return `Transform this photograph into a museum-grade ball-jointed fashion doll (BJD) in the signature Mimi editorial aesthetic.
CRITICAL MANDATE - PRESERVE EXACT LIKENESS:
${likenessMandate}
DOLL SCULPT & ATTIRE:
- Translate the face and skin into a ${finishText}.
- Articulated ball joints at the neck, clavicle, and shoulders.
- Slender elongated neck, wearing a tailored ${toneText}.
- Composed, quiet editorial gaze, calm museum-grade lighting, pale travertine backdrop, 35mm medium format film grain.
${params.adjustments ? `Specific refinement directive: ${params.adjustments}` : ''}
No cartoon caricature. Strictly a high-fashion luxury ball-jointed art doll.`;
}

/**
 * Builds the Stage 2 Code Doll prompt without injecting founder-specific traits
 * onto custom user dolls.
 */
export function buildCodeDollPrompt(params: {
  intensity?: string;
  bioFragment?: string;
  isFounderPreset?: boolean;
}): string {
  const intensityDirectives: Record<string, string> = {
    subtle:
      'delicate translucent micro-mosaic tiles with faint code glyphs floating on cheekbones and clavicle',
    balanced:
      'full-coverage reflective micro-mosaic tiles conforming to facial curvature, mirroring infinity pin-prick stars',
    intense:
      'dense shimmering digital mosaic tiles across face, neck, and torso with luminous code projections and starry matrix reflections',
  };

  const intensityText =
    intensityDirectives[params.intensity || 'balanced'] || intensityDirectives.balanced;

  const preservationLine = params.isFounderPreset
    ? `- Retain the approved doll's exact facial contours, bob haircut, beauty mark on right cheek, and ball-jointed anatomy.`
    : `- Retain the approved doll's exact facial contours, personal hairstyle silhouette, skin undertone, and ball-jointed anatomy from the Stage 1 image.`;

  return `Transform this ball-jointed fashion doll into a reflective code-doll simulation artifact inside an infinity mirror chamber.
CRITICAL PRESERVATION:
${preservationLine}
SURFACE TRANSFORMATION:
- Map dense, tiny reflective micro-mosaic tiles onto the 3D surface curvature of the doll's face, neck, and torso (${intensityText}).
- Each miniature square tile reflects ambient light, faint code glyphs, and pin-prick stars like an infinity mirror art installation.
- Deep darkroom simulation chamber surrounded by endless floating specular pin-prick lights reflected into infinity.
${params.bioFragment ? `Atmospheric Bio Fragment seed: "${params.bioFragment}"` : ''}
Editorial restraint: High-fashion tactile craft and architectural reflection, not flat green matrix rain.`;
}

export interface DollFallbackPlan {
  allowCanonicalAsset: boolean;
  canonicalUrl?: string;
  fallbackMode: 'founder_preset' | 'local_optical_sculpt';
  notice: string;
}

/**
 * Resolves how Doll Suite handles offline/unauthenticated/unavailable cloud AI states.
 * Guarantees a custom uploaded portrait NEVER falls back to the founder's likeness.
 */
export function resolveLocalDollFallbackPlan(params: {
  stage: 'base' | 'code';
  sourceImageUrl?: string | null;
  isFounderPreset?: boolean;
  httpStatus?: number;
}): DollFallbackPlan {
  const useFounderPreset =
    Boolean(params.isFounderPreset) || isFounderCanonicalAsset(params.sourceImageUrl);

  if (useFounderPreset) {
    return {
      allowCanonicalAsset: true,
      canonicalUrl:
        params.stage === 'base'
          ? CANONICAL_FOUNDER_BASE_DOLL_URL
          : CANONICAL_FOUNDER_CODE_DOLL_URL,
      fallbackMode: 'founder_preset',
      notice:
        params.stage === 'base'
          ? 'Loaded curated reference ballerina sculpt.'
          : 'Loaded curated micro-mosaic simulation reference.',
    };
  }

  const isAuthGate = params.httpStatus === 401 || params.httpStatus === 403;
  const reasonPrefix = isAuthGate
    ? 'Offline / Ghost Mode active:'
    : 'Cloud studio unavailable:';

  return {
    allowCanonicalAsset: false,
    fallbackMode: 'local_optical_sculpt',
    notice:
      params.stage === 'base'
        ? `${reasonPrefix} applied a local Porcelain Bisque optical pass directly to your uploaded portrait so your likeness stays private and intact. Sign in anytime for generative 3D BJD sculpting.`
        : `${reasonPrefix} applied a local Micro-Mosaic darkroom optical pass to your portrait. Sign in anytime to re-sculpt in the Doll Cabinet with full cloud inference.`,
  };
}

/**
 * Resolves the final avatar URL and character payload to save when onboarding finishes,
 * preventing `profile?.photoURL` from wiping out newly chosen avatars when `profile` started null.
 */
export function resolveOnboardingAvatarSelection(params: {
  mode: OnboardingAvatarMode;
  handle: string;
  palette: MonogramPaletteColors;
  uploadedPortraitUrl?: string | null;
  committedCharacter?: MimiCharacter | null;
  existingPhotoUrl?: string | null;
  providerPhotoUrl?: string | null;
}): {
  photoURL: string;
  mimiCharacter?: MimiCharacter;
} {
  if (params.mode === 'doll' && params.committedCharacter) {
    return {
      photoURL:
        params.committedCharacter.profileImageUrl ||
        params.committedCharacter.codeImageUrl ||
        params.committedCharacter.baseImageUrl,
      mimiCharacter: params.committedCharacter,
    };
  }

  if (params.mode === 'portrait' && params.uploadedPortraitUrl) {
    return {
      photoURL: params.uploadedPortraitUrl,
      mimiCharacter: params.committedCharacter || undefined,
    };
  }

  if (params.mode === 'monogram') {
    return {
      photoURL: buildEditorialMonogramDataUrl(params.handle, params.palette),
      mimiCharacter: params.committedCharacter || undefined,
    };
  }

  const fallbackPhoto =
    params.uploadedPortraitUrl ||
    params.providerPhotoUrl ||
    params.existingPhotoUrl ||
    buildEditorialMonogramDataUrl(params.handle, params.palette);

  return {
    photoURL: fallbackPhoto,
    mimiCharacter: params.committedCharacter || undefined,
  };
}

/**
 * Pure RGBA pixel-buffer grading helper (unit-testable in Node without DOM)
 * for direct portrait optical finishes.
 */
export function applyOpticalFinishToRgbaBuffer(
  pixels: Uint8ClampedArray,
  finish: PortraitOpticalFinish
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(pixels.length);
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const a = pixels[i + 3];

    if (finish === 'natural') {
      out[i] = r;
      out[i + 1] = g;
      out[i + 2] = b;
      out[i + 3] = a;
      continue;
    }

    const luma = 0.299 * r + 0.587 * g + 0.114 * b;

    if (finish === 'silver_halide') {
      // High-craft 35mm baryta silver-halide monochrome with warm platinum undertone
      const contrast = Math.min(255, Math.max(0, (luma - 128) * 1.14 + 130));
      out[i] = Math.min(255, Math.round(contrast * 1.01 + 3));
      out[i + 1] = Math.min(255, Math.round(contrast * 0.99 + 2));
      out[i + 2] = Math.min(255, Math.round(contrast * 0.96));
      out[i + 3] = a;
      continue;
    }

    // 'porcelain_bisque': Satin alabaster highlight roll-off + gentle porcelain desaturation
    const liftedLuma = 255 * Math.pow(luma / 255, 0.88);
    const desatR = r * 0.68 + liftedLuma * 0.32;
    const desatG = g * 0.66 + liftedLuma * 0.34;
    const desatB = b * 0.68 + liftedLuma * 0.32;
    out[i] = Math.min(255, Math.round(desatR + 10));
    out[i + 1] = Math.min(255, Math.round(desatG + 7));
    out[i + 2] = Math.min(255, Math.round(desatB + 6));
    out[i + 3] = a;
  }
  return out;
}

function loadBrowserImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    if (typeof Image === 'undefined') {
      reject(new Error('Browser Image API unavailable'));
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Unable to decode portrait image'));
    img.src = src;
  });
}

/**
 * Client-side square portrait crop + optical finish renderer ($0 API cost, private in Ghost Mode).
 */
export async function renderPortraitWithOpticalFinish(
  sourceDataUrl: string,
  finish: PortraitOpticalFinish,
  maxSize: number = 480
): Promise<string> {
  if (typeof document === 'undefined') {
    return sourceDataUrl;
  }
  const img = await loadBrowserImage(sourceDataUrl);
  const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const outSide = Math.min(maxSize, Math.max(240, side));

  const canvas = document.createElement('canvas');
  canvas.width = outSide;
  canvas.height = outSide;
  const ctx = canvas.getContext('2d');
  if (!ctx) return sourceDataUrl;

  const sx = Math.max(0, ((img.naturalWidth || img.width) - side) / 2);
  const sy = Math.max(0, ((img.naturalHeight || img.height) - side) * 0.35);
  ctx.drawImage(img, sx, sy, side, side, 0, 0, outSide, outSide);

  if (finish !== 'natural') {
    const imageData = ctx.getImageData(0, 0, outSide, outSide);
    const graded = applyOpticalFinishToRgbaBuffer(imageData.data, finish);
    imageData.data.set(graded);
    ctx.putImageData(imageData, 0, 0);
  }

  return canvas.toDataURL('image/jpeg', 0.88);
}

/**
 * Client-side 2-stage Optical Doll Pass for Ghost Mode / offline fallback so a user's
 * uploaded portrait is preserved on the 3:4 Doll Cabinet frame & Scan Table crossfade
 * instead of ever swapping in the founder's photograph.
 */
export async function renderLocalDollOpticalPass(
  sourceImageUrl: string,
  options: {
    stage: 'base' | 'code';
    finish?: DollFinish;
    clothingTone?: DollClothingTone;
    intensity?: SimulationIntensity;
  }
): Promise<string> {
  if (!sourceImageUrl || typeof document === 'undefined') {
    return sourceImageUrl;
  }

  try {
    const img = await loadBrowserImage(sourceImageUrl);
    const width = 480;
    const height = 640;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return sourceImageUrl;

    // Cover-crop into 3:4 portrait frame
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const targetAspect = width / height;
    const srcAspect = iw / ih;
    let sx = 0;
    let sy = 0;
    let sw = iw;
    let sh = ih;
    if (srcAspect > targetAspect) {
      sw = ih * targetAspect;
      sx = (iw - sw) / 2;
    } else {
      sh = iw / targetAspect;
      sy = (ih - sh) * 0.25;
    }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);

    if (options.stage === 'base') {
      const frame = ctx.getImageData(0, 0, width, height);
      const graded = applyOpticalFinishToRgbaBuffer(frame.data, 'porcelain_bisque');
      frame.data.set(graded);
      ctx.putImageData(frame, 0, 0);

      // Subtle museum porcelain sheen & bodice tone vignette
      const toneTint =
        options.clothingTone === 'ballet_blush'
          ? 'rgba(244, 220, 214, 0.18)'
          : options.clothingTone === 'taupe'
          ? 'rgba(216, 207, 196, 0.18)'
          : 'rgba(250, 248, 245, 0.18)';

      const sheen = ctx.createRadialGradient(
        width * 0.5,
        height * 0.34,
        width * 0.08,
        width * 0.5,
        height * 0.5,
        height * 0.72
      );
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
      sheen.addColorStop(0.65, toneTint);
      sheen.addColorStop(1, 'rgba(20, 20, 19, 0.24)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, width, height);

      // Delicate registration hairline border
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
      ctx.lineWidth = 1;
      ctx.strokeRect(14, 14, width - 28, height - 28);
      return canvas.toDataURL('image/jpeg', 0.9);
    }

    // Stage 2 ('code'): Reflective Micro-Mosaic Grid + Infinity Chamber Specular Pinpoints
    const tile =
      options.intensity === 'intense' ? 8 : options.intensity === 'subtle' ? 14 : 10;

    // Sample down and render faceted micro-tiles over the subject's own face
    const sampleCanvas = document.createElement('canvas');
    const cols = Math.ceil(width / tile);
    const rows = Math.ceil(height / tile);
    sampleCanvas.width = cols;
    sampleCanvas.height = rows;
    const sctx = sampleCanvas.getContext('2d');
    if (sctx) {
      sctx.drawImage(canvas, 0, 0, cols, rows);
      const small = sctx.getImageData(0, 0, cols, rows).data;

      // Darkroom infinity chamber base
      ctx.fillStyle = '#090D0C';
      ctx.fillRect(0, 0, width, height);

      const blendAlpha =
        options.intensity === 'subtle' ? 0.88 : options.intensity === 'intense' ? 0.78 : 0.84;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = (r * cols + c) * 4;
          const pr = small[idx];
          const pg = small[idx + 1];
          const pb = small[idx + 2];
          const luma = 0.299 * pr + 0.587 * pg + 0.114 * pb;

          // Cool mineral emerald-silver reflection shift preserving portrait contours
          const mr = Math.min(255, Math.round(pr * 0.72 + luma * 0.22));
          const mg = Math.min(255, Math.round(pg * 0.78 + luma * 0.26 + 8));
          const mb = Math.min(255, Math.round(pb * 0.76 + luma * 0.25 + 6));

          ctx.fillStyle = `rgba(${mr}, ${mg}, ${mb}, ${blendAlpha})`;
          ctx.fillRect(c * tile + 0.5, r * tile + 0.5, tile - 1, tile - 1);

          // Specular micro-bevel highlight on bright facial planes
          if (luma > 168 && (r + c) % 3 === 0) {
            ctx.fillStyle = 'rgba(230, 255, 245, 0.28)';
            ctx.fillRect(c * tile + 1, r * tile + 1, 2, 2);
          }
        }
      }
    }

    // Infinity chamber vignette + deterministic pin-prick star reflections
    const chamber = ctx.createRadialGradient(
      width * 0.5,
      height * 0.42,
      width * 0.18,
      width * 0.5,
      height * 0.5,
      height * 0.76
    );
    chamber.addColorStop(0, 'rgba(16, 158, 108, 0.04)');
    chamber.addColorStop(0.7, 'rgba(9, 13, 12, 0.28)');
    chamber.addColorStop(1, 'rgba(6, 9, 8, 0.72)');
    ctx.fillStyle = chamber;
    ctx.fillRect(0, 0, width, height);

    for (let s = 0; s < 42; s++) {
      const sxPos = ((s * 97 + 31) % (width - 24)) + 12;
      const syPos = ((s * 151 + 19) % (height - 24)) + 12;
      const distCenter = Math.hypot(sxPos - width * 0.5, syPos - height * 0.44);
      if (distCenter > width * 0.26) {
        ctx.fillStyle = s % 4 === 0 ? 'rgba(167, 243, 208, 0.75)' : 'rgba(255, 255, 255, 0.55)';
        ctx.beginPath();
        ctx.arc(sxPos, syPos, s % 5 === 0 ? 1.4 : 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    return canvas.toDataURL('image/jpeg', 0.9);
  } catch {
    return sourceImageUrl;
  }
}
