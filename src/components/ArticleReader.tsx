import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Eye,
  Globe,
  Images,
  Layers,
  Link2,
  List,
  MapPin,
  Maximize2,
  Network,
  Quote,
  RefreshCw,
  Send,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { analyzeWikipediaArticle } from '../services/omnipotentSearch';
import {
  getArticleSummary,
  getFullArticle,
  getRelatedArticles,
} from '../services/wikiApi';
import type {
  ArticleSummary,
  FontSize,
  GroundingSource,
  HistoryEntry,
  ParsedArticle,
  ProseFont,
  ReaderSettings,
  ReaderTheme,
} from '../types/wiki';
import { CiteModal } from './CiteModal';
import { HoverPreview } from './HoverPreview';
import type { LightboxImage } from './ImageLightbox';
import { KnowledgeGraph } from './KnowledgeGraph';
import { MarkdownRenderer } from './MarkdownRenderer';
import { PeekDrawer } from './PeekDrawer';

interface ArticleReaderProps {
  title: string;
  lang: string;
  settings: ReaderSettings;
  history: HistoryEntry[];
  isSaved: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  onBack: () => void;
  onForward: () => void;
  onOpenArticle: (title: string, lang?: string) => void;
  onUpdateSettings: (patch: Partial<ReaderSettings>) => void;
  onToggleSave: (article: ParsedArticle) => void;
  onOpenLightbox: (image: LightboxImage) => void;
  onReadingProgressChange: (progress: number) => void;
  onArticleLoaded: (article: ParsedArticle) => void;
}

type WorkspaceMode = 'read' | 'graph' | 'gallery' | 'insights';

const THEMES: Array<{ id: ReaderTheme; label: string }> = [
  { id: 'studio', label: 'Studio' },
  { id: 'paper', label: 'Paper' },
  { id: 'sepia', label: 'Sepia' },
  { id: 'ink', label: 'Ink' },
];

export function ArticleReader({
  title,
  lang,
  settings,
  history,
  isSaved,
  canGoBack,
  canGoForward,
  onBack,
  onForward,
  onOpenArticle,
  onUpdateSettings,
  onToggleSave,
  onOpenLightbox,
  onReadingProgressChange,
  onArticleLoaded,
}: ArticleReaderProps) {
  const [article, setArticle] = useState<ParsedArticle | null>(null);
  const [related, setRelated] = useState<ArticleSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [mode, setMode] = useState<WorkspaceMode>('read');
  const [activeSectionId, setActiveSectionId] = useState<string>('');
  const [refsOpen, setRefsOpen] = useState(false);
  const [highlightedRefId, setHighlightedRefId] = useState<string | null>(null);
  const [citeOpen, setCiteOpen] = useState(false);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const [infoboxImgBroken, setInfoboxImgBroken] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  // Article Briefing / Deep Ask state
  const [insightPrompt, setInsightPrompt] = useState('');
  const [insightAnswer, setInsightAnswer] = useState<string | null>(null);
  const [insightSources, setInsightSources] = useState<GroundingSource[]>([]);
  const [insightLoading, setInsightLoading] = useState(false);
  const [insightError, setInsightError] = useState<string | null>(null);

  // Side-by-side Peek Drawer state
  const [peekTarget, setPeekTarget] = useState<{
    title: string;
    lang: string;
  } | null>(null);

  // Hover preview state
  const [previewPos, setPreviewPos] = useState<{ x: number; y: number } | null>(
    null
  );
  const [previewSummary, setPreviewSummary] = useState<ArticleSummary | null>(
    null
  );
  const [previewLoading, setPreviewLoading] = useState(false);
  const hoverTimerRef = useRef<number | null>(null);
  const proseRef = useRef<HTMLDivElement>(null);

  const runInsight = async (promptText: string) => {
    if (!article || !promptText.trim()) return;
    setInsightLoading(true);
    setInsightError(null);
    try {
      const res = await analyzeWikipediaArticle({
        title: article.title,
        extract: article.extract,
        prompt: promptText.trim(),
      });
      setInsightAnswer(res.text);
      setInsightSources(res.sources);
    } catch (err) {
      setInsightError(
        err instanceof Error ? err.message : 'Could not analyze this entry.'
      );
    } finally {
      setInsightLoading(false);
    }
  };

  const loadArticle = useCallback(async () => {
    setLoading(true);
    setError(null);
    setInfoboxImgBroken(false);
    setRefsOpen(false);
    setHighlightedRefId(null);
    setInsightAnswer(null);
    setInsightSources([]);
    setInsightError(null);
    setInsightPrompt('');
    setMode('read');
    window.scrollTo({ top: 0, behavior: 'auto' });

    try {
      const [full, rel] = await Promise.all([
        getFullArticle(title, lang),
        getRelatedArticles(title, lang),
      ]);
      setArticle(full);
      setRelated(rel);
      onArticleLoaded(full);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not retrieve this Wikipedia entry.'
      );
    } finally {
      setLoading(false);
    }
  }, [title, lang, onArticleLoaded]);

  useEffect(() => {
    loadArticle();
  }, [loadArticle]);

  // Reading scroll progress
  useEffect(() => {
    if (mode !== 'read') {
      onReadingProgressChange(0);
      return;
    }
    const onScroll = () => {
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        onReadingProgressChange(0);
        return;
      }
      onReadingProgressChange(window.scrollY / docHeight);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener('scroll', onScroll);
      onReadingProgressChange(0);
    };
  }, [onReadingProgressChange, article, mode]);

  // Active Table of Contents section scrollspy
  useEffect(() => {
    if (!article || !proseRef.current || mode !== 'read') return;
    const headings = Array.from(
      proseRef.current.querySelectorAll('h2, h3')
    ) as HTMLElement[];
    if (headings.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id =
              entry.target.getAttribute('id') ||
              entry.target.querySelector('[id]')?.getAttribute('id') ||
              '';
            if (id) setActiveSectionId(id);
          }
        }
      },
      { rootMargin: '-18% 0px -72% 0px' }
    );

    headings.forEach((h) => observer.observe(h));
    return () => observer.disconnect();
  }, [article, mode]);

  // Event delegation for internal Wikipedia links, Shift+Click Peek, citations, and figures
  const handleProseClick = (e: React.MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;

    const imgEl = target.closest('img');
    if (imgEl && !imgEl.closest('.mwe-math-element')) {
      const anchor = imgEl.closest('a');
      if (
        anchor?.hasAttribute('data-lightbox-trigger') ||
        imgEl.closest('figure, .thumb')
      ) {
        e.preventDefault();
        const figure = imgEl.closest('figure, .thumb');
        const caption = figure
          ?.querySelector('figcaption, .thumbcaption')
          ?.textContent?.trim();
        onOpenLightbox({
          src: imgEl.getAttribute('src') || '',
          alt: imgEl.getAttribute('alt') || article?.displayTitle || '',
          caption,
        });
        return;
      }
    }

    const link = target.closest('a');
    if (!link) return;

    const citeId = link.getAttribute('data-cite-id');
    if (citeId) {
      e.preventDefault();
      setRefsOpen(true);
      setHighlightedRefId(citeId);
      window.setTimeout(() => {
        const refEl = document.getElementById(citeId);
        refEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
      return;
    }

    const wikiTitle = link.getAttribute('data-wiki-title');
    if (wikiTitle) {
      e.preventDefault();
      setPreviewPos(null);
      setPreviewSummary(null);
      const targetLang = link.getAttribute('data-wiki-lang') || lang;

      // Shift+Click opens quick Peek Drawer instead of leaving current scroll position
      if (e.shiftKey || e.altKey) {
        setPeekTarget({ title: wikiTitle, lang: targetLang });
        return;
      }
      onOpenArticle(wikiTitle, targetLang);
    }
  };

  const handleProseMouseOver = (e: React.MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    const link = target.closest('a[data-wiki-title]') as HTMLAnchorElement | null;
    if (!link) return;

    const wikiTitle = link.getAttribute('data-wiki-title');
    if (!wikiTitle) return;

    const rect = link.getBoundingClientRect();
    if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current);

    hoverTimerRef.current = window.setTimeout(async () => {
      setPreviewPos({ x: rect.left + rect.width / 2, y: rect.top });
      setPreviewLoading(true);
      try {
        const sum = await getArticleSummary(wikiTitle, lang);
        setPreviewSummary(sum);
      } catch {
        setPreviewSummary(null);
        setPreviewPos(null);
      } finally {
        setPreviewLoading(false);
      }
    }, 240);
  };

  const handleProseMouseOut = (e: React.MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('a[data-wiki-title]')) {
      if (hoverTimerRef.current) {
        window.clearTimeout(hoverTimerRef.current);
        hoverTimerRef.current = null;
      }
      setPreviewPos(null);
      setPreviewSummary(null);
      setPreviewLoading(false);
    }
  };

  const scrollToSection = (anchor: string) => {
    const el = document.getElementById(anchor);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setActiveSectionId(anchor);
      setMobileTocOpen(false);
    }
  };

  const topSections =
    article?.sections.filter((s) => s.level <= 3).slice(0, 32) || [];

  // Recent Rabbit-Hole Trail (up to 4 prior entries)
  const journeyTrail = history
    .filter((h) => h.title.toLowerCase() !== title.toLowerCase())
    .slice(0, 3)
    .reverse();

  return (
    <div className="min-h-screen pb-24">
      {/* Studio Workspace Utility Toolbar */}
      <div
        className="border-b"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-8">
          {/* Left: History + Mode Switcher (Read | Connections | Gallery) */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onBack}
                disabled={!canGoBack}
                aria-label="Previous article"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition-opacity disabled:cursor-not-allowed disabled:opacity-35"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onForward}
                disabled={!canGoForward}
                aria-label="Next article"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition-opacity disabled:cursor-not-allowed disabled:opacity-35"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            {article && (
              <div
                role="group"
                aria-label="Workspace view mode"
                className="flex items-center rounded-lg border p-0.5"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <button
                  type="button"
                  onClick={() => setMode('read')}
                  className="cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor:
                      mode === 'read' ? 'var(--accent)' : 'transparent',
                    color: mode === 'read' ? '#ffffff' : 'var(--text-secondary)',
                  }}
                >
                  Read
                </button>
                <button
                  type="button"
                  onClick={() => setMode('graph')}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor:
                      mode === 'graph' ? 'var(--accent)' : 'transparent',
                    color: mode === 'graph' ? '#ffffff' : 'var(--text-secondary)',
                  }}
                >
                  <Network className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Connections</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('gallery')}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor:
                      mode === 'gallery' ? 'var(--accent)' : 'transparent',
                    color:
                      mode === 'gallery' ? '#ffffff' : 'var(--text-secondary)',
                  }}
                >
                  <Images className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Media ({article.images.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('insights')}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor:
                      mode === 'insights' ? 'var(--accent)' : 'transparent',
                    color:
                      mode === 'insights' ? '#ffffff' : 'var(--text-secondary)',
                  }}
                >
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Briefing</span>
                </button>
              </div>
            )}

            {article && article.langLinks.length > 0 && (
              <div className="relative flex items-center">
                <Globe
                  className="pointer-events-none absolute left-2.5 h-3.5 w-3.5"
                  style={{ color: 'var(--text-muted)' }}
                  aria-hidden="true"
                />
                <select
                  aria-label="Switch article language"
                  value=""
                  onChange={(e) => {
                    const selected = article.langLinks.find(
                      (l) => l.lang === e.target.value
                    );
                    if (selected) {
                      onOpenArticle(selected.title, selected.lang);
                    }
                  }}
                  className="h-9 cursor-pointer rounded-lg border pl-8 pr-3 text-xs font-medium outline-none"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <option value="" disabled>
                    {lang.toUpperCase()} · {article.langLinks.length + 1} langs
                  </option>
                  {article.langLinks.map((l) => (
                    <option key={l.lang} value={l.lang}>
                      {l.autonym} ({l.lang}) — {l.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Right: Appearance & Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Reader theme"
              className="flex items-center rounded-lg border p-0.5"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              {THEMES.map((t) => {
                const active = settings.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onUpdateSettings({ theme: t.id })}
                    className="cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                    style={{
                      backgroundColor: active ? 'var(--accent)' : 'transparent',
                      color: active ? '#ffffff' : 'var(--text-secondary)',
                    }}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            <div
              role="group"
              aria-label="Text size"
              className="hidden sm:flex items-center rounded-lg border p-0.5"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              {(['sm', 'md', 'lg'] as FontSize[]).map((sz) => {
                const active = settings.fontSize === sz;
                return (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => onUpdateSettings({ fontSize: sz })}
                    className="cursor-pointer rounded-md px-2 py-1 text-xs font-medium uppercase whitespace-nowrap shrink-0"
                    style={{
                      backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                      color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                    }}
                  >
                    {sz}
                  </button>
                );
              })}
            </div>

            <div
              role="group"
              aria-label="Prose typeface"
              className="hidden sm:flex items-center rounded-lg border p-0.5"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              {(['sans', 'serif'] as ProseFont[]).map((pf) => {
                const active = settings.proseFont === pf;
                return (
                  <button
                    key={pf}
                    type="button"
                    onClick={() => onUpdateSettings({ proseFont: pf })}
                    className="cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium capitalize whitespace-nowrap shrink-0"
                    style={{
                      backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                      color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                    }}
                  >
                    {pf}
                  </button>
                );
              })}
            </div>

            {article && (
              <>
                <button
                  type="button"
                  onClick={() => onToggleSave(article)}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: isSaved
                      ? 'var(--accent)'
                      : 'var(--bg-elevated)',
                    borderColor: isSaved
                      ? 'var(--accent)'
                      : 'var(--border-hairline)',
                    color: isSaved ? '#ffffff' : 'var(--text-primary)',
                  }}
                >
                  {isSaved ? (
                    <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{isSaved ? 'Saved' : 'Save'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCiteOpen(true)}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <Quote className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cite</span>
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    const shareUrl = `${window.location.origin}/?article=${encodeURIComponent(
                      article.title
                    )}&lang=${encodeURIComponent(article.lang)}`;
                    try {
                      await navigator.clipboard.writeText(shareUrl);
                      setLinkCopied(true);
                      window.setTimeout(() => setLinkCopied(false), 1800);
                    } catch {
                      // Ignore clipboard errors
                    }
                  }}
                  aria-label="Copy shareable link"
                  title="Copy shareable link"
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {linkCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="hidden xl:inline">Link</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const tmp = document.createElement('div');
                    tmp.innerHTML = article.html;
                    const plainBody = (tmp.textContent || '')
                      .replace(/\n{3,}/g, '\n\n')
                      .trim();
                    const md = [
                      `# ${article.displayTitle}`,
                      article.description ? `\n*${article.description}*` : '',
                      `\nSource: ${article.url} (Revision #${article.revid})`,
                      `\nLicense: Creative Commons Attribution-ShareAlike 4.0 (CC BY-SA 4.0)\n`,
                      '---\n',
                      plainBody,
                    ]
                      .filter(Boolean)
                      .join('\n');
                    const blob = new Blob([md], { type: 'text/markdown' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${article.title
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, '-')}.md`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  aria-label="Download article as Markdown"
                  title="Download article (.md)"
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                </button>

                <a
                  href={article.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Open original Wikipedia page"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="mx-auto max-w-3xl px-6 py-24 text-center">
          <p
            className="font-display text-2xl font-bold"
            style={{ color: 'var(--text-primary)' }}
          >
            {title}
          </p>
          <p className="mt-2 text-sm" style={{ color: 'var(--text-muted)' }}>
            Retrieving article, concept links, and citations...
          </p>
        </div>
      )}

      {/* Error State */}
      {error && !loading && (
        <div
          className="mx-auto my-16 max-w-lg rounded-2xl border p-8 text-center"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <h2 className="font-display text-xl font-bold">Entry Unavailable</h2>
          <p className="mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
            {error}
          </p>
          <button
            type="button"
            onClick={loadArticle}
            className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium text-white"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Try Again</span>
          </button>
        </div>
      )}

      {/* Loaded Article Studio */}
      {!loading && !error && article && (
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 pt-6 sm:pt-10">
          {/* Rabbit-Hole Journey Trail */}
          {journeyTrail.length > 0 && (
            <nav
              aria-label="Discovery trail"
              className="mb-6 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs"
              style={{ color: 'var(--text-muted)' }}
            >
              <span>Trail:</span>
              {journeyTrail.map((step) => (
                <span
                  key={`${step.lang}-${step.title}-${step.visitedAt}`}
                  className="inline-flex items-center gap-2"
                >
                  <button
                    type="button"
                    onClick={() => onOpenArticle(step.title, step.lang)}
                    className="cursor-pointer hover:underline underline-offset-4"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {step.displayTitle}
                  </button>
                  <span aria-hidden="true">→</span>
                </span>
              ))}
              <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                {article.displayTitle}
              </span>
            </nav>
          )}

          {/* Mode 2: Interactive Concept Constellation */}
          {mode === 'graph' && (
            <div className="space-y-6">
              <div className="border-b pb-5" style={{ borderColor: 'var(--border-hairline)' }}>
                <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                  {article.displayTitle}
                </h1>
                {article.description && (
                  <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
                    {article.description}
                  </p>
                )}
              </div>
              <KnowledgeGraph
                article={article}
                related={related}
                lang={lang}
                onOpenArticle={onOpenArticle}
                onPeekArticle={(peekTitle, peekLang) =>
                  setPeekTarget({ title: peekTitle, lang: peekLang || lang })
                }
              />
            </div>
          )}

          {/* Mode 4: Grounded Article Briefing & Custom Inquiry */}
          {mode === 'insights' && (
            <div className="mx-auto max-w-4xl space-y-6">
              <div className="border-b pb-5" style={{ borderColor: 'var(--border-hairline)' }}>
                <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                  {article.displayTitle} · Research Briefing
                </h1>
                <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
                  Synthesize key takeaways, historical impact, or ask any question grounded in Google Search.
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5">
                {[
                  'Summarize the 5 most important takeaways and historical significance.',
                  'Explain this topic in simple, intuitive terms with a concrete analogy.',
                  'List the key milestones, dates, and major figures involved.',
                  'What are the latest recent developments or current relevance?',
                ].map((preset, pIdx) => (
                  <button
                    key={pIdx}
                    type="button"
                    disabled={insightLoading}
                    onClick={() => {
                      setInsightPrompt(preset);
                      runInsight(preset);
                    }}
                    className="cursor-pointer rounded-xl border px-3.5 py-2 text-left text-xs font-medium transition-colors hover:opacity-85 disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runInsight(insightPrompt);
                }}
                className="flex items-center gap-2 rounded-2xl border p-1.5"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <input
                  type="text"
                  value={insightPrompt}
                  onChange={(e) => setInsightPrompt(e.target.value)}
                  placeholder={`Ask anything about ${article.displayTitle}...`}
                  className="flex-1 bg-transparent px-3.5 py-2 text-sm outline-none"
                  style={{ color: 'var(--text-primary)' }}
                />
                <button
                  type="submit"
                  disabled={insightLoading || !insightPrompt.trim()}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white disabled:opacity-40 whitespace-nowrap shrink-0"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <span>{insightLoading ? 'Analyzing...' : 'Analyze'}</span>
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </form>

              {insightError && (
                <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
                  {insightError}
                </div>
              )}

              {insightLoading && !insightAnswer && (
                <div
                  className="rounded-2xl border p-8 text-center text-sm"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  Synthesizing briefing with live web grounding...
                </div>
              )}

              {insightAnswer && (
                <div
                  className="rounded-2xl border p-6"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <MarkdownRenderer content={insightAnswer} />
                  {insightSources.length > 0 && (
                    <div
                      className="mt-6 border-t pt-4"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <div
                        className="mb-2 text-xs font-semibold"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Sources
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                        {insightSources.map((s, idx) => (
                          <a
                            key={`${s.uri}-${idx}`}
                            href={s.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline underline-offset-4"
                            style={{ color: 'var(--accent)' }}
                          >
                            [{idx + 1}] {s.title}
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Mode 3: Visual Media Gallery */}
          {mode === 'gallery' && (
            <div className="space-y-6">
              <div className="border-b pb-5" style={{ borderColor: 'var(--border-hairline)' }}>
                <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                  {article.displayTitle} · Media Plates
                </h1>
                <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
                  {article.images.length} archival figures and photographs extracted from this entry
                </p>
              </div>

              {article.images.length === 0 ? (
                <div
                  className="rounded-2xl border p-12 text-center"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                    No photographs or diagrams are embedded in this article.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {article.images.map((img, i) => (
                    <figure
                      key={`${img.src}-${i}`}
                      className="flex flex-col justify-between overflow-hidden rounded-2xl border"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <div
                        className="flex h-64 items-center justify-center p-4"
                        style={{ backgroundColor: 'var(--bg-surface)' }}
                      >
                        <img
                          src={img.src}
                          alt={img.alt}
                          referrerPolicy="no-referrer"
                          onClick={() => onOpenLightbox(img)}
                          className="max-h-full max-w-full cursor-zoom-in rounded object-contain"
                        />
                      </div>
                      <figcaption className="p-4 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                        {img.caption || img.alt}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Mode 1: Focused 3-Column Reading Studio */}
          {mode === 'read' && (
            <>
              {/* Mobile Outline Toggle */}
              {topSections.length > 0 && (
                <div className="mb-6 lg:hidden">
                  <button
                    type="button"
                    onClick={() => setMobileTocOpen((v) => !v)}
                    className="flex w-full cursor-pointer items-center justify-between rounded-xl border px-4 py-2.5 text-sm font-medium"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <span className="inline-flex items-center gap-2">
                      <List className="h-4 w-4" aria-hidden="true" />
                      <span>Article Contents ({topSections.length})</span>
                    </span>
                    {mobileTocOpen ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>
                  {mobileTocOpen && (
                    <nav
                      aria-label="Mobile table of contents"
                      className="mt-2 rounded-xl border p-3"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <ul className="space-y-1.5 text-sm">
                        {topSections.map((sec) => (
                          <li
                            key={sec.index}
                            style={{ paddingLeft: `${(sec.level - 2) * 12}px` }}
                          >
                            <button
                              type="button"
                              onClick={() => scrollToSection(sec.anchor)}
                              className="cursor-pointer text-left hover:underline"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              <span className="font-mono-data mr-2 text-xs opacity-60">
                                {sec.number}
                              </span>
                              {sec.line}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </nav>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
                {/* Left Rail: Sticky Table of Contents */}
                <aside className="hidden lg:block lg:col-span-3 xl:col-span-2">
                  <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-2">
                    <div
                      className="mb-3 text-xs font-semibold"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Outline
                    </div>
                    <nav aria-label="Article table of contents">
                      <ul className="space-y-1.5 text-xs leading-relaxed">
                        <li>
                          <button
                            type="button"
                            onClick={() =>
                              window.scrollTo({ top: 0, behavior: 'smooth' })
                            }
                            className="cursor-pointer text-left font-medium transition-colors hover:underline underline-offset-4"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            Overview
                          </button>
                        </li>
                        {topSections.map((sec) => {
                          const isActive = activeSectionId === sec.anchor;
                          return (
                            <li
                              key={sec.index}
                              style={{
                                paddingLeft: `${Math.max(0, sec.level - 2) * 12}px`,
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => scrollToSection(sec.anchor)}
                                className="flex cursor-pointer items-baseline gap-2 text-left transition-colors hover:underline underline-offset-4"
                                style={{
                                  color: isActive
                                    ? 'var(--accent)'
                                    : 'var(--text-secondary)',
                                  fontWeight: isActive ? 600 : 400,
                                }}
                              >
                                <span className="font-mono-data shrink-0 opacity-60">
                                  {sec.number}
                                </span>
                                <span>{sec.line}</span>
                              </button>
                            </li>
                          );
                        })}
                        {article.references.length > 0 && (
                          <li
                            className="pt-2 border-t"
                            style={{ borderColor: 'var(--border-hairline)' }}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setRefsOpen(true);
                                window.setTimeout(() => {
                                  document
                                    .getElementById('citations-ledger')
                                    ?.scrollIntoView({ behavior: 'smooth' });
                                }, 50);
                              }}
                              className="cursor-pointer text-left hover:underline underline-offset-4"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              Citations ({article.references.length})
                            </button>
                          </li>
                        )}
                      </ul>
                    </nav>
                  </div>
                </aside>

                {/* Center Column: Primary Article Prose */}
                <article className="lg:col-span-6 xl:col-span-7">
                  <div className="mx-auto max-w-[68ch]">
                    <header
                      className="border-b pb-6 mb-8"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <div
                        className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {article.description && (
                          <>
                            <span style={{ color: 'var(--text-secondary)' }}>
                              {article.description}
                            </span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span className="tabular-nums">
                          {article.readingMinutes} min read
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {article.wordCount.toLocaleString()} words
                        </span>
                        {article.revid > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-data tabular-nums">
                              Rev. #{article.revid}
                            </span>
                          </>
                        )}
                      </div>

                      <h1
                        className="font-display text-balance mt-3 text-4xl sm:text-5xl font-bold leading-[1.08] tracking-tight"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {article.displayTitle}
                      </h1>

                      <p
                        className="mt-3 text-xs"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Tip: Hover any link to preview · Shift+Click to peek side-by-side
                      </p>
                    </header>

                    {/* Parsed Article HTML */}
                    <div
                      ref={proseRef}
                      onClick={handleProseClick}
                      onMouseOver={handleProseMouseOver}
                      onMouseOut={handleProseMouseOut}
                      className={`wiki-prose prose-${settings.proseFont} size-${settings.fontSize}`}
                      dangerouslySetInnerHTML={{ __html: article.html }}
                    />

                    {/* Interactive Citations & References Ledger */}
                    {article.references.length > 0 && (
                      <section
                        id="citations-ledger"
                        className="mt-12 border-t pt-8"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        <div className="flex items-center justify-between">
                          <h2
                            className="font-display text-2xl font-bold"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            References ({article.references.length})
                          </h2>
                          <button
                            type="button"
                            onClick={() => setRefsOpen((v) => !v)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium"
                            style={{
                              backgroundColor: 'var(--bg-surface)',
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            <span>{refsOpen ? 'Collapse' : 'Expand'}</span>
                            {refsOpen ? (
                              <ChevronUp className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>

                        {refsOpen && (
                          <ol
                            className="mt-6 space-y-2.5 text-xs leading-relaxed"
                            onClick={handleProseClick}
                          >
                            {article.references.map((ref) => {
                              const isHighlighted = highlightedRefId === ref.id;
                              return (
                                <li
                                  key={ref.id}
                                  id={ref.id}
                                  className="flex gap-3 rounded-xl border p-3 transition-colors"
                                  style={{
                                    backgroundColor: isHighlighted
                                      ? 'var(--accent-soft)'
                                      : 'var(--bg-surface)',
                                    borderColor: isHighlighted
                                      ? 'var(--accent)'
                                      : 'var(--border-hairline)',
                                    color: 'var(--text-secondary)',
                                  }}
                                >
                                  <span
                                    className="font-mono-data tabular-nums shrink-0 font-semibold"
                                    style={{ color: 'var(--text-primary)' }}
                                  >
                                    [{ref.number}]
                                  </span>
                                  <div
                                    className="min-w-0 flex-1 break-words [&_a]:underline"
                                    dangerouslySetInnerHTML={{ __html: ref.html }}
                                  />
                                </li>
                              );
                            })}
                          </ol>
                        )}
                      </section>
                    )}

                    {article.categories.length > 0 && (
                      <footer
                        className="mt-10 border-t pt-6"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        <div
                          className="text-xs font-medium mb-2"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          Categories
                        </div>
                        <div
                          className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {article.categories.map((cat, idx) => (
                            <span
                              key={cat}
                              className="inline-flex items-center gap-2"
                            >
                              <span>{cat}</span>
                              {idx < article.categories.length - 1 && (
                                <span aria-hidden="true">·</span>
                              )}
                            </span>
                          ))}
                        </div>
                      </footer>
                    )}
                  </div>
                </article>

                {/* Right Rail: Infobox + Related with Peek */}
                <aside className="lg:col-span-3 space-y-6">
                  {article.infobox && (
                    <section
                      aria-label="Quick facts"
                      className="overflow-hidden rounded-2xl border"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      {article.infobox.image && !infoboxImgBroken && (
                        <div
                          className="relative border-b p-3"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-hairline)',
                          }}
                        >
                          <img
                            src={article.infobox.image.src}
                            alt={article.infobox.image.alt}
                            referrerPolicy="no-referrer"
                            onError={() => setInfoboxImgBroken(true)}
                            onClick={() =>
                              onOpenLightbox({
                                src: article.infobox!.image!.src,
                                alt: article.infobox!.image!.alt,
                                caption: article.infobox!.image!.caption,
                              })
                            }
                            className="mx-auto max-h-68 w-auto cursor-zoom-in rounded-lg object-contain"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              onOpenLightbox({
                                src: article.infobox!.image!.src,
                                alt: article.infobox!.image!.alt,
                                caption: article.infobox!.image!.caption,
                              })
                            }
                            aria-label="Zoom infobox image"
                            className="absolute bottom-5 right-5 cursor-pointer rounded-md bg-black/60 p-1.5 text-white hover:bg-black/80"
                          >
                            <Maximize2 className="h-3.5 w-3.5" />
                          </button>
                          {article.infobox.image.caption && (
                            <p
                              className="mt-2.5 text-center text-xs"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              {article.infobox.image.caption}
                            </p>
                          )}
                        </div>
                      )}

                      <div className="p-4">
                        {article.infobox.title && (
                          <h2
                            className="font-display mb-3 text-base font-bold"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {article.infobox.title}
                          </h2>
                        )}
                        <dl
                          className="divide-y text-xs"
                          style={{ borderColor: 'var(--border-hairline)' }}
                          onClick={handleProseClick}
                        >
                          {article.infobox.rows.map((row, idx) => (
                            <div
                              key={`${row.label}-${idx}`}
                              className="grid grid-cols-12 gap-2 py-2"
                            >
                              <dt
                                className="col-span-5 font-medium"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                {row.label}
                              </dt>
                              <dd
                                className="col-span-7 break-words [&_a]:underline"
                                style={{ color: 'var(--text-primary)' }}
                                dangerouslySetInnerHTML={{
                                  __html: row.valueHtml,
                                }}
                              />
                            </div>
                          ))}
                        </dl>
                      </div>
                    </section>
                  )}

                  {article.coordinates && (
                    <div
                      className="flex items-center justify-between rounded-2xl border px-4 py-3 text-xs"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <span
                        className="inline-flex items-center gap-1.5 font-medium"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Coordinates</span>
                      </span>
                      <span
                        className="font-mono-data tabular-nums"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {article.coordinates.lat.toFixed(4)}°,{' '}
                        {article.coordinates.lon.toFixed(4)}°
                      </span>
                    </div>
                  )}

                  {related.length > 0 && (
                    <section
                      aria-label="Related entries"
                      className="rounded-2xl border p-4"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <div className="mb-3 flex items-center justify-between">
                        <h2
                          className="font-display text-base font-bold"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          Connected Entries
                        </h2>
                        <button
                          type="button"
                          onClick={() => setMode('graph')}
                          className="cursor-pointer text-xs font-medium hover:underline underline-offset-4"
                          style={{ color: 'var(--accent)' }}
                        >
                          Graph →
                        </button>
                      </div>
                      <div
                        className="divide-y"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        {related.map((rel) => (
                          <div
                            key={rel.title}
                            className="flex items-start justify-between gap-2.5 py-3 first:pt-1 last:pb-0"
                          >
                            <button
                              type="button"
                              onClick={() => onOpenArticle(rel.title, lang)}
                              className="group flex flex-1 cursor-pointer items-start gap-2.5 text-left min-w-0"
                            >
                              {rel.thumbnail && (
                                <img
                                  src={rel.thumbnail.source}
                                  alt={rel.displayTitle}
                                  referrerPolicy="no-referrer"
                                  className="h-11 w-11 shrink-0 rounded-lg object-cover border"
                                  style={{ borderColor: 'var(--border-hairline)' }}
                                />
                              )}
                              <div className="min-w-0 flex-1">
                                <div
                                  className="text-xs font-semibold group-hover:underline underline-offset-4"
                                  style={{ color: 'var(--text-primary)' }}
                                >
                                  {rel.displayTitle}
                                </div>
                                {rel.description && (
                                  <div
                                    className="mt-0.5 line-clamp-2 text-xs"
                                    style={{ color: 'var(--text-secondary)' }}
                                  >
                                    {rel.description}
                                  </div>
                                )}
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPeekTarget({ title: rel.title, lang })
                              }
                              aria-label={`Peek ${rel.displayTitle}`}
                              title="Peek side-by-side"
                              className="cursor-pointer rounded-md border p-1.5 shrink-0 transition-colors hover:opacity-80"
                              style={{
                                backgroundColor: 'var(--bg-surface)',
                                borderColor: 'var(--border-hairline)',
                                color: 'var(--text-secondary)',
                              }}
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                </aside>
              </div>
            </>
          )}
        </div>
      )}

      <HoverPreview
        summary={previewSummary}
        loading={previewLoading}
        position={previewPos}
      />

      <PeekDrawer
        target={peekTarget}
        onClose={() => setPeekTarget(null)}
        onPromoteToMain={(t, l) => onOpenArticle(t, l)}
      />

      <CiteModal
        article={article}
        isOpen={citeOpen}
        onClose={() => setCiteOpen(false)}
      />
    </div>
  );
}
