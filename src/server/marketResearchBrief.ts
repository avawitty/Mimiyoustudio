import { GoogleGenAI } from '@google/genai';
import type {
  MarketResearchBriefPlate,
  MarketResearchCompetitorRow,
  MarketResearchFact,
  MarketResearchNewsItem,
  MarketResearchSource,
} from '../types';

export const MARKET_RESEARCH_MODEL = 'gemini-helium';

const ALLOWED_FACT_CATEGORIES = new Set<MarketResearchFact['category']>([
  'market_size',
  'financials',
  'product',
  'strategy',
  'risk',
  'trend',
]);

const DEFAULT_COMPARISON_COLUMNS = [
  'Company',
  'Positioning',
  'Pricing & Model',
  'Core Strength',
  'Key Vulnerability',
  'Recent Move',
];

const MARKET_RESEARCH_JSON_SCHEMA = {
  type: 'object',
  properties: {
    subject: { type: 'string' },
    title: { type: 'string' },
    sector: { type: 'string' },
    asOfDate: { type: 'string' },
    executiveSummary: { type: 'string' },
    citedFacts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          claim: { type: 'string' },
          category: {
            type: 'string',
            enum: ['market_size', 'financials', 'product', 'strategy', 'risk', 'trend'],
          },
          metric: { type: 'string' },
          sourceIndices: {
            type: 'array',
            items: { type: 'integer' },
          },
        },
        required: ['claim', 'category', 'sourceIndices'],
      },
    },
    recentNews: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          headline: { type: 'string' },
          date: { type: 'string' },
          publisher: { type: 'string' },
          summary: { type: 'string' },
          impact: { type: 'string' },
          url: { type: 'string' },
          sourceIndex: { type: 'integer' },
        },
        required: ['headline', 'summary', 'impact'],
      },
    },
    comparisonTable: {
      type: 'object',
      properties: {
        columns: {
          type: 'array',
          items: { type: 'string' },
        },
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              positioning: { type: 'string' },
              pricingOrModel: { type: 'string' },
              keyStrength: { type: 'string' },
              keyVulnerability: { type: 'string' },
              recentMove: { type: 'string' },
              isPrimarySubject: { type: 'boolean' },
            },
            required: [
              'name',
              'positioning',
              'pricingOrModel',
              'keyStrength',
              'keyVulnerability',
              'recentMove',
            ],
          },
        },
      },
      required: ['columns', 'rows'],
    },
    strategicTakeaways: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: [
    'subject',
    'title',
    'executiveSummary',
    'citedFacts',
    'recentNews',
    'comparisonTable',
    'strategicTakeaways',
  ],
};

function sanitizeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function extractDomainLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return 'web';
  }
}

function cleanText(raw: unknown, maxLen = 600): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

/**
 * Extracts verified `url_citation` links and executed search queries from a
 * Gemini Interactions API (`ai.interactions.create`) response.
 */
export function extractGroundedSourcesFromInteraction(interaction: any): {
  sources: MarketResearchSource[];
  searchQueries: string[];
} {
  const byUrl = new Map<string, MarketResearchSource>();
  const querySet = new Set<string>();

  const registerSource = (rawUrl: unknown, rawTitle?: unknown) => {
    const safeUrl = sanitizeHttpUrl(rawUrl);
    if (!safeUrl || byUrl.has(safeUrl)) return;
    const publisher = extractDomainLabel(safeUrl);
    const title = cleanText(rawTitle, 180) || publisher;
    byUrl.set(safeUrl, {
      id: `src_${byUrl.size + 1}`,
      title,
      url: safeUrl,
      publisher,
    });
  };

  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    if (step.type === 'google_search_call' && Array.isArray(step.arguments?.queries)) {
      for (const q of step.arguments.queries) {
        const cleaned = cleanText(q, 140);
        if (cleaned) querySet.add(cleaned);
      }
    }
    if (step.type === 'google_search_result' && Array.isArray(step.result)) {
      for (const item of step.result) {
        registerSource(item?.url, item?.title);
      }
    }
    if (step.type === 'model_output' && Array.isArray(step.content)) {
      for (const block of step.content) {
        if (block?.type === 'text' && Array.isArray(block.annotations)) {
          for (const ann of block.annotations) {
            if (ann?.type === 'url_citation' && ann?.url) {
              registerSource(ann.url, ann.title);
            }
          }
        }
      }
    }
  }

  return {
    sources: Array.from(byUrl.values()),
    searchQueries: Array.from(querySet),
  };
}

function parseJsonLoose(rawText: string): Record<string, any> | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1] : trimmed).trim();
  try {
    const parsed = JSON.parse(candidate);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        const sliced = JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
        return sliced && typeof sliced === 'object' ? sliced : null;
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * Normalizes model JSON output and merges verified Google Search `url_citation` sources
 * into a clean, publication-ready `MarketResearchBriefPlate`.
 */
export function normalizeMarketResearchBrief(
  rawPayload: Record<string, any> | null,
  groundedSources: MarketResearchSource[],
  opts: {
    subject: string;
    searchQueries?: string[];
    modelUsed?: string;
    nowMs?: number;
  }
): MarketResearchBriefPlate {
  const nowMs = opts.nowMs ?? Date.now();
  const isoDate = new Date(nowMs).toISOString().slice(0, 10);
  const subject = cleanText(rawPayload?.subject || opts.subject, 160) || opts.subject;

  // Build deduplicated source pool anchored by verified Google Search url_citations
  const sourcesByUrl = new Map<string, MarketResearchSource>();
  for (const src of groundedSources) {
    const safeUrl = sanitizeHttpUrl(src.url);
    if (!safeUrl || sourcesByUrl.has(safeUrl)) continue;
    sourcesByUrl.set(safeUrl, {
      id: `src_${sourcesByUrl.size + 1}`,
      title: cleanText(src.title, 180) || extractDomainLabel(safeUrl),
      url: safeUrl,
      publisher: cleanText(src.publisher, 90) || extractDomainLabel(safeUrl),
      publishedDate: cleanText(src.publishedDate, 40) || undefined,
    });
  }

  // Also capture valid URLs attached to news items if not already in the pool
  const rawNews: any[] = Array.isArray(rawPayload?.recentNews) ? rawPayload.recentNews : [];
  for (const item of rawNews) {
    const safeUrl = sanitizeHttpUrl(item?.url);
    if (safeUrl && !sourcesByUrl.has(safeUrl)) {
      sourcesByUrl.set(safeUrl, {
        id: `src_${sourcesByUrl.size + 1}`,
        title: cleanText(item?.headline, 180) || extractDomainLabel(safeUrl),
        url: safeUrl,
        publisher: cleanText(item?.publisher, 90) || extractDomainLabel(safeUrl),
        publishedDate: cleanText(item?.date, 40) || undefined,
      });
    }
  }

  const sources = Array.from(sourcesByUrl.values());
  const sourceCount = sources.length;

  const rawFacts: any[] = Array.isArray(rawPayload?.citedFacts) ? rawPayload.citedFacts : [];
  const citedFacts: MarketResearchFact[] = rawFacts
    .map((fact, idx): MarketResearchFact | null => {
      const claim = cleanText(fact?.claim, 360);
      if (!claim) return null;
      const rawCat = String(fact?.category || 'trend').toLowerCase() as MarketResearchFact['category'];
      const category = ALLOWED_FACT_CATEGORIES.has(rawCat) ? rawCat : 'trend';
      const metric = cleanText(fact?.metric, 80) || undefined;
      const rawIndices = Array.isArray(fact?.sourceIndices) ? fact.sourceIndices : [];
      const validIndices = Array.from(
        new Set(
          rawIndices
            .map((n: unknown) => Math.floor(Number(n)))
            .filter((n: number) => Number.isFinite(n) && n >= 1 && n <= sourceCount)
        )
      ) as number[];
      if (validIndices.length === 0 && sourceCount > 0) {
        validIndices.push((idx % sourceCount) + 1);
      }
      return {
        claim,
        category,
        metric,
        sourceIndices: validIndices,
      };
    })
    .filter((f): f is MarketResearchFact => Boolean(f))
    .slice(0, 8);

  const recentNews: MarketResearchNewsItem[] = rawNews
    .map((item, idx): MarketResearchNewsItem | null => {
      const headline = cleanText(item?.headline, 200);
      const summary = cleanText(item?.summary, 320);
      if (!headline || !summary) return null;
      const impact = cleanText(item?.impact, 220) || 'Shifts near-term category positioning.';
      const safeUrl = sanitizeHttpUrl(item?.url) || undefined;
      let sourceIndex: number | undefined;
      if (safeUrl) {
        const matchedIdx = sources.findIndex((s) => s.url === safeUrl);
        if (matchedIdx >= 0) sourceIndex = matchedIdx + 1;
      } else if (
        typeof item?.sourceIndex === 'number' &&
        item.sourceIndex >= 1 &&
        item.sourceIndex <= sourceCount
      ) {
        sourceIndex = Math.floor(item.sourceIndex);
      } else if (sourceCount > 0) {
        sourceIndex = (idx % sourceCount) + 1;
      }
      const matchedSource = sourceIndex ? sources[sourceIndex - 1] : undefined;
      return {
        headline,
        date: cleanText(item?.date, 40) || undefined,
        publisher: cleanText(item?.publisher, 90) || matchedSource?.publisher,
        summary,
        impact,
        url: safeUrl || matchedSource?.url,
        sourceIndex,
      };
    })
    .filter((n): n is MarketResearchNewsItem => Boolean(n))
    .slice(0, 5);

  const rawRows: any[] = Array.isArray(rawPayload?.comparisonTable?.rows)
    ? rawPayload.comparisonTable.rows
    : [];
  const rows: MarketResearchCompetitorRow[] = rawRows
    .map((row): MarketResearchCompetitorRow | null => {
      const name = cleanText(row?.name, 100);
      if (!name) return null;
      return {
        name,
        positioning: cleanText(row?.positioning, 180) || '—',
        pricingOrModel: cleanText(row?.pricingOrModel, 140) || '—',
        keyStrength: cleanText(row?.keyStrength, 180) || '—',
        keyVulnerability: cleanText(row?.keyVulnerability, 180) || '—',
        recentMove: cleanText(row?.recentMove, 180) || '—',
        isPrimarySubject: Boolean(row?.isPrimarySubject),
      };
    })
    .filter((r): r is MarketResearchCompetitorRow => Boolean(r))
    .slice(0, 6);

  const rawTakeaways: any[] = Array.isArray(rawPayload?.strategicTakeaways)
    ? rawPayload.strategicTakeaways
    : [];
  const strategicTakeaways = rawTakeaways
    .map((t) => cleanText(t, 280))
    .filter(Boolean)
    .slice(0, 5);

  return {
    id: `mkt_${nowMs}`,
    subject,
    title: cleanText(rawPayload?.title, 160) || `${subject}: Market & Competitor Brief`,
    sector: cleanText(rawPayload?.sector, 90) || undefined,
    asOfDate: cleanText(rawPayload?.asOfDate, 32) || isoDate,
    executiveSummary:
      cleanText(rawPayload?.executiveSummary, 900) ||
      `Live search-grounded competitive landscape and current developments for ${subject}.`,
    citedFacts,
    recentNews,
    comparisonTable: {
      columns: DEFAULT_COMPARISON_COLUMNS,
      rows,
    },
    strategicTakeaways,
    sources,
    searchQueries: opts.searchQueries && opts.searchQueries.length > 0 ? opts.searchQueries : undefined,
    modelUsed: opts.modelUsed || MARKET_RESEARCH_MODEL,
    includedInPublication: true,
    generatedAtMs: nowMs,
  };
}

export async function generateMarketResearchBrief(params: {
  subject: string;
  context?: string;
  tone?: string;
  apiKey?: string;
}): Promise<MarketResearchBriefPlate> {
  const cleanSubject = cleanText(params.subject, 240);
  if (!cleanSubject) {
    throw new Error('Provide a company, brand, or market topic for the research brief.');
  }
  const apiKey =
    (params.apiKey && params.apiKey.trim()) ||
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.API_KEY?.trim() ||
    '';
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured for live Google Search grounding.');
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const todayIso = new Date().toISOString().slice(0, 10);
  const contextLine = cleanText(params.context, 420);
  const systemInstruction = `You are a senior equity, market, and cultural industry research analyst writing an institutional broadsheet brief.
Today's date is ${todayIso}.
Use Google Search to verify live, up-to-date facts, recent announcements, market figures, pricing/business models, and top 3–5 direct competitors for the requested company or topic.
Rules:
- Every citedFact must contain concrete, verified figures, dates, or specific product/strategy milestones—never generic filler.
- recentNews must list 3–5 genuinely recent developments with real dates/months and publisher names.
- comparisonTable.rows must include the primary subject (isPrimarySubject: true) plus 3–4 direct competitors with crisp, scannable cells (under 18 words per cell) covering positioning, pricingOrModel, keyStrength, keyVulnerability, and recentMove.
- strategicTakeaways must be 3–4 sharp, decision-useful analytical observations.
- Never fabricate URLs; only include real URLs returned by search results, or omit the url field so verified search citations are bound automatically.
- Return ONLY a valid JSON object matching the requested fields.`;

  const userPrompt = [
    `Compile a live market and competitor research brief on: "${cleanSubject}".`,
    contextLine ? `Editorial framing / zine context: ${contextLine}` : '',
    `Required JSON shape: { subject, title, sector, asOfDate ("${todayIso}"), executiveSummary, citedFacts: [{ claim, category ("market_size"|"financials"|"product"|"strategy"|"risk"|"trend"), metric, sourceIndices: [1] }], recentNews: [{ headline, date, publisher, summary, impact, url? }], comparisonTable: { columns: ["Company","Positioning","Pricing & Model","Core Strength","Key Vulnerability","Recent Move"], rows: [{ name, positioning, pricingOrModel, keyStrength, keyVulnerability, recentMove, isPrimarySubject }] }, strategicTakeaways: [string] }.`,
  ]
    .filter(Boolean)
    .join('\n\n');

  let interaction: any;
  try {
    interaction = await ai.interactions.create({
      model: MARKET_RESEARCH_MODEL,
      input: userPrompt,
      system_instruction: systemInstruction,
      tools: [{ type: 'google_search' }],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: MARKET_RESEARCH_JSON_SCHEMA,
      },
      store: false,
    } as any);
  } catch (structuredErr: any) {
    // Some tool+schema combinations reject strict response_format; retry with google_search + JSON instruction
    const msg = String(structuredErr?.message || '');
    if (/400|INVALID_ARGUMENT|response_format|schema/i.test(msg)) {
      interaction = await ai.interactions.create({
        model: MARKET_RESEARCH_MODEL,
        input: `${userPrompt}\n\nRespond ONLY with raw JSON (no markdown fences, no commentary).`,
        system_instruction: systemInstruction,
        tools: [{ type: 'google_search' }],
        store: false,
      } as any);
    } else {
      throw structuredErr;
    }
  }

  const rawText = typeof interaction?.output_text === 'string' ? interaction.output_text : '';
  const parsed = parseJsonLoose(rawText);
  const { sources, searchQueries } = extractGroundedSourcesFromInteraction(interaction);

  if (!parsed && !rawText.trim()) {
    throw new Error('Market research brief returned an empty response from Google Search grounding.');
  }

  const plate = normalizeMarketResearchBrief(parsed, sources, {
    subject: cleanSubject,
    searchQueries,
    modelUsed: MARKET_RESEARCH_MODEL,
  });

  if (!parsed && rawText.trim()) {
    plate.executiveSummary = cleanText(rawText, 900);
  }

  return plate;
}
