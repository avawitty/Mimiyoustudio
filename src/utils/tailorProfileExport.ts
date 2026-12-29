export interface TailorExportProfileRecord {
  id: string;
  kind: string;
  title: string;
  handleOrOwner?: string;
  codeOrVersion?: string;
  status?: string;
  resonanceScore?: number;
  resonanceTags?: string[];
  paletteHexes?: string[];
  touchpoints?: string[];
  summary?: string;
  updatedAt?: string | number;
  bookmarked?: boolean;
  archived?: boolean;
  customTags?: string[];
  note?: string;
}

export interface TailorExportSummaryStats {
  count: number;
  avgResonance: number | null;
  bookmarkedCount: number;
  archivedCount: number;
  annotatedCount: number;
}

/**
 * Computes aggregate metrics across a set of exported profile cards
 * for PDF archive headers and summary reports.
 */
export function buildProfilesSummaryStats(
  records: ReadonlyArray<TailorExportProfileRecord>
): TailorExportSummaryStats {
  let scoreSum = 0;
  let scoreCount = 0;
  let bookmarkedCount = 0;
  let archivedCount = 0;
  let annotatedCount = 0;

  for (const record of records) {
    if (typeof record.resonanceScore === 'number' && Number.isFinite(record.resonanceScore)) {
      scoreSum += record.resonanceScore;
      scoreCount += 1;
    }
    if (record.bookmarked) bookmarkedCount += 1;
    if (record.archived) archivedCount += 1;
    if (record.note && record.note.trim().length > 0) annotatedCount += 1;
  }

  return {
    count: records.length,
    avgResonance: scoreCount > 0 ? Math.round(scoreSum / scoreCount) : null,
    bookmarkedCount,
    archivedCount,
    annotatedCount,
  };
}

const CSV_HEADERS = [
  'Rank',
  'ID',
  'Type',
  'Title',
  'Creator / Owner',
  'Code / Version',
  'Status',
  'Resonance Score',
  'Resonance Tags',
  'Palette',
  'Touchpoints',
  'Summary',
  'Bookmarked',
  'Archived',
  'Custom Tags',
  'Note',
  'Sort Order',
  'Updated',
] as const;

/**
 * Formats an epoch timestamp or ISO date string into an ISO calendar date when valid.
 */
function formatExportDate(value: string | number | undefined): string {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value <= 0) return '';
    return new Date(value).toISOString();
  }
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : String(value).trim();
}

/**
 * RFC 4180 CSV cell escaping with lightweight formula-injection protection.
 * Preserves `@handle` and `#hex` values verbatim.
 */
export function escapeCsvCell(value: unknown): string {
  if (value === undefined || value === null) return '';
  let str = String(value);
  if (/^[=+\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Escapes pipe characters and newlines for safe Markdown table cells.
 */
function escapeMarkdownCell(value: unknown): string {
  if (value === undefined || value === null) return '—';
  const cleaned = String(value)
    .replace(/\r?\n+/g, ' ')
    .replace(/\|/g, '\\|')
    .trim();
  return cleaned || '—';
}

/**
 * Serializes creator profile records into a formatted RFC 4180 CSV document.
 */
export function formatProfilesAsCsv(
  records: ReadonlyArray<TailorExportProfileRecord>,
  options?: { sortLabel?: string }
): string {
  const sortLabel = options?.sortLabel?.trim() || 'Default Order';
  const headerLine = CSV_HEADERS.map(escapeCsvCell).join(',');
  const rows = records.map((record, index) =>
    [
      index + 1,
      record.id,
      record.kind,
      record.title,
      record.handleOrOwner || '',
      record.codeOrVersion || '',
      record.status || '',
      typeof record.resonanceScore === 'number' && Number.isFinite(record.resonanceScore)
        ? Math.round(record.resonanceScore)
        : '',
      (record.resonanceTags || []).join('; '),
      (record.paletteHexes || []).join(' '),
      (record.touchpoints || []).join('; '),
      record.summary || '',
      record.bookmarked ? 'Yes' : 'No',
      record.archived ? 'Yes' : 'No',
      (record.customTags || []).join('; '),
      record.note || '',
      sortLabel,
      formatExportDate(record.updatedAt),
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [headerLine, ...rows].join('\r\n');
}

/**
 * Serializes creator profile records into a formatted Markdown summary report
 * with an overview comparison table and detailed profile entries.
 */
export function formatProfilesAsMarkdown(
  records: ReadonlyArray<TailorExportProfileRecord>,
  collectionTitle: string,
  exportedAt: Date = new Date(),
  sortLabel?: string
): string {
  const lines: string[] = [
    `# ${collectionTitle} — Profile Summary`,
    '',
    `- **Exported:** ${exportedAt.toISOString()}`,
    `- **Profiles:** ${records.length}`,
    ...(sortLabel ? [`- **Sort Order:** ${sortLabel}`] : []),
    '',
  ];

  if (records.length === 0) {
    lines.push('_No profiles matched the current selection._');
    return lines.join('\n');
  }

  lines.push(
    '## Overview',
    '',
    '| Title | Type | Creator / Owner | Status | Resonance | Tags |',
    '| --- | --- | --- | --- | --- | --- |'
  );

  for (const record of records) {
    const score =
      typeof record.resonanceScore === 'number' && Number.isFinite(record.resonanceScore)
        ? `${Math.round(record.resonanceScore)}%`
        : '—';
    const tags = (record.resonanceTags || []).join(', ');
    lines.push(
      `| ${escapeMarkdownCell(record.title)} | ${escapeMarkdownCell(record.kind)} | ${escapeMarkdownCell(record.handleOrOwner)} | ${escapeMarkdownCell(record.status)} | ${score} | ${escapeMarkdownCell(tags)} |`
    );
  }

  lines.push('', '## Profile Details', '');

  for (const record of records) {
    lines.push(`### ${record.title}`);
    const meta: string[] = [];
    meta.push(`- **Type:** ${record.kind}`);
    if (record.handleOrOwner) meta.push(`- **Creator / Owner:** ${record.handleOrOwner}`);
    if (record.codeOrVersion) meta.push(`- **Code / Version:** ${record.codeOrVersion}`);
    if (record.status) meta.push(`- **Status:** ${record.status}`);
    if (typeof record.resonanceScore === 'number' && Number.isFinite(record.resonanceScore)) {
      meta.push(`- **Resonance Score:** ${Math.round(record.resonanceScore)}%`);
    }
    if (record.resonanceTags && record.resonanceTags.length > 0) {
      meta.push(`- **Resonance Tags:** ${record.resonanceTags.join(', ')}`);
    }
    if (record.paletteHexes && record.paletteHexes.length > 0) {
      meta.push(`- **Palette:** ${record.paletteHexes.map((h) => `\`${h}\``).join(' ')}`);
    }
    if (record.touchpoints && record.touchpoints.length > 0) {
      meta.push(`- **Touchpoints:** ${record.touchpoints.join(', ')}`);
    }
    const formattedDate = formatExportDate(record.updatedAt);
    if (formattedDate) meta.push(`- **Updated:** ${formattedDate}`);
    lines.push(...meta);
    if (record.summary && record.summary.trim()) {
      lines.push('', `> ${record.summary.trim().replace(/\r?\n/g, '\n> ')}`);
    }
    lines.push('');
  }

  return lines.join('\n').trimEnd() + '\n';
}

/**
 * Serializes creator profile records into a structured, versioned JSON archive
 * ready for backup, sharing, or downstream archival ingestion.
 */
export function formatProfilesAsJsonArchive(
  records: ReadonlyArray<TailorExportProfileRecord>,
  collectionTitle: string,
  exportedAt: Date = new Date(),
  sortLabel?: string
): string {
  const payload = {
    schema: 'tailor.profiles.archive.v1' as const,
    collection: collectionTitle,
    exportedAt: exportedAt.toISOString(),
    ...(sortLabel ? { sortOrder: sortLabel } : {}),
    count: records.length,
    profiles: records.map((record, index) => ({
      rank: index + 1,
      id: record.id,
      kind: record.kind,
      title: record.title,
      ...(record.handleOrOwner ? { handleOrOwner: record.handleOrOwner } : {}),
      ...(record.codeOrVersion ? { codeOrVersion: record.codeOrVersion } : {}),
      ...(record.status ? { status: record.status } : {}),
      ...(typeof record.resonanceScore === 'number' && Number.isFinite(record.resonanceScore)
        ? { resonanceScore: Math.round(record.resonanceScore) }
        : {}),
      ...(record.resonanceTags && record.resonanceTags.length > 0
        ? { resonanceTags: record.resonanceTags }
        : {}),
      ...(record.paletteHexes && record.paletteHexes.length > 0
        ? { paletteHexes: record.paletteHexes }
        : {}),
      ...(record.touchpoints && record.touchpoints.length > 0
        ? { touchpoints: record.touchpoints }
        : {}),
      ...(record.summary ? { summary: record.summary } : {}),
      ...(record.bookmarked ? { bookmarked: true } : {}),
      ...(record.archived ? { archived: true } : {}),
      ...(record.customTags && record.customTags.length > 0
        ? { customTags: record.customTags }
        : {}),
      ...(record.note ? { note: record.note } : {}),
      ...(formatExportDate(record.updatedAt)
        ? { updatedAt: formatExportDate(record.updatedAt) }
        : {}),
    })),
  };

  return JSON.stringify(payload, null, 2);
}

/**
 * Parses a `#RGB` or `#RRGGBB` hex string into an `[r, g, b]` tuple for PDF swatches.
 */
export function parseHexToRgb(rawHex: string): [number, number, number] | null {
  const cleaned = rawHex.trim().replace(/^#/, '');
  let full = '';
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    full = cleaned
      .split('')
      .map((c) => c + c)
      .join('');
  } else if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    full = cleaned;
  } else {
    return null;
  }
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

/**
 * Generates a safe kebab-case download filename for CSV, Markdown, JSON, or PDF exports.
 */
export function buildExportFilename(
  collectionSlug: string,
  ext: 'csv' | 'md' | 'json' | 'pdf',
  count: number
): string {
  const safeSlug = collectionSlug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'tailor-profiles';
  const unit = count === 1 ? 'profile' : 'profiles';
  return `${safeSlug}-${count}-${unit}.${ext}`;
}

/**
 * Pure toggle helper for selected card IDs.
 */
export function toggleSelectedCardId(
  selectedIds: ReadonlyArray<string>,
  id: string
): string[] {
  if (!id) return [...selectedIds];
  return selectedIds.includes(id)
    ? selectedIds.filter((item) => item !== id)
    : [...selectedIds, id];
}

/**
 * Triggers a client-side file download for generated CSV or Markdown text.
 */
export function downloadTextFile(
  content: string,
  filename: string,
  mimeType: string
): boolean {
  if (typeof document === 'undefined' || typeof Blob === 'undefined') {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
