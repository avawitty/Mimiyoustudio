import { saveCompletePocketItem } from './workspaceRecords';
import { isCloudUser, uploadMediaToStorage } from './firebase';
import { storeMediaInBlobVault } from './mediaBlobVault';
import type { PocketItem } from '../types';
import {
  type ProsceniumFramingId,
  getProsceniumFramingOption,
} from '../data/mimiCanonSlots';

export interface MimiCanonMintRecord {
  id: string;
  accessionCode: string;
  editionNumber: number;
  slotSlug: string;
  slotCode: string;
  slotTitle: string;
  canonPrefix: string;
  title: string;
  inscription: string;
  creatorHandle: string;
  creatorUid: string;
  dollTag: string;
  framingId: ProsceniumFramingId;
  framingLabel: string;
  aspectRatio: string;
  selectedReferenceId: string;
  selectedReferenceLabel: string;
  selectedReferenceUrl: string;
  resultImageUrl: string;
  resultOrigin: 'gemini_spinoff' | 'uploaded_spinoff' | 'canon_reference_edition';
  compiledPrompt: string;
  recipeSelections: Record<string, string>;
  customTwist: string;
  provenanceHash: string;
  shortFingerprint: string;
  mintedAtIso: string;
}

const LEDGER_STORAGE_KEY = 'mimi_canon_mint_ledger_v1';

function fallbackDeterministicHex64(input: string): string {
  // Deterministic 256-bit (64 hex chars) multi-lane FNV/djb mix for non-WebCrypto runtimes (e.g. SSR/tests)
  const seeds = [
    0x811c9dc5, 0x9e3779b9, 0x85ebca6b, 0xc2b2ae35,
    0x27d4eb2f, 0x165667b1, 0xd3a2646c, 0xfd7046c5,
  ];
  const out: string[] = [];
  for (let lane = 0; lane < 8; lane += 1) {
    let h = seeds[lane] ^ (lane * 0x45d9f3b);
    for (let i = 0; i < input.length; i += 1) {
      h ^= input.charCodeAt(i) + ((lane + 1) * 31);
      h = Math.imul(h, 0x01000193) >>> 0;
      h = ((h << 13) | (h >>> 19)) >>> 0;
    }
    out.push((h >>> 0).toString(16).padStart(8, '0'));
  }
  return out.join('');
}

export async function computeCanonProvenanceHash(payload: {
  canonPrefix: string;
  editionNumber: number;
  slotSlug: string;
  creatorHandle: string;
  dollTag: string;
  framingId?: ProsceniumFramingId;
  selectedReferenceId: string;
  compiledPrompt: string;
  inscription: string;
  mintedAtIso: string;
}): Promise<string> {
  const canonicalString = JSON.stringify({
    v: 1,
    canonPrefix: payload.canonPrefix,
    editionNumber: payload.editionNumber,
    slotSlug: payload.slotSlug,
    creatorHandle: payload.creatorHandle.toLowerCase(),
    dollTag: payload.dollTag,
    framingId: payload.framingId || 'full_bleed',
    selectedReferenceId: payload.selectedReferenceId,
    compiledPrompt: payload.compiledPrompt.trim(),
    inscription: payload.inscription.trim(),
    mintedAtIso: payload.mintedAtIso,
  });

  try {
    if (
      typeof globalThis !== 'undefined' &&
      globalThis.crypto &&
      globalThis.crypto.subtle &&
      typeof TextEncoder !== 'undefined'
    ) {
      const bytes = new TextEncoder().encode(canonicalString);
      const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // fallback below
  }
  return fallbackDeterministicHex64(canonicalString);
}

export function loadCanonMintLedger(): MimiCanonMintRecord[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(LEDGER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCanonMintLedger(records: MimiCanonMintRecord[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(LEDGER_STORAGE_KEY, JSON.stringify(records.slice(0, 60)));
    window.dispatchEvent(new CustomEvent('mimi:canon-ledger-updated'));
  } catch {
    try {
      const compacted = records.slice(0, 30).map((r, idx) =>
        idx > 4 && r.resultImageUrl.startsWith('data:')
          ? { ...r, resultImageUrl: r.selectedReferenceUrl }
          : r
      );
      window.localStorage.setItem(LEDGER_STORAGE_KEY, JSON.stringify(compacted));
      window.dispatchEvent(new CustomEvent('mimi:canon-ledger-updated'));
    } catch {
      // ignore storage failure
    }
  }
}

export function getNextCanonEditionNumber(
  slotSlug: string,
  existingRecords: MimiCanonMintRecord[] = loadCanonMintLedger()
): number {
  const slotRecords = existingRecords.filter((r) => r.slotSlug === slotSlug);
  const highest = slotRecords.reduce((max, r) => Math.max(max, r.editionNumber || 0), 0);
  return highest + 1;
}

export async function mintCanonSpinOffEdition(params: {
  slotSlug: string;
  slotCode: string;
  slotTitle: string;
  canonPrefix: string;
  title: string;
  inscription: string;
  creatorHandle: string;
  creatorUid: string;
  dollTag: string;
  framingId?: ProsceniumFramingId;
  selectedReferenceId: string;
  selectedReferenceLabel: string;
  selectedReferenceUrl: string;
  resultImageUrl: string;
  resultOrigin: MimiCanonMintRecord['resultOrigin'];
  compiledPrompt: string;
  recipeSelections: Record<string, string>;
  customTwist: string;
  persistToPocket?: boolean;
}): Promise<MimiCanonMintRecord> {
  const existing = loadCanonMintLedger();
  const editionNumber = getNextCanonEditionNumber(params.slotSlug, existing);
  const mintedAtIso = new Date().toISOString();
  const cleanHandle = (params.creatorHandle || 'subject_01').replace(/^@+/, '').trim() || 'subject_01';
  const cleanTitle = (params.title || `${params.slotTitle} · Spin-Off`).trim().slice(0, 140);
  const cleanInscription = (params.inscription || '').trim().slice(0, 360);
  const framing = getProsceniumFramingOption(params.framingId || 'full_bleed');

  const provenanceHash = await computeCanonProvenanceHash({
    canonPrefix: params.canonPrefix,
    editionNumber,
    slotSlug: params.slotSlug,
    creatorHandle: cleanHandle,
    dollTag: params.dollTag,
    framingId: framing.id,
    selectedReferenceId: params.selectedReferenceId,
    compiledPrompt: params.compiledPrompt,
    inscription: cleanInscription,
    mintedAtIso,
  });

  const paddedEdition = String(editionNumber).padStart(3, '0');
  const shortFingerprint = provenanceHash.slice(0, 12).toUpperCase();
  const accessionCode = `${params.canonPrefix} · ED.${paddedEdition}`;

  // Offload inline data:/blob: spin-off imagery to CDN/Cloud Storage (cloud users)
  // or IndexedDB binary vault (guests/offline) so localStorage stays lean.
  let durableResultImageUrl = params.resultImageUrl || params.selectedReferenceUrl;
  if (
    typeof window !== 'undefined' &&
    (durableResultImageUrl.startsWith('data:image/') || durableResultImageUrl.startsWith('blob:'))
  ) {
    let offloaded = false;
    if (params.creatorUid && isCloudUser(params.creatorUid)) {
      try {
        const uploadedUrl = await uploadMediaToStorage(
          params.creatorUid,
          'publications',
          durableResultImageUrl,
          `canon_${params.slotSlug}_ed${paddedEdition}.webp`,
          { scope: 'public' }
        );
        if (uploadedUrl && /^https?:\/\//i.test(uploadedUrl)) {
          durableResultImageUrl = uploadedUrl;
          offloaded = true;
        }
      } catch {
        // Fall through to IndexedDB binary vault
      }
    }
    if (!offloaded) {
      try {
        const stored = await storeMediaInBlobVault(durableResultImageUrl, {
          compress: true,
          maxEdge: 1400,
          quality: 0.82,
        });
        if (stored?.ref) {
          durableResultImageUrl = stored.ref;
        }
      } catch {
        // Retain inline data URL only if both cloud and IndexedDB are unavailable
      }
    }
  }

  const record: MimiCanonMintRecord = {
    id: `mint_${params.canonPrefix.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${paddedEdition}_${Date.now()}`,
    accessionCode,
    editionNumber,
    slotSlug: params.slotSlug,
    slotCode: params.slotCode,
    slotTitle: params.slotTitle,
    canonPrefix: params.canonPrefix,
    title: cleanTitle,
    inscription: cleanInscription,
    creatorHandle: cleanHandle,
    creatorUid: params.creatorUid || 'ghost_user',
    dollTag: params.dollTag || '*Mimi',
    framingId: framing.id,
    framingLabel: framing.label,
    aspectRatio: framing.ratioLabel,
    selectedReferenceId: params.selectedReferenceId,
    selectedReferenceLabel: params.selectedReferenceLabel,
    selectedReferenceUrl: params.selectedReferenceUrl,
    resultImageUrl: durableResultImageUrl,
    resultOrigin: params.resultOrigin,
    compiledPrompt: params.compiledPrompt.trim(),
    recipeSelections: { ...params.recipeSelections },
    customTwist: params.customTwist.trim(),
    provenanceHash,
    shortFingerprint,
    mintedAtIso,
  };

  saveCanonMintLedger([record, ...existing]);

  // Also archive into Pocket so the minted edition stays in the curator's persistent cabinet
  if (params.persistToPocket !== false && typeof window !== 'undefined') {
    const pocketItem: PocketItem = {
      id: record.id,
      userId: record.creatorUid,
      source: 'proscenium_canon_mint',
      type: 'saved_plate',
      savedAt: Date.now(),
      content: {
        imageUrl: record.resultImageUrl,
        coverImageUrl: record.selectedReferenceUrl,
        plateHeadline: `${record.accessionCode} — ${record.title}`.slice(0, 240),
        plateLayout: `${record.framingLabel} (${record.aspectRatio})`,
        aspectRatio: record.aspectRatio,
        editionId: record.slotSlug,
        editionTitle: record.slotTitle,
        userHandle: record.creatorHandle,
        sourceChamber: 'proscenium',
        prompt: record.compiledPrompt.slice(0, 1800),
        textExcerpt: [
          record.inscription ? `“${record.inscription}”` : null,
          `Minted by @${record.creatorHandle} into ${record.slotTitle} (${record.slotCode}).`,
          `Framing: ${record.framingLabel} (${record.aspectRatio}).`,
          `Lineage: ${record.selectedReferenceLabel}.`,
          `SHA-256: ${record.provenanceHash.slice(0, 24)}…`,
        ]
          .filter(Boolean)
          .join(' ')
          .slice(0, 1800),
        tags: ['Mimi Canon', record.canonPrefix, record.framingLabel, record.dollTag],
      },
    };

    try {
      await saveCompletePocketItem(record.creatorUid, pocketItem);
    } catch {
      // Local canon ledger already succeeded
    }
  }

  return record;
}

function escapeXml(str: string): string {
  return String(str || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function wrapLines(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

/**
 * Generates a crisp museum-grade archival certificate SVG for download or display,
 * adapting its paper/ink register to the curator's chosen Proscenium framing.
 */
export function buildCanonMintCertificateSvg(record: MimiCanonMintRecord): string {
  const framing = getProsceniumFramingOption(record.framingId);
  const isObsidian = framing.certificateTheme === 'obsidian';
  const bg = isObsidian ? '#0F1011' : '#F7F4ED';
  const ink = isObsidian ? '#F2EFE9' : '#141413';
  const muted = isObsidian ? '#A39EAD' : '#524E48';
  const subtle = isObsidian ? '#8E8899' : '#6E6A63';
  const accent = isObsidian ? '#B79CED' : '#0D7A53';
  const rule = isObsidian ? '#2D2A35' : '#D8D3CA';

  const promptLines = wrapLines(record.compiledPrompt, 68, 4);
  const inscriptionLines = record.inscription
    ? wrapLines(`“${record.inscription}”`, 58, 2)
    : [];

  const promptSvg = promptLines
    .map(
      (line, idx) =>
        `<text x="64" y="${540 + idx * 22}" font-family="'IBM Plex Mono', monospace" font-size="13" fill="${muted}">${escapeXml(
          line
        )}</text>`
    )
    .join('');

  const inscriptionSvg = inscriptionLines
    .map(
      (line, idx) =>
        `<text x="64" y="${434 + idx * 28}" font-family="'Cormorant Garamond', Georgia, serif" font-style="italic" font-size="22" fill="${ink}">${escapeXml(
          line
        )}</text>`
    )
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="960" height="720" viewBox="0 0 960 720">
  <rect width="960" height="720" fill="${bg}"/>
  <rect x="28" y="28" width="904" height="664" fill="none" stroke="${ink}" stroke-width="1.25"/>
  <rect x="38" y="38" width="884" height="644" fill="none" stroke="${rule}" stroke-width="1"/>

  <text x="64" y="88" font-family="'IBM Plex Mono', monospace" font-size="12" letter-spacing="3" fill="${accent}" font-weight="600">MIMI CANON LEDGER · ARCHIVAL MINT CERTIFICATE</text>
  <text x="896" y="88" text-anchor="end" font-family="'IBM Plex Mono', monospace" font-size="12" letter-spacing="2" fill="${muted}">${escapeXml(
    record.accessionCode
  )}</text>

  <line x1="64" y1="108" x2="896" y2="108" stroke="${ink}" stroke-width="1"/>

  <text x="64" y="168" font-family="'Cormorant Garamond', Georgia, serif" font-style="italic" font-size="48" fill="${ink}">${escapeXml(
    record.title
  )}</text>
  <text x="64" y="206" font-family="'IBM Plex Mono', monospace" font-size="13" letter-spacing="2" fill="${muted}">SLOT ${escapeXml(
    record.slotCode
  )} · ${escapeXml(record.slotTitle.toUpperCase())} · ${escapeXml(
    (record.framingLabel || framing.label).toUpperCase()
  )} (${escapeXml(record.aspectRatio || framing.ratioLabel)})</text>

  <line x1="64" y1="236" x2="896" y2="236" stroke="${rule}" stroke-width="1"/>

  <text x="64" y="276" font-family="'IBM Plex Mono', monospace" font-size="11" letter-spacing="2" fill="${subtle}">MINTED BY CURATOR</text>
  <text x="64" y="304" font-family="'Cormorant Garamond', Georgia, serif" font-size="26" fill="${ink}">@${escapeXml(
    record.creatorHandle
  )} · ${escapeXml(record.dollTag)}</text>

  <text x="410" y="276" font-family="'IBM Plex Mono', monospace" font-size="11" letter-spacing="2" fill="${subtle}">REFERENCE LINEAGE</text>
  <text x="410" y="304" font-family="'Cormorant Garamond', Georgia, serif" font-size="22" fill="${ink}">${escapeXml(
    record.selectedReferenceLabel
  )}</text>

  <text x="64" y="356" font-family="'IBM Plex Mono', monospace" font-size="11" letter-spacing="2" fill="${subtle}">PROVENANCE STAMP (SHA-256)</text>
  <text x="64" y="382" font-family="'IBM Plex Mono', monospace" font-size="12" fill="${ink}">${escapeXml(
    record.provenanceHash
  )}</text>

  ${inscriptionSvg}

  <line x1="64" y1="494" x2="896" y2="494" stroke="${rule}" stroke-width="1"/>
  <text x="64" y="518" font-family="'IBM Plex Mono', monospace" font-size="11" letter-spacing="2" fill="${subtle}">BUILDABLE PROMPT RECIPE</text>
  ${promptSvg}

  <line x1="64" y1="636" x2="896" y2="636" stroke="${rule}" stroke-width="1"/>
  <text x="64" y="666" font-family="'IBM Plex Mono', monospace" font-size="11" letter-spacing="2" fill="${muted}">MIMI::YOU · TASTE IS INFRASTRUCTURE · ${escapeXml(
    record.mintedAtIso.slice(0, 10)
  )}</text>
  <text x="896" y="666" text-anchor="end" font-family="'IBM Plex Mono', monospace" font-size="11" letter-spacing="2" fill="${accent}">FINGERPRINT ${escapeXml(
    record.shortFingerprint
  )}</text>
</svg>`;
}
