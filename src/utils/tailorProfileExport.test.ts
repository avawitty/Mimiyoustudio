import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildExportFilename,
  buildProfilesSummaryStats,
  escapeCsvCell,
  formatProfilesAsCsv,
  formatProfilesAsJsonArchive,
  formatProfilesAsMarkdown,
  parseHexToRgb,
  toggleSelectedCardId,
  type TailorExportProfileRecord,
} from './tailorProfileExport';
import { buildProfilesPdfDocument } from './tailorProfilePdf';
import { getTailorSortModeLabel, getTailorSortModeShortLabel } from './tailorGridOrder';

const SAMPLE_RECORDS: TailorExportProfileRecord[] = [
  {
    id: 'proof-1',
    kind: 'Proof Profile',
    title: 'Honed Travertine, "No. 4"',
    handleOrOwner: '@avaawittkop',
    codeOrVersion: 'P/04',
    status: 'approved',
    resonanceScore: 92.4,
    resonanceTags: ['Archival', 'Minimal'],
    paletteHexes: ['#1C1917', '#109E6C'],
    touchpoints: ['Cotton rag', '35mm silver halide'],
    summary: 'Line one\nLine two | pipe',
    updatedAt: 1735400000000,
  },
];

test('escapeCsvCell handles commas, quotes, newlines, @handles, and formula prefixes', () => {
  assert.equal(escapeCsvCell('simple'), 'simple');
  assert.equal(escapeCsvCell('a, b'), '"a, b"');
  assert.equal(escapeCsvCell('say "hi"'), '"say ""hi"""');
  assert.equal(escapeCsvCell('line1\nline2'), '"line1\nline2"');
  assert.equal(escapeCsvCell('@avaawittkop'), '@avaawittkop');
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell(null), '');
});

test('formatProfilesAsCsv produces RFC 4180 ranked header, quick meta, and sort order', () => {
  const csv = formatProfilesAsCsv(
    [
      {
        ...SAMPLE_RECORDS[0],
        bookmarked: true,
        archived: false,
        customTags: ['Editorial', 'Winter'],
        note: 'Pin for dossier',
      },
    ],
    { sortLabel: 'Resonance Match (High → Low)' }
  );
  const lines = csv.split('\r\n');
  assert.equal(
    lines[0],
    'Rank,ID,Type,Title,Creator / Owner,Code / Version,Status,Resonance Score,Resonance Tags,Palette,Touchpoints,Summary,Bookmarked,Archived,Custom Tags,Note,Sort Order,Updated'
  );
  assert.equal(lines[1].startsWith('1,proof-1,'), true);
  assert.equal(csv.includes('"Honed Travertine, ""No. 4"""'), true);
  assert.equal(csv.includes('@avaawittkop'), true);
  assert.equal(csv.includes(',92,'), true);
  assert.equal(csv.includes('Archival; Minimal'), true);
  assert.equal(csv.includes(',Yes,No,Editorial; Winter,Pin for dossier,Resonance Match (High → Low),'), true);
});

test('buildProfilesSummaryStats and sort mode labels produce accurate archive summaries', () => {
  const stats = buildProfilesSummaryStats([
    { ...SAMPLE_RECORDS[0], resonanceScore: 90, bookmarked: true, note: 'Keep' },
    { ...SAMPLE_RECORDS[0], id: 'proof-2', resonanceScore: 80, archived: true },
  ]);
  assert.deepEqual(stats, {
    count: 2,
    avgResonance: 85,
    bookmarkedCount: 1,
    archivedCount: 1,
    annotatedCount: 1,
  });
  assert.equal(getTailorSortModeLabel('resonance_desc'), 'Resonance Match (High → Low)');
  assert.equal(getTailorSortModeShortLabel('date_desc'), 'Newest');
  assert.equal(getTailorSortModeLabel(undefined), 'Default Order');
});

test('formatProfilesAsMarkdown builds comparison table, sort context, and escaped detail sections', () => {
  const md = formatProfilesAsMarkdown(
    SAMPLE_RECORDS,
    'Proof Archive',
    new Date('2026-12-28T11:30:00.000Z'),
    'Resonance Match (High → Low)'
  );
  assert.equal(md.includes('# Proof Archive — Profile Summary'), true);
  assert.equal(md.includes('- **Profiles:** 1'), true);
  assert.equal(md.includes('- **Sort Order:** Resonance Match (High → Low)'), true);
  assert.equal(md.includes('| Honed Travertine, "No. 4" | Proof Profile | @avaawittkop | approved | 92% | Archival, Minimal |'), true);
  assert.equal(md.includes('### Honed Travertine, "No. 4"'), true);
  assert.equal(md.includes('`#1C1917` `#109E6C`'), true);
  assert.equal(md.includes('> Line one\n> Line two | pipe'), true);

  const empty = formatProfilesAsMarkdown([], 'Empty Set');
  assert.equal(empty.includes('_No profiles matched the current selection._'), true);
});

test('buildExportFilename and toggleSelectedCardId produce deterministic outputs', () => {
  assert.equal(buildExportFilename('Proof Archive!', 'csv', 1), 'proof-archive-1-profile.csv');
  assert.equal(buildExportFilename('Proof Archive!', 'md', 3), 'proof-archive-3-profiles.md');
  assert.equal(buildExportFilename('Proof Archive!', 'json', 2), 'proof-archive-2-profiles.json');
  assert.equal(buildExportFilename('Proof Archive!', 'pdf', 4), 'proof-archive-4-profiles.pdf');
  assert.deepEqual(toggleSelectedCardId([], 'a'), ['a']);
  assert.deepEqual(toggleSelectedCardId(['a', 'b'], 'a'), ['b']);
});

test('formatProfilesAsJsonArchive emits versioned canonical archive with rank, sort order, and quick meta', () => {
  const jsonText = formatProfilesAsJsonArchive(
    [
      {
        ...SAMPLE_RECORDS[0],
        bookmarked: true,
        archived: true,
        customTags: ['Editorial'],
        note: 'Pin for winter monograph',
      },
    ],
    'Proof Archive',
    new Date('2026-12-28T16:00:00.000Z'),
    'Recent Updates (Newest)'
  );
  const parsed = JSON.parse(jsonText);
  assert.equal(parsed.schema, 'tailor.profiles.archive.v1');
  assert.equal(parsed.collection, 'Proof Archive');
  assert.equal(parsed.sortOrder, 'Recent Updates (Newest)');
  assert.equal(parsed.count, 1);
  assert.equal(parsed.profiles[0].rank, 1);
  assert.equal(parsed.profiles[0].resonanceScore, 92);
  assert.equal(parsed.profiles[0].bookmarked, true);
  assert.equal(parsed.profiles[0].archived, true);
  assert.deepEqual(parsed.profiles[0].customTags, ['Editorial']);
  assert.equal(parsed.profiles[0].note, 'Pin for winter monograph');
});

test('parseHexToRgb and buildProfilesPdfDocument render valid PDF archive summary with pagination', () => {
  assert.deepEqual(parseHexToRgb('#109E6C'), [16, 158, 108]);
  assert.deepEqual(parseHexToRgb('#fff'), [255, 255, 255]);
  assert.equal(parseHexToRgb('invalid'), null);

  const many = Array.from({ length: 10 }, (_, idx) => ({
    ...SAMPLE_RECORDS[0],
    id: `proof-${idx + 1}`,
    title: `Profile ${idx + 1} — Travertine Study`,
    note: idx === 0 ? 'Quick archival annotation.' : undefined,
    bookmarked: idx === 0,
    archived: idx === 1,
  }));
  const doc = buildProfilesPdfDocument(
    many,
    'Proof Archive',
    new Date('2026-12-28T16:00:00.000Z'),
    'Resonance Match (High → Low)'
  );
  const output = doc.output();
  assert.equal(output.startsWith('%PDF-'), true);
  assert.equal(doc.getNumberOfPages() >= 2, true);
  assert.equal(output.includes('AVG RESONANCE'), true);
  assert.equal(output.includes('Resonance Match \\(High -> Low\\)'), true);
  assert.equal(output.includes('#01'), true);
});
