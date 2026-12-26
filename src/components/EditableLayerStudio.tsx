import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Bookmark,
  Check,
  Download,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Key,
  Layers,
  Loader2,
  Lock,
  Palette,
  RotateCcw,
  Scissors,
  Sparkles,
  Type,
  Upload,
} from 'lucide-react';
import { useUser } from '../contexts/UserContext';
import { getActiveByokRequestHeaders } from '../utils/byokVault';
import { releaseCanvasMemory } from '../utils/mobileRuntime';
import type { FoundryCustomLayeredPlate } from '../utils/foundryPlateEngine';
import {
  decomposeImageIntoLayers,
  EditableLayersError,
  extractSvgPaletteColors,
  generateLayeredSvg,
  generateTransparentCutout,
  replaceSvgPaletteColor,
  sanitizeEditableSvg,
  type DecomposedRasterLayer,
  type EditableLayerAspectRatio,
} from '../services/editableLayersService';
import type { CustomChromaticTheme } from '../types';

export type EditableLayerMode = 'svg' | 'cutout' | 'decompose';

export interface EditableLayerArchiveDefaultPayload {
  kind: FoundryCustomLayeredPlate['kind'];
  title: string;
  svgMarkup?: string;
  rasterDataUrl?: string;
  prompt?: string;
  aspectRatio?: string;
  overlayEditorialMeta?: boolean;
  restyleExistingArchive?: boolean;
}

export interface EditableLayerStudioProps {
  chromaticThemes?: CustomChromaticTheme[];
  activeArchiveDefaultPlate?: FoundryCustomLayeredPlate | null;
  activeArchiveDefaultName?: string;
  archiveRestylableCount?: number;
  onSaveSvgToMotifCabinet?: (payload: { name: string; svgMarkup: string }) => Promise<void> | void;
  onSaveToPocket?: (payload: { title: string; dataUrl: string; summary: string }) => void;
  onLoadAsArchiveDefault?: (payload: EditableLayerArchiveDefaultPayload) => Promise<void> | void;
  onOpenMembership?: (tab?: 'plans' | 'mimi-key' | 'byok') => void;
  initialMode?: EditableLayerMode;
}

interface ParsedSvgLayer {
  id: string;
  label: string;
  visible: boolean;
  childIndex: number;
}

interface ParsedSvgTextNode {
  index: number;
  text: string;
}

interface EditableRasterLayer extends DecomposedRasterLayer {
  visible: boolean;
  opacity: number;
}

const SVG_STARTER_PROMPTS = [
  {
    label: 'Editorial Cover Emblem',
    prompt:
      'Minimalist archival bookplate emblem for an independent fashion & architecture zine titled "MONUMENTAL STILLNESS · ISSUE IV", featuring a crisp architectural arch, fine botanical sprig, hairline rules, and serif masthead typography on warm ivory paper.',
  },
  {
    label: 'Herbarium Plate',
    prompt:
      'Botanical herbarium specimen plate of pressed eucalyptus and silver dollar leaves with delicate engraving linework, numbered specimen callout labels, fine corner crop marks, and clean editorial title block.',
  },
  {
    label: 'Chromatic Monograph Seal',
    prompt:
      'Modernist Swiss-editorial geometric monogram seal with intersecting circles, subtle grid coordinates, and crisp uppercase colophon typography reading "ATELIER EDITION · ARCHIVE NO. 07".',
  },
];

const CUTOUT_STARTER_PROMPTS = [
  'Sculptural brushed pewter candlestick with crisp editorial studio lighting, isolated object',
  'Pressed dried white orchid specimen photographed flat-lay in crisp detail, isolated subject',
  'Tailored raw indigo selvedge denim jacket ghost-mannequin silhouette, crisp edges',
];

function triggerOpenPatronageModal(
  tab: 'plans' | 'byok',
  onOpenMembership?: (tab?: 'plans' | 'mimi-key' | 'byok') => void
) {
  if (onOpenMembership) {
    onOpenMembership(tab);
    return;
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('mimi:open-patronage', { detail: { tab } }));
  }
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function downloadDataUrl(dataUrl: string, filename: string) {
  const anchor = document.createElement('a');
  anchor.href = dataUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

function parseSvgStructure(svgMarkup: string): {
  layers: ParsedSvgLayer[];
  textNodes: ParsedSvgTextNode[];
} {
  if (typeof window === 'undefined' || !svgMarkup) {
    return { layers: [], textNodes: [] };
  }
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgMarkup, 'image/svg+xml');
    const svgEl = doc.querySelector('svg');
    if (!svgEl) return { layers: [], textNodes: [] };

    const layers: ParsedSvgLayer[] = [];
    const directChildren = Array.from(svgEl.children);
    directChildren.forEach((child, idx) => {
      const tag = child.tagName.toLowerCase();
      if (tag === 'defs' || tag === 'style' || tag === 'title' || tag === 'desc' || tag === 'metadata') {
        return;
      }
      const rawId = child.getAttribute('id') || child.getAttribute('data-layer-id') || '';
      const displayStyle = child.getAttribute('style') || '';
      const isHidden =
        child.getAttribute('display') === 'none' || /display\s*:\s*none/i.test(displayStyle);
      const cleanLabel = rawId
        ? rawId.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
        : tag === 'g'
          ? `Layer ${layers.length + 1}`
          : `${tag.toUpperCase()} Element ${layers.length + 1}`;
      layers.push({
        id: rawId || `child_${idx}`,
        label: cleanLabel,
        visible: !isHidden,
        childIndex: idx,
      });
    });

    const textEls = Array.from(svgEl.querySelectorAll('text'));
    const textNodes: ParsedSvgTextNode[] = textEls
      .map((el, index) => ({
        index,
        text: (el.textContent || '').trim(),
      }))
      .filter((item) => item.text.length > 0);

    return { layers, textNodes };
  } catch {
    return { layers: [], textNodes: [] };
  }
}

function mutateSvgDocument(
  svgMarkup: string,
  mutator: (svgEl: SVGSVGElement) => void
): string {
  if (typeof window === 'undefined' || !svgMarkup) return svgMarkup;
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgMarkup, 'image/svg+xml');
    const svgEl = doc.querySelector('svg');
    if (!svgEl) return svgMarkup;
    mutator(svgEl);
    const serializer = new XMLSerializer();
    return sanitizeEditableSvg(serializer.serializeToString(svgEl));
  } catch {
    return svgMarkup;
  }
}

async function rasterizeSvgToPngBlob(svgMarkup: string, scale = 2): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      const img = new Image();
      img.onload = () => {
        const w = Math.max(800, (img.naturalWidth || 1000) * scale);
        const h = Math.max(800, (img.naturalHeight || 1250) * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          releaseCanvasMemory(canvas);
          URL.revokeObjectURL(url);
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob((blob) => {
          releaseCanvasMemory(canvas);
          URL.revokeObjectURL(url);
          resolve(blob);
        }, 'image/png');
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    } catch {
      resolve(null);
    }
  });
}

async function compactRasterDataUrlForPreset(
  sourceDataUrl: string,
  options: { maxEdge?: number; preserveAlpha?: boolean } = {}
): Promise<string> {
  const maxEdge = options.maxEdge ?? 900;
  const preserveAlpha = options.preserveAlpha ?? false;
  if (typeof window === 'undefined' || !sourceDataUrl.startsWith('data:image/')) {
    return sourceDataUrl;
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const srcW = img.naturalWidth || 800;
      const srcH = img.naturalHeight || 1000;
      const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
      const targetW = Math.max(1, Math.round(srcW * scale));
      const targetH = Math.max(1, Math.round(srcH * scale));
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      try {
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(sourceDataUrl);
          return;
        }
        ctx.clearRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);
        let encoded = canvas.toDataURL('image/webp', preserveAlpha ? 0.88 : 0.84);
        if (!encoded.startsWith('data:image/webp')) {
          encoded = canvas.toDataURL(preserveAlpha ? 'image/png' : 'image/jpeg', 0.86);
        }
        resolve(encoded.length < sourceDataUrl.length ? encoded : sourceDataUrl);
      } catch {
        resolve(sourceDataUrl);
      } finally {
        releaseCanvasMemory(canvas);
      }
    };
    img.onerror = () => resolve(sourceDataUrl);
    img.src = sourceDataUrl;
  });
}

function describeLayeredPlateKind(kind: FoundryCustomLayeredPlate['kind']): string {
  if (kind === 'cutout_png') return 'Transparent Cutout';
  if (kind === 'decomposed_composite') return 'Layer Stack';
  return 'Layered SVG';
}

export const EditableLayerStudio: React.FC<EditableLayerStudioProps> = ({
  chromaticThemes = [],
  activeArchiveDefaultPlate = null,
  activeArchiveDefaultName,
  archiveRestylableCount = 0,
  onSaveSvgToMotifCabinet,
  onSaveToPocket,
  onLoadAsArchiveDefault,
  onOpenMembership,
  initialMode = 'svg',
}) => {
  const { activeTier, isPrivilegedCurator } = useUser();

  const [mode, setMode] = useState<EditableLayerMode>(initialMode);
  const [hasByok, setHasByok] = useState<boolean>(() => {
    const headers = getActiveByokRequestHeaders();
    return Boolean(headers['x-mimi-byok-envelope'] || headers['x-gemini-api-key']);
  });

  useEffect(() => {
    const syncByok = () => {
      const headers = getActiveByokRequestHeaders();
      setHasByok(Boolean(headers['x-mimi-byok-envelope'] || headers['x-gemini-api-key']));
    };
    window.addEventListener('mimi:byok-state-updated', syncByok);
    return () => window.removeEventListener('mimi:byok-state-updated', syncByok);
  }, []);

  const hasAtelierAccess =
    isPrivilegedCurator || activeTier === 'atelier' || activeTier === 'patron' || hasByok;
  const hasPatronAccess = isPrivilegedCurator || activeTier === 'patron' || hasByok;
  const modeAuthorized = mode === 'decompose' ? hasPatronAccess : hasAtelierAccess;
  const requiredTierForMode: 'atelier' | 'patron' = mode === 'decompose' ? 'patron' : 'atelier';

  // Shared prompt & image state
  const [svgPrompt, setSvgPrompt] = useState('');
  const [svgAspectRatio, setSvgAspectRatio] = useState<EditableLayerAspectRatio>('4:5');
  const [svgPrecision, setSvgPrecision] = useState<'medium' | 'high'>('medium');
  const [originalSvg, setOriginalSvg] = useState<string>('');
  const [editableSvg, setEditableSvg] = useState<string>('');
  const [svgTitle, setSvgTitle] = useState<string>('Layered Vector Plate');
  const [savedMotifOk, setSavedMotifOk] = useState(false);

  // Cutout state
  const [cutoutPrompt, setCutoutPrompt] = useState('');
  const [cutoutAspectRatio, setCutoutAspectRatio] = useState<EditableLayerAspectRatio>('1:1');
  const [cutoutSourceUrl, setCutoutSourceUrl] = useState<string>('');
  const [cutoutResultUrl, setCutoutResultUrl] = useState<string>('');

  // Decomposition state
  const [decomposeSourceUrl, setDecomposeSourceUrl] = useState<string>('');
  const [decomposeLayerCount, setDecomposeLayerCount] = useState<number>(4);
  const [decomposeHints, setDecomposeHints] = useState<string>('');
  const [decomposedLayers, setDecomposedLayers] = useState<EditableRasterLayer[]>([]);
  const [overlayHeadline, setOverlayHeadline] = useState<string>('');
  const [overlayHeadlineZIndex, setOverlayHeadlineZIndex] = useState<number>(1);
  const [overlayHeadlineColor, setOverlayHeadlineColor] = useState<string>('#FAF8F5');

  const [isGenerating, setIsGenerating] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isSettingArchiveDefault, setIsSettingArchiveDefault] = useState(false);
  const [savedArchiveDefaultKind, setSavedArchiveDefaultKind] = useState<
    FoundryCustomLayeredPlate['kind'] | null
  >(null);
  const [overlayEditorialMeta, setOverlayEditorialMeta] = useState<boolean>(
    () => activeArchiveDefaultPlate?.overlayEditorialMeta ?? false
  );
  const [restyleExistingArchive, setRestyleExistingArchive] = useState<boolean>(
    () => archiveRestylableCount > 0
  );
  const [errorState, setErrorState] = useState<{
    message: string;
    requiresUpgrade?: boolean;
    requiredTier?: 'atelier' | 'patron' | null;
  } | null>(null);
  const [savedPocketOk, setSavedPocketOk] = useState(false);

  const cutoutFileRef = useRef<HTMLInputElement | null>(null);
  const decomposeFileRef = useRef<HTMLInputElement | null>(null);
  const hydratedDefaultRef = useRef<string | null>(null);

  // Round-trip hydration: when the active Archive Default is an editable-layer plate,
  // load its SVG layers or cutout into the editor on initial mount so the user can keep refining it.
  useEffect(() => {
    if (!activeArchiveDefaultPlate) return;
    const stamp = `${activeArchiveDefaultPlate.kind}:${activeArchiveDefaultPlate.updatedAt}`;
    if (hydratedDefaultRef.current === stamp) return;

    if (
      activeArchiveDefaultPlate.kind === 'editable_svg' &&
      activeArchiveDefaultPlate.svgMarkup &&
      !editableSvg
    ) {
      const safeSvg = sanitizeEditableSvg(activeArchiveDefaultPlate.svgMarkup);
      setOriginalSvg(safeSvg);
      setEditableSvg(safeSvg);
      if (activeArchiveDefaultPlate.title) {
        setSvgTitle(activeArchiveDefaultPlate.title);
      }
      if (activeArchiveDefaultPlate.prompt) {
        setSvgPrompt(activeArchiveDefaultPlate.prompt);
      }
      setOverlayEditorialMeta(Boolean(activeArchiveDefaultPlate.overlayEditorialMeta));
      hydratedDefaultRef.current = stamp;
    } else if (
      activeArchiveDefaultPlate.kind === 'cutout_png' &&
      activeArchiveDefaultPlate.rasterDataUrl &&
      !cutoutResultUrl
    ) {
      setCutoutResultUrl(activeArchiveDefaultPlate.rasterDataUrl);
      if (activeArchiveDefaultPlate.prompt) {
        setCutoutPrompt(activeArchiveDefaultPlate.prompt);
      }
      setOverlayEditorialMeta(Boolean(activeArchiveDefaultPlate.overlayEditorialMeta));
      hydratedDefaultRef.current = stamp;
    }
  }, [activeArchiveDefaultPlate, editableSvg, cutoutResultUrl]);

  const parsedSvg = useMemo(() => parseSvgStructure(editableSvg), [editableSvg]);
  const svgPalette = useMemo(() => extractSvgPaletteColors(editableSvg), [editableSvg]);

  const handleFileUpload = (
    file: File | undefined,
    setter: (dataUrl: string) => void
  ) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorState({ message: 'Please upload a PNG, JPEG, or WebP image.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setter(reader.result);
        setErrorState(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleForgeSvg = async () => {
    const clean = svgPrompt.trim();
    if (!clean) return;
    setIsGenerating(true);
    setErrorState(null);
    setSavedMotifOk(false);
    setSavedPocketOk(false);
    try {
      const result = await generateLayeredSvg({
        prompt: clean,
        aspectRatio: svgAspectRatio,
        precision: svgPrecision,
      });
      const safeSvg = sanitizeEditableSvg(result.svgMarkup);
      setOriginalSvg(safeSvg);
      setEditableSvg(safeSvg);
      setSvgTitle(clean.slice(0, 36));
    } catch (err: any) {
      if (err instanceof EditableLayersError) {
        setErrorState({
          message: err.message,
          requiresUpgrade: err.requiresTierUpgrade,
          requiredTier: err.requiredTier,
        });
      } else {
        setErrorState({ message: err?.message || 'Failed to generate layered SVG.' });
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleForgeCutout = async () => {
    if (!cutoutPrompt.trim() && !cutoutSourceUrl) return;
    setIsGenerating(true);
    setErrorState(null);
    setSavedPocketOk(false);
    try {
      const result = await generateTransparentCutout({
        prompt: cutoutPrompt.trim(),
        aspectRatio: cutoutAspectRatio,
        sourceImage: cutoutSourceUrl || undefined,
      });
      setCutoutResultUrl(result.cutoutDataUrl);
    } catch (err: any) {
      if (err instanceof EditableLayersError) {
        setErrorState({
          message: err.message,
          requiresUpgrade: err.requiresTierUpgrade,
          requiredTier: err.requiredTier,
        });
      } else {
        setErrorState({ message: err?.message || 'Failed to generate transparent cutout.' });
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRunDecompose = async () => {
    if (!decomposeSourceUrl) return;
    setIsGenerating(true);
    setErrorState(null);
    setSavedPocketOk(false);
    try {
      const result = await decomposeImageIntoLayers({
        sourceImage: decomposeSourceUrl,
        layerCount: decomposeLayerCount,
        layerHints: decomposeHints.trim() || undefined,
      });
      setDecomposedLayers(
        result.layers.map((layer) => ({
          ...layer,
          visible: true,
          opacity: 1,
        }))
      );
      setOverlayHeadlineZIndex(1);
    } catch (err: any) {
      if (err instanceof EditableLayersError) {
        setErrorState({
          message: err.message,
          requiresUpgrade: err.requiresTierUpgrade,
          requiredTier: err.requiredTier,
        });
      } else {
        setErrorState({ message: err?.message || 'Failed to decompose image into layers.' });
      }
    } finally {
      setIsGenerating(false);
    }
  };

  // SVG Live Mutations
  const handleToggleSvgLayer = (childIndex: number) => {
    setEditableSvg((prev) =>
      mutateSvgDocument(prev, (svgEl) => {
        const node = svgEl.children[childIndex];
        if (!node) return;
        const currentlyHidden = node.getAttribute('display') === 'none';
        if (currentlyHidden) {
          node.removeAttribute('display');
        } else {
          node.setAttribute('display', 'none');
        }
      })
    );
  };

  const handleMoveSvgLayer = (childIndex: number, direction: -1 | 1) => {
    setEditableSvg((prev) =>
      mutateSvgDocument(prev, (svgEl) => {
        const children = Array.from(svgEl.children);
        const targetIndex = childIndex + direction;
        if (targetIndex < 0 || targetIndex >= children.length) return;
        const node = children[childIndex];
        const sibling = children[targetIndex];
        if (!node || !sibling) return;
        if (direction < 0) {
          svgEl.insertBefore(node, sibling);
        } else {
          svgEl.insertBefore(sibling, node);
        }
      })
    );
  };

  const handleEditSvgText = (textIndex: number, nextValue: string) => {
    setEditableSvg((prev) =>
      mutateSvgDocument(prev, (svgEl) => {
        const textEl = svgEl.querySelectorAll('text')[textIndex];
        if (!textEl) return;
        const tspans = textEl.querySelectorAll('tspan');
        if (tspans.length === 1) {
          tspans[0].textContent = nextValue;
        } else {
          textEl.textContent = nextValue;
        }
      })
    );
  };

  const handleReplaceSvgColor = (fromHex: string, toHex: string) => {
    setEditableSvg((prev) => sanitizeEditableSvg(replaceSvgPaletteColor(prev, fromHex, toHex)));
  };

  const handleApplyChromaticThemeToSvg = (theme: CustomChromaticTheme) => {
    if (!editableSvg || svgPalette.length === 0) return;
    const themeSwatches = [
      theme.roles.background,
      theme.roles.foreground || theme.roles.primary,
      theme.roles.accent,
      theme.roles.secondary || theme.roles.neutral,
    ].filter((c): c is string => Boolean(c && /^#[0-9a-fA-F]{6}$/.test(c)));

    if (themeSwatches.length === 0) return;

    let updated = editableSvg;
    svgPalette.slice(0, themeSwatches.length).forEach((oldHex, idx) => {
      updated = replaceSvgPaletteColor(updated, oldHex, themeSwatches[idx]);
    });
    setEditableSvg(sanitizeEditableSvg(updated));
  };

  const handleExportSvgFile = () => {
    if (!editableSvg) return;
    const blob = new Blob([editableSvg], { type: 'image/svg+xml;charset=utf-8' });
    downloadBlob(blob, `${svgTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'mimi-plate'}.svg`);
  };

  const handleExportSvgPng = async () => {
    if (!editableSvg) return;
    setIsExporting(true);
    try {
      const blob = await rasterizeSvgToPngBlob(editableSvg, 2);
      if (blob) {
        downloadBlob(blob, `${svgTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'mimi-plate'}.png`);
      }
    } finally {
      setIsExporting(false);
    }
  };

  const handleSaveSvgMotif = async () => {
    if (!editableSvg || !onSaveSvgToMotifCabinet) return;
    await onSaveSvgToMotifCabinet({
      name: svgTitle.slice(0, 32) || 'Layered Motif',
      svgMarkup: editableSvg,
    });
    setSavedMotifOk(true);
    window.setTimeout(() => setSavedMotifOk(false), 2600);
  };

  const handleReorderRasterLayer = (idx: number, direction: -1 | 1) => {
    setDecomposedLayers((prev) => {
      const nextIdx = idx + direction;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  };

  const renderCompositeDecomposeOutput = async (
    outputMode: 'png-blob' | 'compact-data-url'
  ): Promise<{ blob?: Blob | null; dataUrl?: string | null }> => {
    const visibleLayers = decomposedLayers.filter((l) => l.visible);
    if (visibleLayers.length === 0) return {};
    const loaded = await Promise.all(
      visibleLayers.map(
        (layer) =>
          new Promise<{ layer: EditableRasterLayer; img: HTMLImageElement }>((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve({ layer, img });
            img.onerror = reject;
            img.src = layer.dataUrl;
          })
      )
    );
    const base = loaded[0].img;
    const rawW = base.naturalWidth || 1024;
    const rawH = base.naturalHeight || 1280;
    const maxEdge = outputMode === 'compact-data-url' ? 900 : Math.max(rawW, rawH);
    const scale = Math.min(1, maxEdge / Math.max(rawW, rawH));

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(rawW * scale));
    canvas.height = Math.max(1, Math.round(rawH * scale));
    try {
      const ctx = canvas.getContext('2d');
      if (!ctx) return {};

      loaded.forEach(({ layer, img }, renderIdx) => {
        ctx.save();
        ctx.globalAlpha = layer.opacity;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        ctx.restore();

        if (overlayHeadline.trim() && renderIdx + 1 === overlayHeadlineZIndex) {
          ctx.save();
          const fontSize = Math.round(canvas.width * 0.095);
          ctx.font = `italic 600 ${fontSize}px Georgia, "Times New Roman", serif`;
          ctx.fillStyle = overlayHeadlineColor;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(overlayHeadline.trim(), canvas.width / 2, canvas.height * 0.34);
          ctx.restore();
        }
      });

      if (outputMode === 'compact-data-url') {
        let dataUrl = canvas.toDataURL('image/webp', 0.85);
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.86);
        }
        return { dataUrl };
      }

      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob((b) => resolve(b), 'image/png');
      });
      return { blob };
    } finally {
      releaseCanvasMemory(canvas);
    }
  };

  const handleExportCompositeDecompose = async () => {
    if (decomposedLayers.length === 0) return;
    setIsExporting(true);
    try {
      const { blob } = await renderCompositeDecomposeOutput('png-blob');
      if (blob) downloadBlob(blob, 'mimi-decomposed-composite.png');
    } finally {
      setIsExporting(false);
    }
  };

  const handleLoadActiveDefaultIntoEditor = () => {
    if (!activeArchiveDefaultPlate) return;
    if (activeArchiveDefaultPlate.kind === 'editable_svg' && activeArchiveDefaultPlate.svgMarkup) {
      const safeSvg = sanitizeEditableSvg(activeArchiveDefaultPlate.svgMarkup);
      setMode('svg');
      setOriginalSvg(safeSvg);
      setEditableSvg(safeSvg);
      setSvgTitle(activeArchiveDefaultPlate.title || activeArchiveDefaultName || 'Layered Vector Plate');
      if (activeArchiveDefaultPlate.prompt) setSvgPrompt(activeArchiveDefaultPlate.prompt);
      setOverlayEditorialMeta(Boolean(activeArchiveDefaultPlate.overlayEditorialMeta));
      setErrorState(null);
      return;
    }
    if (activeArchiveDefaultPlate.kind === 'cutout_png' && activeArchiveDefaultPlate.rasterDataUrl) {
      setMode('cutout');
      setCutoutResultUrl(activeArchiveDefaultPlate.rasterDataUrl);
      if (activeArchiveDefaultPlate.prompt) setCutoutPrompt(activeArchiveDefaultPlate.prompt);
      setOverlayEditorialMeta(Boolean(activeArchiveDefaultPlate.overlayEditorialMeta));
      setErrorState(null);
    }
  };

  const handleUseSvgAsArchiveDefault = async () => {
    if (!editableSvg || !onLoadAsArchiveDefault) return;
    setIsSettingArchiveDefault(true);
    setErrorState(null);
    try {
      await onLoadAsArchiveDefault({
        kind: 'editable_svg',
        title: svgTitle.trim() || 'Editable Layer Plate',
        svgMarkup: sanitizeEditableSvg(editableSvg),
        prompt: svgPrompt.trim() || undefined,
        aspectRatio: svgAspectRatio,
        overlayEditorialMeta,
        restyleExistingArchive: archiveRestylableCount > 0 ? restyleExistingArchive : false,
      });
      setSavedArchiveDefaultKind('editable_svg');
      window.setTimeout(() => {
        setSavedArchiveDefaultKind((curr) => (curr === 'editable_svg' ? null : curr));
      }, 3200);
    } catch (err: any) {
      setErrorState({ message: err?.message || 'Could not set editable SVG plate as Archive Default.' });
    } finally {
      setIsSettingArchiveDefault(false);
    }
  };

  const handleUseCutoutAsArchiveDefault = async () => {
    if (!cutoutResultUrl || !onLoadAsArchiveDefault) return;
    setIsSettingArchiveDefault(true);
    setErrorState(null);
    try {
      const compactUrl = await compactRasterDataUrlForPreset(cutoutResultUrl, {
        maxEdge: 900,
        preserveAlpha: true,
      });
      await onLoadAsArchiveDefault({
        kind: 'cutout_png',
        title: cutoutPrompt.trim().slice(0, 44) || 'Transparent Cutout Plate',
        rasterDataUrl: compactUrl,
        prompt: cutoutPrompt.trim() || undefined,
        aspectRatio: cutoutAspectRatio,
        overlayEditorialMeta,
        restyleExistingArchive: archiveRestylableCount > 0 ? restyleExistingArchive : false,
      });
      setSavedArchiveDefaultKind('cutout_png');
      window.setTimeout(() => {
        setSavedArchiveDefaultKind((curr) => (curr === 'cutout_png' ? null : curr));
      }, 3200);
    } catch (err: any) {
      setErrorState({ message: err?.message || 'Could not set cutout plate as Archive Default.' });
    } finally {
      setIsSettingArchiveDefault(false);
    }
  };

  const handleUseDecomposedAsArchiveDefault = async () => {
    if (decomposedLayers.length === 0 || !onLoadAsArchiveDefault) return;
    setIsSettingArchiveDefault(true);
    setErrorState(null);
    try {
      const { dataUrl } = await renderCompositeDecomposeOutput('compact-data-url');
      if (!dataUrl) {
        setErrorState({ message: 'Enable at least one visible layer before setting as Archive Default.' });
        return;
      }
      await onLoadAsArchiveDefault({
        kind: 'decomposed_composite',
        title: overlayHeadline.trim().slice(0, 44) || 'Layered Composite Plate',
        rasterDataUrl: dataUrl,
        prompt: decomposeHints.trim() || undefined,
        aspectRatio: '4:5',
        overlayEditorialMeta,
        restyleExistingArchive: archiveRestylableCount > 0 ? restyleExistingArchive : false,
      });
      setSavedArchiveDefaultKind('decomposed_composite');
      window.setTimeout(() => {
        setSavedArchiveDefaultKind((curr) => (curr === 'decomposed_composite' ? null : curr));
      }, 3200);
    } catch (err: any) {
      setErrorState({ message: err?.message || 'Could not set layered composite as Archive Default.' });
    } finally {
      setIsSettingArchiveDefault(false);
    }
  };

  return (
    <div
      data-testid="editable-layer-studio"
      className="porcelain-card rounded-3xl p-4 sm:p-7 space-y-5 sm:space-y-6"
    >
      {/* Masthead & Mode Selector */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-400">
            <Sparkles size={12} />
            <span>05 · Editable Layers Studio</span>
            <span aria-hidden="true">·</span>
            <span>Nano Banana 3</span>
          </div>
          <h2 className="font-serif text-xl sm:text-2xl text-nous-text">
            Layered Vector Plates, Cutouts &amp; Decomposition
          </h2>
          <p className="text-xs sm:text-sm text-nous-subtle max-w-2xl leading-relaxed">
            Generate truly editable SVG plates with live layer toggling, inline copy edits, and
            Chromatic Theme restyling, isolate transparent cutouts, or decompose photographs into
            separate foreground and background layers — then load any plate directly as your
            Archive Default.
          </p>
        </div>
      </div>

      {/* Active Editable-Layer Archive Default Banner */}
      {activeArchiveDefaultPlate && (
        <div
          data-testid="editable-layers-active-default-banner"
          className="rounded-2xl border border-[#0D7A53]/30 bg-[#0D7A53]/6 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400">
              <Archive size={11} />
              <span>Active Archive Default · {describeLayeredPlateKind(activeArchiveDefaultPlate.kind)}</span>
            </div>
            <div className="text-xs font-medium text-nous-text truncate">
              {activeArchiveDefaultName || activeArchiveDefaultPlate.title || 'Editable Layer Plate'}
            </div>
          </div>
          {((activeArchiveDefaultPlate.kind === 'editable_svg' &&
            activeArchiveDefaultPlate.svgMarkup &&
            activeArchiveDefaultPlate.svgMarkup !== editableSvg) ||
            (activeArchiveDefaultPlate.kind === 'cutout_png' &&
              activeArchiveDefaultPlate.rasterDataUrl &&
              activeArchiveDefaultPlate.rasterDataUrl !== cutoutResultUrl)) && (
            <button
              type="button"
              data-testid="editable-layers-reload-default-btn"
              onClick={handleLoadActiveDefaultIntoEditor}
              className="px-3 py-1.5 rounded-lg border border-[#0D7A53]/45 bg-white dark:bg-stone-950 text-xs font-medium text-nous-text hover:border-[#0D7A53] cursor-pointer whitespace-nowrap"
            >
              Load Into Editor
            </button>
          )}
        </div>
      )}

      {/* 3 Instrument Tabs */}
      <div
        role="tablist"
        aria-label="Editable Layers Instruments"
        className="flex sm:grid sm:grid-cols-3 gap-1.5 sm:gap-2 p-1.5 rounded-2xl bg-[#F2EDE6] dark:bg-stone-900/90 border border-nous-border/70 overflow-x-auto no-scrollbar"
      >
        {[
          {
            id: 'svg' as const,
            label: 'Layered SVG Plate',
            tierNote: 'Atelier 👻 · BYOK',
            icon: <Layers size={14} />,
            locked: !hasAtelierAccess,
          },
          {
            id: 'cutout' as const,
            label: 'Transparent Cutout',
            tierNote: 'Atelier 👻 · BYOK',
            icon: <Scissors size={14} />,
            locked: !hasAtelierAccess,
          },
          {
            id: 'decompose' as const,
            label: 'Layer Decomposition',
            tierNote: 'Patron 🦢 · BYOK',
            icon: <ImageIcon size={14} />,
            locked: !hasPatronAccess,
          },
        ].map((item) => {
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`editable-layers-tab-${item.id}`}
              onClick={() => {
                setMode(item.id);
                setErrorState(null);
              }}
              className={`min-h-[48px] shrink-0 sm:shrink px-3.5 sm:px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                active
                  ? 'bg-white dark:bg-stone-800 text-nous-text shadow-xs'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {item.icon}
                <div className="min-w-0">
                  <div className="text-xs font-medium truncate">{item.label}</div>
                  <div className="font-mono text-[9.5px] text-nous-subtle truncate">
                    {item.tierNote}
                  </div>
                </div>
              </div>
              {item.locked && <Lock size={12} className="shrink-0 text-nous-subtle/70" />}
            </button>
          );
        })}
      </div>

      {/* Membership & BYOK Entitlement Banner (Shown when user lacks tier & BYOK for active instrument) */}
      {!modeAuthorized && (
        <div
          data-testid="editable-layers-membership-gate"
          className="rounded-2xl border border-[#0D7A53]/35 bg-[#FAF8F5] dark:bg-stone-900/70 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-1 max-w-xl">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
              <Lock size={11} />
              <span>
                {requiredTierForMode === 'patron'
                  ? 'Proscenium Patron 🦢 Feature · Or BYOK'
                  : 'Atelier Membership 👻 Feature · Or BYOK'}
              </span>
            </div>
            <p className="font-serif italic text-lg text-nous-text">
              {requiredTierForMode === 'patron'
                ? 'Unlock Raster Layer Decomposition with Proscenium Patron ($38/mo)'
                : 'Unlock Editable Layered SVG Plates & Transparent Cutouts with Atelier ($14/mo)'}
            </p>
            <p className="font-sans text-xs text-nous-subtle leading-relaxed">
              Nano Banana 3 layer synthesis runs on Mimi’s paid Gemini compute tier. Upgrade for
              included monthly compute, or connect your own paid Gemini API key in the BYOK Vault
              with zero platform markup.
            </p>
          </div>
          <div className="flex flex-wrap sm:flex-col gap-2 shrink-0">
            <button
              type="button"
              data-testid="editable-layers-upgrade-btn"
              onClick={() => triggerOpenPatronageModal('plans', onOpenMembership)}
              className="px-4 py-2 rounded-xl bg-nous-text text-nous-base hover:opacity-90 font-sans text-xs font-medium transition-opacity cursor-pointer whitespace-nowrap"
            >
              {requiredTierForMode === 'patron' ? 'Upgrade to Patron 🦢' : 'Upgrade to Atelier 👻'}
            </button>
            <button
              type="button"
              data-testid="editable-layers-byok-btn"
              onClick={() => triggerOpenPatronageModal('byok', onOpenMembership)}
              className="px-4 py-2 rounded-xl border border-nous-border bg-white dark:bg-stone-950 text-nous-text hover:border-[#0D7A53] font-sans text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Key size={12} />
              <span>Use Own Gemini Key</span>
            </button>
          </div>
        </div>
      )}

      {/* Error Notice */}
      {errorState && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-300/70 dark:border-rose-900/60 bg-rose-50/80 dark:bg-rose-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-rose-800 dark:text-rose-200"
        >
          <span>{errorState.message}</span>
          {errorState.requiresUpgrade && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => triggerOpenPatronageModal('plans', onOpenMembership)}
                className="px-3 py-1.5 rounded-lg bg-nous-text text-nous-base font-medium cursor-pointer whitespace-nowrap"
              >
                View Plans
              </button>
              <button
                type="button"
                onClick={() => triggerOpenPatronageModal('byok', onOpenMembership)}
                className="px-3 py-1.5 rounded-lg border border-nous-border bg-white dark:bg-stone-900 text-nous-text font-medium cursor-pointer whitespace-nowrap"
              >
                Connect BYOK
              </button>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          MODE 01: LAYERED SVG PLATE FORGE
         ===================================================================== */}
      {mode === 'svg' && (
        <div className="space-y-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {SVG_STARTER_PROMPTS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setSvgPrompt(preset.prompt)}
                  className="px-2.5 py-1 rounded-lg border border-nous-border/70 bg-[#FAF8F5] dark:bg-stone-900 text-[11px] font-medium text-nous-subtle hover:text-nous-text hover:border-[#0D7A53] transition-colors cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <textarea
              data-testid="editable-svg-prompt-input"
              value={svgPrompt}
              onChange={(e) => setSvgPrompt(e.target.value)}
              rows={3}
              placeholder="Describe the layered vector plate, bookplate emblem, botanical diagram, or typographic cover you want to generate..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-nous-border bg-white dark:bg-stone-950 font-serif text-sm text-nous-text placeholder:text-nous-subtle/60 focus:outline-none focus:border-[#0D7A53] resize-y"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="flex items-center gap-1.5 text-xs text-nous-subtle">
                  <span className="font-mono text-[10px] uppercase tracking-wider">Aspect</span>
                  <select
                    value={svgAspectRatio}
                    onChange={(e) => setSvgAspectRatio(e.target.value as EditableLayerAspectRatio)}
                    className="px-2.5 py-1.5 rounded-lg border border-nous-border bg-white dark:bg-stone-900 text-xs text-nous-text"
                  >
                    <option value="4:5">4:5 Plate</option>
                    <option value="3:4">3:4 Editorial</option>
                    <option value="1:1">1:1 Seal</option>
                    <option value="4:3">4:3 Spread</option>
                    <option value="16:9">16:9 Masthead</option>
                  </select>
                </label>

                <div className="inline-flex rounded-lg border border-nous-border bg-white dark:bg-stone-900 p-0.5">
                  {(['medium', 'high'] as const).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setSvgPrecision(level)}
                      className={`px-2.5 py-1 rounded-md font-mono text-[10px] uppercase tracking-wider cursor-pointer transition-colors ${
                        svgPrecision === level
                          ? 'bg-nous-text text-nous-base font-medium'
                          : 'text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      {level === 'high' ? 'High Precision' : 'Balanced'}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                data-testid="editable-svg-forge-btn"
                disabled={isGenerating || !svgPrompt.trim() || !modeAuthorized}
                onClick={() => void handleForgeSvg()}
                className="px-4 py-2.5 rounded-xl bg-[#0D7A53] hover:bg-[#0A6242] text-white text-xs font-medium inline-flex items-center gap-2 transition-colors disabled:opacity-45 cursor-pointer whitespace-nowrap"
              >
                {isGenerating ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                <span>{isGenerating ? 'Forging Layered SVG...' : 'Forge Layered SVG'}</span>
              </button>
            </div>
          </div>

          {/* Interactive SVG Inspector & Editor */}
          {editableSvg && (
            <div className="pt-5 border-t border-nous-border/70 space-y-5">
              {/* Live SVG Preview + Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="text"
                  value={svgTitle}
                  onChange={(e) => setSvgTitle(e.target.value)}
                  aria-label="Vector plate title"
                  className="px-3 py-1.5 rounded-lg border border-nous-border/80 bg-white dark:bg-stone-950 text-xs font-medium text-nous-text focus:outline-none focus:border-[#0D7A53]"
                />
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditableSvg(originalSvg)}
                    className="px-2.5 py-1.5 rounded-lg border border-nous-border text-xs text-nous-subtle hover:text-nous-text inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw size={12} />
                    <span>Reset</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportSvgFile}
                    className="px-2.5 py-1.5 rounded-lg border border-nous-border text-xs font-medium text-nous-text hover:border-[#0D7A53] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download size={12} />
                    <span>.SVG</span>
                  </button>
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() => void handleExportSvgPng()}
                    className="px-2.5 py-1.5 rounded-lg border border-nous-border text-xs font-medium text-nous-text hover:border-[#0D7A53] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Download size={12} />
                    <span>{isExporting ? 'Rendering...' : '.PNG'}</span>
                  </button>
                  {onSaveSvgToMotifCabinet && (
                    <button
                      type="button"
                      onClick={() => void handleSaveSvgMotif()}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                        savedMotifOk
                          ? 'bg-[#0D7A53] text-white'
                          : 'border border-nous-border text-nous-text hover:border-[#0D7A53]'
                      }`}
                    >
                      {savedMotifOk ? <Check size={12} /> : <Bookmark size={12} />}
                      <span>{savedMotifOk ? 'Saved to Motifs' : 'Save Motif'}</span>
                    </button>
                  )}
                  {onLoadAsArchiveDefault && (
                    <button
                      type="button"
                      data-testid="editable-svg-use-archive-default-btn"
                      disabled={isSettingArchiveDefault}
                      onClick={() => void handleUseSvgAsArchiveDefault()}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50 ${
                        savedArchiveDefaultKind === 'editable_svg'
                          ? 'bg-[#0D7A53] text-white'
                          : 'bg-[#0D7A53] hover:bg-[#0A6242] text-white'
                      }`}
                    >
                      {isSettingArchiveDefault ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : savedArchiveDefaultKind === 'editable_svg' ? (
                        <Check size={12} />
                      ) : (
                        <Archive size={12} />
                      )}
                      <span>
                        {savedArchiveDefaultKind === 'editable_svg'
                          ? 'Loaded as Archive Default'
                          : 'Use as Archive Default'}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {onLoadAsArchiveDefault && (
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-nous-subtle">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={overlayEditorialMeta}
                      onChange={(e) => setOverlayEditorialMeta(e.target.checked)}
                      className="accent-[#0D7A53] rounded"
                    />
                    <span>Overlay Foundry header &amp; imprint on archive plates</span>
                  </label>
                  {archiveRestylableCount > 0 && (
                    <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={restyleExistingArchive}
                        onChange={(e) => setRestyleExistingArchive(e.target.checked)}
                        className="accent-[#0D7A53] rounded"
                      />
                      <span>
                        Also apply to {archiveRestylableCount} existing stand-in plate
                        {archiveRestylableCount === 1 ? '' : 's'}
                      </span>
                    </label>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                {/* Sanitized Live SVG Canvas */}
                <div className="xl:col-span-7 rounded-2xl border border-nous-border/70 bg-[#EAE4DB] dark:bg-[#191816] p-4 sm:p-6 flex items-center justify-center min-h-[340px]">
                  <div
                    data-testid="editable-svg-canvas"
                    className="w-full max-w-[440px] [&_svg]:w-full [&_svg]:h-auto [&_svg]:rounded-sm [&_svg]:shadow-md"
                    dangerouslySetInnerHTML={{ __html: sanitizeEditableSvg(editableSvg) }}
                  />
                </div>

                {/* Live Controls: Layers, Copy, Palette */}
                <div className="xl:col-span-5 space-y-4">
                  {/* Layer Stack */}
                  <div className="rounded-2xl border border-nous-border/70 bg-[#FAF8F5]/80 dark:bg-stone-900/60 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle font-semibold flex items-center gap-1.5">
                        <Layers size={11} />
                        <span>SVG Layers ({parsedSvg.layers.length})</span>
                      </span>
                    </div>
                    {parsedSvg.layers.length > 0 ? (
                      <ul className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                        {parsedSvg.layers.map((layer) => (
                          <li
                            key={`${layer.id}-${layer.childIndex}`}
                            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-stone-950 border border-nous-border/60 flex items-center justify-between gap-2 text-xs"
                          >
                            <span
                              className={`truncate ${
                                layer.visible ? 'text-nous-text' : 'text-nous-subtle line-through opacity-60'
                              }`}
                            >
                              {layer.label}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleMoveSvgLayer(layer.childIndex, -1)}
                                title="Send backward"
                                className="p-1 rounded hover:bg-nous-base text-nous-subtle hover:text-nous-text cursor-pointer"
                              >
                                <ArrowDown size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMoveSvgLayer(layer.childIndex, 1)}
                                title="Bring forward"
                                className="p-1 rounded hover:bg-nous-base text-nous-subtle hover:text-nous-text cursor-pointer"
                              >
                                <ArrowUp size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleSvgLayer(layer.childIndex)}
                                title={layer.visible ? 'Hide layer' : 'Show layer'}
                                className="p-1 rounded hover:bg-nous-base text-nous-subtle hover:text-nous-text cursor-pointer"
                              >
                                {layer.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-[11px] text-nous-subtle">Single root layer detected.</p>
                    )}
                  </div>

                  {/* Live Text Copy Editing */}
                  {parsedSvg.textNodes.length > 0 && (
                    <div className="rounded-2xl border border-nous-border/70 bg-[#FAF8F5]/80 dark:bg-stone-900/60 p-3.5 space-y-2.5">
                      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle font-semibold flex items-center gap-1.5">
                        <Type size={11} />
                        <span>Live Typography ({parsedSvg.textNodes.length})</span>
                      </span>
                      <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                        {parsedSvg.textNodes.map((node) => (
                          <input
                            key={node.index}
                            type="text"
                            value={node.text}
                            onChange={(e) => handleEditSvgText(node.index, e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-nous-border/70 bg-white dark:bg-stone-950 text-xs text-nous-text focus:outline-none focus:border-[#0D7A53]"
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Color Palette & Chromatic Theme Restyling */}
                  {svgPalette.length > 0 && (
                    <div className="rounded-2xl border border-nous-border/70 bg-[#FAF8F5]/80 dark:bg-stone-900/60 p-3.5 space-y-2.5">
                      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle font-semibold flex items-center gap-1.5">
                        <Palette size={11} />
                        <span>Palette &amp; Chromatic Themes</span>
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {svgPalette.map((hex) => (
                          <label
                            key={hex}
                            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border border-nous-border/70 bg-white dark:bg-stone-950 cursor-pointer"
                          >
                            <input
                              type="color"
                              value={hex}
                              onChange={(e) => handleReplaceSvgColor(hex, e.target.value)}
                              className="w-4 h-4 rounded border-0 cursor-pointer bg-transparent p-0"
                            />
                            <span className="font-mono text-[10px] text-nous-subtle">{hex}</span>
                          </label>
                        ))}
                      </div>
                      {chromaticThemes.length > 0 && (
                        <div className="pt-2 border-t border-nous-border/50 space-y-1.5">
                          <div className="font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">
                            Apply Saved Chromatic Theme
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {chromaticThemes.slice(0, 6).map((theme) => (
                              <button
                                key={theme.id}
                                type="button"
                                onClick={() => handleApplyChromaticThemeToSvg(theme)}
                                className="px-2.5 py-1 rounded-lg border border-nous-border/70 bg-white dark:bg-stone-950 hover:border-[#0D7A53] text-[11px] text-nous-text inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-black/15"
                                  style={{ backgroundColor: theme.roles.accent || theme.roles.primary }}
                                />
                                <span>{theme.name}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          MODE 02: TRANSPARENT PNG CUTOUT
         ===================================================================== */}
      {mode === 'cutout' && (
        <div className="space-y-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {CUTOUT_STARTER_PROMPTS.map((sample, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setCutoutPrompt(sample)}
                  className="px-2.5 py-1 rounded-lg border border-nous-border/70 bg-[#FAF8F5] dark:bg-stone-900 text-[11px] text-nous-subtle hover:text-nous-text hover:border-[#0D7A53] transition-colors cursor-pointer"
                >
                  Sample {idx + 1}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-8">
                <textarea
                  value={cutoutPrompt}
                  onChange={(e) => setCutoutPrompt(e.target.value)}
                  rows={3}
                  placeholder="Describe an isolated object/specimen to generate on transparent alpha — or upload a photo on the right to isolate its subject..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-nous-border bg-white dark:bg-stone-950 font-serif text-sm text-nous-text placeholder:text-nous-subtle/60 focus:outline-none focus:border-[#0D7A53]"
                />
              </div>
              <div className="sm:col-span-4">
                <input
                  ref={cutoutFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e.target.files?.[0], setCutoutSourceUrl)}
                />
                <button
                  type="button"
                  onClick={() => cutoutFileRef.current?.click()}
                  className="w-full h-full min-h-[86px] rounded-xl border border-dashed border-nous-border hover:border-[#0D7A53] bg-[#FAF8F5] dark:bg-stone-900/60 p-3 flex flex-col items-center justify-center gap-1.5 text-xs text-nous-subtle hover:text-nous-text cursor-pointer"
                >
                  {cutoutSourceUrl ? (
                    <img
                      src={cutoutSourceUrl}
                      alt="Cutout source"
                      className="h-14 w-auto object-contain rounded"
                    />
                  ) : (
                    <>
                      <Upload size={15} />
                      <span>Optional Source Photo</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-1.5 text-xs text-nous-subtle">
                <span className="font-mono text-[10px] uppercase tracking-wider">Aspect</span>
                <select
                  value={cutoutAspectRatio}
                  onChange={(e) => setCutoutAspectRatio(e.target.value as EditableLayerAspectRatio)}
                  className="px-2.5 py-1.5 rounded-lg border border-nous-border bg-white dark:bg-stone-900 text-xs text-nous-text"
                >
                  <option value="1:1">1:1 Square</option>
                  <option value="3:4">3:4 Portrait</option>
                  <option value="4:5">4:5 Plate</option>
                  <option value="4:3">4:3 Landscape</option>
                </select>
              </label>

              <div className="flex items-center gap-2">
                {cutoutSourceUrl && (
                  <button
                    type="button"
                    onClick={() => setCutoutSourceUrl('')}
                    className="px-3 py-2 rounded-xl border border-nous-border text-xs text-nous-subtle hover:text-nous-text cursor-pointer"
                  >
                    Clear Photo
                  </button>
                )}
                <button
                  type="button"
                  disabled={isGenerating || (!cutoutPrompt.trim() && !cutoutSourceUrl) || !modeAuthorized}
                  onClick={() => void handleForgeCutout()}
                  className="px-4 py-2.5 rounded-xl bg-[#0D7A53] hover:bg-[#0A6242] text-white text-xs font-medium inline-flex items-center gap-2 transition-colors disabled:opacity-45 cursor-pointer whitespace-nowrap"
                >
                  {isGenerating ? <Loader2 size={13} className="animate-spin" /> : <Scissors size={13} />}
                  <span>{isGenerating ? 'Generating Cutout...' : 'Generate Transparent PNG'}</span>
                </button>
              </div>
            </div>
          </div>

          {cutoutResultUrl && (
            <div className="pt-5 border-t border-nous-border/70 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
                  True RGBA Alpha Cutout
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadDataUrl(cutoutResultUrl, 'mimi-cutout.png')}
                    className="px-3 py-1.5 rounded-lg border border-nous-border text-xs font-medium text-nous-text hover:border-[#0D7A53] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download size={12} />
                    <span>Download PNG</span>
                  </button>
                  {onSaveToPocket && (
                    <button
                      type="button"
                      onClick={() => {
                        onSaveToPocket({
                          title: cutoutPrompt.trim().slice(0, 60) || 'Transparent Cutout Specimen',
                          dataUrl: cutoutResultUrl,
                          summary: 'Transparent RGBA PNG cutout forged in Foundry Editable Layers.',
                        });
                        setSavedPocketOk(true);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                        savedPocketOk
                          ? 'bg-[#0D7A53] text-white'
                          : 'border border-nous-border text-nous-text hover:border-[#0D7A53]'
                      }`}
                    >
                      {savedPocketOk ? <Check size={12} /> : <Bookmark size={12} />}
                      <span>{savedPocketOk ? 'Saved to Pocket' : 'Save to Pocket'}</span>
                    </button>
                  )}
                  {onLoadAsArchiveDefault && (
                    <button
                      type="button"
                      data-testid="editable-cutout-use-archive-default-btn"
                      disabled={isSettingArchiveDefault}
                      onClick={() => void handleUseCutoutAsArchiveDefault()}
                      className="px-3.5 py-1.5 rounded-lg bg-[#0D7A53] hover:bg-[#0A6242] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                    >
                      {isSettingArchiveDefault ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : savedArchiveDefaultKind === 'cutout_png' ? (
                        <Check size={12} />
                      ) : (
                        <Archive size={12} />
                      )}
                      <span>
                        {savedArchiveDefaultKind === 'cutout_png'
                          ? 'Loaded as Archive Default'
                          : 'Use as Archive Default'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
              {onLoadAsArchiveDefault && (
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-nous-subtle">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={overlayEditorialMeta}
                      onChange={(e) => setOverlayEditorialMeta(e.target.checked)}
                      className="accent-[#0D7A53] rounded"
                    />
                    <span>Overlay Foundry header &amp; imprint on archive plates</span>
                  </label>
                  {archiveRestylableCount > 0 && (
                    <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={restyleExistingArchive}
                        onChange={(e) => setRestyleExistingArchive(e.target.checked)}
                        className="accent-[#0D7A53] rounded"
                      />
                      <span>
                        Also apply to {archiveRestylableCount} existing stand-in plate
                        {archiveRestylableCount === 1 ? '' : 's'}
                      </span>
                    </label>
                  )}
                </div>
              )}
              <div
                className="rounded-2xl border border-nous-border/70 p-6 flex items-center justify-center min-h-[280px]"
                style={{
                  backgroundImage:
                    'linear-gradient(45deg, rgba(0,0,0,0.06) 25%, transparent 25%), linear-gradient(-45deg, rgba(0,0,0,0.06) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(0,0,0,0.06) 75%), linear-gradient(-45deg, transparent 75%, rgba(0,0,0,0.06) 75%)',
                  backgroundSize: '20px 20px',
                  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
                }}
              >
                {cutoutResultUrl?.trim() && (
                  <img
                    src={cutoutResultUrl.trim()}
                    alt="Generated transparent cutout"
                    className="max-h-[340px] w-auto object-contain drop-shadow-sm"
                  />
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          MODE 03: RASTER LAYER DECOMPOSITION (PATRON / BYOK)
         ===================================================================== */}
      {mode === 'decompose' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-stretch">
            <div className="sm:col-span-5">
              <input
                ref={decomposeFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFileUpload(e.target.files?.[0], setDecomposeSourceUrl)}
              />
              <button
                type="button"
                onClick={() => decomposeFileRef.current?.click()}
                className="w-full h-full min-h-[140px] rounded-2xl border border-dashed border-nous-border hover:border-[#0D7A53] bg-[#FAF8F5] dark:bg-stone-900/60 p-4 flex flex-col items-center justify-center gap-2 text-xs text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                {decomposeSourceUrl ? (
                  <img
                    src={decomposeSourceUrl}
                    alt="Source image to decompose"
                    className="max-h-32 w-auto object-contain rounded-lg"
                  />
                ) : (
                  <>
                    <Upload size={18} />
                    <span className="font-medium text-nous-text">Upload Editorial Image</span>
                    <span className="text-[11px]">Split into background + transparent foreground layers</span>
                  </>
                )}
              </button>
            </div>

            <div className="sm:col-span-7 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <label className="block text-xs font-medium text-nous-text">
                  Optional Layer Breakdown Hints
                </label>
                <textarea
                  value={decomposeHints}
                  onChange={(e) => setDecomposeHints(e.target.value)}
                  rows={2}
                  placeholder="e.g. 1) Clean marble interior background, 2) Model in trench coat, 3) Foreground glass vase, 4) Ambient architectural frame"
                  className="w-full px-3 py-2 rounded-xl border border-nous-border bg-white dark:bg-stone-950 text-xs text-nous-text placeholder:text-nous-subtle/60 focus:outline-none focus:border-[#0D7A53]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs text-nous-subtle">
                  <span className="font-mono text-[10px] uppercase tracking-wider">Layers</span>
                  <select
                    value={decomposeLayerCount}
                    onChange={(e) => setDecomposeLayerCount(Number(e.target.value))}
                    className="px-2.5 py-1.5 rounded-lg border border-nous-border bg-white dark:bg-stone-900 text-xs text-nous-text"
                  >
                    {[3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>
                        {n} Layers
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="button"
                  disabled={isGenerating || !decomposeSourceUrl || !modeAuthorized}
                  onClick={() => void handleRunDecompose()}
                  className="px-4 py-2.5 rounded-xl bg-[#0D7A53] hover:bg-[#0A6242] text-white text-xs font-medium inline-flex items-center gap-2 transition-colors disabled:opacity-45 cursor-pointer whitespace-nowrap"
                >
                  {isGenerating ? <Loader2 size={13} className="animate-spin" /> : <Layers size={13} />}
                  <span>{isGenerating ? 'Decomposing Layers...' : 'Decompose Into Layers'}</span>
                </button>
              </div>
            </div>
          </div>

          {decomposedLayers.length > 0 && (
            <div className="pt-5 border-t border-nous-border/70 grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              {/* Live Composited Stack Stage */}
              <div className="xl:col-span-7 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
                    Live Composited Layer Stack ({decomposedLayers.length} layers)
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isExporting}
                      onClick={() => void handleExportCompositeDecompose()}
                      className="px-3 py-1.5 rounded-lg border border-nous-border text-nous-text hover:border-[#0D7A53] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Download size={12} />
                      <span>{isExporting ? 'Exporting...' : 'Export PNG'}</span>
                    </button>
                    {onLoadAsArchiveDefault && (
                      <button
                        type="button"
                        data-testid="editable-decompose-use-archive-default-btn"
                        disabled={isSettingArchiveDefault}
                        onClick={() => void handleUseDecomposedAsArchiveDefault()}
                        className="px-3.5 py-1.5 rounded-lg bg-[#0D7A53] hover:bg-[#0A6242] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                      >
                        {isSettingArchiveDefault ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : savedArchiveDefaultKind === 'decomposed_composite' ? (
                          <Check size={12} />
                        ) : (
                          <Archive size={12} />
                        )}
                        <span>
                          {savedArchiveDefaultKind === 'decomposed_composite'
                            ? 'Loaded as Archive Default'
                            : 'Use as Archive Default'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
                {onLoadAsArchiveDefault && (
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-nous-subtle">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={overlayEditorialMeta}
                        onChange={(e) => setOverlayEditorialMeta(e.target.checked)}
                        className="accent-[#0D7A53] rounded"
                      />
                      <span>Overlay Foundry header &amp; imprint</span>
                    </label>
                    {archiveRestylableCount > 0 && (
                      <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={restyleExistingArchive}
                          onChange={(e) => setRestyleExistingArchive(e.target.checked)}
                          className="accent-[#0D7A53] rounded"
                        />
                        <span>
                          Update {archiveRestylableCount} existing stand-in plate
                          {archiveRestylableCount === 1 ? '' : 's'}
                        </span>
                      </label>
                    )}
                  </div>
                )}

                <div className="relative w-full aspect-[4/5] rounded-2xl overflow-hidden border border-nous-border/70 bg-[#EAE4DB] dark:bg-[#191816]">
                  {decomposedLayers.map((layer, idx) => (
                    <React.Fragment key={layer.id}>
                      {layer.visible && (
                        <img
                          src={layer.dataUrl}
                          alt={layer.label}
                          style={{ opacity: layer.opacity }}
                          className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                        />
                      )}
                      {overlayHeadline.trim() && idx + 1 === overlayHeadlineZIndex && (
                        <div
                          className="absolute inset-x-4 top-[28%] text-center font-serif italic font-semibold text-3xl sm:text-5xl tracking-tight pointer-events-none select-none drop-shadow-sm"
                          style={{ color: overlayHeadlineColor }}
                        >
                          {overlayHeadline}
                        </div>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>

              {/* Layer Stack Controls + Depth-Interleaved Masthead Headline */}
              <div className="xl:col-span-5 space-y-4">
                <div className="rounded-2xl border border-nous-border/70 bg-[#FAF8F5]/80 dark:bg-stone-900/60 p-3.5 space-y-2.5">
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle font-semibold flex items-center gap-1.5">
                    <Type size={11} />
                    <span>Interleave Masthead Between Layers</span>
                  </span>
                  <input
                    type="text"
                    value={overlayHeadline}
                    onChange={(e) => setOverlayHeadline(e.target.value)}
                    placeholder="Type a cover title to slip behind the subject..."
                    className="w-full px-2.5 py-1.5 rounded-lg border border-nous-border bg-white dark:bg-stone-950 text-xs text-nous-text"
                  />
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <label className="flex items-center gap-1.5 text-nous-subtle">
                      <span>Depth</span>
                      <select
                        value={overlayHeadlineZIndex}
                        onChange={(e) => setOverlayHeadlineZIndex(Number(e.target.value))}
                        className="px-2 py-1 rounded border border-nous-border bg-white dark:bg-stone-950 text-xs text-nous-text"
                      >
                        {decomposedLayers.map((_, i) => (
                          <option key={i} value={i + 1}>
                            Above Layer {i}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-nous-subtle cursor-pointer">
                      <span>Ink</span>
                      <input
                        type="color"
                        value={overlayHeadlineColor}
                        onChange={(e) => setOverlayHeadlineColor(e.target.value)}
                        className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent"
                      />
                    </label>
                  </div>
                </div>

                <div className="rounded-2xl border border-nous-border/70 bg-[#FAF8F5]/80 dark:bg-stone-900/60 p-3.5 space-y-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle font-semibold">
                    Separated Layers
                  </span>
                  <ul className="space-y-2">
                    {decomposedLayers.map((layer, idx) => (
                      <li
                        key={layer.id}
                        className="p-2 rounded-xl bg-white dark:bg-stone-950 border border-nous-border/60 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <img
                              src={layer.dataUrl}
                              alt={layer.label}
                              className="w-8 h-8 rounded border border-nous-border/60 object-contain bg-[#F2EDE6] shrink-0"
                            />
                            <span className="text-xs font-medium text-nous-text truncate">
                              {layer.label}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleReorderRasterLayer(idx, -1)}
                              title="Move back"
                              className="p-1 rounded hover:bg-nous-base text-nous-subtle cursor-pointer"
                            >
                              <ArrowDown size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReorderRasterLayer(idx, 1)}
                              title="Move forward"
                              className="p-1 rounded hover:bg-nous-base text-nous-subtle cursor-pointer"
                            >
                              <ArrowUp size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDecomposedLayers((prev) =>
                                  prev.map((l) =>
                                    l.id === layer.id ? { ...l, visible: !l.visible } : l
                                  )
                                )
                              }
                              className="p-1 rounded hover:bg-nous-base text-nous-subtle cursor-pointer"
                            >
                              {layer.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                            </button>
                            <button
                              type="button"
                              onClick={() => downloadDataUrl(layer.dataUrl, `${layer.id}.png`)}
                              title="Download this layer"
                              className="p-1 rounded hover:bg-nous-base text-nous-subtle cursor-pointer"
                            >
                              <Download size={12} />
                            </button>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[9.5px] text-nous-subtle">Opacity</span>
                          <input
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={layer.opacity}
                            onChange={(e) => {
                              const nextOpacity = Number(e.target.value);
                              setDecomposedLayers((prev) =>
                                prev.map((l) =>
                                  l.id === layer.id ? { ...l, opacity: nextOpacity } : l
                                )
                              );
                            }}
                            className="flex-1 accent-[#0D7A53]"
                          />
                          <span className="font-mono text-[9.5px] text-nous-subtle w-7 text-right">
                            {Math.round(layer.opacity * 100)}%
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
