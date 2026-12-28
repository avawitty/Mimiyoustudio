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
}

const CSV_HEADERS = [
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
export function formatProfilesAsCsv(records: ReadonlyArray<TailorExportProfileRecord>): string {
  const headerLine = CSV_HEADERS.map(escapeCsvCell).join(',');
  const rows = records.map((record) =>
    [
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
  exportedAt: Date = new Date()
): string {
  const lines: string[] = [
    `# ${collectionTitle} — Profile Summary`,
    '',
    `- **Exported:** ${exportedAt.toISOString()}`,
    `- **Profiles:** ${records.length}`,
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
 * Generates a safe kebab-case download filename for CSV or Markdown exports.
 */
export function buildExportFilename(
  collectionSlug: string,
  ext: 'csv' | 'md',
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
