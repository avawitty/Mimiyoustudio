import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractGroundedSourcesFromInteraction,
  normalizeMarketResearchBrief,
  MARKET_RESEARCH_MODEL,
} from '../src/server/marketResearchBrief';
import { createUnauthorizedCelestialPlate } from '../src/utils/celestialProvider';
import { buildZineMarkdownExport } from '../src/utils/exportUtils';

test('MARKET_RESEARCH_MODEL targets gemini-helium with Google Search grounding', () => {
  assert.equal(MARKET_RESEARCH_MODEL, 'gemini-helium');
});

test('extractGroundedSourcesFromInteraction extracts deduplicated url_citation sources and search queries', () => {
  const mockInteraction = {
    steps: [
      {
        type: 'google_search_call',
        arguments: { queries: ['Stripe revenue 2026', 'Stripe vs Adyen pricing'] },
      },
      {
        type: 'model_output',
        content: [
          {
            type: 'text',
            text: '{}',
            annotations: [
              {
                type: 'url_citation',
                url: 'https://stripe.com/newsroom/annual-letter',
                title: 'Stripe Annual Letter',
              },
              {
                type: 'url_citation',
                url: 'https://stripe.com/newsroom/annual-letter',
                title: 'Duplicate Link',
              },
              {
                type: 'url_citation',
                url: 'javascript:alert(1)',
                title: 'Unsafe Protocol',
              },
              {
                type: 'url_citation',
                url: 'https://www.reuters.com/technology/stripe-growth',
                title: 'Reuters Coverage',
              },
            ],
          },
        ],
      },
    ],
  };

  const { sources, searchQueries } = extractGroundedSourcesFromInteraction(mockInteraction);
  assert.equal(sources.length, 2);
  assert.equal(sources[0].url, 'https://stripe.com/newsroom/annual-letter');
  assert.equal(sources[0].publisher, 'stripe.com');
  assert.equal(sources[1].url, 'https://www.reuters.com/technology/stripe-growth');
  assert.equal(sources[1].publisher, 'reuters.com');
  assert.deepEqual(searchQueries, ['Stripe revenue 2026', 'Stripe vs Adyen pricing']);
});

test('normalizeMarketResearchBrief binds verified source indices, news links, and comparison rows safely', () => {
  const groundedSources = [
    {
      id: 'src_1',
      title: 'Stripe Annual Letter',
      url: 'https://stripe.com/newsroom/annual-letter',
      publisher: 'stripe.com',
    },
    {
      id: 'src_2',
      title: 'Adyen Investor Update',
      url: 'https://www.adyen.com/investor-relations',
      publisher: 'adyen.com',
    },
  ];

  const plate = normalizeMarketResearchBrief(
    {
      subject: 'Stripe',
      title: 'Stripe: Global Payments Infrastructure Brief',
      sector: 'Fintech & Payments',
      executiveSummary: 'Stripe continues expanding enterprise payment volume and embedded finance.',
      citedFacts: [
        {
          claim: 'Processed over $1.4T in total payment volume.',
          category: 'financials',
          metric: '$1.4T TPV',
          sourceIndices: [1, 99], // out-of-range index stripped
        },
      ],
      recentNews: [
        {
          headline: 'Stripe expands stablecoin settlement rails',
          date: '2026-03',
          publisher: 'Reuters',
          summary: 'Added cross-border settlement options for global merchants.',
          impact: 'Reduces FX settlement friction for international SaaS.',
          sourceIndex: 1,
        },
      ],
      comparisonTable: {
        columns: ['Company', 'Positioning'],
        rows: [
          {
            name: 'Stripe',
            positioning: 'Developer-first global payments & billing platform',
            pricingOrModel: '2.9% + 30c standard, custom enterprise IC++',
            keyStrength: 'API breadth and fastest startup-to-enterprise onboarding',
            keyVulnerability: 'Margin pressure on mega-enterprise interchange tiers',
            recentMove: 'Expanded Billing and stablecoin payout rails',
            isPrimarySubject: true,
          },
          {
            name: 'Adyen',
            positioning: 'Single-platform enterprise omnichannel acquirer',
            pricingOrModel: 'Interchange++ enterprise contracts',
            keyStrength: 'Direct acquiring licenses and POS unify',
            keyVulnerability: 'Higher onboarding threshold for SMBs',
            recentMove: 'Expanded North American retail partnerships',
            isPrimarySubject: false,
          },
        ],
      },
      strategicTakeaways: ['Enterprise convergence intensifies between Stripe and Adyen.'],
    },
    groundedSources,
    { subject: 'Stripe', nowMs: Date.UTC(2026, 3, 10) }
  );

  assert.equal(plate.asOfDate, '2026-04-10');
  assert.equal(plate.citedFacts.length, 1);
  assert.deepEqual(plate.citedFacts[0].sourceIndices, [1]);
  assert.equal(plate.recentNews[0].url, 'https://stripe.com/newsroom/annual-letter');
  assert.equal(plate.comparisonTable.rows.length, 2);
  assert.equal(plate.comparisonTable.rows[0].isPrimarySubject, true);
  assert.equal(plate.includedInPublication, true);
});

test('Markdown export includes Market Research Brief and omits Celestial Calibration when toggled off', () => {
  const disabledCelestial = createUnauthorizedCelestialPlate();
  assert.equal(disabledCelestial.enabled, false);
  assert.equal(disabledCelestial.includedInPublication, false);

  const md = buildZineMarkdownExport({
    id: 'zine_market_export_test',
    userId: 'ghost_tester',
    likes: 0,
    title: 'Payments Architecture',
    tone: 'Editorial',
    timestamp: Date.UTC(2026, 3, 10),
    userHandle: 'tester',
    content: {
      title: 'Payments Architecture',
      tombstone: {
        title: 'Payments Architecture',
        source: 'Studio',
        temporal_range: '2026',
        materials: 'Digital',
        accession_note: 'TEST',
      },
      oracular_mirror: 'Infrastructure hides until it settles.',
      expanded_reflection: 'Global payment rails.',
      pages: [],
      voiceoverScript: '',
      ambientDirection: '',
      celestialCalibration: disabledCelestial,
      marketResearchPlate: {
        subject: 'Stripe',
        title: 'Stripe Market Brief',
        asOfDate: '2026-04-10',
        executiveSummary: 'Enterprise payments landscape summary.',
        citedFacts: [
          { claim: 'High enterprise retention.', category: 'strategy', metric: '98% GRR', sourceIndices: [1] },
        ],
        recentNews: [
          {
            headline: 'Stripe ships new billing API',
            date: '2026-04',
            publisher: 'TechCrunch',
            summary: 'Usage-based metering update.',
            impact: 'Improves AI SaaS monetization.',
            url: 'https://techcrunch.com/example',
          },
        ],
        comparisonTable: {
          columns: ['Company', 'Positioning', 'Pricing & Model', 'Core Strength', 'Key Vulnerability', 'Recent Move'],
          rows: [
            {
              name: 'Stripe',
              positioning: 'API-first payments',
              pricingOrModel: 'Per-transaction',
              keyStrength: 'DX',
              keyVulnerability: 'Enterprise pricing',
              recentMove: 'Billing v3',
              isPrimarySubject: true,
            },
          ],
        },
        strategicTakeaways: ['Focus on usage-based billing lock-in.'],
        sources: [{ id: 'src_1', title: 'TechCrunch', url: 'https://techcrunch.com/example', publisher: 'techcrunch.com' }],
        includedInPublication: true,
      },
    },
  });

  assert.match(md, /## Stripe Market Brief/);
  assert.match(md, /### Competitor Comparison/);
  assert.match(md, /\| Stripe \|/);
  assert.doesNotMatch(md, /## Celestial Calibration/);
});
