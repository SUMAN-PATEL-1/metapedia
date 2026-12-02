import type {
  ArticleSummary,
  FeaturedFeed,
  LangLink,
  OnThisDayFeed,
  ParsedArticle,
  SearchResult,
  TocSection,
  WikiLanguage,
} from '../types/wiki';
import { parseWikipediaHtml } from '../utils/wikiParser';

export const SUPPORTED_LANGUAGES: WikiLanguage[] = [
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'es', name: 'Spanish', nativeName: 'Español' },
  { code: 'fr', name: 'French', nativeName: 'Français' },
  { code: 'de', name: 'German', nativeName: 'Deutsch' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano' },
  { code: 'zh', name: 'Chinese', nativeName: '中文' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी' },
];

const summaryCache = new Map<string, ArticleSummary>();
const articleCache = new Map<string, ParsedArticle>();
const featuredCache = new Map<string, FeaturedFeed>();

function restHeaders(): HeadersInit {
  return {
    Accept: 'application/json',
    'Api-User-Agent': 'WikipediaEditorialReader/1.0 (educational-open-encyclopedia)',
  };
}

function encodeWikiTitle(title: string): string {
  return encodeURIComponent(title.trim().replace(/ /g, '_'));
}

export async function searchArticles(
  query: string,
  lang = 'en',
  limit = 8
): Promise<SearchResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const params = new URLSearchParams({
    action: 'query',
    generator: 'prefixsearch',
    gpssearch: trimmed,
    gpslimit: String(limit),
    prop: 'pageimages|description|extracts',
    piprop: 'thumbnail',
    pithumbsize: '120',
    exintro: '1',
    explaintext: '1',
    exsentences: '1',
    format: 'json',
    origin: '*',
  });

  const res = await fetch(`https://${lang}.wikipedia.org/w/api.php?${params.toString()}`);
  if (!res.ok) {
    throw new Error(`Search failed with status ${res.status}`);
  }
  const data = await res.json();
  const pagesObj = data?.query?.pages;

  if (pagesObj) {
    const pages = Object.values(pagesObj) as Array<{
      pageid: number;
      title: string;
      index?: number;
      description?: string;
      extract?: string;
      thumbnail?: { source: string };
    }>;
    pages.sort((a, b) => (a.index ?? 999) - (b.index ?? 999));

    if (pages.length > 0) {
      return pages.map((p) => ({
        pageid: p.pageid,
        title: p.title,
        description: p.description,
        snippet: p.extract || p.description || '',
        thumbnail: p.thumbnail?.source,
      }));
    }
  }

  // Fallback to full-text search if prefix search returns empty
  const fallbackParams = new URLSearchParams({
    action: 'query',
    list: 'search',
    srsearch: trimmed,
    srlimit: String(limit),
    format: 'json',
    origin: '*',
  });
  const fbRes = await fetch(
    `https://${lang}.wikipedia.org/w/api.php?${fallbackParams.toString()}`
  );
  if (!fbRes.ok) return [];
  const fbData = await fbRes.json();
  const list = fbData?.query?.search || [];
  return list.map(
    (item: { pageid: number; title: string; snippet: string }) => ({
      pageid: item.pageid,
      title: item.title,
      snippet: item.snippet.replace(/<[^>]+>/g, ''),
    })
  );
}

export async function getArticleSummary(
  title: string,
  lang = 'en'
): Promise<ArticleSummary> {
  const key = `${lang}:${title.toLowerCase()}`;
  const cached = summaryCache.get(key);
  if (cached) return cached;

  const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeWikiTitle(
    title
  )}`;
  const res = await fetch(url, { headers: restHeaders() });
  if (!res.ok) {
    throw new Error(`Summary not found for "${title}"`);
  }
  const data = await res.json();
  const summary: ArticleSummary = {
    title: data.title || title,
    displayTitle: (data.displaytitle || data.title || title).replace(/<[^>]+>/g, ''),
    description: data.description,
    extract: data.extract || '',
    thumbnail: data.thumbnail,
    originalImage: data.originalimage,
    coordinates: data.coordinates,
    pageid: data.pageid,
    timestamp: data.timestamp,
    url:
      data.content_urls?.desktop?.page ||
      `https://${lang}.wikipedia.org/wiki/${encodeWikiTitle(title)}`,
  };
  summaryCache.set(key, summary);
  return summary;
}

export async function getFullArticle(
  title: string,
  lang = 'en'
): Promise<ParsedArticle> {
  const cacheKey = `${lang}:${title.toLowerCase()}`;
  const cached = articleCache.get(cacheKey);
  if (cached) return cached;

  const parseParams = new URLSearchParams({
    action: 'parse',
    page: title,
    prop: 'text|sections|displaytitle|categories|langlinks|revid',
    redirects: '1',
    format: 'json',
    origin: '*',
  });

  const [parseRes, summary] = await Promise.all([
    fetch(`https://${lang}.wikipedia.org/w/api.php?${parseParams.toString()}`),
    getArticleSummary(title, lang).catch(() => null),
  ]);

  if (!parseRes.ok) {
    throw new Error(`Could not load article "${title}"`);
  }

  const parseJson = await parseRes.json();
  if (parseJson.error) {
    throw new Error(parseJson.error.info || `Article "${title}" was not found`);
  }

  const parsed = parseJson.parse;
  const resolvedTitle: string = parsed.title || title;
  const rawHtml: string = parsed.text?.['*'] || '';

  const rawSections: TocSection[] = (parsed.sections || []).map(
    (s: {
      index: string;
      level: string;
      line: string;
      anchor: string;
      number: string;
    }) => ({
      index: s.index,
      level: Number(s.level),
      line: s.line.replace(/<[^>]+>/g, ''),
      anchor: s.anchor,
      number: s.number,
    })
  );

  const {
    cleanHtml,
    infobox,
    references,
    images,
    outgoingLinks,
    wordCount,
    readingMinutes,
    filteredSections,
  } = parseWikipediaHtml(rawHtml, rawSections, lang);

  const categories: string[] = (parsed.categories || [])
    .filter((c: { hidden?: string }) => !('hidden' in c))
    .map((c: { '*': string }) => c['*'].replace(/_/g, ' '))
    .slice(0, 10);

  const langLinks: LangLink[] = (parsed.langlinks || []).map(
    (l: { lang: string; autonym?: string; '*': string }) => ({
      lang: l.lang,
      autonym: l.autonym || l.lang,
      title: l['*'],
    })
  );

  const displayTitle = (
    parsed.displaytitle ||
    summary?.displayTitle ||
    resolvedTitle
  ).replace(/<[^>]+>/g, '');

  const article: ParsedArticle = {
    title: resolvedTitle,
    displayTitle,
    pageid: parsed.pageid || summary?.pageid || 0,
    revid: parsed.revid || 0,
    lang,
    description: summary?.description,
    extract: summary?.extract || '',
    html: cleanHtml,
    sections: filteredSections,
    infobox,
    references,
    images,
    outgoingLinks,
    categories,
    langLinks,
    wordCount,
    readingMinutes,
    thumbnail: summary?.thumbnail,
    originalImage: summary?.originalImage,
    coordinates: summary?.coordinates,
    timestamp: summary?.timestamp,
    url:
      summary?.url ||
      `https://${lang}.wikipedia.org/wiki/${encodeWikiTitle(resolvedTitle)}`,
  };

  articleCache.set(`${lang}:${resolvedTitle.toLowerCase()}`, article);
  articleCache.set(cacheKey, article);
  return article;
}

export async function getRelatedArticles(
  title: string,
  lang = 'en'
): Promise<ArticleSummary[]> {
  try {
    const res = await fetch(
      `https://${lang}.wikipedia.org/api/rest_v1/page/related/${encodeWikiTitle(
        title
      )}`,
      { headers: restHeaders() }
    );
    if (!res.ok) return [];
    const data = await res.json();
    const pages = data?.pages || [];
    return pages.slice(0, 5).map(
      (p: {
        title: string;
        displaytitle?: string;
        description?: string;
        extract?: string;
        thumbnail?: { source: string; width: number; height: number };
        content_urls?: { desktop?: { page: string } };
      }) => ({
        title: p.title,
        displayTitle: (p.displaytitle || p.title).replace(/<[^>]+>/g, ''),
        description: p.description,
        extract: p.extract || '',
        thumbnail: p.thumbnail,
        url:
          p.content_urls?.desktop?.page ||
          `https://${lang}.wikipedia.org/wiki/${encodeWikiTitle(p.title)}`,
      })
    );
  } catch {
    return [];
  }
}

export async function getRandomArticle(lang = 'en'): Promise<ArticleSummary> {
  const res = await fetch(
    `https://${lang}.wikipedia.org/api/rest_v1/page/random/summary`,
    { headers: restHeaders(), cache: 'no-store' }
  );
  if (!res.ok) {
    throw new Error('Could not fetch a random article');
  }
  const data = await res.json();
  return {
    title: data.title,
    displayTitle: (data.displaytitle || data.title).replace(/<[^>]+>/g, ''),
    description: data.description,
    extract: data.extract || '',
    thumbnail: data.thumbnail,
    originalImage: data.originalimage,
    pageid: data.pageid,
    timestamp: data.timestamp,
    url:
      data.content_urls?.desktop?.page ||
      `https://${lang}.wikipedia.org/wiki/${encodeWikiTitle(data.title)}`,
  };
}

function formatDateParts(date: Date): { year: string; month: string; day: string } {
  const year = String(date.getUTCFullYear());
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return { year, month, day };
}

export async function getFeaturedFeed(lang = 'en'): Promise<FeaturedFeed> {
  const today = new Date();
  const { month, day } = formatDateParts(today);
  const cacheKey = `${lang}:${month}-${day}`;
  const cached = featuredCache.get(cacheKey);
  if (cached) return cached;

  // Candidate dates: today UTC, yesterday UTC, then fallback to recent populated years in case local clock is ahead
  const yesterday = new Date(today.getTime() - 86400000);
  const yParts = formatDateParts(yesterday);
  const candidates = [
    formatDateParts(today),
    yParts,
    { year: '2025', month, day },
    { year: '2024', month, day },
  ];

  for (const c of candidates) {
    try {
      const res = await fetch(
        `https://${lang}.wikipedia.org/api/rest_v1/feed/featured/${c.year}/${c.month}/${c.day}`,
        { headers: restHeaders() }
      );
      if (res.ok) {
        const data: FeaturedFeed = await res.json();
        if (data.tfa || data.mostread || data.image || data.onthisday) {
          featuredCache.set(cacheKey, data);
          return data;
        }
      }
    } catch {
      // Try next candidate
    }
  }

  // Fallback to English featured feed if selected language lacks featured feed
  if (lang !== 'en') {
    return getFeaturedFeed('en');
  }

  throw new Error('Unable to reach Wikipedia featured feed');
}

export async function getOnThisDay(
  month: number,
  day: number,
  lang = 'en'
): Promise<OnThisDayFeed> {
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  const res = await fetch(
    `https://${lang}.wikipedia.org/api/rest_v1/feed/onthisday/all/${mm}/${dd}`,
    { headers: restHeaders() }
  );
  if (!res.ok) {
    if (lang !== 'en') {
      return getOnThisDay(month, day, 'en');
    }
    throw new Error('Could not load historical events for this date');
  }
  return res.json();
}
