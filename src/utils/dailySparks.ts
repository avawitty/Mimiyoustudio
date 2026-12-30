export type StudioSparkCategory = 'culture' | 'market_brief' | 'inquiry' | 'craft';

export interface StudioSparkSource {
  title?: string;
  url: string;
}

export interface StudioSparkItem {
  id: string;
  label: string;
  prompt: string;
  marketBrief?: boolean;
  focus?: string;
  category?: StudioSparkCategory;
  dateKey?: string;
  source?: 'live' | 'curated';
}

export interface DailySparksCachePayload {
  dateKey: string;
  sparks: StudioSparkItem[];
  sources: StudioSparkSource[];
  generatedAt: number;
}

export const DAILY_SPARKS_STORAGE_KEY = 'mimi_daily_sparks_v1';

const DAILY_SPARK_POOL: Record<StudioSparkCategory, StudioSparkItem[]> = {
  culture: [
    {
      id: 'culture-quiet-rooms',
      label: 'Architecture of quiet rooms',
      prompt: 'An editorial reflection on quiet architectural rooms, dappled afternoon light, lime plaster walls, and slow hospitality.',
      category: 'culture',
      source: 'curated',
    },
    {
      id: 'culture-third-places',
      label: 'New neighborhood third places',
      prompt: 'A short essay on how listening bars, tiny bookshops, and courtyard bakeries are replacing loud nightlife as modern salons.',
      category: 'culture',
      source: 'curated',
    },
    {
      id: 'culture-courtyard-heat',
      label: 'Cooling cities with shade',
      prompt: 'A cultural dispatch on vernacular courtyard architecture, terracotta screens, and how designers are rethinking urban shade.',
      category: 'culture',
      source: 'curated',
    },
    {
      id: 'culture-museum-gifts',
      label: 'Art museum shop curation',
      prompt: 'An observant note on what the best museum shops understand about tactile souvenirs, paper goods, and everyday sculpture.',
      category: 'culture',
      source: 'curated',
    },
    {
      id: 'culture-hotel-lobbies',
      label: 'The lobby as reading room',
      prompt: 'A visual essay exploring why independent hotels are trading spectacle lobbies for timber libraries, lamp light, and vinyl shelves.',
      category: 'culture',
      source: 'curated',
    },
    {
      id: 'culture-night-markets',
      label: 'After-hours civic rituals',
      prompt: 'A study of late-night food stalls, steam-fogged windows, and the unhurried camaraderie of cities after ten o’clock.',
      category: 'culture',
      source: 'curated',
    },
    {
      id: 'culture-print-revival',
      label: 'Small press reading culture',
      prompt: 'Notes from the resurgence of risograph journals, neighborhood reading clubs, and collectible indie magazines held in both hands.',
      category: 'culture',
      source: 'curated',
    },
    {
      id: 'culture-coastal-concrete',
      label: 'Weathered concrete by the sea',
      prompt: 'An aesthetic brief on brutalist coastal pavilions softened by salt air, lichen, wild grass, and overcast horizon light.',
      category: 'culture',
      source: 'curated',
    },
  ],
  market_brief: [
    {
      id: 'market-rimowa-away',
      label: 'Market brief: Rimowa vs Away',
      prompt: 'Executive market intelligence brief comparing Rimowa and Away across brand equity, pricing tiers, material durability, and retail expansion.',
      marketBrief: true,
      focus: 'Rimowa vs Away',
      category: 'market_brief',
      source: 'curated',
    },
    {
      id: 'market-aesop-le-labo',
      label: 'Market brief: Aesop vs Le Labo',
      prompt: 'Executive market intelligence brief comparing Aesop and Le Labo on store theater, scent storytelling, global parent strategy, and gifting loyalty.',
      marketBrief: true,
      focus: 'Aesop vs Le Labo',
      category: 'market_brief',
      source: 'curated',
    },
    {
      id: 'market-salomon-on',
      label: 'Market brief: Salomon vs On',
      prompt: 'Executive market intelligence brief comparing Salomon and On across technical credibility, fashion crossover momentum, and DTC distribution.',
      marketBrief: true,
      focus: 'Salomon vs On',
      category: 'market_brief',
      source: 'curated',
    },
    {
      id: 'market-substacks-newsletters',
      label: 'Market brief: Substack vs Beehiiv',
      prompt: 'Executive market intelligence brief comparing Substack and Beehiiv on creator monetization, discovery networks, and independent media economics.',
      marketBrief: true,
      focus: 'Substack vs Beehiiv',
      category: 'market_brief',
      source: 'curated',
    },
    {
      id: 'market-leica-fujifilm',
      label: 'Market brief: Leica vs Fujifilm',
      prompt: 'Executive market intelligence brief comparing Leica and Fujifilm on compact camera scarcity, tactile design heritage, and aspirational pricing.',
      marketBrief: true,
      focus: 'Leica vs Fujifilm',
      category: 'market_brief',
      source: 'curated',
    },
    {
      id: 'market-erewhon-traderjoes',
      label: 'Market brief: Erewhon vs Trader Joe’s',
      prompt: 'Executive market intelligence brief comparing Erewhon and Trader Joe’s on private-label theater, cultural status, and grocery margin models.',
      marketBrief: true,
      focus: 'Erewhon vs Trader Joe’s',
      category: 'market_brief',
      source: 'curated',
    },
    {
      id: 'market-muji-hay',
      label: 'Market brief: Muji vs HAY',
      prompt: 'Executive market intelligence brief comparing Muji and HAY on domestic minimalism, color discipline, collaboration cadence, and global store footprint.',
      marketBrief: true,
      focus: 'Muji vs HAY',
      category: 'market_brief',
      source: 'curated',
    },
    {
      id: 'market-notion-obsidian',
      label: 'Market brief: Notion vs Obsidian',
      prompt: 'Executive market intelligence brief comparing Notion and Obsidian on local-first ownership, team collaboration lock-in, and creative workflow trust.',
      marketBrief: true,
      focus: 'Notion vs Obsidian',
      category: 'market_brief',
      source: 'curated',
    },
  ],
  inquiry: [
    {
      id: 'inquiry-avoiding-question',
      label: 'A question I keep avoiding',
      prompt: 'A candid journal entry about the decision I keep postponing, what comfort it protects, and what becomes clearer once I name it.',
      category: 'inquiry',
      source: 'curated',
    },
    {
      id: 'inquiry-unhurried-ambition',
      label: 'Ambition without urgency',
      prompt: 'A reflective note on pursuing meaningful creative work over a decade rather than rushing every idea through this week’s deadline.',
      category: 'inquiry',
      source: 'curated',
    },
    {
      id: 'inquiry-things-outgrown',
      label: 'Tastes I quietly outgrew',
      prompt: 'An honest inventory of routines, aesthetic habits, and opinions that once felt central to my identity but no longer fit.',
      category: 'inquiry',
      source: 'curated',
    },
    {
      id: 'inquiry-good-attention',
      label: 'Where my attention actually went',
      prompt: 'A weekly audit of the three moments that genuinely restored my focus and the habits that silently drained it.',
      category: 'inquiry',
      source: 'curated',
    },
    {
      id: 'inquiry-borrowed-goals',
      label: 'Borrowed vs chosen goals',
      prompt: 'A quiet essay separating the milestones I genuinely want from the ones I inherited by watching peers online.',
      category: 'inquiry',
      source: 'curated',
    },
    {
      id: 'inquiry-first-draft-permission',
      label: 'Permission for rough drafts',
      prompt: 'Notes on finishing imperfect prototypes early, lowering the ceremony around starting, and trusting revision to find the voice.',
      category: 'inquiry',
      source: 'curated',
    },
    {
      id: 'inquiry-conversation-remembered',
      label: 'A sentence that stayed with me',
      prompt: 'A reflection built around one offhand remark from a friend or stranger that shifted how I think about timing and grace.',
      category: 'inquiry',
      source: 'curated',
    },
    {
      id: 'inquiry-what-stays-offline',
      label: 'Life worth keeping offline',
      prompt: 'A short personal manifesto on the dinners, walks, notebooks, and small rituals that improve simply by never being posted.',
      category: 'inquiry',
      source: 'curated',
    },
  ],
  craft: [
    {
      id: 'craft-digital-minimalism',
      label: 'Digital minimalism today',
      prompt: 'An editorial feature on intentional tools, calm interfaces, physical notebooks, and reclaiming unhurried focus in an always-on era.',
      category: 'craft',
      source: 'curated',
    },
    {
      id: 'craft-paper-grain',
      label: 'Why uncoated paper lasts',
      prompt: 'A tactile study of cotton rag stock, ink absorption, Swiss margins, and why physical printed matter still commands slow attention.',
      category: 'craft',
      source: 'curated',
    },
    {
      id: 'craft-ceramic-mornings',
      label: 'Everyday tableware rituals',
      prompt: 'A photographic note on stoneware mugs, wooden spoons, linen napkins, and the quiet pleasure of objects that patina with use.',
      category: 'craft',
      source: 'curated',
    },
    {
      id: 'craft-analog-audio',
      label: 'Knobs, dials, and tactile tech',
      prompt: 'A design critique on why brushed aluminum dials, mechanical shutters, and dedicated buttons feel calmer than glass touchscreens.',
      category: 'craft',
      source: 'curated',
    },
    {
      id: 'craft-kitchen-lighting',
      label: 'Warm pools of evening light',
      prompt: 'An interiors note on paper lanterns, pleated shades, dimmers, and how swapping overhead glare for low lamps transforms a room.',
      category: 'craft',
      source: 'curated',
    },
    {
      id: 'craft-field-recordings',
      label: 'The sound of a good room',
      prompt: 'A sensory essay on acoustics, heavy curtains, clinking espresso cups, and how sound design shapes whether we linger.',
      category: 'craft',
      source: 'curated',
    },
    {
      id: 'craft-repair-culture',
      label: 'Things worth repairing well',
      prompt: 'A short profile of shoemakers, watchmakers, and knitwear menders preserving longevity over disposable seasonal turnover.',
      category: 'craft',
      source: 'curated',
    },
    {
      id: 'craft-type-in-wild',
      label: 'Hand-painted neighborhood signs',
      prompt: 'A visual archive of faded storefront lettering, enamel house numbers, and vernacular typography discovered on slow walks.',
      category: 'craft',
      source: 'curated',
    },
  ],
};

const CATEGORY_ORDER: StudioSparkCategory[] = ['culture', 'market_brief', 'inquiry', 'craft'];

/**
 * Returns YYYY-MM-DD in local time so daily rotation matches the user's calendar day.
 */
export function getTodayDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formats YYYY-MM-DD into a compact editorial date label like "Dec 29".
 */
export function formatShortDailyDate(dateKey: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return dateKey;
  const parsed = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(parsed.getTime())) return dateKey;
  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getEpochDayIndex(dateKey: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) {
    return Math.floor(Date.now() / 86400000);
  }
  const utcMs = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Math.floor(utcMs / 86400000);
}

/**
 * Deterministically selects 4 balanced sparks (1 per category) for a given date key.
 * Advancing by calendar day or shuffleOffset guarantees zero repeats across 8 consecutive days/shuffles.
 */
export function selectDailyFallbackSparks(dateKey: string, shuffleOffset = 0): StudioSparkItem[] {
  const safeOffset = Math.max(0, Math.floor(shuffleOffset));
  const dayIndex = getEpochDayIndex(dateKey);

  return CATEGORY_ORDER.map((category, categoryIndex) => {
    const items = DAILY_SPARK_POOL[category];
    const step = dayIndex + safeOffset;
    // Fixed coprime offsets per category keep mixes varied while ensuring each category advances every single day
    const idx = (((step + categoryIndex * 3) % items.length) + items.length) % items.length;
    const picked = items[idx];
    return {
      ...picked,
      dateKey,
      source: 'curated',
    };
  });
}

export function getDailySparkPoolSize(): number {
  return CATEGORY_ORDER.reduce((sum, category) => sum + DAILY_SPARK_POOL[category].length, 0);
}

export function readCachedDailySparks(dateKey: string): DailySparksCachePayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DAILY_SPARKS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DailySparksCachePayload>;
    if (
      !parsed ||
      parsed.dateKey !== dateKey ||
      !Array.isArray(parsed.sparks) ||
      parsed.sparks.length === 0
    ) {
      return null;
    }
    const validSparks = parsed.sparks.filter(
      (item): item is StudioSparkItem =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.label === 'string' &&
        item.label.trim().length > 0 &&
        typeof item.prompt === 'string' &&
        item.prompt.trim().length > 0
    );
    if (validSparks.length === 0) return null;
    return {
      dateKey: parsed.dateKey,
      sparks: validSparks.slice(0, 4),
      sources: Array.isArray(parsed.sources)
        ? parsed.sources.filter(
            (s): s is StudioSparkSource => Boolean(s) && typeof s.url === 'string' && s.url.startsWith('http')
          )
        : [],
      generatedAt: typeof parsed.generatedAt === 'number' ? parsed.generatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function writeCachedDailySparks(payload: DailySparksCachePayload): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DAILY_SPARKS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}
