import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_ZINE_TITLE_BAR_LAYOUT,
  ZINE_TITLE_BAR_LAYOUT_OPTIONS,
  normalizeZineTitleBarLayout,
} from '../src/utils/zineTitleBarLayout';

test('zineTitleBarLayout normalizes compact, stacked, and expanded modes cleanly', () => {
  assert.equal(DEFAULT_ZINE_TITLE_BAR_LAYOUT, 'stacked');
  assert.deepEqual(
    ZINE_TITLE_BAR_LAYOUT_OPTIONS.map((o) => o.id),
    ['compact', 'stacked', 'expanded']
  );

  assert.equal(normalizeZineTitleBarLayout('compact'), 'compact');
  assert.equal(normalizeZineTitleBarLayout('STACKED'), 'stacked');
  assert.equal(normalizeZineTitleBarLayout('Expanded'), 'expanded');
  assert.equal(normalizeZineTitleBarLayout('invalid'), 'stacked');
  assert.equal(normalizeZineTitleBarLayout(undefined), 'stacked');
});

test('ZineTitleBarLayoutSwitcher exposes accessible segmented buttons and mounts in both .zine-title-bar headers', () => {
  const switcherSrc = fs.readFileSync(
    path.resolve('src/components/ZineTitleBarLayoutSwitcher.tsx'),
    'utf8'
  );
  assert.match(switcherSrc, /data-testid="zine-title-bar-layout-switcher"/);
  assert.match(switcherSrc, /role="group"/);
  assert.match(switcherSrc, /aria-pressed=\{isActive\}/);
  assert.match(switcherSrc, /zine-title-bar-layout-\$\{option\.id\}/);
  assert.match(switcherSrc, /<span>\{option\.label\}<\/span>/);
  assert.doesNotMatch(switcherSrc, /hidden lg:inline/);

  const readerSrc = fs.readFileSync(
    path.resolve('src/components/PublishedZineReader.tsx'),
    'utf8'
  );
  assert.match(readerSrc, /data-title-bar-layout=\{titleBarLayout\}/);
  assert.match(readerSrc, /<ZineTitleBarLayoutSwitcher/);
  assert.match(readerSrc, /data-testid="reader-title-bar-typography-row"/);
  assert.match(readerSrc, /data-testid="reader-title-bar-compact-controls"/);
  assert.match(readerSrc, /data-testid="title-bar-zone-typeface"/);
  assert.match(readerSrc, /data-testid="title-bar-zone-rhythm"/);
  assert.match(readerSrc, /data-testid="title-bar-zone-surface"/);

  const studioSrc = fs.readFileSync(
    path.resolve('src/components/AnalysisDisplay.tsx'),
    'utf8'
  );
  assert.match(studioSrc, /data-title-bar-layout=\{titleBarLayout\}/);
  assert.match(studioSrc, /<ZineTitleBarLayoutSwitcher/);
  assert.match(studioSrc, /data-testid="studio-title-bar-typography-row"/);
  assert.match(studioSrc, /data-testid="studio-title-bar-compact-controls"/);
  assert.match(studioSrc, /data-testid="title-bar-zone-typeface"/);
  assert.match(studioSrc, /data-testid="title-bar-zone-rhythm"/);
  assert.match(studioSrc, /data-testid="title-bar-zone-surface"/);
});
