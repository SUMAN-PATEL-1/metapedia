import { ArrowRight, BookOpen, Clock, Search, Shuffle, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { SUPPORTED_LANGUAGES, searchArticles } from '../services/wikiApi';
import type { HistoryEntry, SearchResult } from '../types/wiki';

interface SearchPaletteProps {
  isOpen: boolean;
  lang: string;
  history: HistoryEntry[];
  onClose: () => void;
  onSelectArticle: (title: string, lang: string) => void;
  onSearchQuery: (query: string) => void;
  onChangeLang: (lang: string) => void;
  onRandomArticle: () => void;
}

export function SearchPalette({
  isOpen,
  lang,
  history,
  onClose,
  onSelectArticle,
  onSearchQuery,
  onChangeLang,
  onRandomArticle,
}: SearchPaletteProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 20);
      setActiveIndex(0);
    } else {
      setQuery('');
      setResults([]);
      setError(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    const timer = window.setTimeout(async () => {
      try {
        const res = await searchArticles(trimmed, lang, 8);
        if (!cancelled) {
          setResults(res);
          setActiveIndex(0);
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setError('Could not reach Wikipedia search right now.');
          setLoading(false);
        }
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, lang, isOpen]);

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    const listLength = results.length > 0 ? results.length : history.slice(0, 5).length;
    if (listLength === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % listLength);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + listLength) % listLength);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (query.trim()) {
        onSearchQuery(query.trim());
        onClose();
      } else if (!query.trim() && history[activeIndex]) {
        onSelectArticle(history[activeIndex].title, history[activeIndex].lang);
        onClose();
      }
    }
  };

  const recentItems = history.slice(0, 5);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-16 sm:pt-24 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Search Wikipedia"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
          color: 'var(--text-primary)',
        }}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Search Input Row */}
        <div
          className="flex items-center gap-3 border-b px-4 py-3.5"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <Search
            className="h-5 w-5 shrink-0"
            style={{ color: 'var(--text-muted)' }}
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask anything, search the web, or jump to a Wikipedia entry..."
            className="w-full bg-transparent text-base outline-none placeholder:opacity-60"
            style={{ color: 'var(--text-primary)' }}
          />
          <select
            aria-label="Search language"
            value={lang}
            onChange={(e) => onChangeLang(e.target.value)}
            className="cursor-pointer rounded-md border px-2 py-1 text-xs font-medium outline-none"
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
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="cursor-pointer rounded-md p-1.5 transition-colors hover:opacity-80"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Results or Recent History */}
        <div className="max-h-[60vh] overflow-y-auto p-2">
          {query.trim() && (
            <button
              type="button"
              onClick={() => {
                onSearchQuery(query.trim());
                onClose();
              }}
              className="mb-2 flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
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
          )}

          {loading && (
            <div
              className="px-4 py-8 text-center text-sm"
              style={{ color: 'var(--text-secondary)' }}
            >
              Searching Wikipedia...
            </div>
          )}

          {error && (
            <div className="px-4 py-6 text-center text-sm text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          {!loading && !error && query.trim() && results.length === 0 && (
            <div className="px-4 py-6 text-center">
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                No exact Wikipedia title match for &ldquo;{query}&rdquo;. Press Enter to search the web &amp; synthesize an answer.
              </p>
            </div>
          )}

          {!loading && results.length > 0 && (
            <ul role="listbox" className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
              {results.map((item, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <li key={item.pageid}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectArticle(item.title, lang);
                        onClose();
                      }}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className="flex w-full cursor-pointer items-center gap-3.5 rounded-lg px-3.5 py-2.5 text-left transition-colors"
                      style={{
                        backgroundColor: isSelected ? 'var(--bg-surface)' : 'transparent',
                      }}
                    >
                      {item.thumbnail ? (
                        <img
                          src={item.thumbnail}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="h-11 w-11 shrink-0 rounded-md object-cover border"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        />
                      ) : (
                        <div
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border"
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
                            className="truncate text-xs mt-0.5"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {item.description || item.snippet}
                          </div>
                        )}
                      </div>
                      <ArrowRight
                        className="h-4 w-4 shrink-0 opacity-60"
                        style={{ color: 'var(--text-muted)' }}
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {!query.trim() && (
            <div className="p-2">
              {recentItems.length > 0 && (
                <div className="mb-3">
                  <div
                    className="px-2.5 pb-1.5 text-xs font-medium"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Recently read
                  </div>
                  <ul>
                    {recentItems.map((entry, idx) => (
                      <li key={`${entry.lang}-${entry.title}`}>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectArticle(entry.title, entry.lang);
                            onClose();
                          }}
                          className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left transition-colors hover:opacity-90"
                          style={{
                            backgroundColor:
                              idx === activeIndex ? 'var(--bg-surface)' : 'transparent',
                          }}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Clock
                              className="h-3.5 w-3.5 shrink-0"
                              style={{ color: 'var(--text-muted)' }}
                              aria-hidden="true"
                            />
                            <span
                              className="truncate text-sm font-medium"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              {entry.displayTitle}
                            </span>
                          </div>
                          <span
                            className="ml-3 shrink-0 font-mono-data text-xs uppercase"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {entry.lang}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div
                className="flex items-center justify-between border-t pt-2.5 px-2.5"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <button
                  type="button"
                  onClick={() => {
                    onRandomArticle();
                    onClose();
                  }}
                  className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium transition-opacity hover:opacity-80"
                  style={{ color: 'var(--accent)' }}
                >
                  <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Open a random article</span>
                </button>
                <span
                  className="hidden sm:inline text-xs"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Use arrows to navigate · Enter to open · Esc to close
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
