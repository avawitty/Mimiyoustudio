import type { ToneTag, ZineMetadata } from '../types';
import { resolveZineContinuumBridge } from './continuumBridge';
import { compileEditorialCalibration } from './aestheticCorrespondenceEngine';
import { EPISTEMIC_LABELS, getOntologySource } from '../data/aestheticCorrespondenceOntology';

export const PENDING_STUDIO_ATTRIBUTION_STORAGE_KEY = 'mimi_pending_studio_source_attribution';
export const STUDIO_REMIX_MILESTONES_STORAGE_KEY = 'mimi_studio_remix_milestones_v1';

export interface ZineChromaticSwatch {
  hex: string;
  label: string;
}

export interface ZineDossierNote {
  label: string;
  text: string;
}

export interface ZineDossierCredit {
  label: string;
  value: string;
}

export interface ZineDossierCitation {
  id: string;
  scope: 'color' | 'type';
  authors: string;
  year: number;
  title: string;
  basis: string;
}

export interface ZineDossierSummary {
  previewLine: string;
  notes: ZineDossierNote[];
  chromaticRegister: ZineChromaticSwatch[];
  credits: ZineDossierCredit[];
  citations: ZineDossierCitation[];
  suggestedTypeface: string;
  forkedFromLabel: string | null;
}

export interface ZineSourceAttribution {
  zineId?: string;
  slug?: string;
  title: string;
  userHandle?: string;
  tone?: string;
  sourceUrl?: string;
  prefilledPrompt: string;
  entryOrigin: 'feed' | 'shared_link';
  stagedAtIso: string;
  /** Set when a guest taps "Save your version" before completing sign-in */
  pendingSyncAfterAuth?: boolean;
}

export interface CompiledPublicPromptResult {
  studioPrompt: string;
  clipboardBlock: string;
  studioUrl: string;
}

const DEFAULT_PUBLIC_ORIGIN = 'https://mimi.you';
const MAX_URL_PROMPT_CHARS = 560;
const HEX_COLOR_RE = /#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g;

const NAMED_PIGMENT_MAP: Record<string, ZineChromaticSwatch> = {
  alabaster: { hex: '#F7F4EE', label: 'Alabaster' },
  ivory: { hex: '#FBF9F5', label: 'Ivory Paper' },
  travertine: { hex: '#DED6C8', label: 'Travertine' },
  limestone: { hex: '#D6CEBE', label: 'Limestone' },
  parchment: { hex: '#EAE3D5', label: 'Parchment' },
  linen: { hex: '#ECE6DC', label: 'Raw Linen' },
  chalk: { hex: '#F2EFEA', label: 'Chalk' },
  bone: { hex: '#E8E2D6', label: 'Bone' },
  silver: { hex: '#B8BDC4', label: 'Silver Gelatin' },
  ash: { hex: '#8E8A84', label: 'Mineral Ash' },
  slate: { hex: '#4B5563', label: 'Slate' },
  charcoal: { hex: '#1C1917', label: 'Charcoal Ink' },
  obsidian: { hex: '#0F0F10', label: 'Obsidian' },
  espresso: { hex: '#3B261D', label: 'Cold Espresso' },
  umber: { hex: '#5C4033', label: 'Raw Umber' },
  bronze: { hex: '#78350F', label: 'Patina Bronze' },
  ochre: { hex: '#B47B32', label: 'Yellow Ochre' },
  amber: { hex: '#B45309', label: 'Warm Amber' },
  gold: { hex: '#C29B52', label: 'Gilded Brass' },
  terracotta: { hex: '#9A3412', label: 'Terracotta' },
  rust: { hex: '#8C3320', label: 'Iron Rust' },
  oxblood: { hex: '#6E1E24', label: 'Oxblood' },
  crimson: { hex: '#7F1D1D', label: 'Venetian Red' },
  rose: { hex: '#C48B92', label: 'Dusty Rose' },
  blush: { hex: '#DFC5C8', label: 'Porcelain Blush' },
  plum: { hex: '#4B1D3F', label: 'Nocturne Plum' },
  cobalt: { hex: '#1E3A8A', label: 'Deep Lapis' },
  indigo: { hex: '#283566', label: 'Archive Indigo' },
  cerulean: { hex: '#3B6E8C', label: 'Cerulean' },
  sage: { hex: '#6D7F6B', label: 'Dried Sage' },
  moss: { hex: '#3F5239', label: 'Velvet Moss' },
  forest: { hex: '#14532D', label: 'Forest Ink' },
  emerald: { hex: '#0D7A53', label: 'Mineral Verdigris' },
  verdigris: { hex: '#3A7D6E', label: 'Verdigris' },
  celadon: { hex: '#B8C9BC', label: 'Celadon' },
};

const TONE_DEFAULT_PALETTES: Record<string, ZineChromaticSwatch[]> = {
  archival: [
    { hex: '#F7F4EE', label: 'Archival Paper' },
    { hex: '#D6CEBE', label: 'Limestone' },
    { hex: '#6E1E24', label: 'Oxblood Seal' },
    { hex: '#1C1917', label: 'Charcoal Ink' },
  ],
  nocturnal: [
    { hex: '#0F1115', label: 'Obsidian Matte' },
    { hex: '#283566', label: 'Nocturne Indigo' },
    { hex: '#C48B92', label: 'Pale Silver Rose' },
    { hex: '#EAE6DF', label: 'Moonlit Chalk' },
  ],
  brutalist: [
    { hex: '#EBE8E2', label: 'Raw Concrete' },
    { hex: '#8E8A84', label: 'Aggregate Ash' },
    { hex: '#18181B', label: 'Carbon Black' },
    { hex: '#9A3412', label: 'Oxidized Iron' },
  ],
  poetic: [
    { hex: '#FBF9F5', label: 'Alabaster' },
    { hex: '#DFC5C8', label: 'Porcelain Blush' },
    { hex: '#6D7F6B', label: 'Dried Sage' },
    { hex: '#292524', label: 'Warm Ink' },
  ],
  editorial: [
    { hex: '#F8F5F0', label: 'Broadsheet Stock' },
    { hex: '#B47B32', label: 'Brass Accent' },
    { hex: '#0D7A53', label: 'Gallery Verdigris' },
    { hex: '#141413', label: 'Press Black' },
  ],
};

function cleanLine(raw?: string | null, maxLen = 240): string {
  if (!raw) return '';
  const compact = String(raw).replace(/\s+/g, ' ').trim();
  if (!compact) return '';
  return compact.length > maxLen ? `${compact.slice(0, maxLen - 1).trim()}…` : compact;
}

function normalizeHandle(raw?: string | null): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^@+/, '');
  return cleaned || 'curator';
}

function normalizeHex(hex: string): string {
  const trimmed = hex.trim();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [, r, g, b] = trimmed.match(/^#(.)(.)(.)$/) || [];
    if (r && g && b) {
      return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
    }
  }
  return trimmed.toUpperCase();
}

function resolveTonePalette(tone?: string | ToneTag | null): ZineChromaticSwatch[] {
  const lowered = String(tone || '').toLowerCase();
  if (lowered.includes('noct') || lowered.includes('night') || lowered.includes('velvet') || lowered.includes('shadow')) {
    return TONE_DEFAULT_PALETTES.nocturnal;
  }
  if (lowered.includes('brut') || lowered.includes('concrete') || lowered.includes('monolith') || lowered.includes('minimal')) {
    return TONE_DEFAULT_PALETTES.brutalist;
  }
  if (lowered.includes('poet') || lowered.includes('soft') || lowered.includes('tender') || lowered.includes('lyric')) {
    return TONE_DEFAULT_PALETTES.poetic;
  }
  if (lowered.includes('archiv') || lowered.includes('museum') || lowered.includes('classic') || lowered.includes('history')) {
    return TONE_DEFAULT_PALETTES.archival;
  }
  return TONE_DEFAULT_PALETTES.editorial;
}

export function extractZineChromaticRegister(zine: ZineMetadata): ZineChromaticSwatch[] {
  const swatches: ZineChromaticSwatch[] = [];
  const seenHex = new Set<string>();

  const pushSwatch = (hex: string, label: string) => {
    const normalized = normalizeHex(hex);
    if (!/^#[0-9A-F]{6}$/.test(normalized)) return;
    if (seenHex.has(normalized)) return;
    seenHex.add(normalized);
    swatches.push({
      hex: normalized,
      label: cleanLine(label, 34) || normalized,
    });
  };

  // 1. Explicit chromatic calibration swatches if authored
  const celestialSwatches =
    zine.content?.celestialCalibration?.chromaticCalibration ||
    zine.content?.celestialCalibration?.symbolic?.chromaticCalibration;
  if (Array.isArray(celestialSwatches)) {
    for (const item of celestialSwatches) {
      if (item?.hex) {
        pushSwatch(item.hex, item.name || item.hex);
      }
    }
  }

  // 2. Analysis visualPalette (supports hex strings or evocative color names)
  const paletteEntries = zine.content?.analysis?.visualPalette;
  if (Array.isArray(paletteEntries)) {
    for (const rawEntry of paletteEntries) {
      const entry = cleanLine(rawEntry, 60);
      if (!entry) continue;
      const hexMatches = entry.match(HEX_COLOR_RE);
      if (hexMatches && hexMatches.length > 0) {
        const labelWithoutHex = entry.replace(HEX_COLOR_RE, '').replace(/[()\-–—:·]+/g, ' ').trim();
        for (const match of hexMatches) {
          pushSwatch(match, labelWithoutHex || match);
        }
        continue;
      }
      const lower = entry.toLowerCase();
      for (const [keyword, swatch] of Object.entries(NAMED_PIGMENT_MAP)) {
        if (lower.includes(keyword)) {
          pushSwatch(swatch.hex, entry);
          break;
        }
      }
    }
  }

  // 3. Cover / editorial presentation / active treatment palette hints
  const presentation = zine.editorialPresentation || zine.content?.editorialPresentation;
  const presentationAny = presentation as Record<string, unknown> | undefined;
  if (presentationAny) {
    for (const key of ['backgroundHex', 'accentHex', 'inkHex', 'paperHex']) {
      const val = presentationAny[key];
      if (typeof val === 'string' && HEX_COLOR_RE.test(val)) {
        const label =
          key === 'backgroundHex' || key === 'paperHex'
            ? 'Ground'
            : key === 'accentHex'
            ? 'Accent'
            : 'Ink';
        pushSwatch(val, label);
      }
    }
  }

  // 4. Fill remaining slots up to 4 with tone-matched archival register so inspection is always rich
  const fallbackSwatches = resolveTonePalette(zine.tone);
  for (const fb of fallbackSwatches) {
    if (swatches.length >= 4) break;
    pushSwatch(fb.hex, fb.label);
  }

  return swatches.slice(0, 5);
}

export function extractZineDossierSummary(zine: ZineMetadata): ZineDossierSummary {
  const notes: ZineDossierNote[] = [];
  const seenTexts = new Set<string>();

  const addNote = (label: string, rawText?: string | null, maxLen = 260) => {
    const text = cleanLine(rawText, maxLen);
    if (!text) return;
    const key = text.toLowerCase().slice(0, 80);
    if (seenTexts.has(key)) return;
    seenTexts.add(key);
    notes.push({ label, text });
  };

  addNote('Editorial Thesis', zine.conceptualThesis || zine.content?.editorialThesis?.conceptualTension);
  addNote('Curatorial Note', zine.content?.oracular_mirror || zine.abstract);
  addNote('Color & Atmosphere', zine.content?.analysis?.colorTheory || zine.content?.ambientDirection);
  addNote(
    'Archival Framing',
    zine.content?.structuralConclusion ||
      zine.content?.expanded_reflection ||
      zine.content?.tombstone?.accession_note
  );

  if (notes.length === 0) {
    addNote(
      'Editorial Note',
      `An archival ${zine.tone || 'editorial'} monograph curated by @${normalizeHandle(zine.userHandle)}.`
    );
  }

  const chromaticRegister = extractZineChromaticRegister(zine);
  const forkLineage = resolveZineContinuumBridge(zine);
  const forkedFromLabel = forkLineage
    ? `Forked from “${forkLineage.parentTitle}”${
        forkLineage.parentHandle ? ` · @${normalizeHandle(forkLineage.parentHandle)}` : ''
      }`
    : null;

  const credits: ZineDossierCredit[] = [];
  const handle = normalizeHandle(zine.userHandle);
  credits.push({
    label: 'Curator',
    value: zine.authorCredit ? `${zine.authorCredit} (@${handle})` : `@${handle}`,
  });
  if (zine.tone) {
    credits.push({ label: 'Register', value: String(zine.tone) });
  }
  if (zine.visualAnchor) {
    credits.push({ label: 'Visual Anchor', value: cleanLine(zine.visualAnchor, 64) });
  }
  const plateCount = zine.content?.pages?.length || 0;
  if (plateCount > 0) {
    credits.push({ label: 'Sequence', value: `${plateCount} ${plateCount === 1 ? 'Plate' : 'Plates'}` });
  }
  if (zine.content?.tombstone?.materials) {
    credits.push({ label: 'Medium', value: cleanLine(zine.content.tombstone.materials, 68) });
  }
  if (zine.content?.tombstone?.accession_note) {
    credits.push({ label: 'Accession', value: cleanLine(zine.content.tombstone.accession_note, 64) });
  }
  if (forkedFromLabel) {
    credits.push({ label: 'Lineage', value: forkedFromLabel });
  }

  // Derive zine-relevant color & typography citations from the versioned ontology
  const calibration = compileEditorialCalibration({
    issueId: zine.id,
    title: zine.title || zine.content?.title,
    seedPrompt: zine.content?.seedPrompt,
    summaryBrief: zine.content?.expanded_reflection || zine.content?.oracular_mirror || zine.abstract,
    coreThesis: zine.conceptualThesis || zine.content?.oracular_mirror || zine.content?.structuralConclusion,
    register: [zine.tone, zine.content?.archetype_identity].filter(Boolean).join(' · '),
    centralMetaphor: zine.content?.analysis?.centralMetaphor,
    colorTheory: zine.content?.analysis?.colorTheory,
    ambientDirection: zine.content?.ambientDirection,
    recurringThemes: zine.content?.analysis?.recurringThemes,
    emotionalPalette: zine.content?.analysis?.emotionalPalette,
    vibeIndex: zine.content?.analysis?.vibeIndex,
    visualPalette: zine.content?.analysis?.visualPalette,
  });
  const activeDir = calibration.workingDirections[calibration.selectedDirectionId];
  const suggestedTypeface = activeDir.typography.display.family;

  const citations: ZineDossierCitation[] = [];
  const seenCitationIds = new Set<string>();
  const pushCitation = (sourceId: string, scope: 'color' | 'type') => {
    if (seenCitationIds.has(sourceId)) return;
    const src = getOntologySource(sourceId);
    if (!src) return;
    seenCitationIds.add(sourceId);
    citations.push({
      id: src.id,
      scope,
      authors: src.authors,
      year: src.year,
      title: src.title,
      basis: EPISTEMIC_LABELS[src.epistemicBasis].short,
    });
  };

  for (const id of activeDir.colors.accent.sourceIds.slice(0, 2)) {
    pushCitation(id, 'color');
  }
  for (const id of activeDir.typography.display.sourceIds.slice(0, 2)) {
    pushCitation(id, 'type');
  }

  credits.push({ label: 'Type', value: suggestedTypeface });

  const swatchSummary = `${Math.min(chromaticRegister.length, 4)} swatches`;
  const previewLine = `${notes.length} ${notes.length === 1 ? 'note' : 'notes'} · ${swatchSummary} · @${handle}`;

  return {
    previewLine,
    notes: notes.slice(0, 3),
    chromaticRegister: chromaticRegister.slice(0, 4),
    credits: credits.slice(0, 7),
    citations,
    suggestedTypeface,
    forkedFromLabel,
  };
}

/**
 * Builds the clean, public-safe editable prompt placed in Studio when someone
 * taps "Try in Studio" or opens a shared prefilled Studio URL.
 */
export function buildZineStudioPrompt(zine: ZineMetadata): string {
  const title = cleanLine(zine.title || zine.content?.title || 'Untitled Monograph', 110);
  const tone = cleanLine(String(zine.tone || 'Editorial'), 48);
  const visualAnchor = cleanLine(zine.visualAnchor, 90);
  const swatches = extractZineChromaticRegister(zine);

  // If the author explicitly shared their original seedPrompt, lead with it cleanly
  const sharedSeed =
    zine.shareSourceNotes || zine.content?.shareSourceNotes
      ? cleanLine(zine.content?.seedPrompt, 360)
      : '';

  const thesis = cleanLine(
    zine.conceptualThesis ||
      zine.content?.editorialThesis?.conceptualTension ||
      zine.content?.oracular_mirror ||
      zine.abstract ||
      zine.content?.analysis?.centralMetaphor,
    240
  );

  const themes = (zine.content?.analysis?.recurringThemes || zine.tags || [])
    .map((t) => cleanLine(t, 40))
    .filter(Boolean)
    .slice(0, 4);

  const paletteLine = swatches
    .slice(0, 4)
    .map((s) => `${s.label} (${s.hex})`)
    .join(', ');

  const lines: string[] = [];
  if (sharedSeed) {
    lines.push(sharedSeed);
  } else if (thesis) {
    lines.push(`${title} — ${thesis}`);
  } else {
    lines.push(`Compose a ${tone.toLowerCase()} monograph inspired by “${title}”.`);
  }

  const directionParts: string[] = [];
  if (tone) directionParts.push(`Tone: ${tone}`);
  if (visualAnchor) directionParts.push(`Visual anchor: ${visualAnchor}`);
  if (directionParts.length > 0) {
    lines.push(directionParts.join(' · '));
  }

  if (paletteLine) {
    lines.push(`Chromatic register: ${paletteLine}`);
  }

  if (themes.length > 0) {
    lines.push(`Motifs: ${themes.join(', ')}`);
  }

  return lines.join('\n');
}

export function resolvePublicOrigin(explicitOrigin?: string): string {
  const candidate =
    explicitOrigin ||
    (typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '');
  if (candidate && /^https?:\/\//i.test(candidate)) {
    return candidate.replace(/\/+$/, '');
  }
  return DEFAULT_PUBLIC_ORIGIN;
}

export function buildPrefilledStudioUrl(
  zine: ZineMetadata,
  studioPrompt: string,
  origin?: string
): string {
  const baseOrigin = resolvePublicOrigin(origin);
  const slugOrId = cleanLine(zine.slug || zine.id || 'edition', 80);
  const title = cleanLine(zine.title || zine.content?.title || 'Untitled Monograph', 90);
  const handle = normalizeHandle(zine.userHandle);
  const compactPrompt = studioPrompt.trim().slice(0, MAX_URL_PROMPT_CHARS);

  const params = new URLSearchParams();
  params.set('try_zine', slugOrId);
  params.set('from_title', title);
  params.set('from_handle', handle);
  if (zine.tone) {
    params.set('from_tone', cleanLine(String(zine.tone), 40));
  }
  params.set('prompt', compactPrompt);

  return `${baseOrigin}/studio?${params.toString()}`;
}

export function buildPublicCompiledPromptBlock(
  zine: ZineMetadata,
  origin?: string
): CompiledPublicPromptResult {
  const title = cleanLine(zine.title || zine.content?.title || 'Untitled Monograph', 100);
  const handle = normalizeHandle(zine.userHandle);
  const studioPrompt = buildZineStudioPrompt(zine);
  const studioUrl = buildPrefilledStudioUrl(zine, studioPrompt, origin);

  const clipboardBlock = [
    `[Mimi Prompt · “${title}” by @${handle}]`,
    studioPrompt,
    '—',
    `Try in Mimi Studio (prefilled): ${studioUrl}`,
  ].join('\n');

  return {
    studioPrompt,
    clipboardBlock,
    studioUrl,
  };
}

export function parsePrefilledStudioParams(search: string): ZineSourceAttribution | null {
  if (!search || !search.includes('prompt=')) return null;
  try {
    const normalizedSearch = search.startsWith('?') ? search : `?${search}`;
    const params = new URLSearchParams(normalizedSearch);
    const prompt = (params.get('prompt') || '').trim();
    if (!prompt) return null;

    const tryZine = cleanLine(params.get('try_zine'), 100);
    const title = cleanLine(params.get('from_title'), 110) || 'Mimi Feed Edition';
    const rawHandle = params.get('from_handle');
    const userHandle = rawHandle ? normalizeHandle(rawHandle) : undefined;
    const tone = cleanLine(params.get('from_tone'), 48) || undefined;

    return {
      zineId: tryZine || undefined,
      slug: tryZine || undefined,
      title,
      userHandle,
      tone,
      prefilledPrompt: prompt.slice(0, 1400),
      entryOrigin: 'shared_link',
      stagedAtIso: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function stageStudioZineAttribution(attribution: ZineSourceAttribution): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      PENDING_STUDIO_ATTRIBUTION_STORAGE_KEY,
      JSON.stringify(attribution)
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function consumeStudioZineAttribution(): ZineSourceAttribution | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PENDING_STUDIO_ATTRIBUTION_STORAGE_KEY);
    if (!raw) return null;
    window.localStorage.removeItem(PENDING_STUDIO_ATTRIBUTION_STORAGE_KEY);
    const parsed = JSON.parse(raw) as Partial<ZineSourceAttribution> | null;
    if (!parsed || typeof parsed.title !== 'string' || typeof parsed.prefilledPrompt !== 'string') {
      return null;
    }
    return {
      zineId: parsed.zineId,
      slug: parsed.slug,
      title: parsed.title,
      userHandle: parsed.userHandle,
      tone: parsed.tone,
      sourceUrl: parsed.sourceUrl,
      prefilledPrompt: parsed.prefilledPrompt,
      entryOrigin: parsed.entryOrigin === 'shared_link' ? 'shared_link' : 'feed',
      stagedAtIso: parsed.stagedAtIso || new Date().toISOString(),
      pendingSyncAfterAuth: Boolean(parsed.pendingSyncAfterAuth),
    };
  } catch {
    return null;
  }
}

export function clearPendingStudioAttribution(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(PENDING_STUDIO_ATTRIBUTION_STORAGE_KEY);
    window.localStorage.removeItem('mimi_pending_studio_prompt');
  } catch {
    // Ignore storage errors
  }
}

export function hasEditedPrefilledPrompt(
  currentInput: string,
  attribution: ZineSourceAttribution | null
): boolean {
  if (!attribution) return false;
  const current = currentInput.replace(/\s+/g, ' ').trim();
  const initial = attribution.prefilledPrompt.replace(/\s+/g, ' ').trim();
  if (!current) return false;
  return current !== initial;
}

export interface PromptCustomizationSummary {
  isCustomized: boolean;
  wordDelta: number;
  label: string;
}

export function describePromptCustomization(
  currentInput: string,
  attribution: ZineSourceAttribution | null
): PromptCustomizationSummary {
  if (!attribution || !hasEditedPrefilledPrompt(currentInput, attribution)) {
    return {
      isCustomized: false,
      wordDelta: 0,
      label: 'Change a detail below to make it yours',
    };
  }
  const countWords = (text: string) =>
    text.trim().split(/\s+/).filter(Boolean).length;
  const wordDelta = countWords(currentInput) - countWords(attribution.prefilledPrompt);
  if (wordDelta === 0) {
    return { isCustomized: true, wordDelta: 0, label: 'Customized' };
  }
  const abs = Math.abs(wordDelta);
  const unit = abs === 1 ? 'word' : 'words';
  return {
    isCustomized: true,
    wordDelta,
    label: wordDelta > 0 ? `Customized · +${abs} ${unit}` : `Customized · −${abs} ${unit}`,
  };
}

export function recordStudioRemixMilestone(
  attribution: Pick<ZineSourceAttribution, 'zineId' | 'slug' | 'title' | 'userHandle' | 'entryOrigin'>,
  eventType: 'opened' | 'saved_version'
): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(STUDIO_REMIX_MILESTONES_STORAGE_KEY);
    const existing = raw ? (JSON.parse(raw) as Array<Record<string, unknown>>) : [];
    const next = Array.isArray(existing) ? existing.slice(-49) : [];
    next.push({
      eventType,
      zineId: attribution.zineId || attribution.slug || null,
      title: attribution.title,
      userHandle: attribution.userHandle || null,
      entryOrigin: attribution.entryOrigin,
      atIso: new Date().toISOString(),
    });
    window.localStorage.setItem(STUDIO_REMIX_MILESTONES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Unified helper to launch Studio from any feed card with the compiled prompt
 * prefilled and the source zine cleanly credited.
 */
export function launchZineInStudio(
  zine: ZineMetadata,
  origin?: string
): { promptText: string; attribution: ZineSourceAttribution } {
  const { studioPrompt, studioUrl } = buildPublicCompiledPromptBlock(zine, origin);
  const attribution: ZineSourceAttribution = {
    zineId: zine.id,
    slug: zine.slug,
    title: cleanLine(zine.title || zine.content?.title || 'Untitled Monograph', 110),
    userHandle: normalizeHandle(zine.userHandle),
    tone: zine.tone ? String(zine.tone) : undefined,
    sourceUrl: studioUrl,
    prefilledPrompt: studioPrompt,
    entryOrigin: 'feed',
    stagedAtIso: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem('mimi_pending_studio_prompt', studioPrompt);
    } catch {
      // Ignore storage errors
    }
    stageStudioZineAttribution(attribution);
    recordStudioRemixMilestone(attribution, 'opened');
    window.dispatchEvent(
      new CustomEvent('mimi:bridge-to-studio', {
        detail: {
          promptText: studioPrompt,
          sourceAttribution: attribution,
        },
      })
    );
  }

  return { promptText: studioPrompt, attribution };
}
