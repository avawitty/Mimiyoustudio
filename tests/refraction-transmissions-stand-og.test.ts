import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  TRANSMISSION_CHANNELS,
  DEFAULT_TRANSMISSION_PREFERENCES,
  normalizeTransmissionPreferences,
} from '../src/utils/transmissionPreferences';
import { mergeStandEditionLists } from '../src/services/standService';
import {
  injectStandMetaIntoHtml,
  invalidateStandCacheForCurator,
} from '../src/server/standRoutes';
import { DEFAULT_STAND_THEME, type PublicStandSnapshot } from '../src/utils/standConfig';

test('UserProfileView renders Refraction Bias directly above Harmonic Equalizer with all required options', () => {
  const profileSource = fs.readFileSync(
    path.join(process.cwd(), 'src/components/UserProfileView.tsx'),
    'utf8'
  );

  const refractionIdx = profileSource.indexOf('data-testid="profile-refraction-bias-section"');
  const equalizerIdx = profileSource.indexOf('Harmonic Equalizer &amp; Editorial Tone');
  assert.ok(refractionIdx > 0, 'Refraction Bias section must exist in UserProfileView');
  assert.ok(equalizerIdx > refractionIdx, 'Refraction Bias must appear above Harmonic Equalizer');

  // Processing Mode: Movie / List / Fever Dream
  assert.ok(profileSource.includes("id: 'movie'"));
  assert.ok(profileSource.includes("id: 'list'"));
  assert.ok(profileSource.includes("id: 'fever-dream'"));

  // Curatorial Archetype: White Swan / Ghost / The Corps
  assert.ok(profileSource.includes("id: 'white-swan'"));
  assert.ok(profileSource.includes("id: 'ghost'"));
  assert.ok(profileSource.includes("id: 'the-corps'"));

  // Current Season: Rotting / Blooming / Frozen / Burning
  assert.ok(profileSource.includes("id: 'rotting'"));
  assert.ok(profileSource.includes("id: 'blooming'"));
  assert.ok(profileSource.includes("id: 'frozen'"));
  assert.ok(profileSource.includes("id: 'burning'"));

  // Calibration wizard button removed from Account Passport
  assert.equal(profileSource.includes('Launch Calibration Wizard'), false);
  // Transmissions panel mounted
  assert.ok(profileSource.includes('<TransmissionsPreferencesPanel'));
});

test('Transmissions channel catalog matches exact copy and normalizes preferences safely', () => {
  assert.deepEqual(
    TRANSMISSION_CHANNELS.map((c) => ({ label: c.label, description: c.description })),
    [
      { label: 'Daily Transmission', description: 'Your personalized creative dispatch.' },
      { label: 'Marginalia', description: 'Observations from Asterism.' },
      { label: 'Memos', description: 'Activity, reminders and production updates.' },
      { label: 'Missives', description: 'Editorial correspondence delivered by email.' },
      { label: 'Meows', description: 'Occasional audible notifications.' },
      { label: 'Purrs', description: 'Haptic feedback.' },
      { label: 'Do Not Disturb', description: 'Let Mimi sleep.' },
    ]
  );

  const normalized = normalizeTransmissionPreferences({ purrs: false, doNotDisturb: true });
  assert.equal(normalized.purrs, false);
  assert.equal(normalized.doNotDisturb, true);
  assert.equal(normalized.dailyTransmission, DEFAULT_TRANSMISSION_PREFERENCES.dailyTransmission);

  const panelSource = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TransmissionsPreferencesPanel.tsx'),
    'utf8'
  );
  assert.ok(panelSource.includes('TRANSMISSIONS'));
  assert.ok(panelSource.includes('Manage your correspondence with Mimi.'));
});

test('Public Stand edition merging deduplicates slugs, fills missing covers, and orders newest first', () => {
  const merged = mergeStandEditionLists(
    [
      {
        id: 'z1',
        slug: 'issue-alpha',
        title: 'Issue Alpha',
        subtitle: '',
        issueNumber: 'NO. 01',
        publishedAt: '2026-12-10T00:00:00.000Z',
        coverImageUrl: '',
        plateCount: 6,
        specimenPlateUrls: [],
        tags: [],
        editorsNote: '',
        visibility: 'public',
      },
    ],
    [
      {
        id: 'z1',
        slug: 'issue-alpha',
        title: 'Issue Alpha',
        subtitle: '',
        issueNumber: 'NO. 02',
        publishedAt: '2026-12-10T00:00:00.000Z',
        coverImageUrl: 'https://cdn.example.com/alpha.png',
        plateCount: 6,
        specimenPlateUrls: ['https://cdn.example.com/alpha.png'],
        tags: [],
        editorsNote: '',
        visibility: 'public',
      },
      {
        id: 'z2',
        slug: 'issue-beta',
        title: 'Issue Beta',
        subtitle: '',
        issueNumber: 'NO. 01',
        publishedAt: '2026-12-18T00:00:00.000Z',
        coverImageUrl: 'https://cdn.example.com/beta.png',
        plateCount: 8,
        specimenPlateUrls: ['https://cdn.example.com/beta.png'],
        tags: [],
        editorsNote: '',
        visibility: 'public',
      },
    ]
  );

  assert.equal(merged.length, 2);
  assert.equal(merged[0].slug, 'issue-beta');
  assert.equal(merged[0].issueNumber, 'NO. 01');
  assert.equal(merged[1].slug, 'issue-alpha');
  assert.equal(merged[1].coverImageUrl, 'https://cdn.example.com/alpha.png');
  assert.equal(invalidateStandCacheForCurator({ handle: 'nonexistent_handle_xyz' }), 0);
});

test('Open Graph & iMessage unfurling configuration allows OG endpoints, routes /@handle on Vercel, and emits complete OG meta tags', () => {
  const publicRobots = fs.readFileSync(path.join(process.cwd(), 'public/robots.txt'), 'utf8');
  assert.ok(publicRobots.includes('Allow: /api/publications/'));
  assert.ok(publicRobots.includes('Allow: /api/stand/'));
  assert.ok(
    publicRobots.indexOf('Allow: /api/publications/') < publicRobots.indexOf('Disallow: /api/'),
    'Allow rules must appear before Disallow: /api/'
  );

  const vercelJson = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), 'vercel.json'), 'utf8')
  ) as { routes: Array<{ src: string; dest: string }> };
  assert.ok(
    vercelJson.routes.some((r) => r.src === '/@(.*)' && r.dest === '/api/server'),
    'vercel.json must route /@handle to /api/server for SSR Open Graph'
  );
  assert.ok(
    vercelJson.routes.some((r) => r.src === '/z/(.*)' && r.dest === '/api/server'),
    'vercel.json must route /z/:slug to /api/server'
  );

  const sampleStand: PublicStandSnapshot = {
    ownerId: 'uid_mimigawd',
    handle: 'mimigawd',
    issnSerial: 'ISSN // @MIMIGAWD',
    publicationTitle: 'Mimigawd Editions',
    curatorStatement: 'Archival zines and plates.',
    outboundLinks: [],
    layoutMode: 'broadsheet',
    resolvedTheme: { ...DEFAULT_STAND_THEME },
    customDomain: null,
    ogConfig: {
      mode: 'brand_likeness',
      customTitle: '',
      customDescription: '',
      customImageUrl: '',
    },
    updatedAt: '2026-12-18T12:00:00.000Z',
  };

  const injectedHtml = injectStandMetaIntoHtml({
    html: '<!doctype html><html><head><title>Default</title></head><body></body></html>',
    stand: sampleStand,
    editions: [],
    canonicalUrl: 'https://www.mimi.you/@mimigawd',
    rssXmlUrl: 'https://www.mimi.you/@mimigawd/feed.xml',
    ogImageUrl: 'https://www.mimi.you/api/stand/mimigawd/og-image?v=2026-12-18T12:00',
    resolvedBy: 'handle',
  });

  assert.ok(injectedHtml.includes('property="og:image"'));
  assert.ok(injectedHtml.includes('property="og:image:secure_url"'));
  assert.ok(injectedHtml.includes('property="og:image:type" content="image/png"'));
  assert.ok(injectedHtml.includes('property="og:image:width" content="1200"'));
  assert.ok(injectedHtml.includes('property="og:image:height" content="630"'));
  assert.ok(injectedHtml.includes('property="og:image:alt"'));
  assert.ok(injectedHtml.includes('name="twitter:image:alt"'));
});
