import {
  ArrowRight,
  BookOpen,
  Code2,
  ExternalLink,
  Globe,
  Layers,
  MapPin,
  Search,
  Send,
  Square,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { streamOmnipotentSearch } from '../services/omnipotentSearch';
import {
  SUPPORTED_LANGUAGES,
  getArticleSummary,
  searchArticles,
} from '../services/wikiApi';
import type {
  ArticleSummary,
  SearchMode,
  SearchResult,
  SearchTurn,
} from '../types/wiki';
import { MarkdownRenderer } from './MarkdownRenderer';

interface SearchViewProps {
  initialQuery: string;
  initialMode?: SearchMode;
  lang: string;
  onChangeLang: (lang: string) => void;
  onOpenArticle: (title: string, lang?: string) => void;
  onNewSearch: (query: string, mode: SearchMode) => void;
  onOpenPolyglotStudio?: () => void;
}

const MODES: Array<{ id: SearchMode; label: string }> = [
  { id: 'universal', label: 'All' },
  { id: 'deep', label: 'Deep Research' },
  { id: 'code', label: 'Code & Math' },
  { id: 'web', label: 'Live Web' },
];

const CODE_STACK_PRESETS: Array<{ label: string; prompt: string }> = [
  {
    label: 'React + Rust Axum + PostgreSQL',
    prompt:
      'Build a full-stack React 19 + TypeScript frontend connected to a Rust Axum backend with PostgreSQL and parameterized SQLx queries',
  },
  {
    label: 'Next.js + FastAPI + Redis',
    prompt:
      'Build a Next.js App Router client paired with a Python FastAPI backend and Redis caching layer with SSE streaming',
  },
  {
    label: 'Vue 3 + Go Fiber + gRPC',
    prompt:
      'Build a Vue 3 TypeScript frontend integrated with a Go Fiber API gateway and gRPC protobuf service',
  },
  {
    label: 'SvelteKit + Bun Hono + SQLite',
    prompt:
      'Build a SvelteKit app backed by a Bun Hono TypeScript API and SQLite Drizzle schema with Zod validation',
  },
  {
    label: 'Angular + Spring Boot + GraphQL',
    prompt:
      'Build an Angular frontend consuming a Java Spring Boot GraphQL API with typed schemas',
  },
  {
    label: 'HTMX + Django + PostgreSQL',
    prompt:
      'Build a hypermedia HTMX frontend served by Python Django with PostgreSQL and CSRF-safe endpoints',
  },
];

export function SearchView({
  initialQuery,
  initialMode = 'universal',
  lang,
  onChangeLang,
  onOpenArticle,
  onNewSearch,
  onOpenPolyglotStudio,
}: SearchViewProps) {
  const [inputQuery, setInputQuery] = useState(initialQuery);
  const [mode, setMode] = useState<SearchMode>(initialMode);
  const [turns, setTurns] = useState<SearchTurn[]>([]);
  const [followUp, setFollowUp] = useState('');

  const [wikiResults, setWikiResults] = useState<SearchResult[]>([]);
  const [wikiLoading, setWikiLoading] = useState(false);
  const [knowledgePanel, setKnowledgePanel] = useState<ArticleSummary | null>(
    null
  );

  const abortRef = useRef<AbortController | null>(null);

  const runSearch = useCallback(
    async (
      queryText: string,
      targetMode: SearchMode,
      priorTurns: SearchTurn[],
      isFollowUp = false
    ) => {
      const trimmed = queryText.trim();
      if (!trimmed) return;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const turnId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const newTurn: SearchTurn = {
        id: turnId,
        query: trimmed,
        answer: '',
        sources: [],
        searchQueries: [],
        streaming: true,
      };

      const baseTurns = isFollowUp ? priorTurns : [];
      setTurns([...baseTurns, newTurn]);

      if (!isFollowUp) {
        setWikiLoading(true);
        setKnowledgePanel(null);
        searchArticles(trimmed, lang, 6)
          .then(async (hits) => {
            setWikiResults(hits);
            setWikiLoading(false);
            if (hits[0]) {
              try {
                const sum = await getArticleSummary(hits[0].title, lang);
                setKnowledgePanel(sum);
              } catch {
                setKnowledgePanel(null);
              }
            }
          })
          .catch(() => {
            setWikiResults([]);
            setWikiLoading(false);
          });
      }

      const historyPayload = baseTurns.flatMap((t) => [
        { role: 'user' as const, text: t.query },
        { role: 'model' as const, text: t.answer },
      ]);

      try {
        await streamOmnipotentSearch(
          {
            query: trimmed,
            mode: targetMode,
            lang,
            history: historyPayload,
          },
          {
            onChunk: (chunkText) => {
              setTurns((prev) =>
                prev.map((t) =>
                  t.id === turnId
                    ? { ...t, answer: t.answer + chunkText }
                    : t
                )
              );
            },
            onMeta: ({ sources, searchQueries }) => {
              setTurns((prev) =>
                prev.map((t) =>
                  t.id === turnId ? { ...t, sources, searchQueries } : t
                )
              );
            },
            onDone: () => {
              setTurns((prev) =>
                prev.map((t) =>
                  t.id === turnId ? { ...t, streaming: false } : t
                )
              );
            },
            onError: (errMsg) => {
              setTurns((prev) =>
                prev.map((t) =>
                  t.id === turnId
                    ? { ...t, streaming: false, error: errMsg }
                    : t
                )
              );
            },
          },
          controller.signal
        );
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setTurns((prev) =>
            prev.map((t) =>
              t.id === turnId
                ? {
                    ...t,
                    streaming: false,
                    error: 'Search stream interrupted.',
                  }
                : t
            )
          );
        }
      }
    },
    [lang]
  );

  useEffect(() => {
    setInputQuery(initialQuery);
    setMode(initialMode);
    runSearch(initialQuery, initialMode, [], false);
    return () => {
      abortRef.current?.abort();
    };
  }, [initialQuery, initialMode, lang, runSearch]);

  const handlePrimarySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputQuery.trim();
    if (!trimmed) return;
    if (trimmed === initialQuery) {
      runSearch(trimmed, mode, [], false);
    } else {
      onNewSearch(trimmed, mode);
    }
  };

  const handleFollowUpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = followUp.trim();
    if (!trimmed) return;
    setFollowUp('');
    runSearch(trimmed, mode, turns, true);
  };

  const handleModeChange = (nextMode: SearchMode) => {
    setMode(nextMode);
    if (inputQuery.trim()) {
      runSearch(inputQuery.trim(), nextMode, [], false);
    }
  };

  const isAnyStreaming = turns.some((t) => t.streaming);

  return (
    <main className="mx-auto max-w-[1440px] px-4 sm:px-8 pb-24 pt-6 sm:pt-8">
      {/* Persistent Search Header */}
      <section
        className="border-b pb-5"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <form
          onSubmit={handlePrimarySubmit}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 rounded-2xl border p-1.5"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex flex-1 items-center gap-3 px-3 py-1">
            <Search
              className="h-4 w-4 shrink-0"
              style={{ color: 'var(--text-muted)' }}
              aria-hidden="true"
            />
            <input
              type="text"
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              placeholder="Ask anything, search the web, calculate, code, or explore..."
              aria-label="Search query"
              className="w-full bg-transparent text-sm sm:text-base outline-none"
              style={{ color: 'var(--text-primary)' }}
            />
          </div>

          <div className="flex items-center gap-2 px-1 sm:px-0">
            <select
              aria-label="Search language"
              value={lang}
              onChange={(e) => onChangeLang(e.target.value)}
              className="h-10 cursor-pointer rounded-xl border px-2.5 text-xs font-medium outline-none"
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
              className="h-10 cursor-pointer rounded-xl px-5 text-xs sm:text-sm font-semibold text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              Search
            </button>
          </div>
        </form>

        {/* Search Mode Segmented Bar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Search mode"
            className="flex flex-wrap items-center gap-1 rounded-xl border p-1"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            {MODES.map((m) => {
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleModeChange(m.id)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: active
                      ? 'var(--bg-elevated)'
                      : 'transparent',
                    color: active
                      ? 'var(--text-primary)'
                      : 'var(--text-secondary)',
                  }}
                >
                  {m.id === 'code' && (
                    <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {m.id === 'deep' && (
                    <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {m.id === 'web' && (
                    <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>

          {isAnyStreaming && (
            <button
              type="button"
              onClick={() => {
                abortRef.current?.abort();
                setTurns((prev) =>
                  prev.map((t) => ({ ...t, streaming: false }))
                );
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-secondary)',
              }}
            >
              <Square className="h-3 w-3" aria-hidden="true" />
              <span>Stop</span>
            </button>
          )}
        </div>

        {/* Polyglot Code Presets Bar when Code & Math mode is active */}
        {mode === 'code' && (
          <div
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span
                className="font-semibold"
                style={{ color: 'var(--text-muted)' }}
              >
                Stack Matrix:
              </span>
              {CODE_STACK_PRESETS.map((preset, idx) => (
                <span
                  key={preset.label}
                  className="inline-flex items-center gap-3"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setInputQuery(preset.prompt);
                      onNewSearch(preset.prompt, 'code');
                    }}
                    className="cursor-pointer font-medium transition-colors hover:underline underline-offset-4 whitespace-nowrap"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {preset.label}
                  </button>
                  {idx < CODE_STACK_PRESETS.length - 1 && (
                    <span
                      aria-hidden="true"
                      style={{ color: 'var(--border-hairline)' }}
                    >
                      /
                    </span>
                  )}
                </span>
              ))}
            </div>

            {onOpenPolyglotStudio && (
              <button
                type="button"
                onClick={onOpenPolyglotStudio}
                className="inline-flex cursor-pointer items-center gap-1.5 font-semibold underline underline-offset-4 whitespace-nowrap shrink-0"
                style={{ color: 'var(--accent)' }}
              >
                <span>Open Polyglot Studio</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </section>

      {/* Main Search Grid: Answers + Web/Wiki Results (Left 8 cols) | Knowledge Panel (Right 4 cols) */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-8">
          {/* Synthesized Grounded Answer Thread */}
          <div className="space-y-6">
            {turns.map((turn, idx) => (
              <section
                key={turn.id}
                className="rounded-2xl border p-6 sm:p-7"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div
                  className="mb-4 flex items-center justify-between border-b pb-3"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <h2
                    className="font-display text-xl sm:text-2xl font-bold tracking-tight"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {idx === 0 ? turn.query : `Follow-up: ${turn.query}`}
                  </h2>
                  <span
                    className="text-xs shrink-0 ml-3"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {turn.streaming ? 'Synthesizing...' : 'Grounded Answer'}
                  </span>
                </div>

                {turn.error ? (
                  <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
                    {turn.error}
                  </div>
                ) : turn.answer ? (
                  <MarkdownRenderer content={turn.answer} />
                ) : (
                  <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                    Searching web sources and synthesizing answer...
                  </p>
                )}

                {/* Grounded Web Citations */}
                {turn.sources.length > 0 && (
                  <div
                    className="mt-6 border-t pt-4"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <div
                      className="mb-2.5 text-xs font-semibold"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Verified Web Sources ({turn.sources.length})
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {turn.sources.map((src, sIdx) => {
                        let domain = '';
                        try {
                          domain = new URL(src.uri).hostname.replace(
                            /^www\./,
                            ''
                          );
                        } catch {
                          domain = src.uri;
                        }
                        return (
                          <a
                            key={`${src.uri}-${sIdx}`}
                            href={src.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors"
                            style={{
                              backgroundColor: 'var(--bg-surface)',
                              borderColor: 'var(--border-hairline)',
                            }}
                          >
                            <div className="min-w-0 flex-1">
                              <div
                                className="truncate text-xs font-semibold group-hover:underline underline-offset-4"
                                style={{ color: 'var(--text-primary)' }}
                              >
                                <span className="font-mono-data mr-1.5 opacity-60">
                                  [{sIdx + 1}]
                                </span>
                                {src.title}
                              </div>
                              <div
                                className="truncate text-[11px]"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                {domain}
                              </div>
                            </div>
                            <ExternalLink
                              className="h-3.5 w-3.5 shrink-0 opacity-60"
                              style={{ color: 'var(--text-muted)' }}
                              aria-hidden="true"
                            />
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
            ))}

            {/* Follow-up Prompt Bar */}
            {turns.length > 0 && !isAnyStreaming && (
              <form
                onSubmit={handleFollowUpSubmit}
                className="flex items-center gap-2 rounded-2xl border p-1.5"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <input
                  type="text"
                  value={followUp}
                  onChange={(e) => setFollowUp(e.target.value)}
                  placeholder="Ask a follow-up question, request code, or dig deeper..."
                  aria-label="Follow-up question"
                  className="flex-1 bg-transparent px-3.5 py-2 text-sm outline-none"
                  style={{ color: 'var(--text-primary)' }}
                />
                <button
                  type="submit"
                  disabled={!followUp.trim()}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white transition-opacity disabled:opacity-40 whitespace-nowrap shrink-0"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <span>Ask</span>
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </form>
            )}
          </div>

          {/* Parallel Wikipedia Encyclopedia Matches */}
          <section
            className="rounded-2xl border p-6"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="mb-4 flex items-baseline justify-between">
              <h2
                className="font-display text-xl font-bold"
                style={{ color: 'var(--text-primary)' }}
              >
                Encyclopedia Entries
              </h2>
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Wikipedia · {lang.toUpperCase()}
              </span>
            </div>

            {wikiLoading ? (
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                Matching encyclopedic articles...
              </p>
            ) : wikiResults.length === 0 ? (
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                No direct Wikipedia page titles matched this query.
              </p>
            ) : (
              <div
                className="divide-y"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                {wikiResults.map((hit) => (
                  <button
                    key={hit.pageid}
                    type="button"
                    onClick={() => onOpenArticle(hit.title, lang)}
                    className="group flex w-full cursor-pointer items-center justify-between gap-4 py-3.5 text-left first:pt-1 last:pb-0"
                  >
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      {hit.thumbnail ? (
                        <img
                          src={hit.thumbnail}
                          alt={hit.title}
                          referrerPolicy="no-referrer"
                          className="h-12 w-12 shrink-0 rounded-lg object-cover border"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        />
                      ) : (
                        <div
                          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border"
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
                          className="text-base font-semibold group-hover:underline underline-offset-4"
                          style={{ color: 'var(--accent)' }}
                        >
                          {hit.title}
                        </div>
                        {(hit.description || hit.snippet) && (
                          <div
                            className="mt-0.5 line-clamp-2 text-xs leading-relaxed"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {hit.description || hit.snippet}
                          </div>
                        )}
                      </div>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 opacity-50"
                      style={{ color: 'var(--text-muted)' }}
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Rail: Google-Style Wikipedia Knowledge Panel */}
        <aside className="lg:col-span-4">
          {knowledgePanel ? (
            <div
              className="sticky top-24 overflow-hidden rounded-2xl border"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              {knowledgePanel.thumbnail && (
                <div
                  className="border-b p-3"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <img
                    src={
                      knowledgePanel.originalImage?.source ||
                      knowledgePanel.thumbnail.source
                    }
                    alt={knowledgePanel.displayTitle}
                    referrerPolicy="no-referrer"
                    className="max-h-64 w-full rounded-xl object-cover"
                  />
                </div>
              )}

              <div className="p-6">
                <div
                  className="text-xs font-medium"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Wikipedia Knowledge Panel
                </div>
                <h2
                  className="font-display mt-1.5 text-2xl font-bold leading-tight"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {knowledgePanel.displayTitle}
                </h2>
                {knowledgePanel.description && (
                  <p
                    className="mt-1 text-xs font-medium"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {knowledgePanel.description}
                  </p>
                )}

                <p
                  className="font-serif-prose mt-4 text-sm leading-relaxed"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {knowledgePanel.extract}
                </p>

                {knowledgePanel.coordinates && (
                  <div
                    className="mt-4 flex items-center justify-between rounded-xl border px-3.5 py-2 text-xs"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Coordinates</span>
                    </span>
                    <span className="font-mono-data tabular-nums">
                      {knowledgePanel.coordinates.lat.toFixed(4)}°,{' '}
                      {knowledgePanel.coordinates.lon.toFixed(4)}°
                    </span>
                  </div>
                )}

                <div className="mt-6 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenArticle(knowledgePanel.title, lang)}
                    className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 whitespace-nowrap"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <span>Open Full Article</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <a
                    href={knowledgePanel.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="View on Wikipedia"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <div
              className="rounded-2xl border p-6"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div
                className="text-xs font-semibold"
                style={{ color: 'var(--text-muted)' }}
              >
                Omnipotent Capabilities
              </div>
              <h3
                className="font-display mt-2 text-lg font-bold"
                style={{ color: 'var(--text-primary)' }}
              >
                Ask or Compute Anything
              </h3>
              <ul
                className="mt-3 space-y-2 text-xs leading-relaxed"
                style={{ color: 'var(--text-secondary)' }}
              >
                <li>· Live Google Search grounding with verified web links</li>
                <li>· Parallel Wikipedia encyclopedic lookup &amp; knowledge panels</li>
                <li>· Code generation, math proofs, comparisons &amp; unit conversions</li>
                <li>· Paste any URL to analyze and summarize its contents</li>
              </ul>
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
