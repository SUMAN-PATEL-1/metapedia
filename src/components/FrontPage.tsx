import {
  ArrowRight,
  BookOpen,
  Calendar,
  Compass,
  Maximize2,
  RefreshCw,
  Search,
  Shuffle,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  SUPPORTED_LANGUAGES,
  getFeaturedFeed,
  searchArticles,
} from '../services/wikiApi';
import type {
  AppView,
  FeaturedFeed,
  SearchResult,
} from '../types/wiki';
import type { LightboxImage } from './ImageLightbox';

interface FrontPageProps {
  lang: string;
  onChangeLang: (lang: string) => void;
  onOpenArticle: (title: string, lang?: string) => void;
  onSearch: (query: string) => void;
  onRandomArticle: () => void;
  onNavigate: (view: AppView) => void;
  onOpenPolyglotStudio?: () => void;
  onOpenLightbox: (image: LightboxImage) => void;
}

const ARCHIVAL_FALLBACK_IMG =
  '/src/assets/images/archival_encyclopedia_hero_1796226758437.jpg';

const QUICK_TOPICS = [
  { label: 'How do fusion reactors work?', type: 'search' as const },
  { label: 'Latest James Webb discoveries', type: 'search' as const },
  { label: 'Compare Rust vs Go', type: 'search' as const },
  { label: 'Ada Lovelace', type: 'wiki' as const },
  { label: 'Silk Road', type: 'wiki' as const },
  { label: 'Quantum mechanics', type: 'wiki' as const },
];

export function FrontPage({
  lang,
  onChangeLang,
  onOpenArticle,
  onSearch,
  onRandomArticle,
  onNavigate,
  onOpenPolyglotStudio,
  onOpenLightbox,
}: FrontPageProps) {
  const [feed, setFeed] = useState<FeaturedFeed | null>(null);
  const [feedLoading, setFeedLoading] = useState(true);
  const [feedError, setFeedError] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [tfaImgBroken, setTfaImgBroken] = useState(false);
  const [potdImgBroken, setPotdImgBroken] = useState(false);
  const [pulseTab, setPulseTab] = useState<'news' | 'almanac'>('news');
  const searchWrapRef = useRef<HTMLDivElement>(null);

  const loadFeed = async (targetLang: string) => {
    setFeedLoading(true);
    setFeedError(null);
    setTfaImgBroken(false);
    setPotdImgBroken(false);
    try {
      const data = await getFeaturedFeed(targetLang);
      setFeed(data);
    } catch {
      setFeedError('Unable to load today’s Wikipedia edition right now.');
    } finally {
      setFeedLoading(false);
    }
  };

  useEffect(() => {
    loadFeed(lang);
  }, [lang]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSuggestions([]);
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await searchArticles(trimmed, lang, 6);
        if (!cancelled) {
          setSuggestions(res);
          setSearching(false);
          setDropdownOpen(true);
        }
      } catch {
        if (!cancelled) setSearching(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, lang]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (
        searchWrapRef.current &&
        !searchWrapRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleSubmitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setDropdownOpen(false);
    onSearch(trimmed);
  };

  const tfa = feed?.tfa;
  const tfaTitle = tfa ? tfa.displaytitle.replace(/<[^>]+>/g, '') : '';
  const tfaImageSrc =
    !tfaImgBroken && (tfa?.originalimage?.source || tfa?.thumbnail?.source)
      ? tfa?.originalimage?.source || tfa?.thumbnail?.source
      : ARCHIVAL_FALLBACK_IMG;

  const potd = feed?.image;
  const potdSrc =
    !potdImgBroken && (potd?.image?.source || potd?.thumbnail?.source)
      ? potd?.image?.source || potd?.thumbnail?.source
      : undefined;

  const mostRead = feed?.mostread?.articles?.slice(0, 7) || [];
  const maxViews = mostRead[0]?.views || 1;
  const newsItems = feed?.news?.slice(0, 4) || [];
  const onThisDay = feed?.onthisday?.slice(0, 4) || [];

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const currentLangName =
    SUPPORTED_LANGUAGES.find((l) => l.code === lang)?.name || 'English';

  return (
    <main className="mx-auto max-w-[1440px] px-4 sm:px-8 pb-20 pt-8 sm:pt-12">
      {/* Modern Architectural Hero & Search Hub */}
      <section
        className="border-b pb-10"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p
              className="text-xs font-medium"
              style={{ color: 'var(--text-muted)' }}
            >
              {todayFormatted} · {currentLangName} Edition · Web + Encyclopedia Engine
            </p>
            <h1
              className="font-display text-balance mt-3 text-4xl sm:text-5xl lg:text-[3.35rem] font-bold tracking-tight leading-[1.06]"
              style={{ color: 'var(--text-primary)' }}
            >
              Ask Anything. Search the Web and All of Wikipedia.
            </h1>
          </div>

          <div className="lg:col-span-5">
            <p
              className="text-sm sm:text-base leading-relaxed"
              style={{ color: 'var(--text-secondary)' }}
            >
              Get real-time Google-grounded answers, write code, solve math, analyze URLs, or dive straight into full Wikipedia entries and interactive concept graphs.
            </p>
          </div>
        </div>

        {/* Full-width Command Search Strip */}
        <div ref={searchWrapRef} className="relative mt-8">
          <form
            onSubmit={handleSubmitSearch}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 rounded-2xl border p-2 shadow-sm transition-shadow focus-within:shadow-md"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex flex-1 items-center gap-3 px-3 py-1.5">
              <Search
                className="h-5 w-5 shrink-0"
                style={{ color: 'var(--text-muted)' }}
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onFocus={() => {
                  if (suggestions.length > 0 || query.trim()) setDropdownOpen(true);
                }}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ask any question, paste a URL, write code, or look up a Wikipedia topic..."
                aria-label="Search Web and Wikipedia"
                className="w-full bg-transparent text-base outline-none"
                style={{ color: 'var(--text-primary)' }}
              />
            </div>

            <div className="flex items-center gap-2 px-1 sm:px-0">
              <select
                aria-label="Wikipedia language"
                value={lang}
                onChange={(e) => onChangeLang(e.target.value)}
                className="h-11 cursor-pointer rounded-xl border px-3 text-xs font-medium outline-none"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.code.toUpperCase()} · {l.nativeName}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="h-11 cursor-pointer rounded-xl px-6 text-sm font-medium text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Search All
              </button>
            </div>
          </form>

          {/* Autocomplete Dropdown */}
          {dropdownOpen && query.trim() && (
            <div
              className="absolute left-0 right-0 z-30 mt-2 overflow-hidden rounded-2xl border shadow-2xl"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setDropdownOpen(false);
                  onSearch(query.trim());
                }}
                className="flex w-full cursor-pointer items-center justify-between gap-3 border-b px-5 py-3 text-left transition-colors hover:opacity-90"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Search
                    className="h-4 w-4 shrink-0"
                    style={{ color: 'var(--accent)' }}
                    aria-hidden="true"
                  />
                  <span
                    className="truncate text-sm font-semibold"
                    style={{ color: 'var(--accent)' }}
                  >
                    Search Web &amp; Answer: &ldquo;{query.trim()}&rdquo;
                  </span>
                </div>
                <span className="text-xs shrink-0" style={{ color: 'var(--accent)' }}>
                  Enter ↵
                </span>
              </button>

              {searching && suggestions.length === 0 ? (
                <div
                  className="px-5 py-4 text-xs"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Finding Wikipedia entries...
                </div>
              ) : (
                <ul
                  className="divide-y"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  {suggestions.map((item) => (
                    <li key={item.pageid}>
                      <button
                        type="button"
                        onClick={() => {
                          setDropdownOpen(false);
                          onOpenArticle(item.title, lang);
                        }}
                        className="flex w-full cursor-pointer items-center gap-3.5 px-5 py-3 text-left transition-colors hover:opacity-90"
                      >
                        {item.thumbnail ? (
                          <img
                            src={item.thumbnail}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="h-10 w-10 shrink-0 rounded-lg object-cover border"
                            style={{ borderColor: 'var(--border-hairline)' }}
                          />
                        ) : (
                          <div
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border"
                            style={{
                              backgroundColor: 'var(--bg-surface)',
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--text-muted)',
                            }}
                          >
                            <BookOpen className="h-4 w-4" aria-hidden="true" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div
                            className="truncate text-sm font-semibold"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {item.title}
                          </div>
                          {(item.description || item.snippet) && (
                            <div
                              className="truncate text-xs"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              {item.description || item.snippet}
                            </div>
                          )}
                        </div>
                        <ArrowRight
                          className="h-4 w-4 shrink-0 opacity-50"
                          style={{ color: 'var(--text-muted)' }}
                          aria-hidden="true"
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Quick Launch Strip */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span style={{ color: 'var(--text-muted)' }}>Try:</span>
            {QUICK_TOPICS.map((topic, i) => (
              <span key={topic.label} className="inline-flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    topic.type === 'search'
                      ? onSearch(topic.label)
                      : onOpenArticle(topic.label, lang)
                  }
                  className="cursor-pointer font-medium transition-colors hover:underline underline-offset-4 whitespace-nowrap"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {topic.label}
                </button>
                {i < QUICK_TOPICS.length - 1 && (
                  <span aria-hidden="true" style={{ color: 'var(--border-hairline)' }}>
                    /
                  </span>
                )}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {onOpenPolyglotStudio && (
              <button
                type="button"
                onClick={onOpenPolyglotStudio}
                className="inline-flex cursor-pointer items-center gap-1.5 font-medium underline underline-offset-4 whitespace-nowrap"
                style={{ color: 'var(--text-primary)' }}
              >
                <span>Polyglot Code Studio</span>
              </button>
            )}
            <button
              type="button"
              onClick={onRandomArticle}
              className="inline-flex cursor-pointer items-center gap-1.5 font-medium underline underline-offset-4 whitespace-nowrap"
              style={{ color: 'var(--accent)' }}
            >
              <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Surprise Entry</span>
            </button>
          </div>
        </div>
      </section>

      {/* Loading / Error State */}
      {feedLoading && (
        <div className="py-16 text-center">
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Loading live Wikipedia featured matrix...
          </p>
        </div>
      )}

      {feedError && !feedLoading && (
        <div
          className="mx-auto my-12 max-w-lg rounded-2xl border p-6 text-center"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {feedError}
          </p>
          <button
            type="button"
            onClick={() => loadFeed(lang)}
            className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium text-white"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Modern Bento Knowledge Matrix */}
      {!feedLoading && !feedError && feed && (
        <div className="space-y-8 pt-8">
          {/* Upper Bento Row: Featured Article (7 cols) + Live Readership Pulse (5 cols) */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
            {/* Featured Article Bento */}
            {tfa && (
              <div
                className="lg:col-span-7 grid grid-cols-1 md:grid-cols-12 overflow-hidden rounded-2xl border"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="md:col-span-6 flex flex-col justify-between p-6 sm:p-8">
                  <div>
                    <div
                      className="text-xs font-medium"
                      style={{ color: 'var(--accent)' }}
                    >
                      Featured Article · {currentLangName}
                    </div>
                    <h2
                      className="font-display text-balance mt-2.5 text-2xl sm:text-3xl font-bold leading-[1.14] tracking-tight"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {tfaTitle}
                    </h2>
                    {tfa.description && (
                      <p
                        className="mt-1.5 text-xs font-medium"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {tfa.description}
                      </p>
                    )}
                    <p
                      className="mt-4 line-clamp-5 text-sm leading-relaxed"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {tfa.extract}
                    </p>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenArticle(tfa.title, lang)}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <span>Open Entry</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('explore')}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium whitespace-nowrap shrink-0"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Open Atlas</span>
                    </button>
                  </div>
                </div>

                <div className="md:col-span-6 relative min-h-[260px]">
                  <img
                    src={tfaImageSrc}
                    alt={tfaTitle}
                    referrerPolicy="no-referrer"
                    onError={() => setTfaImgBroken(true)}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onOpenLightbox({
                        src: tfaImageSrc || ARCHIVAL_FALLBACK_IMG,
                        alt: tfaTitle,
                        caption: tfa.description || tfaTitle,
                      })
                    }
                    aria-label="Inspect featured image"
                    className="absolute bottom-3 right-3 cursor-pointer rounded-lg bg-black/65 p-2 text-white backdrop-blur-xs transition-colors hover:bg-black/80"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Most Read Today with Proportional Sparkbars */}
            <div
              className={`${
                tfa ? 'lg:col-span-5' : 'lg:col-span-12'
              } flex flex-col justify-between rounded-2xl border p-6`}
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div>
                <div className="mb-4 flex items-baseline justify-between">
                  <h2
                    className="font-display text-xl font-bold tracking-tight"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    Most Read Today
                  </h2>
                  <span
                    className="text-xs"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Daily readership
                  </span>
                </div>

                <div className="space-y-2">
                  {mostRead.map((article, idx) => {
                    const cleanTitle = (
                      article.displaytitle || article.title
                    ).replace(/<[^>]+>/g, '');
                    const ratio = Math.max(
                      8,
                      Math.round((article.views / maxViews) * 100)
                    );
                    return (
                      <button
                        key={article.title}
                        type="button"
                        onClick={() => onOpenArticle(article.title, lang)}
                        className="group relative flex w-full cursor-pointer items-center justify-between gap-3 overflow-hidden rounded-xl border px-3.5 py-2.5 text-left transition-colors"
                        style={{
                          borderColor: 'var(--border-hairline)',
                          backgroundColor: 'var(--bg-canvas)',
                        }}
                      >
                        <div
                          aria-hidden="true"
                          className="absolute inset-y-0 left-0 opacity-20 transition-opacity group-hover:opacity-30"
                          style={{
                            width: `${ratio}%`,
                            backgroundColor: 'var(--accent)',
                          }}
                        />
                        <div className="relative z-10 flex items-center gap-3 min-w-0">
                          <span
                            className="font-mono-data tabular-nums text-xs font-medium w-5 shrink-0"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <div className="min-w-0">
                            <div
                              className="truncate text-sm font-semibold group-hover:underline underline-offset-4"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              {cleanTitle}
                            </div>
                          </div>
                        </div>
                        <span
                          className="relative z-10 font-mono-data tabular-nums shrink-0 text-xs"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {article.views.toLocaleString()}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* Lower Bento Row: Picture of the Day (6 cols) + News & Almanac Switcher (6 cols) */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
            {/* Picture of the Day */}
            {potd && (
              <figure
                className="lg:col-span-6 flex flex-col justify-between overflow-hidden rounded-2xl border"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="flex items-center justify-between px-6 pt-5 pb-3">
                  <h2
                    className="font-display text-xl font-bold tracking-tight"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    Picture of the Day
                  </h2>
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Wikimedia Commons
                  </span>
                </div>

                {potdSrc ? (
                  <div className="relative mx-6 overflow-hidden rounded-xl border" style={{ borderColor: 'var(--border-hairline)' }}>
                    <img
                      src={potdSrc}
                      alt={potd.description?.text || potd.title}
                      referrerPolicy="no-referrer"
                      onError={() => setPotdImgBroken(true)}
                      onClick={() =>
                        onOpenLightbox({
                          src: potdSrc,
                          alt: potd.title,
                          caption: potd.description?.text,
                        })
                      }
                      className="h-64 sm:h-72 w-full cursor-zoom-in object-cover"
                    />
                  </div>
                ) : (
                  <div
                    className="mx-6 flex h-56 items-center justify-center rounded-xl border"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      Visual plate archived on Wikimedia Commons
                    </p>
                  </div>
                )}

                <figcaption className="p-6">
                  {potd.description?.text && (
                    <p
                      className="text-sm leading-relaxed"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {potd.description.text}
                    </p>
                  )}
                  {potd.artist?.text && (
                    <p
                      className="mt-2 text-xs"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Credit: {potd.artist.text.replace(/<[^>]+>/g, '')}
                    </p>
                  )}
                </figcaption>
              </figure>
            )}

            {/* In the News / On This Day Segmented Bento */}
            <div
              className={`${
                potd ? 'lg:col-span-6' : 'lg:col-span-12'
              } flex flex-col justify-between rounded-2xl border p-6`}
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div
                    role="group"
                    aria-label="Current events or historical almanac"
                    className="flex items-center rounded-xl border p-1"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setPulseTab('news')}
                      className="cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                      style={{
                        backgroundColor:
                          pulseTab === 'news' ? 'var(--bg-elevated)' : 'transparent',
                        color:
                          pulseTab === 'news'
                            ? 'var(--text-primary)'
                            : 'var(--text-secondary)',
                      }}
                    >
                      In the News
                    </button>
                    <button
                      type="button"
                      onClick={() => setPulseTab('almanac')}
                      className="cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                      style={{
                        backgroundColor:
                          pulseTab === 'almanac'
                            ? 'var(--bg-elevated)'
                            : 'transparent',
                        color:
                          pulseTab === 'almanac'
                            ? 'var(--text-primary)'
                            : 'var(--text-secondary)',
                      }}
                    >
                      On This Day
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onNavigate('onthisday')}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium hover:underline underline-offset-4"
                    style={{ color: 'var(--accent)' }}
                  >
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Open Almanac</span>
                  </button>
                </div>

                {pulseTab === 'news' ? (
                  <div
                    className="divide-y"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    {newsItems.map((item, idx) => {
                      const cleanStory = item.story.replace(/<[^>]+>/g, '');
                      return (
                        <div key={idx} className="py-3.5 first:pt-1 last:pb-0">
                          <p
                            className="text-sm leading-relaxed"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {cleanStory}
                          </p>
                          {item.links && item.links.length > 0 && (
                            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                              {item.links.slice(0, 3).map((link) => (
                                <button
                                  key={link.title}
                                  type="button"
                                  onClick={() => onOpenArticle(link.title, lang)}
                                  className="cursor-pointer font-medium hover:underline underline-offset-4"
                                  style={{ color: 'var(--accent)' }}
                                >
                                  {(link.displaytitle || link.title).replace(
                                    /<[^>]+>/g,
                                    ''
                                  )}{' '}
                                  →
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div
                    className="divide-y"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    {onThisDay.map((ev, idx) => (
                      <div key={idx} className="py-3.5 first:pt-1 last:pb-0">
                        {ev.year && (
                          <span
                            className="font-mono-data tabular-nums text-xs font-semibold"
                            style={{ color: 'var(--accent)' }}
                          >
                            {ev.year}
                          </span>
                        )}
                        <p
                          className="mt-1 text-sm leading-relaxed"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {ev.text}
                        </p>
                        {ev.pages?.[0] && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenArticle(ev.pages[0].title, lang)
                            }
                            className="mt-1.5 cursor-pointer text-xs font-medium hover:underline underline-offset-4"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            Read:{' '}
                            {(
                              ev.pages[0].displaytitle || ev.pages[0].title
                            ).replace(/<[^>]+>/g, '')}{' '}
                            →
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
