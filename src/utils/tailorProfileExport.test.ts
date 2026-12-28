import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildExportFilename,
  escapeCsvCell,
  formatProfilesAsCsv,
  formatProfilesAsMarkdown,
  toggleSelectedCardId,
  type TailorExportProfileRecord,
} from './tailorProfileExport';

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

test('formatProfilesAsCsv produces RFC 4180 header and escaped rows', () => {
  const csv = formatProfilesAsCsv(SAMPLE_RECORDS);
  const lines = csv.split('\r\n');
  assert.equal(
    lines[0],
    'ID,Type,Title,Creator / Owner,Code / Version,Status,Resonance Score,Resonance Tags,Palette,Touchpoints,Summary,Updated'
  );
  assert.equal(csv.includes('"Honed Travertine, ""No. 4"""'), true);
  assert.equal(csv.includes('@avaawittkop'), true);
  assert.equal(csv.includes(',92,'), true);
  assert.equal(csv.includes('Archival; Minimal'), true);
});

test('formatProfilesAsMarkdown builds comparison table and escaped detail sections', () => {
  const md = formatProfilesAsMarkdown(
    SAMPLE_RECORDS,
    'Proof Archive',
    new Date('2026-12-28T11:30:00.000Z')
  );
  assert.equal(md.includes('# Proof Archive — Profile Summary'), true);
  assert.equal(md.includes('- **Profiles:** 1'), true);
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
  assert.deepEqual(toggleSelectedCardId([], 'a'), ['a']);
  assert.deepEqual(toggleSelectedCardId(['a', 'b'], 'a'), ['b']);
});
