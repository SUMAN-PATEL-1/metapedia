import { MotionConfig, motion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { ArticleReader } from './components/ArticleReader';
import { ExploreView, type ExploreTab } from './components/ExploreView';
import { FrontPage } from './components/FrontPage';
import { Header } from './components/Header';
import { ImageLightbox, type LightboxImage } from './components/ImageLightbox';
import { OnThisDayView } from './components/OnThisDayView';
import { SavedView } from './components/SavedView';
import { SearchPalette } from './components/SearchPalette';
import { SearchView } from './components/SearchView';
import { useLocalStorage } from './hooks/useLocalStorage';
import { getRandomArticle } from './services/wikiApi';
import type {
  AppView,
  HistoryEntry,
  ParsedArticle,
  ReaderSettings,
  SavedArticle,
  SearchMode,
} from './types/wiki';

interface NavTarget {
  view: AppView;
  exploreTab?: ExploreTab;
  title?: string;
  query?: string;
  searchMode?: SearchMode;
  lang: string;
}

const DEFAULT_SETTINGS: ReaderSettings = {
  theme: 'studio',
  fontSize: 'md',
  proseFont: 'sans',
  lang: 'en',
};

function parseInitialTarget(defaultLang: string): NavTarget {
  try {
    const params = new URLSearchParams(window.location.search);
    const lang = params.get('lang') || defaultLang;
    const article = params.get('article');
    if (article) {
      return { view: 'article', title: article, lang };
    }
    const q = params.get('q');
    if (q) {
      const mode = (params.get('mode') as SearchMode) || 'universal';
      return { view: 'search', query: q, searchMode: mode, lang };
    }
    const view = params.get('view');
    if (view === 'explore' || view === 'onthisday' || view === 'saved') {
      const tab = params.get('tab');
      return {
        view,
        exploreTab:
          view === 'explore' && tab === 'studio' ? 'studio' : undefined,
        lang,
      };
    }
  } catch {
    // Ignore malformed query params
  }
  return { view: 'front', lang: defaultLang };
}

function targetToUrl(target: NavTarget): string {
  const params = new URLSearchParams();
  if (target.view === 'article' && target.title) {
    params.set('article', target.title);
    if (target.lang !== 'en') params.set('lang', target.lang);
  } else if (target.view === 'search' && target.query) {
    params.set('q', target.query);
    if (target.searchMode && target.searchMode !== 'universal') {
      params.set('mode', target.searchMode);
    }
    if (target.lang !== 'en') params.set('lang', target.lang);
  } else if (target.view !== 'front') {
    params.set('view', target.view);
    if (target.view === 'explore' && target.exploreTab === 'studio') {
      params.set('tab', 'studio');
    }
  }
  const qs = params.toString();
  return qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
}

export default function App() {
  const [settings, setSettings] = useLocalStorage<ReaderSettings>(
    'wiki_reader_settings_v2',
    DEFAULT_SETTINGS
  );
  const [saved, setSaved] = useLocalStorage<SavedArticle[]>(
    'wiki_saved_articles',
    []
  );
  const [history, setHistory] = useLocalStorage<HistoryEntry[]>(
    'wiki_reading_history',
    []
  );

  const [navStack, setNavStack] = useState<NavTarget[]>(() => [
    parseInitialTarget(settings.lang),
  ]);
  const [navIndex, setNavIndex] = useState(0);

  const [searchOpen, setSearchOpen] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<LightboxImage | null>(null);
  const [readingProgress, setReadingProgress] = useState<number | undefined>(
    undefined
  );

  const current = navStack[navIndex] || { view: 'front', lang: settings.lang };

  // Keep browser URL synced with active view/article/search
  useEffect(() => {
    const nextUrl = targetToUrl(current);
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      window.history.replaceState(null, '', nextUrl);
    }
  }, [current]);

  // Handle browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      const target = parseInitialTarget(settings.lang);
      setNavStack([target]);
      setNavIndex(0);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [settings.lang]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', settings.theme);
    if (settings.theme === 'ink') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput =
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (!isInput && e.key === '/') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const pushTarget = useCallback(
    (target: NavTarget) => {
      setNavStack((prev) => {
        const sliced = prev.slice(0, navIndex + 1);
        const last = sliced[sliced.length - 1];
        if (
          last &&
          last.view === target.view &&
          last.exploreTab === target.exploreTab &&
          last.title === target.title &&
          last.query === target.query &&
          last.searchMode === target.searchMode &&
          last.lang === target.lang
        ) {
          return sliced;
        }
        const next = [...sliced, target];
        setNavIndex(next.length - 1);
        return next;
      });
    },
    [navIndex]
  );

  const handleNavigate = (view: AppView, exploreTab?: ExploreTab) => {
    if (view !== 'article') {
      setReadingProgress(undefined);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
    pushTarget({ view, exploreTab, lang: settings.lang });
  };

  const handleOpenArticle = useCallback(
    (title: string, langOverride?: string) => {
      const targetLang = langOverride || settings.lang;
      if (targetLang !== settings.lang) {
        setSettings((prev) => ({ ...prev, lang: targetLang }));
      }
      pushTarget({ view: 'article', title, lang: targetLang });
    },
    [pushTarget, settings.lang, setSettings]
  );

  const handleSearch = useCallback(
    (query: string, mode: SearchMode = 'universal') => {
      setReadingProgress(undefined);
      window.scrollTo({ top: 0, behavior: 'auto' });
      pushTarget({
        view: 'search',
        query,
        searchMode: mode,
        lang: settings.lang,
      });
    },
    [pushTarget, settings.lang]
  );

  const handleRandomArticle = async () => {
    try {
      const random = await getRandomArticle(settings.lang);
      handleOpenArticle(random.title, settings.lang);
    } catch {
      handleOpenArticle('Encyclopedia', settings.lang);
    }
  };

  const handleArticleLoaded = useCallback(
    (article: ParsedArticle) => {
      setHistory((prev) => {
        const filtered = prev.filter(
          (item) =>
            !(
              item.title.toLowerCase() === article.title.toLowerCase() &&
              item.lang === article.lang
            )
        );
        return [
          {
            title: article.title,
            lang: article.lang,
            displayTitle: article.displayTitle,
            description: article.description,
            visitedAt: new Date().toISOString(),
          },
          ...filtered,
        ].slice(0, 60);
      });
    },
    [setHistory]
  );

  const handleToggleSave = (article: ParsedArticle) => {
    setSaved((prev) => {
      const exists = prev.some(
        (s) =>
          s.title.toLowerCase() === article.title.toLowerCase() &&
          s.lang === article.lang
      );
      if (exists) {
        return prev.filter(
          (s) =>
            !(
              s.title.toLowerCase() === article.title.toLowerCase() &&
              s.lang === article.lang
            )
        );
      }
      return [
        {
          title: article.title,
          lang: article.lang,
          displayTitle: article.displayTitle,
          description: article.description,
          extract: article.extract,
          thumbnail: article.thumbnail?.source,
          savedAt: new Date().toISOString(),
          readingMinutes: article.readingMinutes,
        },
        ...prev,
      ];
    });
  };

  const isCurrentSaved =
    current.view === 'article' &&
    Boolean(
      current.title &&
        saved.some(
          (s) =>
            s.title.toLowerCase() === current.title!.toLowerCase() &&
            s.lang === current.lang
        )
    );

  const viewTransitionKey = `${current.view}:${current.title || ''}:${current.query || ''}:${current.exploreTab || ''}`;

  return (
    <MotionConfig reducedMotion="user">
      <div
        className="min-h-screen flex flex-col transition-colors duration-200"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          color: 'var(--text-primary)',
        }}
      >
        <Header
          activeView={current.view}
          onNavigate={handleNavigate}
          onOpenSearch={() => setSearchOpen(true)}
          readingProgress={
            current.view === 'article' ? readingProgress : undefined
          }
        />

        <motion.div
          key={viewTransitionKey}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="flex-1"
        >
          {current.view === 'front' && (
            <FrontPage
              lang={settings.lang}
              onChangeLang={(lang) =>
                setSettings((prev) => ({ ...prev, lang }))
              }
              onOpenArticle={handleOpenArticle}
              onSearch={(q) => handleSearch(q, 'universal')}
              onRandomArticle={handleRandomArticle}
              onNavigate={handleNavigate}
              onOpenPolyglotStudio={() => handleNavigate('explore', 'studio')}
              onOpenLightbox={setLightboxImage}
            />
          )}

          {current.view === 'search' && current.query && (
            <SearchView
              initialQuery={current.query}
              initialMode={current.searchMode || 'universal'}
              lang={settings.lang}
              onChangeLang={(lang) =>
                setSettings((prev) => ({ ...prev, lang }))
              }
              onOpenArticle={handleOpenArticle}
              onNewSearch={(q, m) => handleSearch(q, m)}
              onOpenPolyglotStudio={() => handleNavigate('explore', 'studio')}
            />
          )}

          {current.view === 'article' && current.title && (
            <ArticleReader
              title={current.title}
              lang={current.lang}
              settings={settings}
              history={history}
              isSaved={isCurrentSaved}
              canGoBack={navIndex > 0}
              canGoForward={navIndex < navStack.length - 1}
              onBack={() => setNavIndex((i) => Math.max(0, i - 1))}
              onForward={() =>
                setNavIndex((i) => Math.min(navStack.length - 1, i + 1))
              }
              onOpenArticle={handleOpenArticle}
              onUpdateSettings={(patch) =>
                setSettings((prev) => ({ ...prev, ...patch }))
              }
              onToggleSave={handleToggleSave}
              onOpenLightbox={setLightboxImage}
              onReadingProgressChange={setReadingProgress}
              onArticleLoaded={handleArticleLoaded}
            />
          )}

          {current.view === 'explore' && (
            <ExploreView
              lang={settings.lang}
              initialTab={current.exploreTab || 'disciplines'}
              onChangeTab={(tab) => handleNavigate('explore', tab)}
              onOpenArticle={handleOpenArticle}
            />
          )}

          {current.view === 'onthisday' && (
            <OnThisDayView
              lang={settings.lang}
              onOpenArticle={handleOpenArticle}
            />
          )}

          {current.view === 'saved' && (
            <SavedView
              saved={saved}
              history={history}
              onOpenArticle={handleOpenArticle}
              onRemoveSaved={(title, lang) =>
                setSaved((prev) =>
                  prev.filter(
                    (s) =>
                      !(
                        s.title.toLowerCase() === title.toLowerCase() &&
                        s.lang === lang
                      )
                  )
                )
              }
              onClearHistory={() => setHistory([])}
            />
          )}
        </motion.div>

      {/* Quiet Open-Source Footer */}
      <footer
        className="border-t py-8 text-xs"
        style={{
          borderColor: 'var(--border-hairline)',
          color: 'var(--text-muted)',
        }}
      >
        <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>
            Open-source software (MIT License) · Encyclopedia content under Creative Commons Attribution-ShareAlike 4.0.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => handleNavigate('front')}
              className="cursor-pointer hover:underline underline-offset-4"
            >
              Front Page
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('explore')}
              className="cursor-pointer hover:underline underline-offset-4"
            >
              Atlas
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('onthisday')}
              className="cursor-pointer hover:underline underline-offset-4"
            >
              Almanac
            </button>
            <a
              href="/api/export/source"
              download="wikipedia-omnipotent-search-opensource.zip"
              className="font-medium underline underline-offset-4"
              style={{ color: 'var(--accent)' }}
            >
              Download Source (MIT .zip)
            </a>
          </div>
        </div>
      </footer>

      <SearchPalette
        isOpen={searchOpen}
        lang={settings.lang}
        history={history}
        onClose={() => setSearchOpen(false)}
        onSelectArticle={handleOpenArticle}
        onSearchQuery={(q) => handleSearch(q, 'universal')}
        onChangeLang={(lang) => setSettings((prev) => ({ ...prev, lang }))}
        onRandomArticle={handleRandomArticle}
      />

      <ImageLightbox
        image={lightboxImage}
        onClose={() => setLightboxImage(null)}
      />
      </div>
    </MotionConfig>
  );
}
