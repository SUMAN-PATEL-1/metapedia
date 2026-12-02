import { ArrowRight, Bookmark, Download, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { HistoryEntry, SavedArticle } from '../types/wiki';

interface SavedViewProps {
  saved: SavedArticle[];
  history: HistoryEntry[];
  onOpenArticle: (title: string, lang: string) => void;
  onRemoveSaved: (title: string, lang: string) => void;
  onClearHistory: () => void;
}

export function SavedView({
  saved,
  history,
  onOpenArticle,
  onRemoveSaved,
  onClearHistory,
}: SavedViewProps) {
  const [tab, setTab] = useState<'saved' | 'history'>('saved');
  const [filterText, setFilterText] = useState('');

  const query = filterText.trim().toLowerCase();
  const filteredSaved = saved.filter(
    (s) =>
      !query ||
      s.displayTitle.toLowerCase().includes(query) ||
      (s.description || '').toLowerCase().includes(query)
  );
  const filteredHistory = history.filter(
    (h) =>
      !query ||
      h.displayTitle.toLowerCase().includes(query) ||
      (h.description || '').toLowerCase().includes(query)
  );

  const handleExportMarkdown = () => {
    const lines = [
      '# Saved Wikipedia Reading List',
      '',
      ...saved.map(
        (s) =>
          `- **${s.displayTitle}** (${s.lang.toUpperCase()}) — ${
            s.description || 'Encyclopedia entry'
          } · https://${s.lang}.wikipedia.org/wiki/${encodeURIComponent(
            s.title.replace(/ /g, '_')
          )}`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'wikipedia-reading-list.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="mx-auto max-w-[1440px] px-4 sm:px-8 pb-20 pt-8 sm:pt-12">
      <section
        className="flex flex-col gap-6 border-b pb-8 sm:flex-row sm:items-end sm:justify-between"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div>
          <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Personal Archive · Stored Locally in Browser
          </p>
          <h1
            className="font-display text-balance mt-2 text-4xl font-semibold tracking-tight"
            style={{ color: 'var(--text-primary)' }}
          >
            Library &amp; Reading History
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Library sections"
            className="flex items-center rounded-lg border p-1"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <button
              type="button"
              onClick={() => setTab('saved')}
              className="cursor-pointer rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0"
              style={{
                backgroundColor:
                  tab === 'saved' ? 'var(--bg-elevated)' : 'transparent',
                color:
                  tab === 'saved'
                    ? 'var(--text-primary)'
                    : 'var(--text-secondary)',
              }}
            >
              Saved ({saved.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('history')}
              className="cursor-pointer rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0"
              style={{
                backgroundColor:
                  tab === 'history' ? 'var(--bg-elevated)' : 'transparent',
                color:
                  tab === 'history'
                    ? 'var(--text-primary)'
                    : 'var(--text-secondary)',
              }}
            >
              History ({history.length})
            </button>
          </div>

          {tab === 'saved' && saved.length > 0 && (
            <button
              type="button"
              onClick={handleExportMarkdown}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium whitespace-nowrap shrink-0"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export Markdown</span>
            </button>
          )}

          {tab === 'history' && history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium whitespace-nowrap shrink-0"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-secondary)',
              }}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear History</span>
            </button>
          )}
        </div>
      </section>

      {/* Filter bar */}
      <div className="my-6 max-w-md">
        <input
          type="text"
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          placeholder={`Filter ${tab === 'saved' ? 'saved articles' : 'reading history'}...`}
          className="h-10 w-full rounded-lg border px-3.5 text-sm outline-none"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-primary)',
          }}
        />
      </div>

      {/* Saved Tab */}
      {tab === 'saved' && (
        <>
          {filteredSaved.length === 0 ? (
            <div
              className="rounded-xl border p-12 text-center"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <Bookmark
                className="mx-auto h-6 w-6 mb-3"
                style={{ color: 'var(--text-muted)' }}
                aria-hidden="true"
              />
              <p className="font-display text-lg font-medium">
                No saved articles yet
              </p>
              <p
                className="mt-1 text-sm"
                style={{ color: 'var(--text-secondary)' }}
              >
                Click &ldquo;Save&rdquo; while reading any entry to build your personal reference shelf.
              </p>
            </div>
          ) : (
            <div
              className="divide-y border-t border-b"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              {filteredSaved.map((item) => (
                <div
                  key={`${item.lang}-${item.title}`}
                  className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-4 min-w-0 flex-1">
                    {item.thumbnail && (
                      <img
                        src={item.thumbnail}
                        alt={item.displayTitle}
                        referrerPolicy="no-referrer"
                        className="h-16 w-16 shrink-0 rounded-md object-cover border"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div
                        className="text-xs"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {item.lang.toUpperCase()}
                        {item.description ? ` · ${item.description}` : ''}
                        {item.readingMinutes ? ` · ${item.readingMinutes} min read` : ''}
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenArticle(item.title, item.lang)}
                        className="font-display mt-1 cursor-pointer text-left text-xl font-semibold hover:underline underline-offset-4"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {item.displayTitle}
                      </button>
                      {item.extract && (
                        <p
                          className="font-serif-prose mt-1.5 line-clamp-2 text-sm"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {item.extract}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenArticle(item.title, item.lang)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <span>Read</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveSaved(item.title, item.lang)}
                      aria-label={`Remove ${item.displayTitle}`}
                      className="cursor-pointer rounded-lg border p-2 transition-colors hover:opacity-80"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-muted)',
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* History Tab */}
      {tab === 'history' && (
        <>
          {filteredHistory.length === 0 ? (
            <div
              className="rounded-xl border p-12 text-center"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <p className="font-display text-lg font-medium">
                Reading history is empty
              </p>
              <p
                className="mt-1 text-sm"
                style={{ color: 'var(--text-secondary)' }}
              >
                Articles you open will be logged here for quick return.
              </p>
            </div>
          ) : (
            <div
              className="divide-y border-t border-b"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              {filteredHistory.map((entry) => (
                <button
                  key={`${entry.lang}-${entry.title}-${entry.visitedAt}`}
                  type="button"
                  onClick={() => onOpenArticle(entry.title, entry.lang)}
                  className="group flex w-full cursor-pointer items-center justify-between gap-4 py-3.5 text-left"
                >
                  <div className="min-w-0">
                    <div
                      className="text-base font-semibold group-hover:underline underline-offset-4"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {entry.displayTitle}
                    </div>
                    {entry.description && (
                      <div
                        className="truncate text-xs mt-0.5"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {entry.description}
                      </div>
                    )}
                  </div>
                  <div
                    className="shrink-0 text-right font-mono-data text-xs"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {entry.lang.toUpperCase()} ·{' '}
                    {new Date(entry.visitedAt).toLocaleDateString()}
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
}
