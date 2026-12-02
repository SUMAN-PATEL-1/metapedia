export type ReaderTheme = 'studio' | 'paper' | 'sepia' | 'ink';
export type FontSize = 'sm' | 'md' | 'lg';
export type ProseFont = 'sans' | 'serif';

export type AppView =
  | 'front'
  | 'search'
  | 'article'
  | 'explore'
  | 'onthisday'
  | 'saved';

export type SearchMode = 'universal' | 'deep' | 'code' | 'web';

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface SearchTurn {
  id: string;
  query: string;
  answer: string;
  sources: GroundingSource[];
  searchQueries: string[];
  streaming: boolean;
  error?: string;
}

export interface WikiLanguage {
  code: string;
  name: string;
  nativeName: string;
}

export interface SearchResult {
  title: string;
  pageid: number;
  snippet: string;
  description?: string;
  thumbnail?: string;
}

export interface ArticleSummary {
  title: string;
  displayTitle: string;
  description?: string;
  extract: string;
  thumbnail?: {
    source: string;
    width: number;
    height: number;
  };
  originalImage?: {
    source: string;
    width: number;
    height: number;
  };
  coordinates?: {
    lat: number;
    lon: number;
  };
  pageid?: number;
  timestamp?: string;
  url: string;
}

export interface TocSection {
  index: string;
  level: number;
  line: string;
  anchor: string;
  number: string;
}

export interface InfoboxRow {
  label: string;
  valueHtml: string;
  valueText: string;
}

export interface ParsedInfobox {
  title?: string;
  image?: {
    src: string;
    alt: string;
    caption?: string;
  };
  rows: InfoboxRow[];
}

export interface ParsedReference {
  id: string;
  number: number;
  html: string;
  text: string;
}

export interface LangLink {
  lang: string;
  autonym: string;
  title: string;
}

export interface ArticleMediaItem {
  src: string;
  alt: string;
  caption?: string;
}

export interface ParsedArticle {
  title: string;
  displayTitle: string;
  pageid: number;
  revid: number;
  lang: string;
  description?: string;
  extract: string;
  html: string;
  sections: TocSection[];
  infobox: ParsedInfobox | null;
  references: ParsedReference[];
  images: ArticleMediaItem[];
  outgoingLinks: string[];
  categories: string[];
  langLinks: LangLink[];
  wordCount: number;
  readingMinutes: number;
  thumbnail?: {
    source: string;
    width: number;
    height: number;
  };
  originalImage?: {
    source: string;
    width: number;
    height: number;
  };
  coordinates?: {
    lat: number;
    lon: number;
  };
  timestamp?: string;
  url: string;
}

export interface FeaturedArticle {
  title: string;
  displaytitle: string;
  description?: string;
  extract: string;
  thumbnail?: {
    source: string;
    width: number;
    height: number;
  };
  originalimage?: {
    source: string;
    width: number;
    height: number;
  };
  content_urls?: {
    desktop?: { page: string };
  };
}

export interface MostReadArticle {
  title: string;
  displaytitle?: string;
  description?: string;
  extract?: string;
  views: number;
  rank: number;
  thumbnail?: {
    source: string;
    width: number;
    height: number;
  };
}

export interface NewsItem {
  story: string;
  links: Array<{
    title: string;
    displaytitle?: string;
    description?: string;
    thumbnail?: { source: string };
  }>;
}

export interface PictureOfTheDay {
  title: string;
  thumbnail?: { source: string; width: number; height: number };
  image?: { source: string; width: number; height: number };
  description?: { text: string; lang: string };
  artist?: { text: string };
  credit?: { text: string };
}

export interface OnThisDayEvent {
  text: string;
  year?: number;
  pages: Array<{
    title: string;
    displaytitle?: string;
    description?: string;
    extract?: string;
    thumbnail?: { source: string };
  }>;
}

export interface FeaturedFeed {
  tfa?: FeaturedArticle;
  mostread?: {
    date: string;
    articles: MostReadArticle[];
  };
  news?: NewsItem[];
  image?: PictureOfTheDay;
  onthisday?: OnThisDayEvent[];
}

export interface OnThisDayFeed {
  selected?: OnThisDayEvent[];
  events?: OnThisDayEvent[];
  births?: OnThisDayEvent[];
  deaths?: OnThisDayEvent[];
  holidays?: OnThisDayEvent[];
}

export interface SavedArticle {
  title: string;
  lang: string;
  displayTitle: string;
  description?: string;
  extract: string;
  thumbnail?: string;
  savedAt: string;
  readingMinutes?: number;
}

export interface HistoryEntry {
  title: string;
  lang: string;
  displayTitle: string;
  description?: string;
  visitedAt: string;
}

export interface ReaderSettings {
  theme: ReaderTheme;
  fontSize: FontSize;
  proseFont: ProseFont;
  lang: string;
}
