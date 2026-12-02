import { ArrowRight, BookOpen, ExternalLink, MapPin, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getArticleSummary } from '../services/wikiApi';
import type { ArticleSummary } from '../types/wiki';

interface PeekDrawerProps {
  target: { title: string; lang: string } | null;
  onClose: () => void;
  onPromoteToMain: (title: string, lang: string) => void;
}

export function PeekDrawer({
  target,
  onClose,
  onPromoteToMain,
}: PeekDrawerProps) {
  const [summary, setSummary] = useState<ArticleSummary | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!target) {
      setSummary(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    getArticleSummary(target.title, target.lang)
      .then((res) => {
        if (!cancelled) {
          setSummary(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSummary(null);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [target]);

  if (!target) return null;

  return (
    <div
      className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l shadow-2xl"
      role="dialog"
      aria-label="Quick reference peek"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-hairline)',
        color: 'var(--text-primary)',
      }}
    >
      <div
        className="flex items-center justify-between border-b px-5 py-4"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
          Quick Reference · {target.lang.toUpperCase()}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close reference peek"
          className="cursor-pointer rounded-md p-1.5"
          style={{ color: 'var(--text-muted)' }}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        {loading ? (
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Loading quick reference for &ldquo;{target.title}&rdquo;...
          </p>
        ) : summary ? (
          <div>
            {summary.thumbnail ? (
              <img
                src={summary.thumbnail.source}
                alt={summary.displayTitle}
                referrerPolicy="no-referrer"
                className="mb-5 max-h-56 w-full rounded-xl object-cover border"
                style={{ borderColor: 'var(--border-hairline)' }}
              />
            ) : (
              <div
                className="mb-5 flex h-36 w-full items-center justify-center rounded-xl border"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-muted)',
                }}
              >
                <BookOpen className="h-6 w-6" aria-hidden="true" />
              </div>
            )}

            {summary.description && (
              <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                {summary.description}
              </p>
            )}
            <h2 className="font-display mt-1 text-2xl font-semibold leading-tight">
              {summary.displayTitle}
            </h2>

            <p
              className="font-serif-prose mt-4 text-base leading-relaxed"
              style={{ color: 'var(--text-secondary)' }}
            >
              {summary.extract}
            </p>

            {summary.coordinates && (
              <div
                className="mt-5 flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                  <MapPin className="h-3.5 w-3.5" />
                  <span>Coordinates</span>
                </span>
                <span className="font-mono-data tabular-nums">
                  {summary.coordinates.lat.toFixed(4)}°, {summary.coordinates.lon.toFixed(4)}°
                </span>
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Could not load summary for &ldquo;{target.title}&rdquo;.
          </p>
        )}
      </div>

      {summary && (
        <div
          className="flex items-center gap-3 border-t p-4"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <button
            type="button"
            onClick={() => {
              onPromoteToMain(summary.title, target.lang);
              onClose();
            }}
            className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium text-white"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <span>Open Full Article</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <a
            href={summary.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open on Wikipedia"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-secondary)',
            }}
          >
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      )}
    </div>
  );
}
