import type { ModuleId } from '@/lib/modules/definitions';

export interface SearchResult {
  title: string;
  url: string;
  content: string;
}

export interface SearchContext {
  query: string;
  results: SearchResult[];
  provider: string;
}

// ── Tavily ───────────────────────────────────────────────────────────────────

async function searchTavily(query: string, apiKey: string): Promise<SearchResult[]> {
  const response = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      api_key: apiKey,
      query,
      search_depth: 'basic',
      max_results: 5,
      include_answer: false,
    }),
  });

  if (!response.ok) {
    throw new Error(`Tavily search error ${response.status}`);
  }

  const data = await response.json();
  return (data.results ?? []).map((r: { title?: string; url?: string; content?: string }) => ({
    title: r.title ?? '',
    url: r.url ?? '',
    content: r.content ?? '',
  }));
}

// ── Brave Search ─────────────────────────────────────────────────────────────

async function searchBrave(query: string, apiKey: string): Promise<SearchResult[]> {
  const url = `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=5`;
  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'Accept-Encoding': 'gzip',
      'X-Subscription-Token': apiKey,
    },
  });

  if (!response.ok) {
    throw new Error(`Brave search error ${response.status}`);
  }

  const data = await response.json();
  return (data.web?.results ?? []).map(
    (r: { title?: string; url?: string; description?: string }) => ({
      title: r.title ?? '',
      url: r.url ?? '',
      content: r.description ?? '',
    }),
  );
}

// ── Context builder ───────────────────────────────────────────────────────────

export async function buildSearchContext(
  moduleId: ModuleId,
  productIdea: string,
  searchProvider: string,
  searchApiKey: string,
): Promise<string> {
  if (searchProvider === 'none' || !searchApiKey) return '';

  const queries: Partial<Record<ModuleId, string[]>> = {
    'market-research': [
      `${productIdea} market size and trends 2024`,
      `${productIdea} industry growth forecast`,
    ],
    'competitive-analysis': [
      `${productIdea} top competitors 2024`,
      `${productIdea} alternative solutions`,
    ],
  };

  const moduleQueries = queries[moduleId];
  if (!moduleQueries) return '';

  const results: SearchResult[] = [];

  for (const query of moduleQueries) {
    try {
      const hits =
        searchProvider === 'tavily'
          ? await searchTavily(query, searchApiKey)
          : await searchBrave(query, searchApiKey);
      results.push(...hits.slice(0, 3));
    } catch {
      // Search failure is non-fatal — continue without search context
    }
  }

  if (results.length === 0) return '';

  const formatted = results
    .map((r, i) => `[${i + 1}] ${r.title}\nSource: ${r.url}\n${r.content}`)
    .join('\n\n');

  return `\n\n---\nLIVE SEARCH CONTEXT (use this data to ground your analysis):\n${formatted}\n---\n`;
}
