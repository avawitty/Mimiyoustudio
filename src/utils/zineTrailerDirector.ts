import { ZineMetadata } from '../types';
import { isConstrainedMobileBrowser, releaseCanvasMemory } from './mobileRuntime';

export type TrailerDirectorPresetId =
  | 'archival_monograph'
  | 'gallery_slow_pan'
  | 'nocturne_runway'
  | 'tactile_paper_ink';

export interface TrailerDirectorPreset {
  id: TrailerDirectorPresetId;
  label: string;
  shortLabel: string;
  tagline: string;
  cameraLanguage: string;
  lightingNote: string;
  pacingNote: string;
  defaultDuration: '6s' | '10s' | '15s';
}

export const TRAILER_DIRECTOR_PRESETS: TrailerDirectorPreset[] = [
  {
    id: 'archival_monograph',
    label: 'Archival 35mm Monograph',
    shortLabel: '35mm Archival',
    tagline: 'Slow museum-grade camera drift across plates, fine Kodak grain, hushed natural window light.',
    cameraLanguage:
      'Deliberate 35mm cinema dolly pushes and slow horizontal glides across architectural and editorial compositions, subtle shallow depth of field.',
    lightingNote:
      'Diffused north-facing gallery daylight, soft shadow falloff, warm archival film halation on highlights.',
    pacingNote:
      'Contemplative, rhythmic dissolves between 3 to 4 visual chapters building a cohesive monograph atmosphere.',
    defaultDuration: '10s',
  },
  {
    id: 'gallery_slow_pan',
    label: 'Sculptural Gallery Study',
    shortLabel: 'Gallery Study',
    tagline: 'Architectural stillness, measured parallax pans, crisp chiaroscuro shadows and meditative cadence.',
    cameraLanguage:
      'Precision architectural tracking shots, gentle parallax camera turns revealing spatial depth, minimal handheld tremor.',
    lightingNote:
      'Crisp museum spotlighting against deep velvet shadows, specular glints across glass, stone, and fabric.',
    pacingNote:
      'Unhurried editorial pacing with lingering visual holds that let material textures breathe.',
    defaultDuration: '10s',
  },
  {
    id: 'nocturne_runway',
    label: 'Nocturne Editorial Cut',
    shortLabel: 'Nocturne Cut',
    tagline: 'High-contrast fashion film kineticism, moody tungsten beams, quick rhythmic editorial cross-cuts.',
    cameraLanguage:
      'Expressive fashion-film cinematography, fluid Steadicam arcs, intimate close-ups cutting to dramatic wide silhouettes.',
    lightingNote:
      'Moody midnight tungsten key light, subtle rim backlighting, reflective surfaces and atmospheric haze.',
    pacingNote:
      'Confident, kinetic editorial montage with crisp cuts synced to an implied pulse.',
    defaultDuration: '10s',
  },
  {
    id: 'tactile_paper_ink',
    label: 'Tactile Press & Ink Macro',
    shortLabel: 'Press & Ink',
    tagline: 'Macro lens studies of linen stock, silver-gelatin prints, turning pages, and dappled studio light.',
    cameraLanguage:
      'Intimate 100mm macro cinematography gliding inches above fine print grain, cloth bindings, and photographic plates.',
    lightingNote:
      'Raking late-afternoon studio sun grazing paper fibers, soft dust motes suspended in warm light beams.',
    pacingNote:
      'Sensory, tactile sequence progressing from cover texture through interior spreads into a lingering final tableau.',
    defaultDuration: '10s',
  },
];

export interface ZineStoryboardFrame {
  id: string;
  label: string;
  caption: string;
  url: string;
  kind: 'cover' | 'plate' | 'artifact';
}

const isRasterFrameUrl = (raw?: string | null): boolean => {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (/^data:image\/svg\+xml/i.test(trimmed)) return false;
  if (/\.svg(\?|$)/i.test(trimmed)) return false;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(trimmed)) return true;
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/') || trimmed.startsWith('blob:')) {
    return true;
  }
  return false;
};

export function extractZineTrailerFrames(zine: ZineMetadata): ZineStoryboardFrame[] {
  const seen = new Set<string>();
  const frames: ZineStoryboardFrame[] = [];

  const pushFrame = (
    id: string,
    label: string,
    caption: string,
    url?: string | null,
    kind: 'cover' | 'plate' | 'artifact' = 'plate'
  ) => {
    if (!url || !isRasterFrameUrl(url)) return;
    const trimmed = url.trim();
    if (seen.has(trimmed)) return;
    seen.add(trimmed);
    frames.push({
      id,
      label,
      caption: caption.trim().slice(0, 140),
      url: trimmed,
      kind,
    });
  };

  const coverUrl =
    zine.coverImageUrl ||
    zine.content?.coverMediaUrl ||
    zine.mediaBindings?.coverPlateUrl ||
    zine.mediaBindings?.specimenStillUrl;

  if (coverUrl) {
    pushFrame(
      'frame-cover',
      'Cover Plate',
      zine.content?.coverImagePrompt || zine.subtitle || zine.title || 'Edition Cover',
      coverUrl,
      'cover'
    );
  }

  const pages = Array.isArray(zine.content?.pages) ? zine.content.pages : [];
  pages.forEach((page, idx) => {
    const candidateUrl =
      page.originalMediaUrl ||
      page.imageCandidates?.find((c) => c.status === 'approved' && isRasterFrameUrl(c.imageUrl))
        ?.imageUrl ||
      page.imageCandidates?.find((c) => isRasterFrameUrl(c.imageUrl))?.imageUrl;
    if (candidateUrl) {
      const plateNum = page.pageNumber || idx + 1;
      pushFrame(
        `frame-plate-${page.id || plateNum}`,
        `Plate ${String(plateNum).padStart(2, '0')}`,
        page.headline || page.subhead || page.imagePrompt || `Spread ${plateNum}`,
        candidateUrl,
        'plate'
      );
    }
  });

  const artifacts = Array.isArray(zine.content?.sourceArtifacts)
    ? zine.content.sourceArtifacts
    : [];
  artifacts.forEach((artifact, idx) => {
    if (artifact.type === 'image' && artifact.url) {
      pushFrame(
        `frame-artifact-${idx + 1}`,
        `Artifact ${idx + 1}`,
        artifact.analysis || `Source visual artifact ${idx + 1}`,
        artifact.url,
        'artifact'
      );
    }
  });

  return frames.slice(0, 12);
}

/**
 * Normalizes a selected storyboard frame into a raster payload accepted by
 * POST /api/gemini/zine-trailer (base64 dataUrl preferred, https URL fallback).
 */
export async function prepareFrameForTrailerUpload(
  frame: ZineStoryboardFrame
): Promise<{ dataUrl?: string; url?: string; label: string } | null> {
  const raw = frame.url.trim();
  if (!raw) return null;
  const mobile = isConstrainedMobileBrowser();
  const maxDim = mobile ? 768 : 1024;
  const jpegQuality = mobile ? 0.78 : 0.85;

  if (/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(raw)) {
    // Downscale oversized data URLs on canvas so 6 storyboard plates fit comfortably in JSON payload
    if (raw.length > (mobile ? 350_000 : 700_000)) {
      const resized = await downscaleImageToJpegDataUrl(raw, maxDim, jpegQuality);
      if (resized) return { dataUrl: resized, label: frame.label };
    }
    return { dataUrl: raw, label: frame.label };
  }

  // Relative same-origin or blob URLs must be converted client-side into base64 raster
  if (raw.startsWith('/') || raw.startsWith('blob:')) {
    const dataUrl = await downscaleImageToJpegDataUrl(raw, maxDim, jpegQuality);
    if (dataUrl) return { dataUrl, label: frame.label };
    return null;
  }

  if (/^https:\/\//i.test(raw)) {
    // Try client-side CORS-clean conversion first (handles any CORS-enabled CDN)
    const converted = await downscaleImageToJpegDataUrl(raw, maxDim, jpegQuality);
    if (converted) return { dataUrl: converted, label: frame.label };
    // Fall back to server-side allowlisted HTTPS fetch
    return { url: raw, label: frame.label };
  }

  return null;
}

function downscaleImageToJpegDataUrl(
  src: string,
  maxDimension: number,
  quality: number
): Promise<string | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 7000);

    img.onload = () => {
      window.clearTimeout(timer);
      const canvas = document.createElement('canvas');
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          resolve(null);
          return;
        }
        const scale = Math.min(1, maxDimension / Math.max(w, h));
        const targetW = Math.max(1, Math.round(w * scale));
        const targetH = Math.max(1, Math.round(h * scale));
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const out = canvas.toDataURL('image/jpeg', quality);
        resolve(out.startsWith('data:image/jpeg;base64,') ? out : null);
      } catch {
        // Canvas tainted by CORS — let caller fall back to server allowlist fetch
        resolve(null);
      } finally {
        releaseCanvasMemory(canvas);
      }
    };

    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };

    img.src = src;
  });
}

export function compileZineTrailerPrompt(params: {
  zine: ZineMetadata;
  presetId: TrailerDirectorPresetId;
  aspectRatio: '16:9' | '9:16';
  selectedFrames: ZineStoryboardFrame[];
  customDirection?: string;
}): string {
  const { zine, presetId, aspectRatio, selectedFrames, customDirection } = params;
  const preset =
    TRAILER_DIRECTOR_PRESETS.find((p) => p.id === presetId) || TRAILER_DIRECTOR_PRESETS[0];

  const title = (zine.title || zine.content?.title || 'Untitled Monograph').trim();
  const subtitle = (zine.subtitle || zine.abstract || zine.conceptualThesis || '').trim();
  const centralMetaphor = (zine.content?.analysis?.centralMetaphor || '').trim();
  const mirrorLine = (zine.content?.oracular_mirror || '').trim().slice(0, 220);
  const ambientDirection = (zine.content?.ambientDirection || '').trim().slice(0, 180);
  const tone = (zine.tone || 'archival editorial').trim();
  const palette = (zine.content?.analysis?.visualPalette || []).slice(0, 5).filter(Boolean);
  const themes = (zine.content?.analysis?.recurringThemes || []).slice(0, 5).filter(Boolean);
  const emotional = (zine.content?.analysis?.emotionalPalette || []).slice(0, 4).filter(Boolean);

  const plateSummary = (zine.content?.pages || [])
    .slice(0, 4)
    .map((p, i) => {
      const bit = p.headline || p.subhead || p.imagePrompt;
      return bit ? `Act ${i + 1}: ${bit.slice(0, 95)}` : '';
    })
    .filter(Boolean)
    .join('; ');

  const lines: string[] = [
    `Create an immersive, cinema-grade editorial video trailer for the art monograph and zine edition "${title}".`,
  ];

  if (subtitle) lines.push(`Editorial premise: ${subtitle.slice(0, 220)}.`);
  if (centralMetaphor) lines.push(`Central visual metaphor: ${centralMetaphor.slice(0, 180)}.`);
  if (mirrorLine && !subtitle) lines.push(`Thematic voice: ${mirrorLine}.`);

  const moodBits = [
    tone ? `tone: ${tone}` : '',
    emotional.length ? `emotional atmosphere: ${emotional.join(', ')}` : '',
    themes.length ? `recurring motifs: ${themes.join(', ')}` : '',
    palette.length ? `color palette: ${palette.join(', ')}` : '',
  ].filter(Boolean);
  if (moodBits.length) {
    lines.push(`Aesthetic DNA — ${moodBits.join(' | ')}.`);
  }

  if (selectedFrames.length > 0) {
    const storyboardList = selectedFrames
      .slice(0, 6)
      .map((f, idx) => `Ref ${idx + 1} (${f.label}): ${f.caption || f.label}`)
      .join(' · ');
    lines.push(
      `Storyboard continuity: Seamlessly weave and animate the visual world, materials, subjects, and palette of the ${selectedFrames.length} attached reference plates (${storyboardList}) into one fluid cinematic sequence.`
    );
  } else if (plateSummary) {
    lines.push(`Visual arc across the edition's spreads: ${plateSummary}.`);
  }

  lines.push(
    `Directorial treatment (${preset.label}): ${preset.cameraLanguage} ${preset.lightingNote} ${preset.pacingNote}`
  );

  if (ambientDirection) {
    lines.push(`Ambient sensory & sound-world cue: ${ambientDirection}.`);
  }

  lines.push(
    aspectRatio === '9:16'
      ? 'Framing: Compose deliberately for 9:16 vertical mobile cinema with balanced vertical sightlines.'
      : 'Framing: Compose deliberately for 16:9 widescreen festival cinema with strong architectural horizons.'
  );

  lines.push(
    'Keep the image purely cinematic with no distorted or garbled on-screen text, no UI chrome, and no watermarks; let light, tactile materials, camera movement, and atmospheric sound design carry the trailer.'
  );

  if (customDirection?.trim()) {
    lines.push(`Additional director's note: ${customDirection.trim()}`);
  }

  return lines.join('\n\n').slice(0, 3800);
}
